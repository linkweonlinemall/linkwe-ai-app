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

if (require.main === module) {
  const env = { ...process.env };
  try {
    if (env.DIRECT_URL) env.DIRECT_URL = directMigrationUrl(env.DIRECT_URL);
  } catch {
    console.error("Invalid DIRECT_URL for Prisma migration.");
    process.exit(1);
  }
  const cli = require.resolve("prisma/build/index.js");
  const result = spawnSync(process.execPath, [cli, "migrate", "deploy"], { env, stdio: "inherit" });
  if (result.error) console.error("Could not run Prisma migration.");
  process.exit(result.status ?? 1);
}
module.exports = { directMigrationUrl };
