import { utils } from "@anchor-lang/core";
import { skipToken, useQuery } from "@tanstack/react-query";
import type { PublicKey } from "@solana/web3.js";
import { LEAGUES, MIN_RANKED_TABLES } from "../../constants";
import {
  PLAYER_STATS_LEAGUE_OFFSET,
  decodePlayerStats,
  playerStatsPda,
  type PlayerStats,
} from "../../solana/accounts";
import { baseConnection } from "../../solana/connections";
import { baseProgram } from "../../solana/programs";

const POLL_MS = 60_000;

const num = (p: PlayerStats) => BigInt(p.wins + 1);
const den = (p: PlayerStats) => BigInt(p.played + 5);

const compareRating = (a: PlayerStats, b: PlayerStats) =>
  num(a) * den(b) - num(b) * den(a);

export const ratingTenths = (p: PlayerStats) =>
  Number((num(p) * 1000n) / den(p));

export function gapTenths(a: PlayerStats, b: PlayerStats): number {
  return Number((compareRating(a, b) * 1000n) / (den(a) * den(b)));
}

export const formatTenths = (t: number) =>
  `${Math.trunc(t / 10)}.${Math.abs(t % 10)}`;

export type LeaderRow = {
  stats: PlayerStats;
  key: string;
  isNew: boolean;
  rank: number | null;
};

function rank(stats: PlayerStats[]): LeaderRow[] {
  const sorted = [...stats].sort((a, b) => {
    const r = compareRating(b, a);
    if (r !== 0n) return r > 0n ? 1 : -1;
    if (a.totalWon !== b.totalWon) return a.totalWon < b.totalWon ? 1 : -1;
    return b.played - a.played;
  });
  let ranked = 0;
  let prev: PlayerStats | null = null;
  let prevRank = 0;
  return sorted.map((s) => {
    const isNew = s.played < MIN_RANKED_TABLES;
    let r: number | null = null;
    if (!isNew) {
      ranked++;
      r =
        prev && compareRating(prev, s) === 0n && prev.totalWon === s.totalWon
          ? prevRank
          : ranked;
      prev = s;
      prevRank = r;
    }
    return { stats: s, key: s.player.toBase58(), isNew, rank: r };
  });
}

async function fetchLeague(league: number): Promise<LeaderRow[]> {
  const accounts = await baseConnection.getProgramAccounts(
    baseProgram.programId,
    {
      filters: [
        { memcmp: baseProgram.coder.accounts.memcmp("playerStatsAccount") },
        {
          memcmp: {
            offset: PLAYER_STATS_LEAGUE_OFFSET,
            bytes: utils.bytes.bs58.encode(Buffer.from([league])),
          },
        },
      ],
    },
  );
  return rank(accounts.map(({ account }) => decodePlayerStats(account.data)));
}

export function useLeagueBoard(league: number | null) {
  return useQuery({
    queryKey: ["leaderboard", league],
    queryFn: league === null ? skipToken : () => fetchLeague(league),
    refetchInterval: POLL_MS,
  });
}

export function useMyLeagueStats(player: PublicKey | null) {
  return useQuery({
    queryKey: ["my-league-stats", player?.toBase58() ?? null],
    queryFn: player
      ? async () => {
          const infos = await baseConnection.getMultipleAccountsInfo(
            LEAGUES.map((_, l) => playerStatsPda(player, l)),
          );
          return infos.map((info) =>
            info ? decodePlayerStats(info.data) : null,
          );
        }
      : skipToken,
  });
}

export function defaultLeague(
  mine: (PlayerStats | null)[] | undefined,
): number {
  if (!mine) return 0;
  let best = 0;
  mine.forEach((s, i) => {
    if (s && s.played > (mine[best]?.played ?? 0)) best = i;
  });
  return best;
}
