import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { tick } from './keeper';
import { getMeta, insertEvents, listEvents, setMeta } from './db';

type LastRun = { at: number; sent: number; errors: string[] };

const app = new Hono<{ Bindings: Env }>();

app.use('*', (c, next) => cors({ origin: c.env.ALLOWED_ORIGINS.split(',') })(c, next));

// Healthy if the keeper ran in the last 3 minutes
app.get('/health', async (c) => {
	const last = await getMeta<LastRun>(c.env.DB, 'last_run');
	const age = last ? Math.floor(Date.now() / 1000) - last.at : null;
	const ok = age !== null && age < 180;
	return c.json({ ok, lastRun: last, ageSeconds: age }, ok ? 200 : 503);
});

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

app.get('/notifications', async (c) => {
	const wallet = c.req.query('wallet') ?? '';
	if (!BASE58.test(wallet)) return c.json({ error: 'invalid wallet' }, 400);
	const since = Number(c.req.query('since') ?? 0) || 0;
	return c.json({ events: await listEvents(c.env.DB, wallet, since) });
});

async function runKeeper(env: Env): Promise<void> {
	const at = Math.floor(Date.now() / 1000);
	try {
		const result = await tick(env);
		await insertEvents(env.DB, result.events);
		await setMeta(env.DB, 'last_run', { at, sent: result.sent, errors: result.errors } satisfies LastRun);
	} catch (err) {
		await setMeta(env.DB, 'last_run', { at, sent: 0, errors: [(err as Error).message] } satisfies LastRun);
	}
}

export default {
	fetch: app.fetch,
	async scheduled(_controller, env, ctx) {
		ctx.waitUntil(runKeeper(env));
	},
} satisfies ExportedHandler<Env>;
