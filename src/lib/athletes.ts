import { LIVE, rpc } from './backend';
import { monday } from './dates';
import { demoAthlete, demoAthletes } from './sample';
import type { Athlete, Division, Listed, RaceType } from './types';

export type Lists = { top: Listed[]; near: Listed[] };
/** People who let others compare. `secs` is the slowest time that still counts as ahead of me. */
export const getAthletes = (type: RaceType, field: Division, secs: number | null): Promise<Lists> =>
  LIVE ? rpc<Lists>('athletes', { p_type: type, p_field: field || null, p_secs: secs }) : Promise.resolve(demoAthletes(type, field, secs));
export const getAthlete = (id: string): Promise<Athlete> => (LIVE ? rpc<Athlete>('athlete', { p_user: id, p_week: monday() }) : Promise.resolve(demoAthlete(id)));
