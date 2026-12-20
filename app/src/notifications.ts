import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { useSyncExternalStore } from "react";
import { config } from "./config";

export type NotificationEvent = {
  id: number;
  type: "results" | "paid" | "refunded";
  series: number;
  round_id: number;
  table_addr: string;
  amount: string | null;
  sig: string;
  created_at: number;
};

const POLL_MS = 20_000;

async function fetchNotifications(
  wallet: string,
  sinceId: number,
): Promise<NotificationEvent[]> {
  const url = `${config.workerUrl}/notifications?wallet=${wallet}&since_id=${sinceId}`;
  const res = await fetch(url);
  if (!res.ok)
    throw new Error(`GET /notifications ${res.status}: ${await res.text()}`);
  const body = (await res.json()) as { events: NotificationEvent[] };
  return body.events;
}

const seenKey = (wallet: string) => `pickd:notifications-seen:${wallet}`;

function subscribeSeen(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readSeen(wallet: string): number {
  const n = Number(localStorage.getItem(seenKey(wallet)));
  return Number.isSafeInteger(n) && n >= 0 ? n : 0;
}

export function useNotifications() {
  const wallet = useWallet().publicKey?.toBase58() ?? null;
  const queryClient = useQueryClient();
  const queryKey = ["notifications", wallet];

  const { data: events } = useQuery({
    queryKey,
    refetchInterval: POLL_MS,
    queryFn: wallet
      ? async () => {
          const known =
            queryClient.getQueryData<NotificationEvent[]>(queryKey) ?? [];
          const newestId = known[0]?.id ?? 0;
          const fresh = await fetchNotifications(wallet, newestId);
          return [...fresh, ...known].sort((a, b) => b.id - a.id);
        }
      : skipToken,
  });

  const lastSeen = useSyncExternalStore(subscribeSeen, () =>
    wallet ? readSeen(wallet) : 0,
  );

  const unread = events?.filter((e) => e.id > lastSeen).length;

  return { events, unread };
}

export function notificationsLabel(unread: number | undefined): string {
  return unread ? `Notifications, ${unread} unread` : "Notifications";
}
