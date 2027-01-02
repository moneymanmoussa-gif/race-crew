export type RaceType = 'hyrox' | 'marathon' | 'half' | 'full' | 'mid' | 'obstacle' | 'ultra';
/** 0 interested, 1 committed, 2 registered, 3 finished */
export type Stage = 0 | 1 | 2 | 3;
export type Level = 0 | 1 | 2;

export type Race = {
  id: string;
  type: RaceType;
  name: string;
  /** Short name for the bib on the map */
  label: string;
  /** What its organizer calls it, and their website, when the app has a plain name for it. Only for the small print of the race page. */
  real?: { name: string; site: string };
  city: string;
  /** Local dates as YYYY-MM-DD. `end` is empty for one-day races. */
  start: string;
  end: string;
  lat: number;
  lon: number;
  dist: string;
  site: string;
  /** I added it */
  mine?: boolean;
  /** Only people who were invited can see it */
  private?: boolean;
  /** Where to meet, how to sign up. Only for races people add, like everything below. */
  note?: string | null;
  /** Where it starts, in words */
  place?: string | null;
  /** The pin is on the start line. Without this it stands in the middle of the city. */
  exact?: boolean;
  /** The date it was before whoever added it changed it */
  was?: string | null;
  /** On a private race I added: friends I invited who have not joined */
  asked?: string[];
};

export type Person = {
  id: string;
  name: string;
  home: string;
  races: Entry[];
  /** Session numbers done this week, by race */
  done: Record<string, number[]>;
  friend: boolean;
  /** What they use, by race type and gear slot, for example "marathon|shoes" */
  gear: Record<string, string>;
  /** Races they finished and chose to show, newest first */
  medals: Medal[];
  /** Friends only: sessions done in earlier weeks, by race and Monday */
  history: Record<string, Record<string, number>>;
  /** Friends only: Mondays of weeks they took off */
  rests: string[];
  /** Friends only: how their sessions went over the last eight weeks, by race|week|session */
  logs: Record<string, Workout>;
  /** Friends only: workouts outside the plan, newest first */
  extras: Extra[];
  /** Friends only: challenges won */
  wins: number;
  /** Is this a friend who takes nudges? */
  nudges: boolean;
  /** The race they train for first. Friends only, and empty when the app picks. */
  main?: string | null;
  /** Friends only: the run clubs they run with, by id, the newest first */
  clubs: string[];
  /** Friends only: their name is gold until this day */
  gold?: string | null;
};
/** `goal` is how many sessions a week they aim for. Empty means all of them. */
export type Entry = { race: string; stage: Stage; level: Level; goal: number | null };

/** Apps that can add my workouts by themselves */
export type Source = 'garmin';
/** A workout the way Garmin sends it. `sport` is their word for it, and `start` is local time as YYYY-MM-DDTHH:MM. */
export type Activity = { id: string; source: Source; sport: string; start: string; meters: number | null; secs: number | null };

/** How a session went. Everything is optional. `feel` picks the words from FEELS, and `from` is the app that sent it. */
export type Workout = { meters: number | null; secs: number | null; feel: number | null; note: string | null; from?: Source };
export type Units = 'mi' | 'km';
export type ExtraKind = 'run' | 'ride' | 'swim' | 'gym';
/** A workout outside the plan. `day` is YYYY-MM-DD. */
export type Extra = { id: string; kind: ExtraKind; day: string; log: Workout };

/** What a challenge counts: workouts, meters run, or seconds trained */
export type Measure = 'sessions' | 'miles' | 'time';
export type Challenge = {
  id: string;
  measure: Measure;
  /** The Monday it starts. It ends on a Sunday. */
  starts: string;
  weeks: number;
  /** Scores are final */
  done: boolean;
  /** 0 I am asked, 1 I am in */
  state: 0 | 1;
  from: string | null;
  size: number;
  /** Who else has been asked and has not answered */
  asked: string[];
  /** Everyone in it. They may not all be my friends, so this has their names. */
  board: { id: string; name: string; score: number; won: boolean }[];
};

/** A friend asking me to train. `note` picks the words from NUDGES. */
export type Nudge = { from: string; race: string; note: number; at: string };
/** A nudge I sent. `did` is the first session they did after it, as week|session. */
export type Nudged = { to: string; race: string; at: string; did: string | null };

/** A good luck message to me */
export type Wish = { from: string; race: string; text: string; at: string };

export type ClubTag = 'all' | 'social' | 'track' | 'trail' | 'lgbtq';
/** Days like "Mon Wed", then HH:MM, "morning", "evening" or empty, then the place and anything extra */
export type ClubRun = [days: string, time: string, place: string, extra?: string];
export type Club = { id: string; name: string; /** A key of CITIES */ city: string; runs: ClubRun[]; cost?: string; tags?: ClubTag[]; about?: string; site?: string };

/** 0 none, 1 finisher, 2 silver, 3 gold, 4 elite */
export type Rank = 0 | 1 | 2 | 3 | 4;
export type Medal = {
  id: string;
  type: RaceType;
  name: string;
  /** YYYY-MM-DD */
  date: string;
  /** Finish time in seconds, if they gave one */
  secs: number | null;
  /** What hangs on the profile. Gold and elite only come after a check. */
  rank: Rank;
  shown: boolean;
  /** Matched to the official result */
  verified: boolean;
  /** Only on my own medals: what the time is worth, whether a check is waiting, and why one did not match */
  goal?: Rank;
  waiting?: boolean;
  note?: string | null;
  /** The race in the app, on my own medals */
  race?: string | null;
};
/** Whose times to compare mine with. Others only learn it when I let them compare with me. */
export type Division = '' | 'm' | 'w';

/** Something a friend did. `item` is race|id|stage, done|race|week|session, gear|type|slot|item or medal|type|rank|name, extra|id|kind or win|id|measure|score or club|id. */
export type Act = { who: string; item: string; at: string; fives: string[]; comments: Comment[]; log?: Workout | null };
/** Written under something in the feed */
export type Comment = { id: string; who: string; text: string; at: string };

/** Training together at a set time and place. `time` is HH:MM, local to the place. */
export type Meet = {
  id: string; kind: ExtraKind; day: string; time: string; place: string; note: string | null; host: string;
  /** 0 I am asked, 1 I am going */
  state: 0 | 1;
  /** Everyone going, with anyone I cannot see */
  size: number;
  going: { id: string; name: string }[];
  /** When I host: who has not answered */
  asked: string[];
};
/** A training plan a friend sent me */
export type SentPlan = { from: string; race: string; level: Level };

/** Someone called out for a race: their name on its bib, and 48 hours to answer. `to` is empty for someone without the app, and then only this phone knows about it, by `name`. */
export type Callout = { from: string; to: string; name?: string; race: string; at: string; /** 0 no answer yet, 1 in, 2 dodged */ answer: 0 | 1 | 2 };

/** One of my three golden bibs. The code is there while it can be used, and `who` has it while we are friends. */
export type Golden = { n: number; code: string | null; used: string | null; who: string | null };

export type Post = { id: string; race: string; who: string; text: string; at: string };

export type State = {
  onboarded: boolean;
  name: string;
  home: string;
  level: Level;
  /** Friends may nudge me */
  nudgeable: boolean;
  /** People who are not my friends may compare with me */
  comparable: boolean;
  /** The race I train for first. Null lets the app pick. */
  main: string | null;
  /** The run clubs I run with, by id, the newest first. Friends see them. */
  clubs: string[];
  /** Cities I put on my map. Only I see them. */
  cities: string[];
  /** `aim` is the finish time I want, in seconds. Only I see it. */
  mine: Record<string, { stage: Stage; level: Level; goal: number | null; bib: string; aim?: number | null }>;
  /** The days I moved sessions to, by race: for one week, and for every week from a Monday on. See days.ts. Only I see it. */
  days: Record<string, { week: Record<string, string>; from: Record<string, string> }>;
  /** Ticked session numbers, keyed by race id and the Monday of that week */
  done: Record<string, number[]>;
  /** How my sessions went, by race|week|session */
  logs: Record<string, Workout>;
  extras: Extra[];
  challenges: Challenge[];
  /** Challenges I won */
  wins: number;
  gear: Record<string, boolean>;
  extraGear: Record<string, string[]>;
  posts: Post[];
  cheers: Record<string, boolean>;
  added: Race[];
  /** Cheers I got this week */
  cheered: number;
  /** Everyone else I may see */
  people: Person[];
  /** How many have committed to each race, including people I cannot see. Empty in the demo. */
  counts: Record<string, number>;
  blocked: { id: string; name: string }[];
  /** My friend code */
  code: string;
  /** People who asked to be my friend */
  asks: { id: string; name: string; home: string }[];
  /** People I asked, still waiting */
  asked: string[];
  plans: SentPlan[];
  /** Friends who called me out, and whoever I called out */
  callouts: Callout[];
  /** My name is gold until this day */
  gold: string | null;
  /** My three golden bibs, once I have opened them. The names I put on them and the ones I have seen come in stay on this phone. */
  golden: Golden[];
  goldenTo: Record<string, string>;
  goldenSeen: number[];
  /** Private races friends invited me to */
  raceAsks: { race: string; from: string }[];
  /** Plans I sent */
  sent: { to: string; race: string }[];
  feed: Act[];
  /** The last comment I have seen under something in the feed, by who and item. Kept on the phone. */
  read: Record<string, string>;
  /** Who had high fived the things I did when I last looked, by who and item. Kept on the phone. */
  fived: Record<string, string[]>;
  /** The newest post I have seen in each crew chat, by race. Kept on the phone. */
  chats: Record<string, string>;
  meets: Meet[];
  /** What I use. Same keys as Person.gear */
  picks: Record<string, string>;
  medals: Medal[];
  division: Division;
  /** I may check other people's results, and how many are waiting */
  reviewer: boolean;
  toCheck: number;
  /** Mondays of weeks I took off */
  rests: string[];
  nudges: Nudge[];
  nudged: Nudged[];
  wishes: Wish[];
  /** Good luck messages I sent */
  wished: { to: string; race: string; text: string }[];
  /** The hour this phone reminds me on training days. Never leaves the phone. */
  remind: number | null;
  /** Notifications on this phone. Empty until I said yes or no. */
  push: '' | 'on' | 'off';
  /** Which ones I want, on every phone: friends and invitations, and cheers like high fives and comments */
  pushAsks: boolean;
  pushCheers: boolean;
  /** Miles or km. Kept on the phone. */
  units: Units;
  /** The friend whose code I signed up with, by the race they invited me to. Kept on the phone. */
  invitedBy: Record<string, { id: string; name: string }>;
  /** The getting started list was put away on this phone */
  startHidden: boolean;
  /** Apps I connected, and when they last sent something. Only in the demo so far, see docs/connect-apps.md. */
  links: Partial<Record<Source, { last: string | null }>>;
  /** Everything those apps sent, by id, so nothing is added twice or comes back after I remove it */
  seen: string[];
  /** The version of the terms I agreed to. Null when there is nothing to ask, like in the demo. */
  agreed: string | null;
  /** Race Crew Plus, as the offer and the day it started, see plus.ts. Only in the demo until payments are set up. */
  plus: string | null;
  /** Remind me before the free week ends */
  plusRemind: boolean;
};

/** Someone in a list of people to compare with, with their best race of that kind. */
export type Listed = {
  id: string; name: string; home: string; friend: boolean; field: Division | null;
  race: string; date: string; secs: number | null; rank: Rank; verified: boolean;
  /** Checked finishes, which is what counts for obstacle races and ultras */
  finishes: number;
};
/** One person's medals and their last eight full weeks. A session for a race I may not see only has its kind. */
export type Athlete = {
  id: string; name: string; home: string; friend: boolean; main: string | null;
  gear: Person['gear']; medals: Medal[];
  sessions: { week: string; kind: ExtraKind | null; meters: number | null; secs: number | null; race?: string; level?: Level; session?: number }[];
  extras: { week: string; kind: ExtraKind; meters: number | null; secs: number | null }[];
};

/** Someone's result to compare with the official one. Reviewers only. */
export type Claim = {
  medal: string; sent: string; person: string; name: string; age: number; bib: string; link: string; field: Division | null;
  goal: Rank; race: string; type: RaceType; date: string; secs: number | null;
  /** Another medal uses this bib on the same day */
  clash: boolean;
};

export const EMPTY: State = {
  onboarded: false,
  name: '',
  home: 'Denver',
  level: 0,
  nudgeable: true,
  comparable: false,
  main: null,
  clubs: [],
  cities: [],
  mine: {},
  days: {},
  done: {},
  logs: {},
  extras: [],
  challenges: [],
  wins: 0,
  gear: {},
  extraGear: {},
  posts: [],
  cheers: {},
  added: [],
  cheered: 0,
  people: [],
  counts: {},
  blocked: [],
  code: '',
  asks: [],
  asked: [],
  plans: [],
  callouts: [],
  gold: null,
  golden: [],
  goldenTo: {},
  goldenSeen: [],
  raceAsks: [],
  sent: [],
  feed: [],
  read: {},
  fived: {},
  chats: {},
  meets: [],
  picks: {},
  medals: [],
  division: '',
  reviewer: false,
  toCheck: 0,
  rests: [],
  nudges: [],
  nudged: [],
  wishes: [],
  wished: [],
  remind: null,
  push: '',
  pushAsks: true,
  pushCheers: true,
  units: 'mi',
  invitedBy: {},
  startHidden: false,
  links: {},
  seen: [],
  agreed: null,
  plus: null,
  plusRemind: false,
};

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
export const STAGES = ['Interested', 'Committed', 'Registered', 'Finished'] as const;

/** `clubs` shows run clubs instead of races. */
/** Whose friend code this is, and the races they invited people to. `gold` is which of their three golden bibs it was on, if it was. */
export type Inviter = { id: string; name: string; races: string[]; gold?: number };

export type Filter = 'all' | 'friends' | 'clubs' | 'hyrox' | 'marathon' | 'half' | 'tri' | 'obstacle' | 'ultra';

/** Plain words for each kind of race. Brands of race companies are trademarks, so they are not used anywhere people can see: see `also.ts`. */
export const TYPES: Record<RaceType, { name: string; short: string; filter: Filter; weeks: number; ios: string; web: string }> = {
  hyrox: { name: 'Hybrid race', short: 'Hybrid', filter: 'hyrox', weeks: 12, ios: 'dumbbell.fill', web: 'fitness_center' },
  marathon: { name: 'Marathon', short: 'Marathon', filter: 'marathon', weeks: 16, ios: 'figure.run', web: 'directions_run' },
  half: { name: 'Half marathon', short: 'Half', filter: 'half', weeks: 12, ios: 'figure.run', web: 'directions_run' },
  full: { name: 'Full triathlon', short: 'Full tri', filter: 'tri', weeks: 24, ios: 'figure.open.water.swim', web: 'pool' },
  mid: { name: 'Half triathlon', short: 'Half tri', filter: 'tri', weeks: 16, ios: 'figure.open.water.swim', web: 'pool' },
  obstacle: { name: 'Obstacle race', short: 'Obstacle', filter: 'obstacle', weeks: 10, ios: 'figure.climbing', web: 'landscape' },
  ultra: { name: 'Ultra', short: 'Ultra', filter: 'ultra', weeks: 20, ios: 'mountain.2.fill', web: 'terrain' },
};

export const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['friends', 'Friends'],
  ['hyrox', 'Hybrid'],
  ['marathon', 'Marathon'],
  ['half', 'Half marathon'],
  ['tri', 'Triathlon'],
  ['obstacle', 'Obstacle'],
  ['ultra', 'Ultra'],
];
