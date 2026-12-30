import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { GoalTimeRow, RacePlan, short } from '@/components/goal-bits';
import { Close, RaceFacts } from '@/components/race-bits';
import { RaceMedal, wonAt } from '@/components/race-medal';
import { useSafety } from '@/components/safety';
import { Avatar, Bib, Button, Check, IconButton, Row, s, Screen, T, useColors } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { dateRange, daysTo, isPast, timeAgo } from '@/lib/dates';
import { TIPS } from '@/lib/gear';
import { findPerson, findRace, firstName, gearFor, gearKey, packed } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Everything for the last days before a race: countdown, messages from friends and the packing list. */
export default function RaceWeek() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state, toggleGear, refresh } = useStore();
  const { postMenu } = useSafety();
  const c = useColors();
  useEffect(() => { if (LIVE) refresh(); }, [refresh]);
  const race = findRace(state, id), mine = race && state.mine[race.id];
  if (!race || !mine) return <Screen sheet><View style={s.between}><T kind="title">Race week</T><Close /></View><T>Commit to a race first.</T></Screen>;
  const n = daysTo(race), [x, y] = packed(state, race);
  const wishes = state.wishes.flatMap((w) => { const who = w.race === race.id && findPerson(state, w.from); return who ? [{ ...w, who }] : []; });
  const name = state.name || 'You';
  return (
    <Screen sheet onRefresh={LIVE ? refresh : undefined}>
      <View style={s.between}>
        <T kind="title" style={s.flex}>{isPast(race) ? 'You did it' : n <= 0 ? 'It’s race day' : n === 1 ? 'Race day is tomorrow' : `${n} days to go`}</T>
        <Close />
      </View>
      <Bib race={race.name} name={mine.bib || name} foot={[mine.bib && name, dateRange(race)].filter(Boolean).join(' · ')} />
      {!isPast(race) && (
        <View style={[s.card, { backgroundColor: c.soft, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 0 }]}>
          <RaceMedal {...wonAt(race)} rank={1} size={104} strap={0.32} label="" />
          <View style={s.flex}>
            <T kind="sub">It’s waiting at the finish.</T>
            <T kind="small">Add your time afterwards, and it hangs on your medal wall.</T>
          </View>
        </View>
      )}
      <View>
        <T kind="heading">From your friends</T>
        {wishes.map((w, i) => (
          <Row
            key={w.from} first={!i} title={w.text} sub={`${firstName(w.who)} · ${timeAgo(w.at)}`} left={<Avatar person={w.who} />}
            right={LIVE ? <IconButton ios="ellipsis" web="more_horiz" label={`Report or block ${w.who.name}`} onPress={() => postMenu({ person: true, who: w.from }, w.who.name)} /> : null}
          />
        ))}
        {!wishes.length && <T>Good luck messages show up here. Your friends can send one from their Friends tab.</T>}
      </View>
      <RaceFacts race={race} />
      {mine.aim ? (
        <View>
          <T kind="heading">Your plan for {short(mine.aim)}</T>
          <RacePlan race={race} aim={mine.aim} />
        </View>
      ) : <GoalTimeRow race={race} />}
      {!!TIPS[race.id] && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 4 }]}>
          <T kind="sub">At {race.name}</T>
          <T>{TIPS[race.id]}</T>
        </View>
      )}
      <View>
        <View style={s.between}>
          <T kind="heading">Pack your bag</T>
          <T kind="bold" color={x === y ? c.red : c.dim}>{x === y ? 'All packed' : `${x} of ${y}`}</T>
        </View>
        {gearFor(state, race).map((g, i) => {
          const on = !!state.gear[gearKey(race.id, g)];
          return <Row key={g} first={!i} title={g} left={<Check on={on} />} checked={on} onPress={() => toggleGear(race.id, g)} />;
        })}
      </View>
      <Button quiet title="Add to the list" onPress={() => router.push({ pathname: '/gear/[id]', params: { id: race.id } })} />
    </Screen>
  );
}
