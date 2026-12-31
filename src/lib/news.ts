import type { Href } from 'expo-router';

import { CHEERS, words, type News, type Said } from '../../supabase/functions/_shared/news';
import { calloutKey } from './callout';
import { findPerson, findRace, ME } from './select';
import type { State } from './types';

// Notifications. What they say is shared with the function that sends them, see supabase/functions/_shared/news.ts.
export { words, type News, type Said };

/** What the app asks of the server that can be news for a friend. After one of these, whatever waits there goes out. A test makes sure none is missing. */
export const TELLING = new Set([
  'add_friend', 'ask_friend', 'answer_friend', 'call_out', 'dodge', 'set_stage', 'send_plan', 'answer_plan', 'add_race', 'change_race', 'invite_race',
  'plan_meet', 'answer_meet', 'cancel_meet', 'start_challenge', 'invite_challenge', 'high_five', 'add_comment', 'wish_luck', 'send_nudge', 'check_medal', 'review_medal', 'report', 'set_block', 'delete_account',
]);

/** The screen a tapped notification opens: only one it may open, whatever it says. A training reminder says nothing and opens the plan. */
export function screenFor(data: unknown): Href {
  const opens = data && typeof data === 'object' && 'opens' in data ? String(data.opens) : '';
  return (/^\/(friends|train|you|review|race\/[\w-]+|race-week\?race=[\w-]+)$/.test(opens) ? opens : '/train') as Href;
}

/** What would have reached my phone between these two moments. The demo has no server that sends anything, so it draws these itself. */
export function demoNews(was: State, now: State): News[] {
  if (now.push !== 'on') return [];
  const race = (id: string) => { const r = findRace(now, id); return { id, race: r?.private ? null : r?.name }; };
  const all: News[] = [
    ...now.callouts.flatMap((c) => {
      const before = was.callouts.find((x) => calloutKey(x) === calloutKey(c)), other = findPerson(now, c.from === ME ? c.to : c.from);
      if (!other) return [];
      // The one that already waits for an answer shows what it looks like when they are first turned on.
      if (c.to === ME) return !c.answer && !now.mine[c.race]?.stage && (!before || was.push !== 'on') ? [{ kind: 'callout', who: other.name, ...race(c.race) }] : [];
      return before && !before.answer && c.answer ? [{ kind: c.answer === 1 ? 'in' : 'dodge', who: other.name, ...race(c.race) }] : [];
    }),
    ...now.golden.flatMap((g) => { const who = g.who && !was.golden.find((x) => x.n === g.n)?.used ? findPerson(now, g.who) : null; return who ? [{ kind: 'golden', who: who.name }] : []; }),
  ];
  return all.filter((x) => (CHEERS.includes(x.kind) ? now.pushCheers : now.pushAsks));
}
