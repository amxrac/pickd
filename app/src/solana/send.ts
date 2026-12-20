import type { Transaction } from "@solana/web3.js";
import { baseConnection } from "./connections";
import { TxFailedError } from "./errors";

export async function sendSigned(
  tx: Transaction,
  lifetime: { blockhash: string; lastValidBlockHeight: number },
  onSent?: (signature: string) => void,
): Promise<string> {
  const signature = await baseConnection.sendRawTransaction(tx.serialize());
  onSent?.(signature);
  const { value } = await baseConnection.confirmTransaction(
    { signature, ...lifetime },
    "confirmed",
  );
  if (value.err) throw new TxFailedError(signature, value.err);
  return signature;
}
