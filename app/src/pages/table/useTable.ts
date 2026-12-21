import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PublicKey } from "@solana/web3.js";
import { useEffect } from "react";
import { LEAGUES, MIN_PLAYERS, SERIES } from "../../constants";
import {
  DELEGATION_PROGRAM_ID,
  decodeEntry,
  decodeRound,
  decodeTable,
  entryPda,
  roundPda,
  tablePda,
  type Entry,
  type Round,
  type Table,
} from "../../solana/accounts";
import { baseConnection, erConnection } from "../../solana/connections";

export type Origin = "lobby" | "entries" | "notifications";
export type TableParams = {
  series: number;
  roundId: bigint;
  league: number;
  index: number;
  from: Origin;
};

export function parseTableParams(params: URLSearchParams): TableParams | null {
  const series = SERIES.findIndex((s) => s.key === params.get("series"));
  const league = LEAGUES.findIndex((l) => l.key === params.get("league"));
  const round = params.get("round") ?? "";
  const index = params.get("index") ?? "";
  if (
    series < 0 ||
    league < 0 ||
    !/^\d{1,20}$/.test(round) ||
    !/^\d{1,10}$/.test(index)
  )
    return null;
  const n = Number(index);
  if (n > 0xffff_ffff) return null;
  return {
    series,
    roundId: BigInt(round),
    league,
    index: n,
    from:
      (["entries", "notifications"] as const).find(
        (o) => o === params.get("from"),
      ) ?? "lobby",
  };
}

type RoundState = { round: Round; delegated: boolean };

const ROUND_POLL_DELEGATED_MS = 5_000;
const ROUND_POLL_BASE_MS = 10_000;

async function fetchRound(address: PublicKey): Promise<RoundState | null> {
  const base = await baseConnection.getAccountInfo(address);
  if (!base) return null;
  if (!base.owner.equals(DELEGATION_PROGRAM_ID))
    return { round: decodeRound(address, base.data), delegated: false };
  const er = await erConnection.getAccountInfo(address);
  return { round: decodeRound(address, (er ?? base).data), delegated: true };
}

export function useLiveRound(params: TableParams, final: boolean) {
  const queryClient = useQueryClient();
  const addressKey = roundPda(params.series, params.roundId).toBase58();

  const query = useQuery({
    queryKey: ["table-round", addressKey],
    queryFn: () => fetchRound(new PublicKey(addressKey)),
    refetchInterval: (q) => {
      if (final) return false;
      return q.state.data?.delegated
        ? ROUND_POLL_DELEGATED_MS
        : ROUND_POLL_BASE_MS;
    },
  });

  const delegated = query.data?.delegated ?? false;
  useEffect(() => {
    if (!delegated) return;
    const address = new PublicKey(addressKey);
    const id = erConnection.onAccountChange(
      address,
      (info) =>
        queryClient.setQueryData<RoundState>(["table-round", addressKey], {
          round: decodeRound(address, info.data),
          delegated: true,
        }),
      { commitment: "confirmed" },
    );
    return () => {
      void erConnection.removeAccountChangeListener(id);
    };
  }, [delegated, addressKey, queryClient]);

  return query;
}

export type TableState = { table: Table; entries: (Entry | null)[] };

const TABLE_POLL_MS = 10_000;

async function fetchTable({
  series,
  roundId,
  league,
  index,
}: TableParams): Promise<TableState | null> {
  const round = roundPda(series, roundId);
  const address = tablePda(round, league, index);
  const info = await baseConnection.getAccountInfo(address);
  if (!info) return null;
  const table = decodeTable(address, info.data);
  const keys = table.players.map((p) => entryPda(round, league, p));
  const infos = keys.length
    ? await baseConnection.getMultipleAccountsInfo(keys)
    : [];
  return {
    table,
    entries: keys.map((k, i) =>
      infos[i] ? decodeEntry(k, infos[i].data) : null,
    ),
  };
}

export function useTableState(params: TableParams, final: boolean) {
  return useQuery({
    queryKey: [
      "table",
      params.series,
      params.roundId.toString(),
      params.league,
      params.index,
    ],
    queryFn: () => fetchTable(params),
    refetchInterval: final ? false : TABLE_POLL_MS,
  });
}

export type Phase = "waiting" | "live" | "ending" | "settled" | "refund";

export function tablePhase(round: Round, table: Table, now: number): Phase {
  if (round.status === "refundable" || round.status === "aborted")
    return "refund";
  if (round.status !== "open" && table.players.length < MIN_PLAYERS)
    return "refund";
  if (table.settled) return "settled";
  if (
    round.status === "open" ||
    round.status === "locked" ||
    round.status === "delegated"
  )
    return "waiting";
  if (round.status === "live" && now < round.endTs) return "live";
  return "ending";
}

export function isFinal(
  phase: Phase,
  table: Table,
  entries: (Entry | null)[],
): boolean {
  if (phase === "refund") return entries.every((e) => e?.claimed);
  if (phase !== "settled") return false;
  return entries.every(
    (e, seat) => !(table.winners & (1 << seat)) || e?.claimed,
  );
}

export const hasEndPrices = (round: Round) =>
  round.status === "ended" || round.status === "settled";
