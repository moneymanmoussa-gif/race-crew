// Cancels a person's Sign in with Apple link when they delete their account, as Apple requires.
// Secrets to set in Supabase: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (the .p8 file's text), APPLE_CLIENT_ID (the bundle ID).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { importPKCS8, SignJWT } from 'npm:jose@5';

const env = (k: string) => {
  const v = Deno.env.get(k);
  if (!v) throw new Error(`${k} is not set`);
  return v;
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const apple = (path: string, body: Record<string, string>) =>
  fetch(`https://appleid.apple.com/auth/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
  });

Deno.serve(async (req) => {
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
    const db = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'));
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return reply(401, { error: 'not_signed_in' });

    const { code } = await req.json();
    if (typeof code !== 'string' || !code) return reply(400, { error: 'no_code' });

    const clientId = env('APPLE_CLIENT_ID');
    const key = await importPKCS8(env('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n'), 'ES256');
    const secret = await new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: env('APPLE_KEY_ID') })
      .setIssuer(env('APPLE_TEAM_ID')).setSubject(clientId).setAudience('https://appleid.apple.com')
      .setIssuedAt().setExpirationTime('5m').sign(key);

    const swapped = await apple('token', { client_id: clientId, client_secret: secret, code, grant_type: 'authorization_code' });
    if (!swapped.ok) throw new Error(`Apple refused the code: ${swapped.status}`);
    const { refresh_token } = await swapped.json();
    const revoked = await apple('revoke', { client_id: clientId, client_secret: secret, token: refresh_token, token_type_hint: 'refresh_token' });
    if (!revoked.ok) throw new Error(`Apple refused to revoke: ${revoked.status}`);
    return reply(200, { ok: true });
  } catch (e) {
    console.error(e);
    return reply(500, { error: 'revoke_failed' });
  }
});
