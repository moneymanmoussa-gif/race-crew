import { canAim } from './pace';
import { friendsOf, myCommitted, nextRace } from './select';
import type { State } from './types';

export type Step = { key: 'race' | 'friend' | 'picture' | 'goal' | 'workout'; title: string; sub: string; done: boolean };

/** The first things to do in the app, in order. `face` is whether I have a picture. Left out, that step is too. */
export function startSteps(s: State, now?: Date, face?: boolean): Step[] {
  const race = nextRace(s, now), friends = friendsOf(s).length;
  const steps: Step[] = [
    { key: 'race', title: 'Pick a race', sub: race ? `You’re in for ${race.name}` : 'Find one near you and tap I’m in', done: myCommitted(s).length > 0 },
    { key: 'friend', title: 'Add a friend', sub: friends ? `${friends} ${friends === 1 ? 'friend' : 'friends'} so far` : s.asked.length ? 'Waiting for them to say yes' : 'See each other’s races and training', done: friends + s.asked.length > 0 },
    ...(face === undefined ? [] : [{ key: 'picture' as const, title: 'Add a picture', sub: face ? 'Looking good' : 'So your friends know it’s you', done: face }]),
    { key: 'goal', title: 'Set a goal time', sub: 'Get a pace for each session', done: Object.values(s.mine).some((m) => !!m.aim) },
    { key: 'workout', title: 'Do your first workout', sub: 'Your plan is in the Train tab', done: s.extras.length > 0 || Object.values(s.done).some((l) => l.length > 0) },
  ];
  // Obstacle races and ultras have no goal times.
  return race && !canAim(race.type) ? steps.filter((x) => x.key !== 'goal') : steps;
}
