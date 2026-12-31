/// <reference types="node" />
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = join(__dirname, '../supabase/migrations');

/** A real Postgres in memory, dressed up like Supabase, with our migrations applied. */
export async function openDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    -- Supabase opens new things in "public" to both roles by default, so our revokes must hold up against that.
    alter default privileges in schema public grant all on functions to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  for (const f of readdirSync(DIR).sort()) await db.exec(readFileSync(join(DIR, f), 'utf8'));
  return db;
}

/** Call a function the way the app does: as a signed-in person, or as nobody. */
export async function call(db: PGlite, uid: string | null, fn: string, args: Record<string, unknown> = {}) {
  if (!/^\w+$/.test(fn)) throw new Error('bad function name');
  const keys = Object.keys(args);
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.uid', $1, true)`, [uid ?? '']);
    await tx.exec(`set local role ${uid ? 'authenticated' : 'anon'}`);
    const r = await tx.query<{ v: any }>(
      `select public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as v`,
      // Like the real API: lists become Postgres arrays, other objects become JSON.
      keys.map((k) => { const v = args[k]; return Array.isArray(v) ? `{${v.join(',')}}` : v !== null && typeof v === 'object' ? JSON.stringify(v) : v; }),
    );
    return r.rows[0].v;
  });
}
