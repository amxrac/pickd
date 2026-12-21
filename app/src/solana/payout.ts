import { BN } from "@anchor-lang/core";
import { useAnchorWallet } from "@solana/wallet-adapter-react";
import { Transaction, type PublicKey } from "@solana/web3.js";
import { useState } from "react";
import { baseConnection } from "./connections";
import { classifyTxError } from "./errors";
import { baseProgram } from "./programs";
import { sendSigned } from "./send";

export type PayoutKind = "claim" | "refund";

export type PayoutTarget = {
  key: string;
  kind: PayoutKind;
  series: number;
  roundId: bigint;
  league: number;
  table: PublicKey;
  usdcMint: PublicKey;
  tokenProgram: PublicKey;
};

export type PayoutResult =
  { status: "paid"; signature: string } | { status: "already" };

const PICKD_IX = 0;

export function usePayout() {
  const wallet = useAnchorWallet();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (t: PayoutTarget): Promise<PayoutResult> => {
    if (!wallet) throw new Error("Wallet not connected");
    const player = wallet.publicKey;
    setBusy(t.key);
    try {
      const ix = await baseProgram.methods[t.kind](
        t.series,
        new BN(t.roundId.toString()),
        t.league,
      )
        .accounts({
          payer: player,
          player,
          tableAccount: t.table,
          usdcMint: t.usdcMint,
          tokenProgram: t.tokenProgram,
        })
        .instruction();
      const lifetime = await baseConnection.getLatestBlockhash();
      const signed = await wallet.signTransaction(
        new Transaction({ feePayer: player, ...lifetime }).add(ix),
      );
      return { status: "paid", signature: await sendSigned(signed, lifetime) };
    } catch (err) {
      const failure = classifyTxError(err, PICKD_IX);
      if (failure.kind === "program" && failure.name === "AlreadyClaimed")
        return { status: "already" };
      throw err;
    } finally {
      setBusy(null);
    }
  };

  return { busy, run };
}
