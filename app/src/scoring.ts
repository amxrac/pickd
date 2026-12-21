const BPS = 10_000n;
const MAX_RETURN_BPS = 10_000n;

type PricedApp = { startPrice: bigint; lastPrice: bigint; endPrice: bigint };

export function currentPrice(app: PricedApp, ended: boolean): bigint {
  return ended ? app.endPrice : app.lastPrice;
}

export function rawChangeBps(app: PricedApp, ended: boolean): bigint | null {
  if (app.startPrice <= 0n) return null;
  return ((currentPrice(app, ended) - app.startPrice) * BPS) / app.startPrice;
}

export function pickScoreBps(
  app: PricedApp,
  boosted: boolean,
  ended: boolean,
): bigint {
  const change = rawChangeBps(app, ended);
  if (change === null) return 0n;
  const capped =
    change > MAX_RETURN_BPS
      ? MAX_RETURN_BPS
      : change < -MAX_RETURN_BPS
        ? -MAX_RETURN_BPS
        : change;
  return boosted && capped > 0n ? capped * 2n : capped;
}

export const isCapped = (changeBps: bigint) =>
  changeBps > MAX_RETURN_BPS || changeBps < -MAX_RETURN_BPS;

const MINUS = "\u2212";

const tenths = (bps: bigint) => bps / 10n;
export function formatBps(bps: bigint): string {
  if (tenths(bps) === 0n) return "0.0%";
  const abs = bps < 0n ? -bps : bps;
  return `${bps < 0n ? MINUS : "+"}${abs / 100n}.${(abs % 100n) / 10n}%`;
}

export function bpsTone(bps: bigint): "t-up" | "t-down" | "t-sub" {
  const t = tenths(bps);
  if (t > 0n) return "t-up";
  if (t < 0n) return "t-down";
  return "t-sub";
}
