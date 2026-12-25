export type RaceType = 'hyrox' | 'marathon' | 'half' | 'full' | 'mid' | 'obstacle' | 'ultra';
/** 0 interested, 1 committed, 2 registered, 3 finished */
export type Stage = 0 | 1 | 2 | 3;
export type Level = 0 | 1;

export type Race = {
  id: string;
  type: RaceType;
  name: string;
  /** Short name for the bib on the map */
  label: string;
  city: string;
  /** Local dates as YYYY-MM-DD. `end` is empty for one-day races. */
  start: string;
  end: string;
  lat: number;
  lon: number;
  dist: string;
  site: string;
  mine?: boolean;
};

export type Person = {
  id: string;
  name: string;
  home: string;
  races: { race: string; stage: Stage }[];
  level: Level;
  /** Sessions done this week, by race */
  done: Record<string, number>;
};

export type Post = { id: string; race: string; who: string; text: string; at: string };

export type State = {
  onboarded: boolean;
  name: string;
  home: string;
  level: Level;
  /** Everyone can see me on the map, or only people on my races */
  open: boolean;
  mine: Record<string, { stage: Stage; bib: string; time: string }>;
  /** Ticked session numbers, keyed by race id and the Monday of that week */
  done: Record<string, number[]>;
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
};

export const EMPTY: State = {
  onboarded: false,
  name: '',
  home: 'Denver',
  level: 0,
  open: false,
  mine: {},
  done: {},
  gear: {},
  extraGear: {},
  posts: [],
  cheers: {},
  added: [],
  cheered: 0,
  people: [],
  counts: {},
  blocked: [],
};

export const STAGES = ['Interested', 'Committed', 'Registered', 'Finished'] as const;

export type Filter = 'all' | 'hyrox' | 'marathon' | 'half' | 'tri' | 'obstacle' | 'ultra';

export const TYPES: Record<RaceType, { name: string; filter: Filter; weeks: number; ios: string; web: string }> = {
  hyrox: { name: 'HYROX', filter: 'hyrox', weeks: 12, ios: 'dumbbell.fill', web: 'fitness_center' },
  marathon: { name: 'Marathon', filter: 'marathon', weeks: 16, ios: 'figure.run', web: 'directions_run' },
  half: { name: 'Half marathon', filter: 'half', weeks: 12, ios: 'figure.run', web: 'directions_run' },
  full: { name: 'Ironman', filter: 'tri', weeks: 24, ios: 'figure.open.water.swim', web: 'pool' },
  mid: { name: '70.3', filter: 'tri', weeks: 16, ios: 'figure.open.water.swim', web: 'pool' },
  obstacle: { name: 'Obstacle', filter: 'obstacle', weeks: 10, ios: 'figure.climbing', web: 'landscape' },
  ultra: { name: 'Ultra', filter: 'ultra', weeks: 20, ios: 'mountain.2.fill', web: 'terrain' },
};

export const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['hyrox', 'HYROX'],
  ['marathon', 'Marathon'],
  ['half', 'Half'],
  ['tri', 'Ironman'],
  ['obstacle', 'Obstacle'],
  ['ultra', 'Ultra'],
];
