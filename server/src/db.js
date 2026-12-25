import pg from 'pg';
import { readFile } from 'node:fs/promises';
export const schema = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
export function makePool(databaseUrl) { return new pg.Pool({ connectionString: databaseUrl }); }
export async function migrate(db) { await db.query(schema); }
