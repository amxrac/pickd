import type { Address, Instruction } from '@solana/kit';
import { fetchAllMaybeEntryAccount, fetchAllMaybeTableAccount } from '../../shared/clients/js/src/generated/accounts';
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
	entryPda,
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
	tablePda,
	withRemaining,
	type BlockhashLifetime,
	type Rpc,
} from './solana';

const START_GRACE = [120n, 300n, 900n];
const FEES = [5_000_000n, 15_000_000n, 25_000_000n];
const MAGIC_PROGRAM = 'Magic11111111111111111111111111111111111111' as Address;
const LEAGUES = [0, 1, 2] as const;
const MIN_PLAYERS = 2;
const ROUND_WINDOW = 2n;
const TICK_STALE_SECS = 30n;
const PAYOUTS_PER_TX = 3;
const MAX_SENDS = 6;
const SEND_GAP_MS = 1100;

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

	const send = async (
		label: string,
		ixs: Instruction[],
		target: Rpc = rpc,
		opts: { skipPreflight?: boolean; confirm?: boolean } = {},
	): Promise<string | null> => {
		if (result.sent >= MAX_SENDS) {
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

	const loadTables = async (roundAddr: Address, openTable: readonly (number | bigint)[]) => {
		const keys: { preset: number; index: number; addr: Address }[] = [];
		for (const preset of LEAGUES) {
			for (let i = 0; i <= Number(openTable[preset]); i++) {
				keys.push({ preset, index: i, addr: await tablePda(roundAddr, preset, i) });
			}
		}
		const accs = await fetchAllMaybeTableAccount(
			rpc,
			keys.map((k) => k.addr),
		);
		return keys.flatMap((k, i) => {
			const acc = accs[i];
			return acc.exists ? [{ ...k, data: acc.data }] : [];
		});
	};

	const unclaimedEntries = async (roundAddr: Address, preset: number, players: readonly Address[]) => {
		const addrs = await Promise.all(players.map((player) => entryPda(roundAddr, preset, player)));
		const accs = await fetchAllMaybeEntryAccount(rpc, addrs);
		return players.flatMap((player, seat) => {
			const acc = accs[seat];
			return acc.exists && !acc.data.claimed ? [{ player, seat, addr: addrs[seat] }] : [];
		});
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
					await send(`end ${label}`, [await getEndRoundInstructionAsync({ payer: keeper, roundAccount: roundAddr, series, id })], er, {
						skipPreflight: true,
						confirm: true,
					});
				} else {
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
			}
			return;
		}

		if (base.owner !== PROGRAM_ID) return;
		const status = base.data.status;

		if (status === RoundStatus.Locked) {
			if (now < graceEnd) {
				await send(`delegate ${label}`, [await getDelegateRoundInstructionAsync({ payer: keeper, roundAccount: roundAddr, series, id })]);
			} else {
				await send(`abort ${label}`, [await getAbortRoundInstructionAsync({ roundAccount: roundAddr, series, id })]);
			}
			return;
		}

		if (now < base.data.lockTs) return;
		const tables = await loadTables(roundAddr, base.data.openTable);
		if (tables.length === 0) return;

		const payouts: { ix: Instruction; event: Omit<KeeperEvent, 'sig'> }[] = [];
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
				preset: t.preset,
			};

			if (refundAll) {
				for (const e of await unclaimedEntries(roundAddr, t.preset, players)) {
					payouts.push({
						ix: await getRefundInstructionAsync({ ...common, player: e.player, entryAccount: e.addr }),
						event: { type: 'refunded', wallet: e.player, series, roundId: id, table: t.addr, amount: FEES[t.preset] },
					});
				}
			} else if (status === RoundStatus.Ended) {
				if (!t.data.settled) {
					const entryAddrs = await Promise.all(players.map((player) => entryPda(roundAddr, t.preset, player)));
					const settle = await getSettleTableInstructionAsync({
						roundAccount: roundAddr,
						tableAccount: t.addr,
						series,
						id,
						preset: t.preset,
						tableIndex: t.index,
					});
					const sig = await send(`settle ${label} L${t.preset} T${t.index}`, [withRemaining(settle, entryAddrs)]);
					if (sig) {
						for (const wallet of players) {
							result.events.push({ type: 'results', wallet, series, roundId: id, table: t.addr, sig });
						}
					}
				} else {
					const amount = t.data.pot / BigInt(t.data.winnerCount);
					for (const e of await unclaimedEntries(roundAddr, t.preset, players)) {
						if ((t.data.winners & (1 << e.seat)) !== 0) {
							payouts.push({
								ix: await getClaimInstructionAsync({ ...common, player: e.player, entryAccount: e.addr }),
								event: { type: 'paid', wallet: e.player, series, roundId: id, table: t.addr, amount },
							});
						}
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
					const ixs: Instruction[] = [
						await getLockRoundInstructionAsync({ pickdAccount: pickdAddr, roundAccount: curAddr, series, id: current }),
					];
					if (openAllowed) {
						ixs.push(
							await getOpenRoundInstructionAsync({
								payer: keeper,
								pickdAccount: pickdAddr,
								roundAccount: await roundPda(series, next),
								series,
								id: next,
							}),
						);
					}
					await send(`lock ${name} #${current}${openAllowed ? ` + open #${next}` : ''}`, ixs);
					continue;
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
