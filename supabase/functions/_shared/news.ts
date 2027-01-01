// What a notification says and what it opens. The function that sends them, the demo and the tests share this, so it needs nothing else.
// It never says what someone wrote, and never names a private race: a lock screen can be read by anyone.

/** What happened, the way take_pushes in supabase/migrations/0023_push.sql hands it over. `race` is empty for a private one. */
export type News = { kind: string; who?: string | null; race?: string | null; id?: string | null; about?: string | null; n?: number | null };
export type Said = { title: string; body: string; /** The screen it opens */ opens: string };

const DOING: Record<string, string> = { run: 'run', ride: 'ride', swim: 'swim', gym: 'gym session' };
const COUNTS: Record<string, string> = { sessions: 'Most workouts', miles: 'Most miles run', time: 'Most time training' };
const FOR: Record<string, string> = { done: 'your workout', extra: 'your workout', medal: 'your medal', race: 'the race you picked', win: 'the challenge you won', club: 'your run club', gear: 'your gear' };
/** The kinds someone can turn off by themselves. The rest is about friends and invitations. The database has the same list. */
export const CHEERS = ['five', 'comment', 'reply', 'wish', 'nudge'];
/** The same lines as in the app. A test keeps the two alike. */
export const NUDGED = ['Time to get a session in', 'I’m training today. Join me?', 'You’re close to your goal. Finish it', 'We miss you out there. Start small'];

const onDay = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const atHour = (time: string) => { const [h, m] = time.split(':'); return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'am' : 'pm'}`; };
/** "run|2027-01-09|08:00" */
const meet = (about = '') => { const [kind, day, time] = about.split('|'); return { what: DOING[kind] ?? 'workout', when: day && time ? `${onDay(day)} at ${atHour(time)}` : '' }; };

/** Null for something this version has never heard of. Then nothing is sent. */
export function words({ kind, who, race, id, about, n }: News): Said | null {
  const name = who || 'A friend', it = race || 'a private race', page = id ? `/race/${id}` : '/friends', m = meet(about ?? '');
  switch (kind) {
    case 'ask': return { title: `${name} wants to be friends`, body: 'Say yes and you see each other’s races and training.', opens: '/friends' };
    case 'friends': return { title: `You and ${name} are friends`, body: 'You can see each other’s races and training now.', opens: '/friends' };
    case 'golden': return { title: `${name} used your golden bib`, body: 'You’re friends now, and their name is gold for a year.', opens: '/friends' };
    case 'callout': return { title: `${name} called you out`, body: `For ${it}. You have 48 hours to say you’re in.`, opens: '/friends' };
    case 'in': return { title: `${name} is in`, body: `They said yes to ${it}.`, opens: page };
    case 'dodge': return { title: `${name} dodged`, body: `They said no to ${it}. Your bib’s still here.`, opens: page };
    case 'plan': return { title: `${name} sent you a training plan`, body: `Train together for ${it}.`, opens: '/friends' };
    case 'race': return { title: `${name} invited you to a private race`, body: 'Open Friends to see which one.', opens: '/friends' };
    case 'moved': return race && about ? { title: `New date for ${race}`, body: `It’s on ${onDay(about)} now.`, opens: page } : { title: 'A race you’re on has a new date', body: 'Open it to see when.', opens: page };
    case 'meet': return { title: `${name} wants to train with you`, body: `A ${m.what} on ${m.when}.`, opens: '/friends' };
    case 'coming': return { title: `${name} is coming`, body: `To your ${m.what} on ${m.when}.`, opens: '/friends' };
    case 'off': return { title: `${name} called off the ${m.what}`, body: `The one on ${m.when}.`, opens: '/friends' };
    case 'challenge': return { title: `${name} challenges you`, body: `${COUNTS[about ?? ''] ?? 'Most training'} in ${n === 1 ? 'one week' : n === 2 ? 'two weeks' : 'four weeks'}.`, opens: '/friends' };
    case 'five': return { title: `High five from ${name}`, body: `For ${FOR[about ?? ''] ?? 'your training'}.`, opens: '/friends' };
    case 'comment': return { title: `${name} wrote to you`, body: 'Open Friends to read it.', opens: '/friends' };
    case 'reply': return { title: `${name} wrote back`, body: 'Open Friends to read it.', opens: '/friends' };
    case 'wish': return { title: `${name} wished you luck`, body: `For ${it}. Open it to read what they wrote.`, opens: id ? `/race-week?race=${id}` : '/train' };
    case 'nudge': return { title: `${name} nudged you`, body: `${NUDGED[n ?? 0] ?? NUDGED[0]}.`.replace(/([?.])\.$/, '$1'), opens: '/train' };
    case 'verified': return { title: 'Your result is verified', body: `${about || 'Your medal'} has its tick now.`, opens: '/you' };
    case 'unmatched': return { title: 'We couldn’t match your result', body: `Open ${about || 'your medal'} to see why.`, opens: '/you' };
    case 'check': return { title: 'A result to check', body: 'Someone is waiting for their medal.', opens: '/review' };
    case 'report': return { title: 'Someone sent a report', body: 'We promise to look at every one within 24 hours.', opens: '/you' };
    default: return null;
  }
}

/** Is it between 10 pm and 7 am there? */
export function isNight(zone: string, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: zone }).format(now));
  return hour >= 22 || hour < 7;
}
