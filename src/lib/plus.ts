import { iso, midnight, parse } from './dates';
import type { State } from './types';

// Race Crew Plus. Everything people do together stays free, because friends bring friends. Plus is for doing better on race day.
// The reasons and the numbers behind this are in docs/making-money.md.

export type Perk = 'pace' | 'compare' | 'advanced' | 'trends';
export const PERKS: { key: Perk; title: string; text: string; ios: string; web: string }[] = [
  { key: 'pace', title: 'A pace for everything', text: 'Your goal time turns into a pace for each session, and where to be at every point on race day.', ios: 'stopwatch', web: 'timer' },
  { key: 'compare', title: 'See who’s just ahead', text: 'Your times and training next to people a little faster than you, and the best in your kind of race.', ios: 'chart.bar.xaxis', web: 'leaderboard' },
  { key: 'advanced', title: 'Advanced plans', text: 'The hardest level of every plan, for all seven kinds of race.', ios: 'flame.fill', web: 'local_fire_department' },
  { key: 'trends', title: 'Half a year at a glance', text: 'Your last 26 weeks in one chart, so you can see it working.', ios: 'chart.line.uptrend.xyaxis', web: 'trending_up' },
];

export type Offer = 'year' | 'month';
/** What it says before the App Store answers with the real price in someone's own currency. */
export const OFFERS: Record<Offer, { price: string; per: string; note: string }> = {
  year: { price: '$49.99', per: 'a year', note: 'About $4.17 a month' },
  month: { price: '$7.99', per: 'a month', note: 'No free trial' },
};
export const TRIAL = 7;

/** `state.plus` is the offer and the day it started, like "year|2026-12-30". */
export function plusOf(s: Pick<State, 'plus'>, now?: Date): { offer: Offer; since: string; /** The last free day, while there is one */ trial: string | null } | null {
  const [offer, since] = s.plus?.split('|') ?? [];
  if ((offer !== 'year' && offer !== 'month') || !/^\d{4}-\d\d-\d\d$/.test(since ?? '')) return null;
  const end = parse(since);
  end.setDate(end.getDate() + TRIAL);
  return { offer, since, trial: offer === 'year' && midnight(now) < end ? iso(end) : null };
}

/** The full terms of an offer, next to the button. Apple and several states ask for all of it. */
export const fineprint = (offer: Offer) => {
  const { price, per } = OFFERS[offer];
  return `${offer === 'year' ? `Free for ${TRIAL} days, then ${price} ${per}.` : `${price} ${per}, starting today.`} It renews by itself at the same price until you cancel. Cancel any time in your Apple account settings, at least a day before it renews. Apple charges your Apple account.`;
};
