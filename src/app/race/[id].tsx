import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { addMedal, MedalRow } from '@/components/medals';
import { MoveList } from '@/components/moves';
import { GoalTimeRow } from '@/components/goal-bits';
import { openPlans } from '@/components/plan-bits';
import { Close, GearSummary, RaceFacts } from '@/components/race-bits';
import { openRaceWeek } from '@/components/race-week';
import { openShare } from '@/components/training';
import { useSafety } from '@/components/safety';
import { Avatar, Button, Field, FIXED, Row, s, Screen, success, T, tap, useColors } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { dateRange, daysTo, format, isPast, parse, toGo } from '@/lib/dates';
import { inWords } from '@/lib/compare';
import { STATIONS } from '@/lib/moves';
import { fromHome } from '@/lib/near';
import { planWeek, wholePlan } from '@/lib/plan';
import { whoSees } from '@/lib/private';
import { committed, crewOf, findRace, headcount, inRaceWeek, ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import { STAGES, TYPES, type Stage } from '@/lib/types';

export default function RaceSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, setFocus, setStage, setEntry, leave, declineRace, refresh } = useStore();
  const { reportIt } = useSafety();
  const c = useColors();
  const race = findRace(state, id);
  useEffect(() => {
    setFocus({ race: id });
    refresh();
    return () => setFocus({});
  }, [id, setFocus, refresh]);
  if (!race) return <Screen sheet><T>This race is no longer on the map.</T></Screen>;

  const mine = state.mine[race.id];
  const crew = crewOf(state, race.id);
  // On a race you see the crew by name. Off it, only friends.
  const unseen = Math.max(0, headcount(state, race.id) - committed(state, race.id).length);
  const total = crew.length + unseen;
  const shown = crew.slice(0, 30), more = total - shown.length;
  const n = daysTo(race);
  const past = isPast(race);
  // Only whoever added a private race can bring in more people.
  const canInvite = !race.private || race.mine, asked = !mine && race.private && state.raceAsks.some((x) => x.race === race.id);
  const medal = state.medals.find((m) => m.race === race.id);
  const home = fromHome(state.home, race, state.units);
  // Is there still time to train for it?
  const week = planWeek(race, state.level), whole = `${week.length}-week plan`;
  const planLine = week.waiting ? `The ${whole} starts ${format(parse(wholePlan(race, state.level)[0].monday), { weekday: 'long', month: 'long', day: 'numeric' })}, so there’s time to train.`
    : week.number === 1 ? `The ${whole} starts this week.`
    : week.left === 1 ? 'It’s race week, so there’s no time left to train for this one.'
    : `You’d join the ${whole} at week ${week.number}.`;
  const join = (stage: Stage) => {
    setStage(race.id, stage);
    success();
    if (stage === 3 && !medal) addMedal(race.id);
  };
  // Close the sheet first so the tab underneath is what you land on.
  const goTo = (tab: 'train' | 'crew') => {
    if (!mine?.stage) setStage(race.id, 1);
    router.dismissTo(tab === 'train' ? { pathname: '/train', params: { race: race.id } } : { pathname: '/friends', params: { crew: race.id } });
  };

  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="heading">{race.name}</T>
          <T color={c.dim}>{dateRange(race)} · {race.city}</T>
          {!!home && <T kind="small">{home}</T>}
        </View>
        <Close />
      </View>
      <View style={s.between}>
        <View>
          <T kind="huge" color={mine ? c.red : c.ink}>{n > 1 ? n : toGo(race)}</T>
          {n > 1 && <T kind="small">days to go</T>}
        </View>
        <T style={[s.flex, { textAlign: 'right' }]}>{race.dist}</T>
      </View>

      {!!race.note && (
        <View>
          <T kind="sub">Details</T>
          <T>{race.note}</T>
        </View>
      )}

      {mine ? (
        <>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            {STAGES.map((label, i) => {
              const on = i <= mine.stage;
              const locked = i === 3 && !past;
              return (
                <Pressable
                  key={label} disabled={locked} accessibilityRole="button" accessibilityState={{ selected: i === mine.stage, disabled: locked }}
                  accessibilityHint={locked ? 'Opens after race day' : undefined} onPress={() => { tap(); join(i as Stage); }}
                  style={{ flex: 1, minHeight: 46, gap: 8 }}>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: on ? FIXED.red : c.rule }} />
                  <T kind="small" color={on ? c.ink : c.dim} style={{ fontSize: 13, fontWeight: '600' }}>{label}</T>
                </Pressable>
              );
            })}
          </View>
          {mine.stage === 1 && !past && <T kind="small">Tap Registered once you have paid for your entry.</T>}
          {mine.stage === 0 && <T kind="small">Tap Committed to join the crew and start the plan.</T>}
          {mine.stage >= 2 && <Field label="Your bib or entry number" value={mine.bib} onChangeText={(bib) => setEntry(race.id, { bib })} maxLength={8} autoCorrect={false} placeholder="Shows on your bib" />}
          {mine.stage === 3 && (medal
            ? <MedalRow first medal={medal} all={state.medals} onPress={() => addMedal(race.id)} />
            : <Button title="Add your time and medal" onPress={() => addMedal(race.id)} />)}
          {inRaceWeek(race) && mine.stage > 0 && <Button title="Get race ready" onPress={() => openRaceWeek(race.id)} />}
          <View style={s.pair}>
            {!past && <Button style={s.flex} quiet={inRaceWeek(race)} title="Training plan" onPress={() => goTo('train')} />}
            <Button style={s.flex} quiet title="Crew" onPress={() => goTo('crew')} />
          </View>
          <GoalTimeRow race={race} />
          {race.private && race.mine && !past && <Button title="Invite friends" onPress={() => router.push({ pathname: '/invite-race', params: { race: race.id } })} />}
          {mine.stage > 0 && !past && canInvite && <Button quiet title="Send my plan to friends" onPress={() => router.push({ pathname: '/send-plan', params: { race: race.id } })} />}
          {mine.stage > 0 && <Button quiet title="Share a picture" onPress={() => openShare(medal ? { medal: medal.id } : { race: race.id })} />}
        </>
      ) : (
        <View style={{ gap: 10 }}>
          <View style={s.pair}>
            <Button style={s.flex} title="I’m in" onPress={() => join(1)} />
            <Button style={s.flex} quiet title="Interested" onPress={() => join(0)} />
          </View>
          {asked && <Button quiet title="No thanks" onPress={() => { router.back(); declineRace(race.id); }} />}
          {!past && <T kind="small">{planLine}</T>}
          {!past && <Button quiet title={`See ${inWords(race.type)} training plans`} onPress={() => openPlans(race.type)} />}
        </View>
      )}

      <View>
        <T kind="sub">{total ? `${total} ${total === 1 ? 'person' : 'people'} on this race` : 'Nobody yet. Be the first.'}</T>
        {shown.map((m, i) => (
          <Row
            key={m.person.id} first={!i} title={m.person.id === ME ? `${m.person.name} (you)` : m.person.name} sub={`${m.person.friend ? 'Friend · ' : ''}${STAGES[m.stage]} · from ${m.person.home}`} left={<Avatar person={m.person} />}
            onPress={() => router.replace({ pathname: '/person/[id]', params: { id: m.person.id } })}
          />
        ))}
        {more > 0 && <T kind="small" style={{ paddingTop: 8 }}>{mine ? `And ${more} more.` : shown.length ? `And ${more} more. Join the race to meet the crew.` : 'Join the race to meet the crew.'}</T>}
      </View>
      <RaceFacts race={race} />
      {race.type === 'hyrox' && <MoveList title="The 8 stations" note="You run 1 km before each one. Weights are for women, then men, in the Open division. Check the rulebook for your race." moves={STATIONS.map(([amount, name, weight]) => ({ name, amount: weight ? `${amount} · ${weight}` : amount }))} />}
      <GearSummary race={race} />
      <T kind="small">
        {whoSees(state, race)}
      </T>
      {!!race.site && <Button quiet title={`Open ${race.site}`} onPress={() => { Linking.openURL(`https://${race.site}`).catch(() => {}); }} />}
      {mine && <Button quiet title="Leave this race" onPress={() => { if (race.id.startsWith('added-')) router.back(); leave(race.id); }} />}
      {LIVE && race.id.startsWith('added-') && !race.mine && <Button quiet title="Report this race" onPress={() => reportIt('race', race.id)} />}
    </Screen>
  );
}
