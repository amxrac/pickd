import { BN } from "@anchor-lang/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey, Transaction } from "@solana/web3.js";
import { useState } from "react";
import { LEAGUES, SERIES } from "../../constants";
import {
  DELEGATION_PROGRAM_ID,
  decodeConfig,
  decodeEntry,
  decodeRound,
  decodeTable,
  entryPda,
  pickdPda,
  roundPda,
  tablePda,
  type Entry,
  type Round,
  type Table,
} from "../../solana/accounts";
import { baseConnection, erConnection } from "../../solana/connections";
import { baseProgram } from "../../solana/programs";
import { sendSigned } from "../../solana/send";

const POLL_MS = 10_000;

export type LobbySeries = {
  nextRoundId: bigint;
  open: Round | null;
  live: Round | null;
  tables: (Table | null)[];
  myOpenEntries: (Entry | null)[];
  myLiveTables: { league: number; tableIndex: number }[];
};

export type Lobby = {
  canOpenRounds: boolean;
  series: LobbySeries[];
};

export class NotInitialisedError extends Error {}

async function fetchRounds(addresses: PublicKey[]): Promise<(Round | null)[]> {
  const base = await baseConnection.getMultipleAccountsInfo(addresses);
  const delegated = addresses.filter((_, i) =>
    base[i]?.owner.equals(DELEGATION_PROGRAM_ID),
  );
  const er = delegated.length
    ? await erConnection.getMultipleAccountsInfo(delegated)
    : [];
  const erByAddress = new Map(delegated.map((a, i) => [a.toBase58(), er[i]]));

  return addresses.map((address, i) => {
    const info = erByAddress.get(address.toBase58()) ?? base[i];
    return info ? decodeRound(address, info.data) : null;
  });
}

async function fetchLobby(player: PublicKey | null): Promise<Lobby> {
  const configInfo = await baseConnection.getAccountInfo(pickdPda);
  if (!configInfo)
    throw new NotInitialisedError("Pickd config account not found on devnet");
  const config = decodeConfig(configInfo.data);

  const ids = config.series.map((s) => ({
    open: s.nextRoundId - 1n > s.lastLockedRoundId ? s.nextRoundId - 1n : null,
    live: s.lastLockedRoundId >= 1n ? s.lastLockedRoundId : null,
  }));
  const roundKeys = ids.flatMap((r, series) =>
    [r.open, r.live].flatMap((id) =>
      id === null ? [] : [roundPda(series, id)],
    ),
  );
  const rounds = new Map(
    (await fetchRounds(roundKeys)).flatMap((r) =>
      r ? [[r.address.toBase58(), r] as const] : [],
    ),
  );
  const roundOf = (series: number, id: bigint | null) =>
    id === null ? null : (rounds.get(roundPda(series, id).toBase58()) ?? null);
  const perSeries = ids.map((r, series) => ({
    open: roundOf(series, r.open),
    live: roundOf(series, r.live),
  }));

  const keys: PublicKey[] = [];
  for (const { open, live } of perSeries) {
    if (open)
      LEAGUES.forEach((_, league) =>
        keys.push(tablePda(open.address, league, open.openTable[league])),
      );
    if (!player) continue;
    for (const round of [open, live]) {
      if (round)
        LEAGUES.forEach((_, league) =>
          keys.push(entryPda(round.address, league, player)),
        );
    }
  }
  const infos = keys.length
    ? await baseConnection.getMultipleAccountsInfo(keys)
    : [];
  const byKey = new Map(keys.map((k, i) => [k.toBase58(), infos[i]]));
  const accountAt = (key: PublicKey) => byKey.get(key.toBase58()) ?? null;

  const entriesIn = (round: Round | null) =>
    LEAGUES.map((_, league) => {
      if (!round || !player) return null;
      const address = entryPda(round.address, league, player);
      const info = accountAt(address);
      return info ? decodeEntry(address, info.data) : null;
    });

  const liveEntries = perSeries.map(({ live }) => entriesIn(live));
  const liveTableKeys = liveEntries.flat().flatMap((e) => (e ? [e.table] : []));
  const liveTableInfos = liveTableKeys.length
    ? await baseConnection.getMultipleAccountsInfo(liveTableKeys)
    : [];
  const liveTableInfo = new Map(
    liveTableKeys.map((k, i) => [k.toBase58(), liveTableInfos[i]]),
  );

  const series = perSeries.map(({ open, live }, s): LobbySeries => ({
    nextRoundId: config.series[s].nextRoundId,
    open,
    live,
    tables: LEAGUES.map((_, league) => {
      if (!open) return null;
      const address = tablePda(open.address, league, open.openTable[league]);
      const info = accountAt(address);
      return info ? decodeTable(address, info.data) : null;
    }),
    myOpenEntries: entriesIn(open),
    myLiveTables: liveEntries[s].flatMap((e, league) => {
      const info = e && liveTableInfo.get(e.table.toBase58());
      return e && info
        ? [{ league, tableIndex: decodeTable(e.table, info.data).index }]
        : [];
    }),
  }));

  return { canOpenRounds: !config.editing && config.appCount >= 3, series };
}

export function useLobby() {
  const { publicKey } = useWallet();
  return useQuery({
    queryKey: ["lobby", publicKey?.toBase58() ?? null],
    queryFn: () => fetchLobby(publicKey),
    refetchInterval: POLL_MS,
  });
}

export type Phase = "open" | "soon" | "locking" | "none";

export function openPhase(
  series: number,
  open: Round | null,
  now: number,
): Phase {
  if (!open) return "none";
  if (open.status !== "open" || now >= open.lockTs) return "locking";
  return open.lockTs - now <= SERIES[series].soonSecs ? "soon" : "open";
}

export function soonestSeries(lobby: Lobby, now: number): number {
  let best = 0;
  let bestLock = Infinity;
  lobby.series.forEach((s, i) => {
    if (s.open && s.open.lockTs > now && s.open.lockTs < bestLock) {
      best = i;
      bestLock = s.open.lockTs;
    }
  });
  return best;
}

export type StartState =
  { kind: "idle" } | { kind: "signing" } | { kind: "sending" };

export function useStartRound() {
  const { publicKey, signTransaction } = useWallet();
  const queryClient = useQueryClient();
  const [state, setState] = useState<StartState>({ kind: "idle" });

  const start = async (
    series: number,
    s: LobbySeries,
    now: number,
  ): Promise<string> => {
    if (!publicKey || !signTransaction)
      throw new Error("Wallet not connected or can't sign transactions");
    const ixs = [];
    if (s.open && s.open.status === "open" && now >= s.open.lockTs) {
      ixs.push(
        await baseProgram.methods
          .lockRound(series, new BN(s.open.id.toString()))
          .accounts({})
          .instruction(),
      );
    }
    ixs.push(
      await baseProgram.methods
        .openRound(series, new BN(s.nextRoundId.toString()))
        .accounts({ payer: publicKey })
        .instruction(),
    );

    const { blockhash, lastValidBlockHeight } =
      await baseConnection.getLatestBlockhash();
    const tx = new Transaction({
      feePayer: publicKey,
      blockhash,
      lastValidBlockHeight,
    }).add(...ixs);
    try {
      setState({ kind: "signing" });
      const signed = await signTransaction(tx);
      setState({ kind: "sending" });
      return await sendSigned(signed, { blockhash, lastValidBlockHeight });
    } finally {
      setState({ kind: "idle" });
      await queryClient.invalidateQueries({ queryKey: ["lobby"] });
    }
  };

  return { state, start };
}
