import { getBase58Decoder, getBase64Encoder, type Address, type Base58EncodedBytes, type Instruction } from '@solana/kit';
import {
	getEntryAccountDecoder,
	getEntryAccountDiscriminatorBytes,
	getTableAccountDecoder,
	getTableAccountDiscriminatorBytes,
	type EntryAccount,
	type TableAccount,
} from '../../shared/clients/js/src/generated/accounts';
import {
	getAbortDelegatedRoundInstructionAsync,
	getAbortRoundInstructionAsync,
	getClaimInstructionAsync,
	getDelegateRoundInstructionAsync,
	getEndRoundInstructionAsync,
	getLockRoundInstructionAsync,
	getOpenRoundInstructionAsync,
	getRefundInstructionAsync,
	getScheduleTicksInstructionAsync,
	getSettleTableInstructionAsync,
	getStartRoundInstructionAsync,
} from '../../shared/clients/js/src/generated/instructions';
import { RoundStatus } from '../../shared/clients/js/src/generated/types';
import {
	DELEGATION_PROGRAM,
	ER_VRF_QUEUE,
	PROGRAM_ID,
	SERIES_COUNT,
	SERIES_NAMES,
	baseRpc,
	confirmSig,
	erRpc,
	fetchPickd,
	fetchRound,
	getLifetime,
	keeperSigner,
	pickdPda,
	programIdentityPda,
	roundPda,
	sendIxs,
	sleep,
	withRemaining,
	type BlockhashLifetime,
	type Rpc,
} from './solana';

const START_GRACE = [120n, 300n, 900n];
const FEES = [5_000_000n, 15_000_000n, 25_000_000n];
const MAGIC_PROGRAM = 'Magic11111111111111111111111111111111111111' as Address;
const MIN_PLAYERS = 2;
const ROUND_WINDOW = 2n;
const TICK_STALE_SECS = 30n;
const PAYOUTS_PER_TX = 3;
const MAX_SENDS = 8;
const SEND_GAP_MS = 1100;
const DELEGATION_SETTLE_MS = 3_000;
const ER_PICKUP_TRIES = 4;
const CLOCK_SKEW_WAIT_MS = 2_000;

const TABLE_DISC = getBase58Decoder().decode(getTableAccountDiscriminatorBytes()) as Base58EncodedBytes;
const ENTRY_DISC = getBase58Decoder().decode(getEntryAccountDiscriminatorBytes()) as Base58EncodedBytes;
const ROUND_FIELD_OFFSET = 8n;
const base64 = getBase64Encoder();
const tableDecoder = getTableAccountDecoder();
const entryDecoder = getEntryAccountDecoder();

async function accountsByRound<T>(
	rpc: Rpc,
	round: Address,
	disc: Base58EncodedBytes,
	decode: (bytes: Uint8Array) => T,
): Promise<{ addr: Address; data: T }[]> {
	const res = await rpc
		.getProgramAccounts(PROGRAM_ID, {
			encoding: 'base64',
			filters: [
				{ memcmp: { offset: 0n, bytes: disc, encoding: 'base58' } },
				{ memcmp: { offset: ROUND_FIELD_OFFSET, bytes: round as unknown as Base58EncodedBytes, encoding: 'base58' } },
			],
		})
		.send();
	return res.map(({ pubkey, account }) => ({
		addr: pubkey,
		data: decode(base64.encode(account.data[0]) as Uint8Array),
	}));
}

const roundTables = (rpc: Rpc, round: Address) => accountsByRound<TableAccount>(rpc, round, TABLE_DISC, (b) => tableDecoder.decode(b));
const roundEntries = (rpc: Rpc, round: Address) => accountsByRound<EntryAccount>(rpc, round, ENTRY_DISC, (b) => entryDecoder.decode(b));

export type KeeperEvent = {
	type: 'results' | 'paid' | 'refunded';
	wallet: Address;
	series: number;
	roundId: bigint;
	table: Address;
	amount?: bigint;
	sig: string;
};

export type KeeperResult = { sent: number; events: KeeperEvent[]; errors: string[] };

export async function tick(env: Env): Promise<KeeperResult> {
	const rpc = baseRpc(env);
	const er = erRpc(env);
	const keeper = await keeperSigner(env);
	const pickdAddr = await pickdPda();
	const dryRun = env.DRY_RUN === 'true';

	const result: KeeperResult = { sent: 0, events: [], errors: [] };

	const pickd = await fetchPickd(rpc, pickdAddr);
	if (!pickd) {
		console.log('keeper: config not initialised');
		return result;
	}
	const openAllowed = !pickd.editing && pickd.apps.length >= 3;
	const now = BigInt(Math.floor(Date.now() / 1000));

	const lifetimes = new Map<Rpc, Promise<BlockhashLifetime>>();
	const lifetimeFor = (target: Rpc) => {
		let l = lifetimes.get(target);
		if (!l) {
			l = getLifetime(target);
			lifetimes.set(target, l);
		}
		return l;
	};

	const capped = () => result.sent >= MAX_SENDS;

	const send = async (
		label: string,
		ixs: Instruction[],
		target: Rpc = rpc,
		opts: { skipPreflight?: boolean; confirm?: boolean } = {},
	): Promise<string | null> => {
		if (capped()) {
			console.log(`keeper: ${label} deferred (send cap reached)`);
			return null;
		}
		if (dryRun) {
			console.log(`keeper: [dry-run] ${label} (${ixs.length} ix)`);
			return null;
		}
		if (result.sent > 0) await sleep(SEND_GAP_MS);
		try {
			const sig = await sendIxs(target, keeper, ixs, await lifetimeFor(target), {
				skipPreflight: opts.skipPreflight,
			});
			result.sent++;
			const outcome = opts.confirm ? await confirmSig(target, sig, 3, 700) : 'sent (preflight passed)';
			console.log(`keeper: ${label} ${outcome} ${sig}`);
			return outcome.startsWith('failed') ? null : sig;
		} catch (err) {
			const msg = `${label} failed: ${(err as Error).message}`;
			console.log(`keeper: ${msg}`);
			result.errors.push(msg);
			return null;
		}
	};

	const startOnEr = async (series: number, id: bigint, roundAddr: Address, label: string, feeds: Address[]) => {
		const start = await getStartRoundInstructionAsync({
			payer: keeper,
			roundAccount: roundAddr,
			oracleQueue: ER_VRF_QUEUE,
			programIdentity: await programIdentityPda(),
			series,
			id,
		});
		const ticks = await getScheduleTicksInstructionAsync({
			magicProgram: MAGIC_PROGRAM,
			payer: keeper,
			roundAccount: roundAddr,
			program: PROGRAM_ID,
			series,
			id,
		});
		await send(`start+ticks ${label}`, [withRemaining(start, feeds), withRemaining(ticks, feeds)], er, {
			skipPreflight: true,
			confirm: true,
		});
	};

	const payoutRound = async (
		series: number,
		label: string,
		id: bigint,
		roundAddr: Address,
		status: RoundStatus,
		smallTablesOnly: boolean,
		settleThenPay = false,
	) => {
		const tables = (await roundTables(rpc, roundAddr)).filter((t) => !smallTablesOnly || t.data.players.length < MIN_PLAYERS);
		if (tables.length === 0) return;

		const entries = new Map<string, { addr: Address; claimed: boolean }>();
		for (const e of await roundEntries(rpc, roundAddr)) {
			entries.set(`${e.data.table}:${e.data.player}`, { addr: e.addr, claimed: e.data.claimed });
		}
		const entryOf = (table: Address, player: Address) => entries.get(`${table}:${player}`);

		const payouts: { ix: Instruction; event: Omit<KeeperEvent, 'sig'> }[] = [];
		let settledAny = false;

		for (const t of tables) {
			const players = t.data.players;
			const refundAll = status === RoundStatus.Refundable || players.length < MIN_PLAYERS;
			const common = {
				payer: keeper,
				pickdAccount: pickdAddr,
				roundAccount: roundAddr,
				tableAccount: t.addr,
				usdcMint: pickd.usdcMint,
				series,
				id,
				preset: t.data.preset,
			};

			if (refundAll) {
				for (const player of players) {
					const e = entryOf(t.addr, player);
					if (!e || e.claimed) continue;
					payouts.push({
						ix: await getRefundInstructionAsync({ ...common, player, entryAccount: e.addr }),
						event: { type: 'refunded', wallet: player, series, roundId: id, table: t.addr, amount: FEES[t.data.preset] },
					});
				}
			} else if (status === RoundStatus.Ended) {
				if (!t.data.settled) {
					const entryAddrs = players.map((p) => entryOf(t.addr, p)?.addr);
					if (entryAddrs.some((a) => !a)) continue;
					const settle = await getSettleTableInstructionAsync({
						roundAccount: roundAddr,
						tableAccount: t.addr,
						series,
						id,
						preset: t.data.preset,
						tableIndex: t.data.index,
					});
					const sig = await send(
						`settle ${label} L${t.data.preset} T${t.data.index}`,
						[withRemaining(settle, entryAddrs as Address[])],
						rpc,
						{ confirm: settleThenPay },
					);
					if (sig) {
						settledAny = true;
						for (const wallet of players) {
							result.events.push({ type: 'results', wallet, series, roundId: id, table: t.addr, sig });
						}
					}
				} else {
					const amount = t.data.pot / BigInt(t.data.winnerCount);
					for (let seat = 0; seat < players.length; seat++) {
						const player = players[seat];
						const e = entryOf(t.addr, player);
						if (!e || e.claimed || (t.data.winners & (1 << seat)) === 0) continue;
						payouts.push({
							ix: await getClaimInstructionAsync({ ...common, player, entryAccount: e.addr }),
							event: { type: 'paid', wallet: player, series, roundId: id, table: t.addr, amount },
						});
					}
				}
			}
		}

		for (let i = 0; i < payouts.length; i += PAYOUTS_PER_TX) {
			const batch = payouts.slice(i, i + PAYOUTS_PER_TX);
			const sig = await send(
				`payouts ${label} [${i / PAYOUTS_PER_TX}]`,
				batch.map((p) => p.ix),
			);
			if (sig) for (const p of batch) result.events.push({ ...p.event, sig });
		}

		if (settleThenPay && settledAny && !capped()) {
			await payoutRound(series, label, id, roundAddr, status, smallTablesOnly, false);
		}
	};

	const processRound = async (series: number, name: string, id: bigint) => {
		const roundAddr = await roundPda(series, id);
		const base = await fetchRound(rpc, roundAddr);
		if (!base) return;
		const graceEnd = base.data.lockTs + START_GRACE[series];
		const label = `${name} #${id}`;

		if (base.owner === DELEGATION_PROGRAM) {
			const live = await fetchRound(er, roundAddr);
			if (!live) return;
			const feeds = live.data.apps.map((a) => a.feed);

			if (live.data.status === RoundStatus.Delegated) {
				if (now < graceEnd) {
					await startOnEr(series, id, roundAddr, label, feeds);
				} else {
					await send(
						`abort_delegated ${label}`,
						[await getAbortDelegatedRoundInstructionAsync({ payer: keeper, roundAccount: roundAddr, series, id })],
						er,
						{ skipPreflight: true, confirm: true },
					);
				}
			} else if (live.data.status === RoundStatus.Live) {
				if (now >= live.data.endTs) {
					const ended = await send(
						`end ${label}`,
						[await getEndRoundInstructionAsync({ payer: keeper, roundAccount: roundAddr, series, id })],
						er,
						{ skipPreflight: true, confirm: true },
					);
					if (ended && !capped()) {
						await sleep(DELEGATION_SETTLE_MS);
						const back = await fetchRound(rpc, roundAddr);
						if (back && back.owner === PROGRAM_ID && back.data.status === RoundStatus.Ended) {
							await payoutRound(series, label, id, roundAddr, RoundStatus.Ended, false, true);
						}
					}
					return;
				}
				const lastTs = live.data.apps.reduce((m, a) => (a.lastPriceTs > m ? a.lastPriceTs : m), 0n);
				if (now - lastTs > TICK_STALE_SECS && now - live.data.startedTs > 60n) {
					const ticks = await getScheduleTicksInstructionAsync({
						magicProgram: MAGIC_PROGRAM,
						payer: keeper,
						roundAccount: roundAddr,
						program: PROGRAM_ID,
						series,
						id,
					});
					await send(`ticks ${label}`, [withRemaining(ticks, feeds)], er, { skipPreflight: true, confirm: true });
				}
			}

			if (now >= base.data.lockTs && !capped()) {
				await payoutRound(series, label, id, roundAddr, live.data.status, true);
			}
			return;
		}

		if (base.owner !== PROGRAM_ID) return;
		const status = base.data.status;

		if (status === RoundStatus.Locked) {
			if (now < graceEnd) {
				const sig = await send(
					`delegate ${label}`,
					[await getDelegateRoundInstructionAsync({ payer: keeper, roundAccount: roundAddr, series, id })],
					rpc,
					{ confirm: true },
				);
				if (sig && !capped()) {
					for (let attempt = 0; attempt < ER_PICKUP_TRIES; attempt++) {
						await sleep(DELEGATION_SETTLE_MS);
						const live = await fetchRound(er, roundAddr);
						if (live && live.data.status === RoundStatus.Delegated) {
							await startOnEr(
								series,
								id,
								roundAddr,
								label,
								live.data.apps.map((a) => a.feed),
							);
							break;
						}
					}
				}
			} else {
				await send(`abort ${label}`, [await getAbortRoundInstructionAsync({ roundAccount: roundAddr, series, id })]);
			}
			return;
		}

		if (now < base.data.lockTs || capped()) return;
		await payoutRound(series, label, id, roundAddr, status, false);
	};

	for (let series = 0; series < SERIES_COUNT; series++) {
		const name = SERIES_NAMES[series];
		try {
			const s = pickd.series[series];
			const next = s.nextRoundId;
			const current = next - 1n;

			if (current >= 1n && s.lastLockedRoundId < current) {
				const curAddr = await roundPda(series, current);
				const cur = await fetchRound(rpc, curAddr);
				if (cur && cur.data.status === RoundStatus.Open && now >= cur.data.lockTs) {
					const lockIx = await getLockRoundInstructionAsync({
						pickdAccount: pickdAddr,
						roundAccount: curAddr,
						series,
						id: current,
					});
					const openIx = await getOpenRoundInstructionAsync({
						payer: keeper,
						pickdAccount: pickdAddr,
						roundAccount: await roundPda(series, next),
						series,
						id: next,
					});

					const sig = await send(
						`lock ${name} #${current}${openAllowed ? ` + open #${next}` : ''}`,
						openAllowed ? [lockIx, openIx] : [lockIx],
						rpc,
						{ confirm: true },
					);
					let locked = Boolean(sig);

					if (!sig && !dryRun && !capped()) {
						await sleep(CLOCK_SKEW_WAIT_MS);
						locked = Boolean(await send(`lock ${name} #${current}`, [lockIx], rpc, { confirm: true }));
						if (locked && openAllowed) await send(`open ${name} #${next}`, [openIx], rpc, { confirm: true });
					}

					if (locked && !dryRun && !capped()) {
						try {
							await processRound(series, name, current);
						} catch (err) {
							const msg = `${name} #${current}: ${(err as Error).message}`;
							console.log(`keeper: ${msg}`);
							result.errors.push(msg);
						}
					}
				}
			}

			const last = s.lastLockedRoundId;
			const from = last > ROUND_WINDOW ? last - ROUND_WINDOW : 1n;
			for (let id = from; id <= last && id >= 1n; id++) {
				try {
					await processRound(series, name, id);
				} catch (err) {
					const msg = `${name} #${id}: ${(err as Error).message}`;
					console.log(`keeper: ${msg}`);
					result.errors.push(msg);
				}
			}

			if (openAllowed && s.lastLockedRoundId === next - 1n) {
				await send(`open ${name} #${next}`, [
					await getOpenRoundInstructionAsync({
						payer: keeper,
						pickdAccount: pickdAddr,
						roundAccount: await roundPda(series, next),
						series,
						id: next,
					}),
				]);
			}
		} catch (err) {
			const msg = `${name}: ${(err as Error).message}`;
			console.log(`keeper: ${msg}`);
			result.errors.push(msg);
		}
	}

	return result;
}
