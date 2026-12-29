import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Close, DateTile, RaceRow } from '@/components/race-bits';
import { Button, Icon, s, Screen, success, T, tap, useColors } from '@/components/ui';
import { isPast, toGo } from '@/lib/dates';
import { myRaces } from '@/lib/select';
import { monthMarks, seasonOf, type Stop } from '@/lib/season';
import { useStore } from '@/lib/store';

const pct = (n: number): `${number}%` => `${Math.max(0, Math.min(100, n * 100))}%`;

/** When the plan runs, on the same time line for every race */
function PlanBar({ stop, days }: { stop: Stop; days: number }) {
  const c = useColors();
  const from = stop.from / days, to = stop.to / days;
  return (
    <View style={{ height: 12, justifyContent: 'center' }} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.dim }} />
      <View style={{ position: 'absolute', left: pct(from), width: pct(to - from), height: 8, borderRadius: 4, backgroundColor: stop.main ? c.red : c.blue, opacity: stop.main ? 1 : 0.5 }} />
      <View style={{ position: 'absolute', left: pct(to), marginLeft: -12, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: c.bg, backgroundColor: stop.main ? c.red : c.blue }} />
    </View>
  );
}

/** All my races on one line, and which one I train for first. */
export default function Season() {
  const { state, setMain } = useStore();
  const c = useColors();
  const stops = seasonOf(state), days = Math.max(28, ...stops.map((x) => x.to)), main = stops.find((x) => x.main);
  const maybe = myRaces(state).filter((r) => state.mine[r.id].stage === 0 && !isPast(r));
  const open = (id: string) => router.push({ pathname: '/race/[id]', params: { id } });
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Your season</T>
        <Close />
      </View>
      {main ? (
        <T>{stops.length > 1 ? `You’re training for ${main.race.name} first. Your week, your streak and your friends’ nudges follow that plan.` : `You’re training for ${main.race.name}.`}</T>
      ) : <T>No races yet. Pick one and your season starts here.</T>}
      {stops.length > 0 && (
        <View>
          <View style={{ height: 20 }} accessible={false} importantForAccessibility="no-hide-descendants">
            <T kind="small" allowFontScaling={false} style={{ fontSize: 12 }}>Now</T>
            {monthMarks(days).filter((m) => m.at / days > 0.1 && m.at / days < 0.93).map((m) => (
              <T key={m.at} kind="small" allowFontScaling={false} style={{ position: 'absolute', left: pct(m.at / days), fontSize: 12 }}>{m.name}</T>
            ))}
          </View>
          {stops.map((x, i) => (
            <View key={x.race.id}>
              {!!x.gap && (
                <View style={{ paddingVertical: 10, gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.rule }}>
                  <T kind="small">{x.gap}</T>
                  {!!x.tight && (
                    <View style={[s.card, { backgroundColor: c.soft, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }]}>
                      <Icon ios="exclamationmark.triangle.fill" web="warning" size={18} color={c.red} />
                      <T style={s.flex}>{x.tight}</T>
                    </View>
                  )}
                </View>
              )}
              <View style={{ gap: 8, paddingBottom: 14, paddingTop: i ? 0 : 6 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 12, rowGap: 8 }}>
                  {/* With large text the button drops below, so the name keeps its room */}
                  <Pressable accessibilityRole="button" onPress={() => { tap(); open(x.race.id); }} style={({ pressed }) => [{ flexGrow: 1, flexShrink: 1, flexBasis: 200, flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { opacity: 0.6 }]}>
                    <DateTile race={x.race} mine={x.main} />
                    <View style={s.flex}>
                      <T kind="bold">{x.race.name}</T>
                      <T kind="small">{x.plan}{'\n'}{toGo(x.race)}</T>
                    </View>
                  </Pressable>
                  {stops.length > 1 && (x.main
                    ? <T kind="bold" color={c.red}>Main race</T>
                    : <Button quiet title="Make main" onPress={() => { setMain(x.race.id); success(); }} />)}
                </View>
                <PlanBar stop={x} days={days} />
              </View>
            </View>
          ))}
        </View>
      )}
      {stops.length > 1 && (state.main ? (
        <View style={{ gap: 6 }}>
          <Button quiet title="Let the app pick my main race" onPress={() => { setMain(null); }} />
        </View>
      ) : <T kind="small">We picked the race with the longest plan that has started. You can choose another one.</T>)}
      {!!maybe.length && (
        <View>
          <T kind="heading">Thinking about</T>
          {maybe.map((r, i) => <RaceRow key={r.id} race={r} first={!i} />)}
        </View>
      )}
      <Button quiet={stops.length > 0} title={stops.length ? 'Find another race' : 'Find a race'} onPress={() => router.dismissTo({ pathname: '/races', params: { near: '1' } })} />
      {stops.length > 1 && <T kind="small">Recovery times are general advice, not from your coach or doctor.</T>}
    </Screen>
  );
}
