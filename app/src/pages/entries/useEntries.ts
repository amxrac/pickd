import { skipToken, useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import type { AccountInfo, PublicKey } from "@solana/web3.js";
import { LEAGUES } from "../../constants";
import {
  DELEGATION_PROGRAM_ID,
  ENTRY_PLAYER_OFFSET,
  decodeConfig,
  decodeEntry,
  decodePlayerStats,
  decodeRound,
  decodeTable,
  entryPda,
  pickdPda,
  playerStatsPda,
  type Entry,
  type PlayerStats,
  type Round,
  type Table,
} from "../../solana/accounts";
import { baseConnection, erConnection } from "../../solana/connections";
import { baseProgram } from "../../solana/programs";
import { buildView, type PlayerRow, type View } from "../table/view";
import { tablePhase, type TableState } from "../table/useTable";

const ACTIVE_POLL_MS = 10_000;
const IDLE_POLL_MS = 60_000;
const BATCH = 100;

type Raw = {
  entry: Entry;
  round: Round;
  table: TableState;
};

export type EntriesData = {
  raws: Raw[];
  stats: PlayerStats[];
  usdcMint: PublicKey;
  tokenProgram: PublicKey;
  anyActive: boolean;
};

async function getMany(
  keys: PublicKey[],
  connection = baseConnection,
): Promise<(AccountInfo<Buffer> | null)[]> {
  const out: (AccountInfo<Buffer> | null)[] = [];
  for (let i = 0; i < keys.length; i += BATCH)
    out.push(
      ...(await connection.getMultipleAccountsInfo(keys.slice(i, i + BATCH))),
    );
  return out;
}

const unique = (keys: PublicKey[]) => [
  ...new Map(keys.map((k) => [k.toBase58(), k])).values(),
];

async function fetchEntries(player: PublicKey): Promise<EntriesData> {
  const [found, head] = await Promise.all([
    baseConnection.getProgramAccounts(baseProgram.programId, {
      filters: [
        { memcmp: baseProgram.coder.accounts.memcmp("entryAccount") },
        { memcmp: { offset: ENTRY_PLAYER_OFFSET, bytes: player.toBase58() } },
      ],
    }),
    getMany([
      pickdPda,
      ...LEAGUES.map((_, league) => playerStatsPda(player, league)),
    ]),
  ]);
  if (!head[0]) throw new Error("Pickd config account not found on devnet");
  const config = decodeConfig(head[0].data);
  const stats = head
    .slice(1)
    .flatMap((info) => (info ? [decodePlayerStats(info.data)] : []));
  const entries = found.map(({ pubkey, account }) =>
    decodeEntry(pubkey, account.data),
  );

  const roundKeys = unique(entries.map((e) => e.round));
  const tableKeys = unique(entries.map((e) => e.table));
  const infos = await getMany([config.usdcMint, ...roundKeys, ...tableKeys]);
  if (!infos[0]) throw new Error("tUSDC mint not found on devnet");
  const roundInfos = infos.slice(1, 1 + roundKeys.length);
  const tableInfos = infos.slice(1 + roundKeys.length);

  const delegated = roundKeys.filter((_, i) =>
    roundInfos[i]?.owner.equals(DELEGATION_PROGRAM_ID),
  );
  const erInfos = delegated.length
    ? await getMany(delegated, erConnection)
    : [];
  const er = new Map(delegated.map((k, i) => [k.toBase58(), erInfos[i]]));

  const rounds = new Map<string, Round>();
  roundKeys.forEach((k, i) => {
    const info = er.get(k.toBase58()) ?? roundInfos[i];
    if (info) rounds.set(k.toBase58(), decodeRound(k, info.data));
  });
  const tables = new Map<string, Table>();
  tableKeys.forEach((k, i) => {
    if (tableInfos[i])
      tables.set(k.toBase58(), decodeTable(k, tableInfos[i].data));
  });

  const now = Math.floor(Date.now() / 1_000);
  const needsOthers = (round: Round) =>
    round.status === "live" || round.status === "ended";
  const otherKeys = entries.flatMap((e) => {
    const round = rounds.get(e.round.toBase58());
    const table = tables.get(e.table.toBase58());
    if (!round || !table || !needsOthers(round)) return [];
    return table.players
      .filter((p) => !p.equals(player))
      .map((p) => entryPda(round.address, e.preset, p));
  });
  const otherInfos = await getMany(otherKeys);
  const others = new Map(
    otherKeys.map((k, i) => [k.toBase58(), otherInfos[i]]),
  );

  const raws = entries.flatMap((entry): Raw[] => {
    const round = rounds.get(entry.round.toBase58());
    const table = tables.get(entry.table.toBase58());
    if (!round || !table) return [];
    const seatEntries = table.players.map((p) => {
      if (p.equals(player)) return entry;
      const info = others.get(
        entryPda(round.address, entry.preset, p).toBase58(),
      );
      return info
        ? decodeEntry(entryPda(round.address, entry.preset, p), info.data)
        : null;
    });
    return [{ entry, round, table: { table, entries: seatEntries } }];
  });

  const anyActive = raws.some(({ entry, round, table }) => {
    const phase = tablePhase(round, table.table, now);
    if (phase === "refund") return !entry.claimed;
    if (phase !== "settled") return true;
    const seat = table.table.players.findIndex((p) => p.equals(player));
    return (
      seat >= 0 && (table.table.winners & (1 << seat)) !== 0 && !entry.claimed
    );
  });

  return {
    raws,
    stats,
    usdcMint: config.usdcMint,
    tokenProgram: infos[0].owner,
    anyActive,
  };
}

export function useEntriesData() {
  const { publicKey } = useWallet();
  return useQuery({
    queryKey: ["entries", publicKey?.toBase58() ?? null],
    queryFn: publicKey ? () => fetchEntries(publicKey) : skipToken,
    refetchInterval: (q) =>
      q.state.data?.anyActive ? ACTIVE_POLL_MS : IDLE_POLL_MS,
  });
}

export type EntryStatus =
  | "taking"
  | "starting"
  | "live"
  | "settling"
  | "won"
  | "lost"
  | "refund"
  | "refunded";

export type EntryItem = {
  key: string;
  series: number;
  league: number;
  round: Round;
  tableIndex: number;
  tableAddress: PublicKey;
  players: number;
  view: View;
  me: PlayerRow;
  status: EntryStatus;
  paid: boolean;
  amount: bigint | null;
  refundWhy: string | null;
  active: boolean;
};

export function deriveItems(
  data: EntriesData,
  now: number,
  player: PublicKey,
): EntryItem[] {
  return data.raws.flatMap(({ entry, round, table }) => {
    const phase = tablePhase(round, table.table, now);
    const view = buildView(
      round,
      table,
      phase,
      now,
      player,
      round.series,
      entry.preset,
    );
    const me = view.rows.find((r) => r.you);
    if (!me) return [];

    let status: EntryStatus;
    switch (phase) {
      case "waiting":
        status = round.status === "open" ? "taking" : "starting";
        break;
      case "live":
        status = "live";
        break;
      case "ending":
        status = "settling";
        break;
      case "settled":
        status = me.winner ? "won" : "lost";
        break;
      case "refund":
        status = entry.claimed ? "refunded" : "refund";
        break;
    }

    const amount =
      status === "won" ? view.payoutEach : phase === "refund" ? view.fee : null;
    const players = table.table.players.length;
    let refundWhy: string | null = null;
    if (phase === "refund") {
      refundWhy =
        view.refundReason === "aborted"
          ? "Round didn’t start"
          : `Only ${players} player${players === 1 ? "" : "s"} at lock`;
    }
    const owed = (status === "won" || status === "refund") && !entry.claimed;

    return [
      {
        key: entry.address.toBase58(),
        series: round.series,
        league: entry.preset,
        round,
        tableIndex: table.table.index,
        tableAddress: table.table.address,
        players,
        view,
        me,
        status,
        paid: entry.claimed,
        amount,
        refundWhy,
        active:
          owed || ["taking", "starting", "live", "settling"].includes(status),
      },
    ];
  });
}

const ORDER: Record<EntryStatus, number> = {
  won: 0,
  refund: 0,
  live: 1,
  settling: 2,
  starting: 3,
  taking: 4,
  lost: 5,
  refunded: 5,
};

export function sortItems(
  items: EntryItem[],
  tab: "active" | "past",
): EntryItem[] {
  return [...items].sort((a, b) =>
    tab === "active"
      ? ORDER[a.status] - ORDER[b.status] || a.round.endTs - b.round.endTs
      : b.round.endTs - a.round.endTs,
  );
}
