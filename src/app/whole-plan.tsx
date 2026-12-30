import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { openPlans, ReadyCard, Sources } from '@/components/plan-bits';
import { Close } from '@/components/race-bits';
import { MedalCard } from '@/components/race-medal';
import { openSession } from '@/components/training';
import { Button, Check, FIXED, Icon, Row, s, Screen, T, tap, useColors } from '@/components/ui';
import { dateRange, format, isPast, monday, parse } from '@/lib/dates';
import { BUILT_ON } from '@/lib/library';
import { myWeek } from '@/lib/days';
import { weekTotal, wholePlan } from '@/lib/plan';
import { findRace, goalOn, me } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import { LEVELS } from '@/lib/types';

/** Every week of my plan, from the first to race day. */
export default function WholePlan() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state } = useStore();
  const c = useColors();
  const race = findRace(state, id);
  const mine = race && state.mine[race.id];
  const now = monday();
  const [open, setOpen] = useState(now);
  if (!race || !mine) return <Screen sheet><View style={s.between}><T kind="title">Training plan</T><Close /></View><T>Commit to this race to see its plan.</T></Screen>;
  const self = me(state);
  const all = wholePlan(race, mine.level);
  // Weeks before my first session are not weeks I missed.
  const began = Object.keys(state.done).filter((k) => k.startsWith(`${race.id}|`) && state.done[k].length).map((k) => k.split('|')[1]).sort()[0] ?? now;
  // A recovery week belongs to the part of the plan it sits in.
  const phaseOf = (i: number): string => { const p = all[i]?.week.phase; return p === 'Recovery week' ? phaseOf(i - 1) : p; };
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Your whole plan</T>
          <T>{race.name} · {dateRange(race)}</T>
          <T kind="small">{LEVELS[mine.level]} plan</T>
        </View>
        <Close />
      </View>
      <ReadyCard race={race} />
      <View>
        {all.map(({ monday: at, week }, i) => {
          const done = state.done[`${race.id}|${at}`] ?? [];
          const goal = goalOn(self, race, parse(at));
          const past = at < now, current = at === now;
          const big = [...week.sessions].reverse().find((q) => /^(Long|Race)/.test(q.title) || q.title === 'Trail run') ?? week.sessions.at(-1)!;
          const on = open === at;
          return (
            <View key={at}>
              {phaseOf(i) !== phaseOf(i - 1) && <T kind="heading" style={{ paddingTop: i ? 18 : 0, paddingBottom: 6 }}>{week.phase}</T>}
              <Pressable
                accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => { tap(); setOpen(on ? '' : at); }}
                style={({ pressed }) => [s.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.rule }, pressed && { opacity: 0.6 }]}>
                <View style={{ width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: current ? FIXED.red : c.soft }}>
                  <T kind="heading" maxFontSizeMultiplier={1.2} color={current ? FIXED.white : c.ink}>{week.number}</T>
                </View>
                <View style={s.flex}>
                  <T kind="bold">{current ? 'This week' : `Week of ${format(parse(at))}`}</T>
                  <T kind="small">{past && at < began ? 'Before you started' : past || current ? (state.rests.includes(at) ? 'Week off' : done.length >= goal ? `Goal hit, ${done.length} done` : `${done.length} of ${goal} done`) : `${week.phase === 'Recovery week' ? 'Recovery week. ' : ''}${big.title}: ${inUnits(big.detail, state.units)}`}</T>
                </View>
                <Icon ios={on ? 'chevron.up' : 'chevron.down'} web={on ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={16} color={c.dim} />
              </Pressable>
              {on && (
                <View style={[s.card, { backgroundColor: c.soft, paddingVertical: 4, marginBottom: 10 }]}>
                  <View style={{ paddingTop: 10, paddingBottom: 4 }}>
                    <T>{week.note}</T>
                    {!!weekTotal(week, state.units) && <T kind="small">{weekTotal(week, state.units)}</T>}
                  </View>
                  {myWeek(state, race, at).map(({ q, i: k, day }) => (
                    <Row
                      key={q.day + q.title} title={q.title} sub={`${day} · ${inUnits(q.detail, state.units)}`} onPress={() => openSession(race, mine.level, at, k)}
                      left={past || current ? <View accessible accessibilityLabel={done.includes(k) ? 'Done' : 'Not done'}><Check on={done.includes(k)} /></View> : undefined}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
      {!isPast(race) && <MedalCard race={race} title={`Race day, ${format(parse(race.start), { month: 'long', day: 'numeric' })}`} text="This is what all those weeks are for." />}
      <View style={{ gap: 10 }}>
        <Sources title="What this plan is built on" note="We wrote the plan. These are where its numbers and ideas come from." keys={BUILT_ON[race.type]} />
        <Button quiet title="Plans from other coaches" onPress={() => openPlans(race.type)} />
      </View>
      <T kind="small">Example plan, not written by a coach. Skip a session if something hurts.</T>
    </Screen>
  );
}
