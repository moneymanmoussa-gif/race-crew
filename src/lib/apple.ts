import * as Apple from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

import { db } from './backend';

const cancelled = (e: unknown) => (e as { code?: string })?.code === 'ERR_REQUEST_CANCELED';

/** Returns the person's first name if Apple shares it, which it only does the first time. Null means they cancelled. */
export async function signInWithApple(): Promise<{ firstName: string } | null> {
  if (!db) throw new Error('No server is set up');
  // Apple signs the hashed value; Supabase checks it against the original, so a stolen token cannot be reused.
  const nonce = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  try {
    const c = await Apple.signInAsync({ requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL], nonce: hashed });
    if (!c.identityToken) throw new Error('Apple did not return a sign-in token');
    const { error } = await db.auth.signInWithIdToken({ provider: 'apple', token: c.identityToken, nonce });
    if (error) throw error;
    return { firstName: c.fullName?.givenName ?? '' };
  } catch (e) {
    if (cancelled(e)) return null;
    throw e;
  }
}

/** Ask Apple to forget the link between this person and the app. False means they cancelled. */
export async function revokeApple(): Promise<boolean> {
  if (!db || !(await Apple.isAvailableAsync())) return true;
  try {
    const c = await Apple.signInAsync();
    const { error } = await db.functions.invoke('revoke-apple', { body: { code: c.authorizationCode } });
    // Apple says the account must still be deleted when a token cannot be revoked.
    if (error) console.warn('Could not revoke the Apple sign-in', error);
    return true;
  } catch (e) {
    if (cancelled(e)) return false;
    console.warn('Could not reach Apple', e);
    return true;
  }
}
