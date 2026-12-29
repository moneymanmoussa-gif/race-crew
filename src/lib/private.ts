import { isPast } from './dates';
import { findPerson, findRace, firstName, friendsOf } from './select';
import type { Race, State } from './types';

/** Invitations to private races I have not answered. A training plan for the same race asks the same thing, so that one goes first. */
export const raceAsks = (s: State) =>
  s.raceAsks.flatMap(({ race: id, from }) => {
    const race = findRace(s, id), who = findPerson(s, from);
    return race && who && !isPast(race) && !s.mine[id] && !s.plans.some((p) => p.race === id) ? [{ race, who }] : [];
  });

/** Who can see a race and where it came from, for the foot of its page */
export function whoSees(s: State, race: Race) {
  if (race.private) {
    if (race.mine) return 'Private race. Only people you invite can see it.';
    const from = s.raceAsks.find((x) => x.race === race.id), who = from && findPerson(s, from.from);
    return `Private race. Only people who were invited can see it.${who ? ` ${firstName(who)} invited you.` : ''}`;
  }
  if (race.mine) return 'You added this race. Everyone on Race Crew can see it.';
  return race.id.startsWith('added-') ? 'Someone on Race Crew added this race. Check it’s real before you book.' : 'Date from public listings. Confirm it before you book.';
}

/** Friends to invite to a private race, with why some cannot be picked */
export const toInvite = (s: State, race?: Race) =>
  friendsOf(s).map((person) => {
    const on = !!race && person.races.some((x) => x.race === race.id), asked = !!race?.asked?.includes(person.id);
    return { person, off: on || asked, note: on ? 'On this race' : asked ? 'Invited' : `From ${person.home}` };
  });
