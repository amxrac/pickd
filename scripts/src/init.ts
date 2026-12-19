import * as anchor from "@anchor-lang/core";
import { Program } from "@anchor-lang/core";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import type { Pickd } from "../../shared/idl/pickd";
import idl from "../../shared/idl/pickd.json";
import "dotenv/config";

const PICKD_SEED = Buffer.from("pickd");
const DEVNET_USDC_MINT = new PublicKey(
  "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
);

const BPF_LOADER_UPGRADEABLE_ID = new PublicKey(
  "BPFLoaderUpgradeab1e11111111111111111111111",
);

async function main() {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = new Program<Pickd>(idl as Pickd, provider);
  const authority = provider.wallet.publicKey;
  const keeperKey = process.env.KEEPER_KEY;
  if (!keeperKey) throw new Error("KEEPER_KEY (keeper public key) is not set");
  const keeper = new PublicKey(keeperKey);

  const [pickdAccount] = PublicKey.findProgramAddressSync(
    [PICKD_SEED],
    program.programId,
  );

  const existing = await provider.connection.getAccountInfo(pickdAccount);
  if (existing) {
    console.log(`PickdAccount already exists: ${pickdAccount.toBase58()}`);
    return;
  }

  const mintInfo = await provider.connection.getAccountInfo(DEVNET_USDC_MINT);
  if (!mintInfo) throw new Error("USDC mint not found on this cluster");
  const tokenProgram = mintInfo.owner;

  const [programData] = PublicKey.findProgramAddressSync(
    [program.programId.toBuffer()],
    BPF_LOADER_UPGRADEABLE_ID,
  );

  const sig = await program.methods
    .initPickd(keeper)
    .accountsPartial({
      authority,
      pickdAccount,
      usdcMint: DEVNET_USDC_MINT,
      program: program.programId,
      programData,
      tokenProgram,
      systemProgram: SystemProgram.programId,
    })
    .rpc({ commitment: "confirmed" });

  console.log("init_pickd tx:", sig);
  console.log("pickdAccount:", pickdAccount.toBase58());
  console.log("programData: ", programData.toBase58());
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
