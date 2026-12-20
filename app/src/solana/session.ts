import { BN } from "@anchor-lang/core";
import { SessionTokenManager } from "@magicblock-labs/gum-sdk";
import type { AnchorWallet } from "@solana/wallet-adapter-react";
import {
  Keypair,
  PublicKey,
  type TransactionInstruction,
} from "@solana/web3.js";
import { SESSION_TOP_UP_LAMPORTS } from "../constants";
import { baseConnection } from "./connections";
import { baseProgram } from "./programs";

const SESSION_PROGRAM_ID = new PublicKey(
  "KeyspM2ssCJbqUhQ4k7sveSiY4WjnYsrXkC8oDbwde5",
);

export function sessionTokenPda(
  sessionSigner: PublicKey,
  authority: PublicKey,
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [
      Buffer.from("session_token_v2"),
      baseProgram.programId.toBuffer(),
      sessionSigner.toBuffer(),
      authority.toBuffer(),
    ],
    SESSION_PROGRAM_ID,
  )[0];
}

export async function createSessionIx(
  wallet: AnchorWallet,
  sessionSigner: PublicKey,
  validUntil: number,
): Promise<TransactionInstruction> {
  const { program } = new SessionTokenManager(wallet, baseConnection);
  return program.methods
    .createSessionV2(true, new BN(validUntil), new BN(SESSION_TOP_UP_LAMPORTS))
    .accounts({
      sessionSigner,
      feePayer: wallet.publicKey,
      authority: wallet.publicKey,
      targetProgram: baseProgram.programId,
    })
    .instruction();
}

type Stored = { secretKey: number[]; validUntil: number };

const PREFIX = "pickd:session:";
const storageKey = (wallet: PublicKey, round: PublicKey) =>
  `${PREFIX}${wallet.toBase58()}:${round.toBase58()}`;

function parse(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Stored;
    if (
      !Array.isArray(v.secretKey) ||
      v.secretKey.length !== 64 ||
      typeof v.validUntil !== "number"
    )
      return null;
    return v;
  } catch {
    return null;
  }
}

const nowSecs = () => Math.floor(Date.now() / 1_000);

export function loadSession(
  wallet: PublicKey,
  round: PublicKey,
): Keypair | null {
  try {
    const stored = parse(localStorage.getItem(storageKey(wallet, round)));
    if (!stored || stored.validUntil <= nowSecs()) return null;
    return Keypair.fromSecretKey(Uint8Array.from(stored.secretKey));
  } catch {
    return null;
  }
}

export function saveSession(
  wallet: PublicKey,
  round: PublicKey,
  keypair: Keypair,
  validUntil: number,
) {
  const value: Stored = {
    secretKey: Array.from(keypair.secretKey),
    validUntil,
  };
  try {
    localStorage.setItem(storageKey(wallet, round), JSON.stringify(value));
  } catch {
    // storage blocked: edits will ask the wallet instead
  }
}

export function forgetSession(wallet: PublicKey, round: PublicKey) {
  try {
    localStorage.removeItem(storageKey(wallet, round));
  } catch {
    // storage blocked: nothing stored
  }
}

export function pruneSessions() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFIX)) continue;
      const stored = parse(localStorage.getItem(key));
      if (!stored || stored.validUntil <= nowSecs())
        localStorage.removeItem(key);
    }
  } catch {
    // storage blocked: nothing stored
  }
}
