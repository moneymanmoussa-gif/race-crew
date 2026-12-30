import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Sources } from '@/components/plan-bits';
import { Close } from '@/components/race-bits';
import { Check, Icon, s, Screen, success, Switch, T, tap, useColors } from '@/components/ui';
import { ask, tell } from '@/lib/ask';
import { format, iso, midnight, parse } from '@/lib/dates';
import { canMove, spots, type Spot } from '@/lib/days';
import { MOVING } from '@/lib/library';
import { planWeek } from '@/lib/plan';
import { findRace, listNames } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';

/** Pick another day for one session, for this week or for every week. */
export default function Move() {
  const { race: id, week, i: n, every: e } = useLocalSearchParams<{ race: string; week: string; i: string; every?: string }>();
  const { state, move } = useStore();
  const c = useColors();
  const race = findRace(state, id), mine = state.mine[id], i = Number(n);
  const [how, setHow] = useState<'once' | 'every'>(e ? 'every' : 'once');
  const session = race && mine?.stage && planWeek(race, mine.level, parse(week)).sessions[i];
  if (!race || !session || !canMove(race, week, session)) return <Screen sheet><View style={s.between}><T kind="title">Move a session</T><Close /></View><T>This session can’t be moved.</T></Screen>;
  // Ticked off already: this asks which day that was. The usual days can still change.
  const ticked = (state.done[`${id}|${week}`] ?? []).includes(i), done = ticked && !e, every = !done && how === 'every', today = iso(midnight());
  const go = (spot: Spot, both: boolean) => {
    const from = move(race, week, i, spot.to, { both, every });
    success();
    if (every && from !== week) tell(`Starts ${format(parse(from), { weekday: 'long', month: 'long', day: 'numeric' })}`, 'Part of this week is behind you already, so this week stays as it is.');
    router.back();
  };
  const pick = (spot: Spot) => {
    if (spot.here) return router.back();
    if (!spot.there.length) return go(spot, false);
    if (!spot.swap) return go(spot, true);
    const names = listNames(spot.there.map((x) => x.q.title));
    ask(`${spot.name} has ${names}`, undefined, [{ text: 'Swap the two days', onPress: () => go(spot, false) }, { text: `Do both on ${spot.name}`, onPress: () => go(spot, true) }]);
  };
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{done ? 'Which day did you do it?' : `Move ${session.title}`}</T>
          <T>{done ? session.title : inUnits(session.detail, state.units)}</T>
        </View>
        <Close />
      </View>
      {!ticked && <Switch items={[['once', 'Just this week'], ['every', 'Every week']] as const} value={how} onChange={setHow} />}
      <View accessibilityRole="radiogroup">
        {spots(state, race, week, i, every).map((spot, k) => {
          const title = every ? spot.name : spot.date === today ? 'Today' : format(parse(spot.date), { weekday: 'long', month: 'short', day: 'numeric' });
          const on = spot.there.length ? listNames(spot.there.map((x) => x.q.title)) : spot.here ? '' : 'Nothing planned';
          return (
            <Pressable
              key={spot.to} accessibilityRole="radio" accessibilityState={{ checked: spot.here }} aria-checked={spot.here} onPress={() => { tap(); pick(spot); }}
              style={({ pressed }) => [s.row, { borderTopColor: c.rule, borderTopWidth: k ? StyleSheet.hairlineWidth : 0 }, pressed && { opacity: 0.6 }]}>
              <Check on={spot.here} />
              <View style={s.flex}>
                <T kind="bold">{title}</T>
                <T kind="small">{[spot.here ? `${session.title} is here now` : '', on].filter(Boolean).join(', with ')}</T>
                {!!spot.tight && (
                  <View style={{ flexDirection: 'row', gap: 6, paddingTop: 2 }}>
                    <Icon ios="exclamationmark.triangle.fill" web="warning" size={15} color={c.red} />
                    <T kind="small" color={c.ink} style={s.flex}>{spot.tight}</T>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
      {!done && <Sources title="Why the spacing matters" note="Leave at least one easy day between hard ones, and after your long day." keys={MOVING} />}
    </Screen>
  );
}
