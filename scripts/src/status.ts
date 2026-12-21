import * as anchor from "@anchor-lang/core";
import { Program, AnchorProvider, BN } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import type { Pickd } from "../../shared/idl/pickd";
import idl from "../../shared/idl/pickd.json";
import "dotenv/config";

const PICKD_SEED = Buffer.from("pickd");
const ROUND_SEED = Buffer.from("round");
const TABLE_SEED = Buffer.from("table");
const SERIES_NAMES = ["sprint", "hourly", "daily"];
const LEAGUE_NAMES = ["Bronze", "Silver", "Gold"];
const USDC_DECIMALS = 6;
const DELEGATION_PROGRAM_ID = new PublicKey(
  "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh",
);

function roundPda(programId: PublicKey, series: number, id: BN): PublicKey {
  return PublicKey.findProgramAddressSync(
    [ROUND_SEED, Buffer.from([series]), id.toArrayLike(Buffer, "le", 8)],
    programId,
  )[0];
}

function tablePda(
  programId: PublicKey,
  round: PublicKey,
  preset: number,
  index: number,
): PublicKey {
  const idx = Buffer.alloc(4);
  idx.writeUInt32LE(index);
  return PublicKey.findProgramAddressSync(
    [TABLE_SEED, round.toBuffer(), Buffer.from([preset]), idx],
    programId,
  )[0];
}

const enumName = (e: object) => Object.keys(e)[0];
const usdc = (n: BN) => (Number(n.toString()) / 10 ** USDC_DECIMALS).toFixed(2);
const nameStr = (bytes: number[]) =>
  Buffer.from(bytes).toString("utf8").replace(/\0+$/, "");

function ts(t: BN): string {
  const s = t.toNumber();
  if (s === 0) return "-";
  const diff = s - Math.floor(Date.now() / 1000);
  const rel = diff >= 0 ? `in ${diff}s` : `${-diff}s ago`;
  return `${new Date(s * 1000).toISOString()} (${rel})`;
}

async function main() {
  const provider = AnchorProvider.env();
  anchor.setProvider(provider);
  const base = new Program<Pickd>(idl as Pickd, provider);

  const er = new Connection(
    process.env.ER_RPC_URL ?? "https://devnet-eu.magicblock.app",
    "confirmed",
  );
  const erProgram = new Program<Pickd>(
    idl as Pickd,
    new AnchorProvider(er, provider.wallet, {}),
  );

  const programId = base.programId;
  const [pickdPda] = PublicKey.findProgramAddressSync([PICKD_SEED], programId);

  const cfg = await base.account.pickdAccount.fetch(pickdPda);
  console.log("== Config", pickdPda.toBase58());
  console.log("authority:        ", cfg.authority.toBase58());
  console.log("pending_authority:", cfg.pendingAuthority?.toBase58() ?? "-");
  console.log("usdc_mint:        ", cfg.usdcMint.toBase58());
  console.log("editing:          ", cfg.editing);
  console.log("tokens:             ", cfg.apps.length);

  console.log("keeper:           ", cfg.keeper.toBase58());
  const keeperSol = await provider.connection.getBalance(cfg.keeper);
  console.log("keeper balance:   ", (keeperSol / 1e9).toFixed(4), "SOL");

  const mintInfo = await provider.connection.getAccountInfo(cfg.usdcMint);
  if (!mintInfo) throw new Error("USDC mint not found");
  const tokenProgram = mintInfo.owner;

  for (let s = 0; s < cfg.series.length; s++) {
    const series = cfg.series[s];
    const next: BN = series.nextRoundId;
    console.log(`\n== Series ${s} (${SERIES_NAMES[s]})`);
    console.log("next_round_id:       ", next.toString());
    console.log("last_locked_round_id:", series.lastLockedRoundId.toString());

    const ids: BN[] = [];
    for (let k = 2; k >= 1; k--) {
      const id = next.subn(k);
      if (id.gten(1)) ids.push(id);
    }
    if (ids.length === 0) console.log("(no rounds opened yet)");

    for (const id of ids) {
      await printRound(
        base,
        erProgram,
        programId,
        s,
        id,
        cfg.usdcMint,
        tokenProgram,
      );
    }
  }
}

async function printRound(
  base: Program<Pickd>,
  erProgram: Program<Pickd>,
  programId: PublicKey,
  series: number,
  id: BN,
  usdcMint: PublicKey,
  tokenProgram: PublicKey,
) {
  const pda = roundPda(programId, series, id);
  const info = await base.provider.connection.getAccountInfo(pda);
  if (!info) {
    console.log(
      `\n-- Round ${id} ${pda.toBase58()}: not found (check seed encoding)`,
    );
    return;
  }

  const delegated = info.owner.equals(DELEGATION_PROGRAM_ID);
  const round = delegated
    ? await erProgram.account.roundAccount.fetch(pda)
    : await base.account.roundAccount.fetch(pda);

  console.log(`\n-- Round ${id} ${pda.toBase58()}`);
  console.log(
    "status:    ",
    enumName(round.status),
    delegated ? "(delegated, read from ER)" : "",
  );
  console.log("lock_ts:   ", ts(round.lockTs));
  console.log("end_ts:    ", ts(round.endTs));
  console.log("started_ts:", ts(round.startedTs));
  console.log("boosted:   ", round.boosted ?? "-");
  console.log("open_table:", round.openTable.join(", "));
  console.log("playable:  ", round.playableTables.toString());
  console.log("tokens (idx cost picks start last end last_price_ts):");
  round.apps.forEach((a, i) => {
    const boost = round.boosted === i ? " *boost" : "";
    console.log(
      `  ${i} ${a.cost} ${a.picks} ${a.startPrice} ${a.lastPrice} ${a.endPrice} ${ts(a.lastPriceTs)}${boost}`,
    );
  });

  for (let p = 0; p < round.openTable.length; p++) {
    const count = round.openTable[p] + 1;
    const pdas = Array.from({ length: count }, (_, i) =>
      tablePda(programId, pda, p, i),
    );
    const tables = await base.account.tableAccount.fetchMultiple(pdas);

    for (let i = 0; i < tables.length; i++) {
      const t = tables[i];
      if (!t) continue;

      const vault = getAssociatedTokenAddressSync(
        usdcMint,
        pdas[i],
        true,
        tokenProgram,
      );
      const bal = await base.provider.connection
        .getTokenAccountBalance(vault)
        .catch(() => null);
      const vaultStr = bal ? bal.value.uiAmountString : "missing";

      const winners = t.players
        .map((_, seat) => ((t.winners >> seat) & 1 ? seat : -1))
        .filter((seat) => seat >= 0);

      console.log(
        `  [${LEAGUE_NAMES[p]} #${i}] players ${t.players.length} pot ${usdc(t.pot)} vault ${vaultStr} settled ${t.settled}` +
          (t.settled
            ? ` winners [${winners.join(",")}] (${t.winnerCount})`
            : ""),
      );
      t.players.forEach((pl, seat) => {
        const score = t.settled ? ` score ${t.scores[seat]}` : "";
        console.log(
          `     ${seat} ${nameStr(t.names[seat]) || "-"} ${pl.toBase58()}${score}`,
        );
      });
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
