// Handing notifications to Apple. Nothing here is special to where it runs, so the tests can try all of it.
import { isNight, words, type News } from '../_shared/news.ts';

export type Waiting = News & { phone: string; test: boolean; zone: string };
export type Ours = { team: string; key: string; /** The text of the .p8 file */ pem: string; /** The app's bundle ID */ app: string };
type Post = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<Response>;

const b64 = (x: string | ArrayBuffer) => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Shows Apple that it is us, signed with our key. Apple takes it for an hour. */
export async function makePass({ team, key, pem }: Ours, now = new Date()) {
  const der = Uint8Array.from(atob(pem.replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '')), (ch) => ch.charCodeAt(0));
  const secret = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const text = `${b64(JSON.stringify({ alg: 'ES256', kid: key }))}.${b64(JSON.stringify({ iss: team, iat: Math.floor(+now / 1000) }))}`;
  return `${text}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, secret, new TextEncoder().encode(text)))}`;
}
/** Was this pass made with the key we have now? After a new key, the old pass is of no use. */
const isOurs = (pass: string | null | undefined, { key }: Ours) => { try { return JSON.parse(atob(pass!.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).kid === key; } catch { return false; } };

/** A notification the way Apple wants it, or null when there is nothing to say. At night it waits on the lock screen without a sound, and a high five always does. */
export function letter(x: Waiting, now = new Date()) {
  const said = words(x);
  if (!said) return null;
  const night = isNight(x.zone, now);
  return {
    aps: { alert: { title: said.title, body: said.body }, 'interruption-level': night ? 'passive' : 'active', ...(night || x.kind === 'five' ? {} : { sound: 'default' }) },
    // The app gets what is in here.
    body: { opens: said.opens },
  };
}

/** Sends one. `test` is which of Apple's two servers took it, and null when the phone is gone: the app was deleted, or notifications were turned off for good. */
export async function sendOne(x: Waiting, pass: string, app: string, post: Post, now = new Date(), wait = 1000): Promise<{ sent: boolean; test: boolean | null; why?: string }> {
  const body = letter(x, now);
  if (!body) return { sent: false, test: x.test, why: `Nothing to say about ${x.kind}` };
  let why = '';
  // A phone's address is only good at one of the two. Try the one it was last, then the other.
  for (const test of [x.test, !x.test]) {
    for (const again of [true, false]) {
      const r = await post(`https://${test ? 'api.sandbox.push.apple.com' : 'api.push.apple.com'}/3/device/${x.phone}`, {
        method: 'POST', body: JSON.stringify(body),
        headers: { authorization: `bearer ${pass}`, 'apns-topic': app, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(Math.floor(+now / 1000) + 6 * 3600) },
      }).catch((e) => new Response(JSON.stringify({ reason: String(e) }), { status: 503 }));
      const text = await r.text();
      if (r.ok) return { sent: true, test };
      try { why = JSON.parse(text).reason; } catch { why = `${r.status}`; }
      if (r.status === 410) return { sent: false, test: null, why };
      if (r.status < 429 || !again) break;
      // Busy, or a bad moment. Once more.
      await new Promise((ok) => setTimeout(ok, wait));
    }
    if (why !== 'BadDeviceToken') return { sent: false, test: x.test, why };
  }
  return { sent: false, test: null, why };
}

/** Empties the queue. Returns how many went out. */
export async function sendWaiting(ours: Ours, rpc: (name: string, args?: Record<string, unknown>) => Promise<unknown>, post: Post, note = (_: string) => {}, now = new Date()) {
  let sent = 0;
  for (let round = 0; round < 5; round++) {
    const { list, pass: had } = (await rpc('take_pushes')) as { list: Waiting[]; pass: string | null };
    if (!list.length) break;
    let pass = had ?? '';
    if (!isOurs(pass, ours)) {
      const made = await makePass(ours, now), kept = (await rpc('keep_pass', { p_pass: made })) as string;
      pass = isOurs(kept, ours) ? kept : made;
    }
    for (let i = 0; i < list.length; i += 20) {
      const some = list.slice(i, i + 20), done = await Promise.all(some.map((x) => sendOne(x, pass, ours.app, post, now)));
      sent += done.filter((d) => d.sent).length;
      for (const [j, d] of done.entries()) {
        if (!d.sent) note(`Not sent, ${some[j].kind}: ${d.why}`);
        if (d.test !== some[j].test) await rpc('note_phone', { p_token: some[j].phone, p_test: d.test });
      }
    }
  }
  return sent;
}
