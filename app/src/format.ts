const USDC_BASE_PER_THOUSANDTH = 1_000n;

export function formatUsdc(baseUnits: bigint): string {
  const thousandths = baseUnits / USDC_BASE_PER_THOUSANDTH;
  const whole = thousandths / 1_000n;
  const frac = thousandths % 1_000n;
  if (frac % 10n === 0n)
    return `${whole}.${(frac / 10n).toString().padStart(2, "0")}`;
  return `${whole}.${frac.toString().padStart(3, "0")}`;
}

export function formatFee(baseUnits: bigint): string {
  return (baseUnits / 1_000_000n).toString();
}

export function exactUsdc(baseUnits: bigint): string | null {
  if (baseUnits % USDC_BASE_PER_THOUSANDTH === 0n) return null;
  return `${baseUnits / 1_000_000n}.${(baseUnits % 1_000_000n).toString().padStart(6, "0")} tUSDC`;
}

export function formatClock(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3_600);
  const pad = (n: number) => String(n).padStart(2, "0");
  const mmss = `${pad(Math.floor((s % 3_600) / 60))}:${pad(s % 60)}`;
  return h ? `${pad(h)}:${mmss}` : mmss;
}

export function spokenDuration(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3_600);
  const m = Math.floor((s % 3_600) / 60);
  const parts = [
    h && `${h} hours`,
    m && `${m} minutes`,
    !h && s % 60 && `${s % 60} seconds`,
  ].filter(Boolean);
  return parts.join(" ") || "0 seconds";
}

export function localTime(unixSecs: number): string {
  return new Date(unixSecs * 1_000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const tableLabel = (index: number) =>
  index > 0 ? `Table ${index + 1} · ` : "";
