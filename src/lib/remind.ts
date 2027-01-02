import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { screenFor } from './news';
import { remindersFor, type Reminder } from './reminders';
import type { State } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/** Ask the phone if we may send reminders. False when they said no, now or before. */
export async function allowReminders() {
  const now = await Notifications.getPermissionsAsync();
  if (now.granted || !now.canAskAgain) return now.granted;
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted;
}

// One change at a time, so that two quick ones cannot leave doubles behind.
let line = Promise.resolve();
const replace = (list: Reminder[]) => {
  line = line.then(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { at, title, body } of list)
      await Notifications.scheduleNotificationAsync({ content: { title, body }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at } });
  }).catch((e) => console.warn('Could not set reminders', e));
};
export const clearReminders = () => replace([]);

/** Keep this phone's reminders in step with the plan, and open the right screen when a reminder or notification is tapped. */
export function useReminders(state: State, sealed: string[]) {
  const shut = sealed.join();
  useEffect(() => {
    const t = setTimeout(() => replace(remindersFor(state, new Date(), shut ? shut.split(',') : [])), 1000);
    return () => clearTimeout(t);
  }, [state, shut]);
  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!tapped) return;
    Notifications.clearLastNotificationResponse();
    router.navigate(screenFor(tapped.notification.request.content.data));
  }, [tapped]);
}
