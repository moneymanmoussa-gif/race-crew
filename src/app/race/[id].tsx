import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Linking, Pressable, useWindowDimensions, View } from 'react-native';

import { CalledHere, CallOutRow } from '@/components/callout';
import { DayOneHere } from '@/components/day-one';
import { PuzzleCard } from '@/components/puzzle';
import { addMedal, MedalRow } from '@/components/medals';
import { MoveList } from '@/components/moves';
import { GoalTimeRow } from '@/components/goal-bits';
import { openPlans } from '@/components/plan-bits';
import { Close, GearSummary, InvitedBy, RaceFacts } from '@/components/race-bits';
import { RaceMedal, Swing, wonAt } from '@/components/race-medal';
import { openRaceWeek } from '@/components/race-week';
import { openShare } from '@/components/training';
import { useSafety } from '@/components/safety';
import { Avatar, Button, Faces, Field, FIXED, Icon, Row, s, Screen, success, T, tap, Tiles, useColors, type Tile } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { dateRange, daysTo, format, isPast, parse, toGo } from '@/lib/dates';
import { ask } from '@/lib/ask';
import { useClips } from '@/lib/clips';
import { cityLabel } from '@/lib/club';
import { inWords } from '@/lib/compare';
import { STATIONS } from '@/lib/moves';
import { fromHome } from '@/lib/near';
import { mapLink } from '@/lib/new-race';
import { cityName, raceCity } from '@/lib/places';
import { planWeek, wholePlan } from '@/lib/plan';
import { whoSees } from '@/lib/private';
import { committed, crewOf, findRace, headcount, inRaceWeek, inviterOf, ME, nameList } from '@/lib/select';
import { useStore } from '@/lib/store';
import { STAGES, TYPES, type Stage } from '@/lib/types';

const go = (url: string) => { Linking.openURL(url).catch(() => {}); };

export default function RaceSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, setFocus, setStage, setEntry, leave, declineRace, refresh } = useStore();
  const { reportIt } = useSafety(), { clips, drop } = useClips();
  const c = useColors(), { width, fontScale } = useWindowDimensions();
  const race = findRace(state, id);
  useEffect(() => {
    setFocus({ race: id });
    refresh();
    return () => setFocus({});
  }, [id, setFocus, refresh]);
  if (!race) return <Screen sheet><View style={s.between}><T kind="title">Race</T><Close /></View><T>This race is no longer on the map.</T></Screen>;

  const mine = state.mine[race.id];
  const crew = crewOf(state, race.id);
  // On a race you see the crew by name. Off it, only friends.
  const unseen = Math.max(0, headcount(state, race.id) - committed(state, race.id).length);
  const total = crew.length + unseen;
  const shown = crew.slice(0, 30), more = total - shown.length;
  const n = daysTo(race);
  const past = isPast(race);
  // The name stands next to the medal, so its longest word decides how big it can be. A letter is a little over 0.4 wide.
  const wide = width >= 360, room = Math.min(width, 640) - (wide ? 182 : 146), word = Math.max(...race.name.split(/[ -]/).map((x) => x.length));
  const size = Math.floor(Math.min(race.name.length > 22 || !wide ? 38 : 52, room / (word * 0.43 * Math.min(1.2, fontScale))));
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
    const isNew = !mine?.stage && stage > 0 && stage < 3 && !past;
    setStage(race.id, stage);
    success();
    if (isNew) router.push({ pathname: '/joined', params: { race: race.id } });
    if (stage === 3 && !medal) addMedal(race.id);
  };
  // Close the sheet first so the tab underneath is what you land on.
  const goTo = (tab: 'train' | 'crew') => {
    if (!mine?.stage) setStage(race.id, 1);
    router.dismissTo(tab === 'train' ? { pathname: '/train', params: { race: race.id } } : { pathname: '/friends', params: { crew: race.id } });
  };

  // A message from day one has no finish to open at any more.
  const goAway = () => {
    const now = () => { if (race.id.startsWith('added-')) router.back(); leave(race.id); drop(race.id); };
    if (clips[race.id]) ask('Leave this race?', 'Your message from day one is deleted too.', [{ text: 'Leave and delete it', danger: true, onPress: now }]); else now();
  };
  const added = race.id.startsWith('added-'), way = added ? mapLink(race) : null;
  const kind = TYPES[race.type], names = nameList(committed(state, race.id).filter((m) => m.person.id !== ME), Math.max(0, headcount(state, race.id) - (mine?.stage ? 1 : 0)));
  const faces = committed(state, race.id).map((m) => m.person).filter((p) => p.id !== ME);
  // A link someone else typed in: say where it goes first.
  const openSite = () => added && !race.mine ? ask('Leave Race Crew?', `Someone who uses the app added this link. It goes to ${race.site}`, [{ text: 'Open it', onPress: () => go(`https://${race.site}`) }]) : go(`https://${race.site}`);
  const tiles: Tile[] = mine ? [
    ...(!past ? [{ ios: 'checklist', web: 'checklist', label: 'Plan', onPress: () => goTo('train') }] : []),
    { ios: 'person.2.fill', web: 'group', label: 'Crew', onPress: () => goTo('crew') },
    ...(mine.stage > 0 && !past && canInvite ? [race.private && race.mine
      ? { ios: 'person.badge.plus', web: 'person_add', label: 'Invite', onPress: () => router.push({ pathname: '/invite-race', params: { race: race.id } }) }
      : { ios: 'person.badge.plus', web: 'person_add', label: 'Invite', onPress: () => router.push({ pathname: '/send-plan', params: { race: race.id } }) }] : []),
    ...(mine.stage > 0 ? [{ ios: 'photo', web: 'image', label: 'Picture', onPress: () => openShare(medal ? { medal: medal.id } : { race: race.id }) }] : []),
  ] : [];

  return (
    <Screen
      // Red is mine and blue is not, the same as on the map.
      sheet tone={mine?.stage ? FIXED.red : FIXED.blue}
      header={
        <>
          <View style={[s.between, { zIndex: 1 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon ios={kind.ios} web={kind.web} color={FIXED.white} />
              <T kind="bold" color={FIXED.white}>{race.private ? `Private · ${kind.name}` : kind.name}</T>
            </View>
            <Close />
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={[s.flex, { gap: 10 }]}>
              <T kind="hero" color={FIXED.white} numberOfLines={4} style={{ fontSize: size, lineHeight: size }}>{race.name}</T>
              <T color={FIXED.white}>{[dateRange(race), [race.place, cityLabel(race.city)].filter(Boolean).join(', '), race.dist].filter(Boolean).join('\n')}</T>
            </View>
            {/* It hangs from the top of the page, past the button that closes it. */}
            <Swing style={{ marginTop: -82, marginRight: -8, pointerEvents: 'none' }}>
              <RaceMedal {...wonAt(race)} id={medal?.id} rank={medal?.rank ?? 1} size={wide ? 148 : 112} strap={wide ? 0.52 : 0.68} label={medal ? undefined : 'The medal we drew for this race'} />
            </Swing>
          </View>
          <View style={[s.between, { alignItems: 'baseline', flexWrap: 'wrap', columnGap: 8 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
              <T kind="hero" color={FIXED.white}>{n > 1 ? n : toGo(race)}</T>
              {n > 1 && <T kind="bold" color={FIXED.white}>days to go</T>}
            </View>
            {!!home && <T color={FIXED.white}>{home}</T>}
          </View>
          {!!race.was && !past && <T kind="bold" color={FIXED.white}>The date changed. It was {format(parse(race.was), { weekday: 'long', month: 'long', day: 'numeric' })}.</T>}
          <InvitedBy race={race} color={FIXED.white} />
          {!!names && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {!!faces.length && <Faces people={faces} on={mine?.stage ? FIXED.red : FIXED.blue} />}
              <T kind="bold" color={FIXED.white} style={s.flex}>{names} {/^1 person$|^[^, ]+$/.test(names) ? 'is' : 'are'} in</T>
            </View>
          )}
        </>
      }>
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
                  <T kind="small" maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit color={on ? c.ink : c.dim} style={{ fontSize: 13, fontWeight: '600' }}>{label}</T>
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
          <Tiles items={tiles} />
          <View>
            <GoalTimeRow race={race} />
            {mine.stage > 0 && !past && canInvite && <CallOutRow race={race} />}
            <DayOneHere race={race} />
          </View>
          <PuzzleCard race={race} />
        </>
      ) : (
        <View style={{ gap: 10 }}>
          <CalledHere race={race} />
          <View style={s.pair}>
            <Button style={s.flex} title="I’m in" onPress={() => join(1)} />
            <Button style={s.flex} quiet title="Interested" onPress={() => join(0)} />
          </View>
          {asked && <Button quiet title="No thanks" onPress={() => { router.back(); declineRace(race.id); }} />}
          {!past && <T kind="small">{planLine}</T>}
          {!past && <Button quiet title={`See ${inWords(race.type)} training plans`} onPress={() => openPlans(race.type)} />}
        </View>
      )}

      {(!!way || (race.mine && !past)) && (
        <View style={s.pair}>
          {!!way && <Button style={s.flex} quiet title="Show in Maps" onPress={() => go(way)} />}
          {race.mine && !past && <Button style={s.flex} quiet title="Change race" onPress={() => router.push({ pathname: '/add-race', params: { edit: race.id } })} />}
        </View>
      )}

      <View>
        <T kind="sub">{total ? `${total} ${total === 1 ? 'person' : 'people'} on this race` : 'Nobody yet. Be the first.'}</T>
        {shown.map((m, i) => (
          <Row
            key={m.person.id} first={!i} title={m.person.id === ME ? `${m.person.name} (you)` : m.person.name} sub={`${inviterOf(state, race.id)?.id === m.person.id ? 'Invited you · ' : ''}${m.person.friend ? 'Friend · ' : ''}${STAGES[m.stage]} · from ${m.person.home}`} left={<Avatar person={m.person} />}
            onPress={() => router.replace({ pathname: '/person/[id]', params: { id: m.person.id } })}
          />
        ))}
        {more > 0 && <T kind="small" style={{ paddingTop: 8 }}>{mine ? `And ${more} more.` : shown.length ? `And ${more} more. Join the race to meet the crew.` : 'Join the race to meet the crew.'}</T>}
      </View>
      <RaceFacts race={race} />
      {race.type === 'hyrox' && <MoveList title="The 8 stations" note="You run 1 km before each one. Weights are for women, then men, in the Open division. Check the rulebook for your race." moves={STATIONS.map(([amount, name, weight]) => ({ name, amount: weight ? `${amount} · ${weight}` : amount }))} />}
      <GearSummary race={race} />
      <Button quiet title={`More around ${cityName(raceCity(race))}`} onPress={() => router.push({ pathname: '/city/[id]', params: { id: raceCity(race) } })} />
      <T kind="small">{whoSees(state, race)}</T>
      {!race.id.startsWith('added-') && <T kind="small">{race.real ? `The organizer calls this race ${race.real.name}. ` : ''}Race names belong to their organizers. Race Crew isn’t connected to them or endorsed by them, and joining here doesn’t enter you in the race. The medal is our own drawing, not the one you get at the finish.</T>}
      {!!race.real?.site && <Button quiet title="Open the official site" onPress={() => go(`https://${race.real!.site}`)} />}
      {!!race.site && <Button quiet title={`Open ${race.site.split('/')[0]}`} onPress={openSite} />}
      {mine && <Button quiet title="Leave this race" onPress={goAway} />}
      {LIVE && race.id.startsWith('added-') && !race.mine && <Button quiet title="Report this race" onPress={() => reportIt('race', race.id)} />}
    </Screen>
  );
}
