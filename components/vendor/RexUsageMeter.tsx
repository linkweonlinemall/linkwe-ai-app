import Link from "next/link";

export default function RexUsageMeter({ remainingPercent, topupRemaining = 0, lifetime = false, compact = false }: { remainingPercent: number | null; topupRemaining?: number; lifetime?: boolean; compact?: boolean }) {
  if (remainingPercent === null) return <span className="text-[10px] text-zinc-400">Checking Rex allowance…</span>;
  const percent = Math.max(0, Math.min(100, remainingPercent));
  return <div className={compact ? "w-40 max-w-full" : "w-48 max-w-full"}>
    <div className="mb-1 flex items-center justify-between gap-3 text-[10px]"><span className="text-zinc-400">{lifetime ? "Welcome capacity" : "Monthly capacity"}</span><strong className={percent > 20 ? "text-sky-300" : "text-amber-300"}>{percent}% left</strong></div>
    <div role="progressbar" aria-label={`${lifetime ? "Welcome capacity" : "Monthly capacity"} remaining`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full transition-[width] ${percent > 20 ? "bg-gradient-to-r from-sky-400 to-cyan-200" : "bg-amber-400"}`} style={{ width: `${percent}%` }}/></div>
    {topupRemaining > 0 ? <p className="mt-1 text-[9px] text-sky-200">Top-up reserve available</p> : percent === 0 ? <Link href="/dashboard/vendor/finance" className="mt-1 block text-[9px] text-amber-200 underline">Refill Rex in Finance</Link> : null}
  </div>;
}
