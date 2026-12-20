import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { tick } from './keeper';
import { getMeta, insertEvents, listEvents, setMeta } from './db';
import { baseRpc, keeperSigner } from './solana';

type LastRun = { at: number; sent: number; errorCount: number };

const app = new Hono<{ Bindings: Env }>();

app.use('*', (c, next) => cors({ origin: c.env.ALLOWED_ORIGINS.split(',') })(c, next));

app.get('/health', async (c) => {
	const last = await getMeta<LastRun>(c.env.DB, 'last_run');
	const age = last ? Math.floor(Date.now() / 1000) - last.at : null;
	const ok = age !== null && age < 180;
	const keeper = await keeperSigner(c.env);
	const { value: lamports } = await baseRpc(c.env).getBalance(keeper.address).send();
	return c.json(
		{ ok, ageSeconds: age, sent: last?.sent ?? 0, errorCount: last?.errorCount ?? 0, keeperSol: Number(lamports) / 1e9 },
		ok ? 200 : 503,
	);
});

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

app.get('/notifications', async (c) => {
	const wallet = c.req.query('wallet') ?? '';
	if (!BASE58.test(wallet)) return c.json({ error: 'invalid wallet' }, 400);
	const sinceId = Number(c.req.query('since_id') ?? 0) || 0;
	return c.json({ events: await listEvents(c.env.DB, wallet, sinceId) });
});

async function runKeeper(env: Env): Promise<void> {
	const at = Math.floor(Date.now() / 1000);
	try {
		const result = await tick(env);
		await insertEvents(env.DB, result.events);
		await setMeta(env.DB, 'last_run', { at, sent: result.sent, errorCount: result.errors.length } satisfies LastRun);
	} catch (err) {
		console.log('keeper: run failed:', (err as Error).message);
		await setMeta(env.DB, 'last_run', { at, sent: 0, errorCount: 1 } satisfies LastRun);
	}
}

export default {
	fetch: app.fetch,
	async scheduled(_controller, env, ctx) {
		ctx.waitUntil(runKeeper(env));
	},
} satisfies ExportedHandler<Env>;
