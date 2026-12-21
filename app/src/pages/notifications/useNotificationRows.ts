import { useWallet } from "@solana/wallet-adapter-react";
import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  describeEvent,
  loadTables,
  type EventDisplay,
} from "../../notificationRows";
import { markSeen, useNotifications } from "../../notifications";

export type Row = EventDisplay & {
  id: number;
  createdAt: number;
  isNew: boolean;
};
export type Group = { label: string; rows: Row[] };

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

function dayLabel(unixSecs: number, now: Date): string {
  const d = new Date(unixSecs * 1_000);
  if (dayKey(d) === dayKey(now)) return "Today";
  const yesterday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  );
  if (dayKey(d) === dayKey(yesterday)) return "Yesterday";
  return d.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function useNotificationRows() {
  const { publicKey } = useWallet();
  const { events, lastSeen, wallet, isPending, error, refetch } =
    useNotifications();

  const [visit, setVisit] = useState<{
    wallet: string;
    newAfter: number;
  } | null>(null);
  if (wallet && events && visit?.wallet !== wallet)
    setVisit({ wallet, newAfter: lastSeen });

  const newestId = events?.[0]?.id ?? 0;
  useEffect(() => {
    if (wallet && newestId > lastSeen) markSeen(wallet, newestId);
  }, [wallet, newestId, lastSeen]);

  const addresses = [...new Set(events?.map((e) => e.table_addr))];
  const tables = useQuery({
    queryKey: ["notification-tables", addresses.join(",")],
    queryFn: addresses.length ? () => loadTables(addresses) : skipToken,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    if (tables.error) console.error(tables.error);
  }, [tables.error]);

  const newAfter = visit?.wallet === wallet ? visit.newAfter : lastSeen;
  const now = new Date();
  const groups: Group[] = [];
  if (events && publicKey) {
    for (const e of events) {
      const row: Row = {
        ...describeEvent(e, tables.data?.get(e.table_addr), publicKey),
        id: e.id,
        createdAt: e.created_at,
        isNew: e.id > newAfter,
      };
      const label = dayLabel(e.created_at, now);
      const last = groups.at(-1);
      if (last?.label === label) last.rows.push(row);
      else groups.push({ label, rows: [row] });
    }
  }

  return {
    connected: publicKey !== null,
    groups,
    newCount: events?.filter((e) => e.id > newAfter).length ?? 0,
    loading: isPending,
    failed: error !== null && !events,
    refreshFailed: error !== null && events !== undefined,
    retry: () => refetch(),
    markAllRead: () => {
      if (wallet) setVisit({ wallet, newAfter: newestId });
    },
  };
}
