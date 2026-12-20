import { BN } from "@anchor-lang/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAnchorWallet } from "@solana/wallet-adapter-react";
import { Keypair, PublicKey, Transaction } from "@solana/web3.js";
import { useState } from "react";
import { LEAGUES, PICKS_PER_ENTRY, SERIES } from "../../constants";
import {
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
import { baseConnection } from "../../solana/connections";
import { classifyTxError } from "../../solana/errors";
import { baseProgram } from "../../solana/programs";
import { sendSigned } from "../../solana/send";
import {
  createSessionIx,
  forgetSession,
  loadSession,
  saveSession,
  sessionTokenPda,
} from "../../solana/session";
import { associatedTokenAddress, tokenBalance } from "../../solana/token";

const POLL_MS = 10_000;
const MAX_SEAT_TRIES = 3;

export type JoinParams = { series: number; roundId: bigint; league: number };

export function parseJoinParams(params: URLSearchParams): JoinParams | null {
  const series = SERIES.findIndex((s) => s.key === params.get("series"));
  const league = LEAGUES.findIndex((l) => l.key === params.get("league"));
  const round = params.get("round") ?? "";
  if (series < 0 || league < 0 || !/^\d{1,20}$/.test(round)) return null;
  return { series, roundId: BigInt(round), league };
}

export type MyEntry = { entry: Entry; table: Table; seat: number };

export type JoinData = {
  round: Round;
  isCurrent: boolean;
  lastPicked: Map<string, number> | null;
  tables: (Table | null)[];
  mine: (MyEntry | null)[];
  usdcMint: PublicKey;
  tokenProgram: PublicKey;
  balance: bigint | null;
};

export class RoundNotFoundError extends Error {}

async function fetchJoin(
  { series, roundId }: JoinParams,
  player: PublicKey | null,
): Promise<JoinData> {
  const configInfo = await baseConnection.getAccountInfo(pickdPda);
  if (!configInfo) throw new Error("Pickd config account not found on devnet");
  const config = decodeConfig(configInfo.data);
  const s = config.series[series];

  const roundAddress = roundPda(series, roundId);
  const [roundInfo, mintInfo] = await baseConnection.getMultipleAccountsInfo([
    roundAddress,
    config.usdcMint,
  ]);
  if (!roundInfo)
    throw new RoundNotFoundError(
      `Round ${roundId} of series ${series} not found`,
    );
  if (!mintInfo) throw new Error("tUSDC mint not found on devnet");
  const round = decodeRound(roundAddress, roundInfo.data);
  const tokenProgram = mintInfo.owner;

  const tableKeys = LEAGUES.map((_, league) =>
    tablePda(round.address, league, round.openTable[league]),
  );
  const entryKeys = player
    ? LEAGUES.map((_, league) => entryPda(round.address, league, player))
    : [];
  const ata = player
    ? associatedTokenAddress(player, config.usdcMint, tokenProgram)
    : null;
  const infos = await baseConnection.getMultipleAccountsInfo([
    ...tableKeys,
    ...entryKeys,
    ...(ata ? [ata] : []),
  ]);

  const tables = tableKeys.map((k, i) =>
    infos[i] ? decodeTable(k, infos[i].data) : null,
  );
  const entries = entryKeys.map((k, i) => {
    const info = infos[tableKeys.length + i];
    return info ? decodeEntry(k, info.data) : null;
  });

  const known = new Map(
    tables.flatMap((t) => (t ? [[t.address.toBase58(), t] as const] : [])),
  );
  const missing = entries.flatMap((e) =>
    e && !known.has(e.table.toBase58()) ? [e.table] : [],
  );
  if (missing.length) {
    const more = await baseConnection.getMultipleAccountsInfo(missing);
    missing.forEach((k, i) => {
      if (more[i]) known.set(k.toBase58(), decodeTable(k, more[i].data));
    });
  }
  const mine = entries.map((entry) => {
    const table = entry && known.get(entry.table.toBase58());
    if (!entry || !table || !player) return null;
    return {
      entry,
      table,
      seat: table.players.findIndex((p) => p.equals(player)),
    };
  });

  const total = s.lastCounts.reduce((sum, c) => sum + c.count, 0);
  const lastEntries = total / PICKS_PER_ENTRY;
  const lastPicked = total
    ? new Map(
        s.lastCounts.map((c) => [c.mint.toBase58(), c.count / lastEntries]),
      )
    : null;

  return {
    round,
    isCurrent: s.nextRoundId - 1n === roundId && roundId > s.lastLockedRoundId,
    lastPicked,
    tables,
    mine,
    usdcMint: config.usdcMint,
    tokenProgram,
    balance: ata ? tokenBalance(infos[infos.length - 1]) : null,
  };
}

export function useJoinData(params: JoinParams, paused: boolean) {
  const wallet = useAnchorWallet();
  const player = wallet?.publicKey ?? null;
  return useQuery({
    queryKey: [
      "join",
      params.series,
      params.roundId.toString(),
      player?.toBase58() ?? null,
    ],
    queryFn: () => fetchJoin(params, player),
    refetchInterval: paused ? false : POLL_MS,
  });
}

export type Reseat = { from: number; to: number };
export type TxState =
  | { kind: "idle" }
  | { kind: "signing"; reseat: Reseat | null }
  | { kind: "confirming"; signature: string | null; reseat: Reseat | null };

export function useJoinActions({ series, roundId, league }: JoinParams) {
  const wallet = useAnchorWallet();
  const queryClient = useQueryClient();
  const [tx, setTx] = useState<TxState>({ kind: "idle" });

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["join"] }),
      queryClient.invalidateQueries({ queryKey: ["lobby"] }),
    ]);

  const join = async (data: JoinData, picks: number[], name: string) => {
    if (!wallet) throw new Error("Wallet not connected");
    const player = wallet.publicKey;
    const session = Keypair.generate();
    const playerToken = associatedTokenAddress(
      player,
      data.usdcMint,
      data.tokenProgram,
    );
    let filled: number | null = null;

    try {
      for (let attempt = 1; ; attempt++) {
        const info = await baseConnection.getAccountInfo(data.round.address);
        if (!info) throw new Error("Round account disappeared");
        const round = decodeRound(data.round.address, info.data);
        const tableIndex = round.openTable[league];
        const reseat =
          filled === null ? null : { from: filled, to: tableIndex };

        const ixs = [
          await createSessionIx(wallet, session.publicKey, round.lockTs),
          await baseProgram.methods
            .joinTable(
              series,
              new BN(roundId.toString()),
              league,
              tableIndex,
              picks,
              name,
            )
            .accounts({
              player,
              usdcMint: data.usdcMint,
              playerToken,
              tokenProgram: data.tokenProgram,
            })
            .instruction(),
        ];
        const lifetime = await baseConnection.getLatestBlockhash();
        const unsigned = new Transaction({ feePayer: player, ...lifetime }).add(
          ...ixs,
        );

        setTx({ kind: "signing", reseat });
        const signed = await wallet.signTransaction(unsigned);
        signed.partialSign(session);
        setTx({ kind: "confirming", signature: null, reseat });

        try {
          const signature = await sendSigned(signed, lifetime, (sig) =>
            setTx({ kind: "confirming", signature: sig, reseat }),
          );
          saveSession(player, round.address, session, round.lockTs);
          return { signature, tableIndex };
        } catch (err) {
          const failure = classifyTxError(err, 1);
          const seatTaken =
            failure.kind === "program" &&
            (failure.name === "StaleTable" || failure.name === "TableFull");
          if (!seatTaken || attempt === MAX_SEAT_TRIES) throw err;
          filled = tableIndex;
        }
      }
    } finally {
      setTx({ kind: "idle" });
      await refresh();
    }
  };

  const save = async (data: JoinData, picks: number[]) => {
    if (!wallet) throw new Error("Wallet not connected");
    const player = wallet.publicKey;
    const session = loadSession(player, data.round.address);
    const lifetime = await baseConnection.getLatestBlockhash();
    const builder = baseProgram.methods.updatePicks(
      series,
      new BN(roundId.toString()),
      league,
      picks,
    );

    try {
      if (session) {
        const ix = await builder
          .accounts({
            player: session.publicKey,
            playerWallet: player,
            sessionToken: sessionTokenPda(session.publicKey, player),
          })
          .instruction();
        const signed = new Transaction({
          feePayer: session.publicKey,
          ...lifetime,
        }).add(ix);
        signed.sign(session);
        setTx({ kind: "confirming", signature: null, reseat: null });
        try {
          return {
            signature: await sendSigned(signed, lifetime),
            usedSession: true,
          };
        } catch (err) {
          // expired, revoked or out of SOL: the next save falls back to the wallet
          forgetSession(player, data.round.address);
          throw err;
        }
      }

      const ix = await builder
        .accounts({ player, playerWallet: player, sessionToken: null })
        .instruction();
      setTx({ kind: "signing", reseat: null });
      const signed = await wallet.signTransaction(
        new Transaction({ feePayer: player, ...lifetime }).add(ix),
      );
      setTx({ kind: "confirming", signature: null, reseat: null });
      return {
        signature: await sendSigned(signed, lifetime),
        usedSession: false,
      };
    } finally {
      setTx({ kind: "idle" });
      await refresh();
    }
  };

  return {
    tx,
    join,
    save,
    hasSession: (round: PublicKey) =>
      wallet ? loadSession(wallet.publicKey, round) !== null : false,
  };
}
