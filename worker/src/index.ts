import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { getMeta, insertEvents, listEvents, setMeta } from './db';
import { tick } from './keeper';
import { baseRpc, keeperSigner } from './solana';

type LastRun = {
	at: number;
	sent: number;
	errorCount: number;
	keeperSol: number | null;
};

const HEALTHY_WITHIN_SECS = 180;
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const app = new Hono<{ Bindings: Env }>();

app.use('*', (c, next) => cors({ origin: c.env.ALLOWED_ORIGINS.split(',') })(c, next));

const routes = app
	.get('/health', async (c) => {
		const last = await getMeta<LastRun>(c.env.DB, 'last_run');
		const ageSeconds = last ? Math.floor(Date.now() / 1000) - last.at : null;
		const ok = ageSeconds !== null && ageSeconds < HEALTHY_WITHIN_SECS;
		return c.json(
			{
				ok,
				ageSeconds,
				sent: last?.sent ?? 0,
				errorCount: last?.errorCount ?? 0,
				keeperSol: last?.keeperSol ?? null,
			},
			ok ? 200 : 503,
		);
	})
	.get('/notifications', async (c) => {
		const wallet = c.req.query('wallet') ?? '';
		if (!BASE58.test(wallet)) return c.json({ error: 'invalid wallet' }, 400);
		const rawSince = c.req.query('since_id') ?? '0';
		if (!/^\d+$/.test(rawSince)) return c.json({ error: 'invalid since_id' }, 400);
		const sinceId = Number(rawSince);
		return c.json({ events: await listEvents(c.env.DB, wallet, sinceId) }, 200);
	});

export type AppType = typeof routes;

async function runKeeper(env: Env): Promise<void> {
	const at = Math.floor(Date.now() / 1000);
	let sent = 0;
	let errorCount = 0;

	try {
		const result = await tick(env);
		sent = result.sent;
		errorCount = result.errors.length;
		await insertEvents(env.DB, result.events);
	} catch (err) {
		console.log('keeper: run failed:', (err as Error).message);
		errorCount = 1;
	}

	let keeperSol: number | null = null;
	try {
		const keeper = await keeperSigner(env);
		const { value } = await baseRpc(env).getBalance(keeper.address).send();
		keeperSol = Number(value) / 1e9;
	} catch (err) {
		console.log('keeper: balance check failed:', (err as Error).message);
	}

	await setMeta(env.DB, 'last_run', { at, sent, errorCount, keeperSol } satisfies LastRun);
}

export default {
	fetch: app.fetch,
	async scheduled(_controller, env, ctx) {
		ctx.waitUntil(runKeeper(env));
	},
} satisfies ExportedHandler<Env>;
