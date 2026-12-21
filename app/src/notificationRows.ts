import { PublicKey } from "@solana/web3.js";
import type { ToastAlert } from "./components/toast-context";
import { LEAGUES, MIN_PLAYERS, SERIES } from "./constants";
import { formatUsdc } from "./format";
import type { NotificationEvent } from "./notifications";
import { decodeTable, type Table } from "./solana/accounts";
import { baseConnection } from "./solana/connections";

const tableCache = new Map<string, Table | null>();

export async function loadTables(
  addresses: string[],
): Promise<Map<string, Table | null>> {
  const missing = [...new Set(addresses)].filter((a) => !tableCache.has(a));
  for (let i = 0; i < missing.length; i += 100) {
    const batch = missing.slice(i, i + 100);
    const infos = await baseConnection.getMultipleAccountsInfo(
      batch.map((a) => new PublicKey(a)),
    );
    infos.forEach((info, j) => {
      tableCache.set(
        batch[j],
        info ? decodeTable(new PublicKey(batch[j]), info.data) : null,
      );
    });
  }
  return new Map(addresses.map((a) => [a, tableCache.get(a) ?? null]));
}

export type EventDisplay = Omit<ToastAlert, "onOpen">;

const PLACES = ["1st", "2nd", "3rd", "4th", "5th"];

function placeOf(table: Table, seat: number): number {
  const mine = table.scores[seat];
  return 1 + table.players.filter((_, i) => table.scores[i] > mine).length;
}

function where(e: NotificationEvent, table: Table | null): string {
  const round = `${SERIES[e.series].name} #${e.round_id}`;
  if (!table) return round;
  const league = LEAGUES[table.league].name;
  return `${table.index > 0 ? `${league} table ${table.index + 1}` : league} · ${round}`;
}

export function describeEvent(
  e: NotificationEvent,
  table: Table | null | undefined,
  player: PublicKey,
): EventDisplay {
  const t = table ?? null;
  const amount =
    e.amount === null ? null : `${formatUsdc(BigInt(e.amount))} tUSDC`;
  const seat = t ? t.players.findIndex((p) => p.equals(player)) : -1;
  const href = t
    ? `/table?series=${SERIES[e.series].key}&round=${e.round_id}&league=${LEAGUES[t.league].key}&index=${t.index}&from=notifications`
    : "/entries?tab=past";

  if (e.type === "paid") {
    const shared = t !== null && t.winnerCount > 1;
    return {
      title: amount ? `Paid · ${amount}` : "Paid",
      detail: `${shared ? "Shared win at" : "You won"} ${where(e, t)}`,
      icon: "check",
      tone: "up",
      href,
    };
  }

  if (e.type === "refunded") {
    let why = "Refunded";
    if (t)
      why =
        t.players.length < MIN_PLAYERS
          ? `Only ${t.players.length} player${t.players.length === 1 ? "" : "s"} at lock`
          : "Round didn’t start";
    return {
      title: amount ? `Refunded · ${amount}` : "Refunded",
      detail: t ? `${why} · ${where(e, t)}` : where(e, t),
      icon: "refresh",
      tone: "accent",
      href,
    };
  }

  const placed =
    t && t.settled && seat >= 0
      ? `: you placed ${PLACES[placeOf(t, seat) - 1]} of ${t.players.length}`
      : "";
  return {
    title: `Results are in${placed}`,
    detail: where(e, t),
    icon: "trophy",
    tone: "gold",
    href,
  };
}
