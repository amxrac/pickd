import * as anchor from "@anchor-lang/core";
import { Program } from "@anchor-lang/core";
import { Connection, PublicKey } from "@solana/web3.js";
import type { Pickd } from "../../shared/idl/pickd";
import idl from "../../shared/idl/pickd.json";
import appsJson from "../../shared/apps.json";
import "dotenv/config";

const PICKD_SEED = Buffer.from("pickd");
const MIN_APPS = 3;
const MAX_APPS = 25;
const PRICE_ORACLE_PROGRAM_ID = new PublicKey(
  "PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd",
);

const ARGS_BYTE_BUDGET = 900;
const APP_BYTES = 64;
const MINT_BYTES = 32;
const PRICE_OFFSET = 73;
const PUBLISH_TIME_OFFSET = 73 + 8 + 8 + 4;
const MAX_FEED_AGE_SECONDS = 60;

type AppEntry = {
  pyth_lazer_id: number;
  name: string;
  symbol: string;
  description: string;
  asset_type: string;
  exponent: number;
  cmc_id: number;
  interval: null;
  min_publishers: number;
  min_channel: string;
  state: string;
  mint: string;
};

type App = { mint: PublicKey; feed: PublicKey };
type Batch = { add: App[]; remove: PublicKey[] };

function deriveFeedAddress(pythLazerId: number): PublicKey {
  const [addr] = PublicKey.findProgramAddressSync(
    [
      Buffer.from("price_feed"),
      Buffer.from("pyth-lazer"),
      Buffer.from(String(pythLazerId), "utf8"),
    ],
    PRICE_ORACLE_PROGRAM_ID,
  );

  return addr;
}

function loadDesired(): { name: string; app: App }[] {
  const raw: AppEntry[] = appsJson;

  if (raw.length < MIN_APPS || raw.length > MAX_APPS) {
    throw new Error(
      `apps.json must have ${MIN_APPS}-${MAX_APPS} apps, has ${raw.length}`,
    );
  }

  const desired = raw.map((e) => ({
    name: e.name,
    app: {
      mint: new PublicKey(e.mint),
      feed: deriveFeedAddress(e.pyth_lazer_id),
    },
  }));

  const mints = new Set(desired.map((d) => d.app.mint.toBase58()));
  const feeds = new Set(desired.map((d) => d.app.feed.toBase58()));
  if (mints.size !== desired.length)
    throw new Error("Duplicate mint in apps.json");
  if (feeds.size !== desired.length)
    throw new Error("Duplicate lazerId in apps.json");

  return desired;
}

async function checkFeeds(
  er: Connection,
  desired: { name: string; app: App }[],
) {
  const infos = await er.getMultipleAccountsInfo(
    desired.map((d) => d.app.feed),
  );
  const now = Math.floor(Date.now() / 1000);

  infos.forEach((info, i) => {
    const { name, app } = desired[i];
    if (!info)
      throw new Error(
        `Feed for ${name} not found on ER: ${app.feed.toBase58()}`,
      );
    if (!info.owner.equals(PRICE_ORACLE_PROGRAM_ID)) {
      throw new Error(
        `Feed for ${name} has owner ${info.owner.toBase58()}, expected ${PRICE_ORACLE_PROGRAM_ID.toBase58()}`,
      );
    }
    const price = info.data.readBigInt64LE(PRICE_OFFSET);
    const publishTime = Number(info.data.readBigInt64LE(PUBLISH_TIME_OFFSET));
    const age = now - publishTime;
    if (price <= 0n) console.warn(`WARN ${name}: price is ${price}`);
    if (age > MAX_FEED_AGE_SECONDS)
      console.warn(`WARN ${name}: last update ${age}s ago`);
  });
}

function packBatches(add: App[], remove: PublicKey[]): Batch[] {
  const batches: Batch[] = [];
  let cur: Batch = { add: [], remove: [] };
  let used = 0;

  const push = (bytes: number, put: () => void) => {
    if (used + bytes > ARGS_BYTE_BUDGET) {
      batches.push(cur);
      cur = { add: [], remove: [] };
      used = 0;
    }
    put();
    used += bytes;
  };

  remove.forEach((m) => push(MINT_BYTES, () => cur.remove.push(m)));
  add.forEach((a) => push(APP_BYTES, () => cur.add.push(a)));
  batches.push(cur);
  return batches;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = new Program<Pickd>(idl as Pickd, provider);
  const er = new Connection(
    process.env.ER_RPC_URL ?? "https://devnet-eu.magicblock.app",
    "confirmed",
  );

  const [pickdAccount] = PublicKey.findProgramAddressSync(
    [PICKD_SEED],
    program.programId,
  );

  const desired = loadDesired();
  await checkFeeds(er, desired);

  const config = await program.account.pickdAccount.fetch(pickdAccount);
  const onchain: App[] = config.apps;
  const key = (a: App) => `${a.mint.toBase58()}:${a.feed.toBase58()}`;
  const desiredKeys = new Set(desired.map((d) => key(d.app)));
  const onchainKeys = new Set(onchain.map(key));

  const remove = onchain
    .filter((a) => !desiredKeys.has(key(a)))
    .map((a) => a.mint);
  const add = desired
    .filter((d) => !onchainKeys.has(key(d.app)))
    .map((d) => d.app);

  console.log(`on-chain: ${onchain.length}, desired: ${desired.length}`);
  console.log(
    `remove: ${remove.length}, add: ${add.length}, editing: ${config.editing}`,
  );

  if (remove.length === 0 && add.length === 0 && !config.editing) {
    console.log("Already in sync.");
    return;
  }

  const batches = packBatches(add, remove);
  if (dryRun) {
    batches.forEach((b, i) =>
      console.log(`batch ${i}: remove ${b.remove.length}, add ${b.add.length}`),
    );
    return;
  }

  for (let i = 0; i < batches.length; i++) {
    const done = i === batches.length - 1;
    const { add, remove } = batches[i];
    const sig = await program.methods
      .updateApps(add, remove, done)
      .accountsPartial({ authority: provider.wallet.publicKey, pickdAccount })
      .rpc({ commitment: "confirmed" });
    console.log(`batch ${i} (done=${done}): ${sig}`);
  }

  const after = await program.account.pickdAccount.fetch(pickdAccount);
  const names = new Map(desired.map((d) => [d.app.mint.toBase58(), d.name]));
  after.apps.forEach((a: App, i: number) =>
    console.log(
      `${i}: ${names.get(a.mint.toBase58()) ?? "?"} ${a.mint.toBase58()}`,
    ),
  );
  console.log(`editing: ${after.editing}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
