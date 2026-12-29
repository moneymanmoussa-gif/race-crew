import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { openSession } from '@/components/training';
import { Bib, Button, Row, s, Screen, success, T } from '@/components/ui';
import { dateRange, monday, toGo } from '@/lib/dates';
import { planWeek } from '@/lib/plan';
import { findPerson, findRace, firstName } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import { LEVELS } from '@/lib/types';

/** A plan a friend sent, to look over before saying yes. */
export default function PlanPreview() {
  const { from, race: id } = useLocalSearchParams<{ from: string; race: string }>();
  const { state, answerPlan } = useStore();
  const plan = state.plans.find((p) => p.from === from && p.race === id);
  const race = findRace(state, id);
  const friend = findPerson(state, from);
  if (!plan || !race || !friend) return <Screen sheet><View style={s.between}><T kind="title">Training plan</T><Close /></View><T>This plan is no longer waiting for you.</T></Screen>;
  const name = firstName(friend);
  const week = planWeek(race, plan.level);
  const mine = state.mine[race.id];
  const answer = async (yes: boolean) => {
    const sent = answerPlan(from, race.id, yes);
    if (yes) success();
    if (!(await sent)) return;
    if (yes) router.dismissTo({ pathname: '/train', params: { race: race.id } });
    else router.back();
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{name}’s plan</T>
        <Close />
      </View>
      <Bib race={race.name} name={`Train with ${name}`} size={48} foot={`${dateRange(race)} · ${toGo(race)}`} />
      <T>{LEVELS[plan.level]} plan, {week.length} weeks, {week.sessions.length} sessions a week. {week.note}</T>
      {mine && mine.stage > 0 && mine.level !== plan.level && <T kind="bold">You’re on this race already. Saying yes switches you to the {LEVELS[plan.level].toLowerCase()} plan.</T>}
      <View style={s.pair}>
        <Button style={s.flex} title="Train together" onPress={() => { answer(true); }} />
        <Button style={s.flex} quiet title="Not now" onPress={() => { answer(false); }} />
      </View>
      <View>
        <T kind="heading">This week</T>
        {week.sessions.map((x, i) => <Row key={x.day + x.title} first={!i} title={x.title} sub={`${x.day} · ${inUnits(x.detail, state.units)}`} onPress={() => openSession(race, plan.level, monday(), i)} />)}
      </View>
      <T kind="small">Example plan, not written by a coach. Skip a session if something hurts, and check with a doctor before you start if you have a health condition.</T>
    </Screen>
  );
}
