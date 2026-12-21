import type { IdlAccounts } from "@anchor-lang/core";
import { PublicKey } from "@solana/web3.js";
import type { Pickd } from "@shared/idl/pickd";
import { baseProgram } from "./programs";

const PROGRAM_ID = baseProgram.programId;
export const DELEGATION_PROGRAM_ID = new PublicKey(
  "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh",
);

const u64Le = (n: bigint) => {
  const b = Buffer.alloc(8);
  b.writeBigUInt64LE(n);
  return b;
};

const u32Le = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};

const pda = (seeds: Buffer[]) =>
  PublicKey.findProgramAddressSync(seeds, PROGRAM_ID)[0];

export const pickdPda = pda([Buffer.from("pickd")]);
export const roundPda = (series: number, id: bigint) =>
  pda([Buffer.from("round"), Buffer.from([series]), u64Le(id)]);
export const tablePda = (round: PublicKey, preset: number, index: number) =>
  pda([
    Buffer.from("table"),
    round.toBuffer(),
    Buffer.from([preset]),
    u32Le(index),
  ]);
export const entryPda = (round: PublicKey, preset: number, player: PublicKey) =>
  pda([
    Buffer.from("entry"),
    round.toBuffer(),
    Buffer.from([preset]),
    player.toBuffer(),
  ]);

type Raw = IdlAccounts<Pickd>;
const coder = baseProgram.coder.accounts;

export type Config = {
  usdcMint: PublicKey;
  series: {
    nextRoundId: bigint;
    lastLockedRoundId: bigint;
    lastCounts: { mint: PublicKey; count: number }[];
  }[];
  editing: boolean;
  appCount: number;
};

export function decodeConfig(data: Buffer): Config {
  const raw = coder.decode<Raw["pickdAccount"]>("pickdAccount", data);
  return {
    usdcMint: raw.usdcMint,
    series: raw.series.map((s) => ({
      nextRoundId: BigInt(s.nextRoundId.toString()),
      lastLockedRoundId: BigInt(s.lastLockedRoundId.toString()),
      lastCounts: s.lastCounts.map((c: { mint: PublicKey; count: number }) => ({
        mint: c.mint,
        count: c.count,
      })),
    })),
    editing: raw.editing,
    appCount: raw.apps.length,
  };
}

export type RoundStatus =
  | "open"
  | "locked"
  | "live"
  | "ended"
  | "settled"
  | "refundable"
  | "delegated"
  | "aborted";

export type RoundApp = {
  mint: PublicKey;
  cost: number;
  startPrice: bigint;
  lastPrice: bigint;
  lastPriceTs: number;
  endPrice: bigint;
};

export type Round = {
  address: PublicKey;
  series: number;
  id: bigint;
  lockTs: number;
  endTs: number;
  status: RoundStatus;
  openTable: number[];
  apps: RoundApp[];
  boosted: number | null;
};

export function decodeRound(address: PublicKey, data: Buffer): Round {
  const raw = coder.decode<Raw["roundAccount"]>("roundAccount", data);
  return {
    address,
    series: raw.series,
    id: BigInt(raw.id.toString()),
    lockTs: raw.lockTs.toNumber(),
    endTs: raw.endTs.toNumber(),
    status: Object.keys(raw.status)[0] as RoundStatus,
    openTable: raw.openTable,
    apps: raw.apps.map((a) => ({
      mint: a.mint,
      cost: a.cost,
      startPrice: BigInt(a.startPrice.toString()),
      lastPrice: BigInt(a.lastPrice.toString()),
      lastPriceTs: a.lastPriceTs.toNumber(),
      endPrice: BigInt(a.endPrice.toString()),
    })),
    boosted: raw.boosted,
  };
}

export type Table = {
  address: PublicKey;
  league: number;
  index: number;
  players: PublicKey[];
  names: string[];
  pot: bigint;
  settled: boolean;
  winners: number;
  winnerCount: number;
  scores: bigint[];
};

const utf8 = new TextDecoder();

export function decodeTable(address: PublicKey, data: Buffer): Table {
  const raw = coder.decode<Raw["tableAccount"]>("tableAccount", data);
  return {
    address,
    league: raw.preset,
    index: raw.index,
    players: raw.players,
    names: raw.names.map((bytes) =>
      utf8.decode(Uint8Array.from(bytes)).replace(/\0+$/, ""),
    ),
    pot: BigInt(raw.pot.toString()),
    settled: raw.settled,
    winners: raw.winners,
    winnerCount: raw.winnerCount,
    scores: raw.scores.map((v) => BigInt(v.toString())),
  };
}

export type Entry = {
  address: PublicKey;
  round: PublicKey;
  preset: number;
  table: PublicKey;
  picks: number[];
  claimed: boolean;
};

export function decodeEntry(address: PublicKey, data: Buffer): Entry {
  const raw = coder.decode<Raw["entryAccount"]>("entryAccount", data);
  return {
    address,
    round: raw.round,
    preset: raw.preset,
    table: raw.table,
    picks: raw.picks,
    claimed: raw.claimed,
  };
}

export const PLAYER_STATS_LEAGUE_OFFSET = 40;
export const ENTRY_PLAYER_OFFSET = 72;
export type PlayerStats = {
  player: PublicKey;
  league: number;
  played: number;
  wins: number;
  totalWon: bigint;
};

export const playerStatsPda = (player: PublicKey, league: number) =>
  pda([Buffer.from("stats"), player.toBuffer(), Buffer.from([league])]);

export function decodePlayerStats(data: Buffer): PlayerStats {
  const raw = coder.decode<Raw["playerStatsAccount"]>(
    "playerStatsAccount",
    data,
  );
  return {
    player: raw.player,
    league: raw.league,
    played: raw.played,
    wins: raw.wins,
    totalWon: BigInt(raw.totalWon.toString()),
  };
}
