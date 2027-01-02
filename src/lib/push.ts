import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { LIVE, rpc } from './backend';
import type { State } from './types';

/** The address Apple gave this phone, once our server has it */
let address = '';

/** May we? 'no' when they just said so, and 'settings' when the iPhone won't ask a second time. */
export async function askPhone(): Promise<'yes' | 'no' | 'settings'> {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return 'yes';
  if (!now.canAskAgain) return 'settings';
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted ? 'yes' : 'no';
}

/** While notifications are on, tells the server where to reach this phone. When one comes in, gets the latest. */
export function usePush(state: State, uid: string | null | undefined, refresh: () => Promise<void>) {
  const allowed = useAllowed(), on = LIVE && Platform.OS === 'ios' && allowed && !!uid && state.onboarded && state.push === 'on';
  useEffect(() => {
    if (!on) return;
    let here = true;
    const keep = async (token: string) => {
      if (!here || !token || token === address) return;
      address = token;
      await rpc('set_phone', { p_token: token, p_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' });
    };
    // Without a connection, or in a simulator, there is no address. It tries again when the app comes back.
    const oops = (e: unknown) => { address = ''; console.warn('No notifications on this phone for now', e); };
    const start = async () => { if ((await Notifications.getPermissionsAsync()).granted) await keep((await Notifications.getDevicePushTokenAsync()).data); };
    start().catch(oops);
    const subs = [
      Notifications.addPushTokenListener((t) => { keep(t.data).catch(oops); }),
      Notifications.addNotificationReceivedListener(() => { refresh(); }),
      AppState.addEventListener('change', (s) => { if (s === 'active' && !address) start().catch(oops); }),
    ];
    return () => { here = false; for (const x of subs) x.remove(); };
  }, [on, refresh]);
}

/** Nothing comes to this phone any more, because they were turned off or someone signed out. Does not hold anyone up when there is no connection: then the iPhone itself stops taking them. */
export async function forgetPhone() {
  const was = address;
  address = '';
  if (!was) return;
  await Promise.race([
    Promise.allSettled([rpc('forget_phone', { p_token: was }), Notifications.unregisterForNotificationsAsync()]),
    new Promise((ok) => setTimeout(ok, 4000)),
  ]);
}

/** Does the iPhone let us? Looked up again when the app comes back, because it is changed in Settings. */
export function useAllowed() {
  const [allowed, setAllowed] = useState(true);
  useEffect(() => {
    const look = () => { Notifications.getPermissionsAsync().then((p) => setAllowed(p.granted)).catch(() => {}); };
    look();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => sub.remove();
  }, []);
  return allowed;
}
