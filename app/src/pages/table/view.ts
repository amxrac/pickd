import type { PublicKey } from "@solana/web3.js";
import { appInfo, type AppInfo } from "../../apps";
import { LEAGUES, SERIES, MIN_PLAYERS } from "../../constants";
import type { Round } from "../../solana/accounts";
import { isCapped, pickScoreBps, rawChangeBps } from "../../scoring";
import { hasEndPrices, type Phase, type TableState } from "./useTable";

export type PickView = {
  index: number;
  app: AppInfo;
  changeBps: bigint | null;
  scoreBps: bigint;
  boosted: boolean;
  capped: boolean;
  voided: boolean;
  paused: boolean;
  staleZero: boolean;
};

export type PlayerRow = {
  key: string;
  seat: number;
  name: string;
  you: boolean;
  picks: PickView[];
  score: bigint | null;
  rank: number | null;
  winner: boolean;
  claimed: boolean;
  named: boolean;
};

export type View = {
  phase: Phase;
  endPrices: boolean;
  rows: PlayerRow[];
  apps: PickView[];
  boost: PickView | null;
  fee: bigint;
  pot: bigint;
  winnerCount: number;
  payoutEach: bigint;
  newestPriceTs: number | null;
  seatsOpen: boolean;
  refundReason: "players" | "aborted" | null;
};

const shortAddress = (a: PublicKey) =>
  `${a.toBase58().slice(0, 4)}…${a.toBase58().slice(-4)}`;

export function buildView(
  round: Round,
  { table, entries }: TableState,
  phase: Phase,
  now: number,
  player: PublicKey | null,
  series: number,
  league: number,
): View {
  const endPrices = hasEndPrices(round);
  const started = round.status === "live" || endPrices;
  const staleSecs = SERIES[series].staleSecs;

  const pickView = (index: number): PickView => {
    const a = round.apps[index];
    const boosted = round.boosted === index;
    const changeBps = started ? rawChangeBps(a, endPrices) : null;
    return {
      index,
      app: appInfo(a.mint, index),
      changeBps,
      scoreBps: started ? pickScoreBps(a, boosted, endPrices) : 0n,
      boosted,
      capped: changeBps !== null && isCapped(changeBps),
      voided: started && a.startPrice <= 0n,
      paused:
        phase === "live" &&
        a.startPrice > 0n &&
        now - a.lastPriceTs > staleSecs,
      staleZero:
        endPrices &&
        a.startPrice > 0n &&
        a.lastPriceTs < round.endTs - staleSecs,
    };
  };

  const settled = phase === "settled";
  const rows: PlayerRow[] = table.players.map((p, seat) => {
    const entry = entries[seat];
    const picks = (entry?.picks ?? []).map(pickView);
    let score: bigint | null = null;
    if (settled) score = table.scores[seat];
    else if (started) score = picks.reduce((sum, pk) => sum + pk.scoreBps, 0n);
    return {
      key: p.toBase58(),
      seat,
      name: table.names[seat] || shortAddress(p),
      you: player?.equals(p) ?? false,
      picks,
      score,
      rank: null,
      winner: settled && (table.winners & (1 << seat)) !== 0,
      claimed: entry?.claimed ?? false,
      named: table.names[seat] !== "",
    };
  });

  if (phase !== "refund" && phase !== "waiting") {
    for (const r of rows)
      r.rank =
        1 +
        rows.filter(
          (o) => o.score !== null && r.score !== null && o.score > r.score,
        ).length;
    rows.sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || a.seat - b.seat);
  }

  const picked = [
    ...new Set(rows.flatMap((r) => r.picks.map((p) => p.index))),
  ].map(pickView);
  picked.sort((a, b) => Number((b.changeBps ?? 0n) - (a.changeBps ?? 0n)));

  const priced = picked
    .filter((p) => round.apps[p.index].startPrice > 0n)
    .map((p) => round.apps[p.index].lastPriceTs);

  return {
    phase,
    endPrices,
    rows,
    apps: picked,
    boost: round.boosted === null ? null : pickView(round.boosted),
    fee: LEAGUES[league].fee,
    pot: table.pot,
    winnerCount: table.winnerCount,
    payoutEach: table.winnerCount ? table.pot / BigInt(table.winnerCount) : 0n,
    newestPriceTs: priced.length ? Math.max(...priced) : null,
    seatsOpen: round.status === "open" && now < round.lockTs,
    refundReason:
      phase !== "refund"
        ? null
        : table.players.length < MIN_PLAYERS
          ? "players"
          : "aborted",
  };
}
