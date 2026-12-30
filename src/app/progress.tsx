import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { WeekChart } from '@/components/chart';
import { openPlus, useLocked } from '@/components/plus-bits';
import { Close } from '@/components/race-bits';
import { RaceMedal } from '@/components/race-medal';
import { openExtra, openWorkouts } from '@/components/training';
import { Button, Chips, Row, s, Screen, Switch, T } from '@/components/ui';
import { format, monday, parse } from '@/lib/dates';
import { clock, typeRank } from '@/lib/medals';
import { bests, looks, say, sum, trend, weeksBack, type Look } from '@/lib/progress';
import { findRace, ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import { TYPES } from '@/lib/types';
import { totalsLine } from '@/lib/workout';

/** Keeps "7 h 6 min" on one line */
const whole = (text: string) => text.replace(/ /g, '\u00a0');

/** My training over the last twelve weeks, and my best race times. */
export default function Progress() {
  const { state } = useStore();
  const [look, setLook] = useState<Look>('count');
  const [pick, setPick] = useState(() => monday());
  const [long, setLong] = useState(false), locked = useLocked(), span = long && !locked ? 26 : 12;
  const weeks = weeksBack(state, span), kinds = looks(weeks);
  // A kind can go away when its only workout is removed.
  const shown = kinds.some(([k]) => k === look) ? look : 'count';
  const at = weeks.find((w) => w.week === pick) ?? weeks.at(-1)!;
  const all = weeks.flatMap((w) => w.list), line = trend(shown, weeks, state.units), top = bests(state.medals);
  const detail = [shown !== 'count' && say('count', at.list.length, state.units), totalsLine(at.list, state.units)].filter(Boolean).join(' · ').split(' · ').map(whole).join(' · ');
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Your progress</T>
        <Close />
      </View>
      {all.length ? (
        <>
          <Switch items={[['12', '12 weeks'], ['26', locked ? 'Half a year (Plus)' : 'Half a year']] as const} value={span === 26 ? '26' : '12'} onChange={(k) => { if (k === '26' && locked) openPlus('trends'); else setLong(k === '26'); }} />
          {kinds.length > 1 && <Chips items={kinds} value={shown} onChange={setLook} />}
          <View>
            <T kind="bold">{at.week === monday() ? 'This week' : `Week of ${format(parse(at.week))}`}</T>
            <T kind="title">{say(shown, sum(shown, at.list), state.units)}</T>
            <T kind="small">{detail || (at.week === monday() ? 'The week is still young.' : 'A quiet week.')}</T>
            <WeekChart weeks={weeks} look={shown} units={state.units} pick={at.week} onPick={setPick} />
          </View>
          {!!line && <T>{line}</T>}
          <View>
            <T kind="heading">Last {span} weeks</T>
            <T>{[say('count', all.length, state.units), totalsLine(all, state.units)].filter(Boolean).join(' · ').split(' · ').map(whole).join(' · ')}</T>
            {kinds.length === 1 && <T kind="small">Add a distance or time to a workout to see more here.</T>}
          </View>
          <Button quiet title="See all my workouts" onPress={() => openWorkouts(ME)} />
        </>
      ) : (
        <>
          <T>Your weeks show up here as you train. Tick off a session in the Train tab, or log a workout.</T>
          <Button title="Log a workout" onPress={() => openExtra()} />
        </>
      )}
      {!!top.length && (
        <View>
          <T kind="heading">Best times</T>
          {top.map(({ type, medal, line: gained }, i) => (
            <Row
              key={type} first={!i} title={TYPES[type].name} left={<RaceMedal {...medal} city={findRace(state, medal.race ?? '')?.city} rank={typeRank(type, state.medals)} size={54} strap={0.14} label="" />}
              sub={[`${medal.name}, ${format(parse(medal.date), { month: 'short', year: 'numeric' })}`, gained].filter(Boolean).join('\n')} right={<T kind="sub">{clock(medal.secs)}</T>}
              onPress={() => router.push({ pathname: '/log', params: { person: ME } })}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
