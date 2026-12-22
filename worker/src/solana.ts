import {
	AccountRole,
	appendTransactionMessageInstructions,
	createKeyPairSignerFromBytes,
	createSolanaRpc,
	createTransactionMessage,
	getBase64EncodedWireTransaction,
	getProgramDerivedAddress,
	getU64Encoder,
	pipe,
	setTransactionMessageFeePayerSigner,
	setTransactionMessageLifetimeUsingBlockhash,
	signTransactionMessageWithSigners,
	type Address,
	type Instruction,
	type KeyPairSigner,
	type Signature,
} from '@solana/kit';
import {
	fetchMaybePickdConfig,
	fetchMaybeRoundAccount,
	type PickdConfig,
	type RoundAccount,
} from '../../shared/clients/js/src/generated/accounts';
import { findEntryAccountPda, findProgramIdentityPda, findTableAccountPda } from '../../shared/clients/js/src/generated/pdas';
import { PICKD_PROGRAM_ADDRESS } from '../../shared/clients/js/src/generated/programs';

export const PROGRAM_ID: Address = PICKD_PROGRAM_ADDRESS;
export const SERIES_SPRINT = 0;
export const SERIES_HOURLY = 1;
export const SERIES_DAILY = 2;
export const SERIES_COUNT = 3;
export const SERIES_NAMES = ['sprint', 'hourly', 'daily'] as const;

export const DELEGATION_PROGRAM = 'DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh' as Address;
export const ER_VRF_QUEUE = '5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc' as Address;

export type Rpc = ReturnType<typeof createSolanaRpc>;
export type BlockhashLifetime = Parameters<typeof setTransactionMessageLifetimeUsingBlockhash>[0];

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function baseRpc(env: Env): Rpc {
	return createSolanaRpc(env.HELIUS_RPC_URL);
}

export function erRpc(env: Env): Rpc {
	return createSolanaRpc(env.ER_RPC_URL);
}

export async function getLifetime(rpc: Rpc): Promise<BlockhashLifetime> {
	const { value } = await rpc.getLatestBlockhash().send();
	return value;
}

const MAX_CACHE = 500;

function memo<T>(map: Map<string, T>, key: string, make: () => T): T {
	let v = map.get(key);
	if (v === undefined) {
		if (map.size >= MAX_CACHE) map.clear();
		v = make();
		map.set(key, v);
	}
	return v;
}

let keeperCache: Promise<KeyPairSigner> | undefined;
let pickdPdaCache: Promise<Address> | undefined;
let programIdentityCache: Promise<Address> | undefined;
const roundPdaCache = new Map<string, Promise<Address>>();
const tablePdaCache = new Map<string, Promise<Address>>();
const entryPdaCache = new Map<string, Promise<Address>>();

export function keeperSigner(env: Env): Promise<KeyPairSigner> {
	keeperCache ??= createKeyPairSignerFromBytes(new Uint8Array(JSON.parse(env.KEEPER_SECRET_KEY))).catch((err) => {
		keeperCache = undefined;
		throw err;
	});
	return keeperCache;
}

export function pickdPda(): Promise<Address> {
	pickdPdaCache ??= getProgramDerivedAddress({ programAddress: PROGRAM_ID, seeds: ['pickd'] }).then(([pda]) => pda);
	return pickdPdaCache;
}

export function programIdentityPda(): Promise<Address> {
	programIdentityCache ??= findProgramIdentityPda().then(([addr]) => addr);
	return programIdentityCache;
}

export function roundPda(series: number, id: bigint): Promise<Address> {
	return memo(roundPdaCache, `${series}:${id}`, () =>
		getProgramDerivedAddress({
			programAddress: PROGRAM_ID,
			seeds: ['round', new Uint8Array([series]), getU64Encoder().encode(id)],
		}).then(([addr]) => addr),
	);
}

export function tablePda(round: Address, preset: number, index: number): Promise<Address> {
	return memo(tablePdaCache, `${round}:${preset}:${index}`, () =>
		findTableAccountPda({ roundAccount: round, preset, tableIndex: index }).then(([a]) => a),
	);
}

export function entryPda(round: Address, preset: number, player: Address): Promise<Address> {
	return memo(entryPdaCache, `${round}:${preset}:${player}`, () =>
		findEntryAccountPda({ roundAccount: round, preset, player }).then(([a]) => a),
	);
}

export async function fetchPickd(rpc: Rpc, addr: Address): Promise<PickdConfig | null> {
	const acc = await fetchMaybePickdConfig(rpc, addr);
	return acc.exists ? acc.data : null;
}

export async function fetchRound(rpc: Rpc, addr: Address): Promise<{ data: RoundAccount; owner: Address } | null> {
	const acc = await fetchMaybeRoundAccount(rpc, addr);
	return acc.exists ? { data: acc.data, owner: acc.programAddress } : null;
}

export async function fetchRoundLive(base: Rpc, er: Rpc, addr: Address): Promise<{ data: RoundAccount; delegated: boolean } | null> {
	const onBase = await fetchRound(base, addr);
	if (!onBase) return null;
	if (onBase.owner !== DELEGATION_PROGRAM) return { data: onBase.data, delegated: false };

	const acc = await fetchMaybeRoundAccount(er, addr);
	return acc.exists ? { data: acc.data, delegated: true } : null;
}

export async function sendIxs(
	rpc: Rpc,
	signer: KeyPairSigner,
	ixs: Instruction[],
	lifetime: BlockhashLifetime,
	opts: { skipPreflight?: boolean } = {},
): Promise<Signature> {
	const message = pipe(
		createTransactionMessage({ version: 0 }),
		(m) => setTransactionMessageFeePayerSigner(signer, m),
		(m) => setTransactionMessageLifetimeUsingBlockhash(lifetime, m),
		(m) => appendTransactionMessageInstructions(ixs, m),
	);
	const signed = await signTransactionMessageWithSigners(message);
	return rpc
		.sendTransaction(getBase64EncodedWireTransaction(signed), {
			encoding: 'base64',
			skipPreflight: opts.skipPreflight ?? false,
		})
		.send();
}

export function withRemaining<T extends Instruction>(ix: T, addrs: Address[]): Instruction {
	return {
		...ix,
		accounts: [...(ix.accounts ?? []), ...addrs.map((address) => ({ address, role: AccountRole.READONLY }))],
	};
}

const printable = (value: unknown) => JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? v.toString() : v));

export async function confirmSig(rpc: Rpc, sig: Signature, tries = 10, intervalMs = 500): Promise<string> {
	for (let i = 0; i < tries; i++) {
		const { value } = await rpc.getSignatureStatuses([sig]).send();
		const st = value[0];
		if (st?.err) return `failed: ${printable(st.err)}`;
		if (st?.confirmationStatus === 'confirmed' || st?.confirmationStatus === 'finalized') return 'confirmed';
		await sleep(intervalMs);
	}
	return 'unconfirmed (timeout)';
}
