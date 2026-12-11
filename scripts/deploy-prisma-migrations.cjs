const { spawnSync } = require("node:child_process");

function directMigrationUrl(raw) {
  if (!raw) return raw;
  const parsed = new URL(raw);
  const host = parsed.hostname;
  // A Neon transaction-pooler hostname differs from its direct endpoint only
  // by this suffix. Do not rewrite the role, branch, database, or app URL.
  if (/^ep-[a-z0-9-]+-pooler\.[a-z0-9.-]+\.neon\.tech$/i.test(host)) {
    parsed.hostname = host.replace(/-pooler(?=\.)/i, "");
    parsed.searchParams.delete("pgbouncer");
    parsed.searchParams.delete("pool_timeout");
    const timeout = Number(parsed.searchParams.get("connect_timeout"));
    if (!Number.isFinite(timeout) || timeout < 15) parsed.searchParams.set("connect_timeout", "15");
    return parsed.toString();
  }
  return raw;
}

async function inspectPrismaLock(url) {
  if (!url) return;
  const { PrismaClient } = require("@prisma/client");
  const client = new PrismaClient({ datasourceUrl: url });
  try {
    const rows = await client.$queryRaw`
      SELECT l.pid, a.state, a.wait_event_type,
        (a.xact_start IS NOT NULL) AS in_transaction,
        EXTRACT(EPOCH FROM (clock_timestamp() - a.state_change))::int AS state_seconds,
        COALESCE(a.query ~* '^\\s*SELECT\\s+pg_advisory_lock\\(72707369\\)', false) AS prisma_lock_statement
      FROM pg_locks l
      LEFT JOIN pg_stat_activity a ON a.pid = l.pid
      WHERE l.locktype = 'advisory'
        AND l.database = (SELECT oid FROM pg_database WHERE datname = current_database())
        AND l.classid = 0 AND l.objid = 72707369 AND l.objsubid = 1 AND l.granted
    `;
    console.error("Prisma migration lock holders (read-only):", JSON.stringify(rows));
  } catch {
    console.error("Could not read Prisma migration lock status.");
  } finally {
    await client.$disconnect();
  }
}

function isAdvisoryLockTimeout(output) {
  return /P1002/.test(output) && /trying to acquire a postgres advisory lock/i.test(output);
}

async function main() {
  const env = { ...process.env };
  try {
    if (env.DIRECT_URL) env.DIRECT_URL = directMigrationUrl(env.DIRECT_URL);
  } catch {
    console.error("Invalid DIRECT_URL for Prisma migration.");
    return 1;
  }
  const cli = require.resolve("prisma/build/index.js");
  // A code-only emergency release may proceed without taking a migration
  // lock only when Prisma first verifies that migration history is current.
  const status = spawnSync(process.execPath, [cli, "migrate", "status"], { env, encoding: "utf8" });
  const report = (status.stdout || "") + (status.stderr || "");
  if (!status.error && status.status === 0 && /Database schema is up to date[.!]?/i.test(report)) {
    console.log("Migration status verified: no pending migrations to run.");
    return 0;
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const result = spawnSync(process.execPath, [cli, "migrate", "deploy"], { env, encoding: "utf8" });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.error) { console.error("Could not run Prisma migration."); return 1; }
    if (result.status === 0) return 0;
    if (!isAdvisoryLockTimeout((result.stdout || "") + (result.stderr || ""))) return result.status ?? 1;
    if (attempt === 2) {
      await inspectPrismaLock(env.DIRECT_URL);
      return result.status ?? 1;
    }
    const delayMs = attempt === 0 ? 15_000 : 25_000;
    console.error(`Prisma is waiting for its migration lock. Retrying in ${delayMs / 1000}s without bypassing the lock.`);
    await new Promise(resolve => setTimeout(resolve, delayMs));
  }
  return 1;
}

if (require.main === module) {
  main().then(status => { process.exitCode = status; }).catch(() => {
    console.error("Production database migration did not complete.");
    process.exitCode = 1;
  });
}
module.exports = { directMigrationUrl, isAdvisoryLockTimeout, inspectPrismaLock };
