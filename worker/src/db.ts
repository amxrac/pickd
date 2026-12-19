import type { KeeperEvent } from './keeper';

export async function insertEvents(db: D1Database, events: KeeperEvent[]): Promise<void> {
	if (!events.length) return;
	const now = Math.floor(Date.now() / 1000);
	const stmt = db.prepare(
		`INSERT OR IGNORE INTO events (wallet, type, series, round_id, table_addr, amount, sig, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
	);
	await db.batch(
		events.map((e) => stmt.bind(e.wallet, e.type, e.series, Number(e.roundId), e.table, e.amount?.toString() ?? null, e.sig, now)),
	);
}

export async function listEvents(db: D1Database, wallet: string, since: number, limit = 50) {
	const { results } = await db
		.prepare(
			`SELECT type, series, round_id, table_addr, amount, sig, created_at
			 FROM events WHERE wallet = ? AND created_at > ?
			 ORDER BY created_at DESC LIMIT ?`,
		)
		.bind(wallet, since, limit)
		.all();
	return results;
}

export async function setMeta(db: D1Database, key: string, value: unknown): Promise<void> {
	await db
		.prepare(`INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
		.bind(key, JSON.stringify(value))
		.run();
}

export async function getMeta<T>(db: D1Database, key: string): Promise<T | null> {
	const row = await db.prepare(`SELECT value FROM meta WHERE key = ?`).bind(key).first<{ value: string }>();
	return row ? (JSON.parse(row.value) as T) : null;
}
