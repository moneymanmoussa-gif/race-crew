import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Close } from '@/components/race-bits';
import { openSession } from '@/components/training';
import { Check, FIXED, Icon, Row, s, Screen, T, tap, useColors } from '@/components/ui';
import { dateRange, format, monday, parse } from '@/lib/dates';
import { wholePlan } from '@/lib/plan';
import { findRace, goalOn, me } from '@/lib/select';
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
                  <T kind="small">{past && at < began ? 'Before you started' : past || current ? (state.rests.includes(at) ? 'Week off' : done.length >= goal ? `Goal hit, ${done.length} done` : `${done.length} of ${goal} done`) : `${week.phase === 'Recovery week' ? 'Recovery week. ' : ''}${big.title}: ${big.detail}`}</T>
                </View>
                <Icon ios={on ? 'chevron.up' : 'chevron.down'} web={on ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={16} color={c.dim} />
              </Pressable>
              {on && (
                <View style={[s.card, { backgroundColor: c.soft, paddingVertical: 4, marginBottom: 10 }]}>
                  {week.sessions.map((q, k) => (
                    <Row
                      key={q.day + q.title} first={!k} title={q.title} sub={`${q.day} · ${q.detail}`} onPress={() => openSession(race, mine.level, at, k)}
                      left={past || current ? <View accessible accessibilityLabel={done.includes(k) ? 'Done' : 'Not done'}><Check on={done.includes(k)} /></View> : undefined}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
      <T kind="small">Example plan, not written by a coach.</T>
    </Screen>
  );
}
