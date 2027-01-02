import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { TELLING } from './news';
import { patient } from './patient';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Null until the two settings in .env are filled in. The app then runs as a demo with made-up people. */
export const db =
  url && key
    ? createClient(url, key, {
        auth: { storage: AsyncStorage, storageKey: 'race-crew-auth', autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
        global: { fetch: patient(20000) },
      })
    : null;
export const LIVE = !!db;

if (db && Platform.OS !== 'web')
  AppState.addEventListener('change', (s) => {
    if (s === 'active') db.auth.startAutoRefresh();
    else db.auth.stopAutoRefresh();
  });

let soon: ReturnType<typeof setTimeout> | undefined;
/** Has the server send the notifications that wait. A few quick taps make one call. Nobody needs to know when it fails, because the next one takes them along. */
const sendNews = () => {
  clearTimeout(soon);
  soon = setTimeout(() => { db?.functions.invoke('push').catch((e) => console.warn('Could not send notifications', e)); }, 700);
};

/** Call one of the functions in supabase/migrations. */
export async function rpc<R = null>(name: string, args: Record<string, unknown> = {}): Promise<R> {
  if (!db) throw new Error('No server is set up');
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  if (TELLING.has(name)) sendNews();
  return data as R;
}

const MESSAGES: [string, string][] = [
  ['bad_name', 'Use at least one letter or number in your name.'],
  ['bad_place', 'Pick a city from the list.'],
  ['bad_picture', 'That photo didn’t work. Please try another one.'],
  ['blocked_words', 'That has a word we don’t allow here. Please change it and try again.'],
  ['slow_down', 'That’s a lot in a short time. Wait a few minutes and try again.'],
  ['not_on_race', 'Join this race first.'],
  ['nobody_there', 'No one has that code. Check it with your friend and try again.'],
  ['that_is_you', 'That’s your own code. Send it to a friend.'],
  ['not_friends', 'You need to be friends first.'],
  ['plan_gone', 'That plan is no longer there.'],
  ['bad_link', 'That isn’t a link to a result. Open your result on the race’s site and copy the whole address.'],
  ['too_young', 'Check the birth date. Race Crew is for people 18 and over.'],
  ['already_checked', 'This medal has already been checked.'],
  ['already_claimed', 'That result already belongs to another medal.'],
  ['claim_changed', 'They changed or removed this since you opened it. Look at it again.'],
  ['no_check_needed', 'Only gold and elite medals need a check.'],
  ['not_allowed', 'Only reviewers can do that.'],
  ['nudged_already', 'You already nudged them today. Try again tomorrow.'],
  ['not_race_week', 'You can wish friends luck in the week before their race.'],
  ['no_nudge', 'They’re not taking nudges right now.'],
  ['in_already', 'They’re already on this race.'],
  ['golden_used', 'Someone already used this golden bib. Each one works once.'],
  ['golden_new', 'Golden bibs are for people who are new to Race Crew. Ask for their normal friend code.'],
  ['no_callout', 'They’re not taking call-outs right now.'],
  ['called_already', 'You called them out for this race already. You can try again after a week.'],
  ['host_only', 'Only the person who added this race can do that.'],
  ['race_over', 'This race is over, so it can’t be changed any more.'],
  ['bad_end', 'The last day has to be within two weeks of the first.'],
  ['bad_site', 'Check the website. It should look like myrace.com.'],
  ['race_gone', 'This race is no longer listed.'],
  ['athlete_gone', 'You can’t compare with this person any more.'],
  ['challenge_gone', 'That challenge is over, or no longer there.'],
  ['challenge_full', 'A challenge can have up to 30 people.'],
  ['bad_meet_day', 'Pick a day in the next two months.'],
  ['meet_gone', 'That meetup is over, or was called off.'],
  ['too_many_clubs', 'You can have up to ten run clubs.'],
  ['too_many', 'You already have six extra workouts on that day.'],
  ['bad_day', 'Pick a day in the last two months.'],
  ['gone', 'That has already been removed.'],
  ['bad_year', 'There’s no recap for that year.'],
  ['bad_date', 'Pick a race date that is still to come, within the next four years.'],
  ['not_signed_in', 'Please sign in again.'],
];
export const explain = (e: unknown) => {
  const m = e instanceof Error ? e.message : String(e);
  if (/network|fetch|timed? ?out/i.test(m)) return 'You seem to be offline. That was not saved.';
  return MESSAGES.find(([k]) => m.includes(k))?.[1] ?? 'Something went wrong and that was not saved. Please try again.';
};
