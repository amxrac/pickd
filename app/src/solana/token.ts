import { PublicKey, type AccountInfo } from "@solana/web3.js";

const ASSOCIATED_TOKEN_PROGRAM_ID = new PublicKey(
  "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
);

export function associatedTokenAddress(
  owner: PublicKey,
  mint: PublicKey,
  tokenProgram: PublicKey,
): PublicKey {
  return PublicKey.findProgramAddressSync(
    [owner.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()],
    ASSOCIATED_TOKEN_PROGRAM_ID,
  )[0];
}

const AMOUNT_OFFSET = 64;

export function tokenBalance(account: AccountInfo<Buffer> | null): bigint {
  return account ? account.data.readBigUInt64LE(AMOUNT_OFFSET) : 0n;
}
