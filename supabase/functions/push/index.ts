// Sends the notifications that are waiting, straight to Apple. The app calls this after something a friend may want to know.
// Secrets to set in Supabase: APPLE_TEAM_ID and APPLE_CLIENT_ID (the bundle ID), the same as for revoke-apple, and the key for
// Apple Push Notifications service: APPLE_PUSH_KEY_ID and APPLE_PUSH_KEY (the .p8 file's text).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendWaiting } from './apple.ts';

const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`${k} is not set`);
  return v;
};
/** Supabase gives every function its secret key, now in a list and before by itself. */
const secret = (): string => JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default ?? env('SUPABASE_SERVICE_ROLE_KEY');
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  try {
    const db = createClient(env('SUPABASE_URL'), secret(), { auth: { persistSession: false } });
    // Whoever is signed in can set it off, and nobody else. What goes out is whatever waits in the queue, so nobody can ask for more than that.
    const { data, error } = await db.auth.getUser(req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '');
    if (error || !data.user) return reply(401, { error: 'not_signed_in' });
    await sendWaiting(
      { team: env('APPLE_TEAM_ID'), key: env('APPLE_PUSH_KEY_ID'), pem: env('APPLE_PUSH_KEY'), app: env('APPLE_CLIENT_ID') },
      async (name, args) => { const r = await db.rpc(name, args); if (r.error) throw new Error(`${name}: ${r.error.message}`); return r.data; },
      fetch, (why) => console.warn(why),
    );
    return reply(200, { ok: true });
  } catch (e) {
    console.error(e);
    return reply(500, { error: 'push_failed' });
  }
});
