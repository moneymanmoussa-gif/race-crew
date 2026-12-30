import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PairBars } from '@/components/compare-bits';
import { GearUsed, Seal } from '@/components/medals';
import { PlusCard, useLocked } from '@/components/plus-bits';
import { Close, DateTile } from '@/components/race-bits';
import { useSafety } from '@/components/safety';
import { Avatar, Button, Chips, FIXED, Icon, Row, s, Screen, T, tap, useColors } from '@/components/ui';
import { getAthlete } from '@/lib/athletes';
import { explain, LIVE } from '@/lib/backend';
import { byWeek, inWords, lines, mark, myPieces, sharedTypes, standsOut, theirPieces, timeGap, WEEKS, type Piece } from '@/lib/compare';
import { format, parse, toGo } from '@/lib/dates';
import { best, clock, STANDARDS } from '@/lib/medals';
import { findRace, mainRace, me } from '@/lib/select';
import { useStore } from '@/lib/store';
import { TYPES, type Athlete, type RaceType } from '@/lib/types';
import { distance, span, totalsLine } from '@/lib/workout';

/** Me next to one other person: race times, a usual week of training, and what they did. */
export default function Compare() {
  const { id, type: asked } = useLocalSearchParams<{ id: string; type?: RaceType }>();
  const { state } = useStore();
  const { reportIt, block } = useSafety();
  const c = useColors(), locked = useLocked();
  const [who, setWho] = useState<Athlete>();
  const [error, setError] = useState('');
  const [pick, setPick] = useState<RaceType | undefined>(asked);
  const load = useCallback(async () => {
    try {
      setWho(await getAthlete(id));
      setError('');
    } catch (e) {
      setWho(undefined);
      setError(explain(e));
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  if (locked && who && !who.friend) return <Screen sheet><View style={s.between}><T kind="title" style={s.flex}>Compare</T><Close /></View><PlusCard perk="compare" /></Screen>;
  if (!who)
    return (
      <Screen sheet onRefresh={load}>
        <View style={s.between}><T kind="title" style={s.flex}>Compare</T><Close /></View>
        {error ? <><T kind="bold">{error}</T><Button quiet title="Try again" onPress={load} /></> : <T kind="small">Getting their training…</T>}
      </Screen>
    );

  const name = who.name.split(' ')[0];
  const types = sharedTypes(state, who.medals.filter((m) => STANDARDS[m.type]));
  const type = pick && types.includes(pick) ? pick : types[0];
  const theirs = type && best(type, who.medals), mine = type && best(type, state.medals), goal = type && !mine ? mark(state, type) : null;
  const ours = mine?.secs ?? goal?.secs;
  const long = (['ultra', 'obstacle'] as const).map((k) => [k, state.medals.filter((m) => m.type === k).length, who.medals.filter((m) => m.type === k).length] as const).filter(([, , n]) => n > 0);
  const a = myPieces(state), b = theirPieces(state, who), rows = lines(a, b, state.units), main = mainRace(state, me(state)), next = findRace(state, who.main ?? '');
  const out = standsOut(rows, name, state.units);
  return (
    <Screen
      sheet onRefresh={load}
      header={
        <>
          <View style={s.between}>
            <T kind="bold" color={FIXED.white}>{[who.friend ? 'Friend' : '', who.home].filter(Boolean).join(' · ')}</T>
            <Close />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <View style={{ flexDirection: 'row' }}>
              <Avatar person={me(state)} size={72} />
              <View style={{ marginLeft: -18 }}><Avatar person={who} size={72} /></View>
            </View>
            <T kind="hero" color={FIXED.white} numberOfLines={2} style={[s.flex, { fontSize: 40, lineHeight: 40 }]}>You and {name}</T>
          </View>
        </>
      }>

      <View style={{ gap: 12 }}>
        <T kind="heading">Race times</T>
        {types.length > 1 && <Chips items={types.map((k) => [k, TYPES[k].name] as const)} value={type} onChange={setPick} />}
        {!!theirs && (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Side who="You" color={c.me} time={ours ? clock(ours) : 'No time'} sub={mine ? `${mine.name}, ${mine.date.slice(0, 4)}` : goal ? 'Your goal' : `Add ${type === 'full' ? 'an' : 'a'} ${inWords(type)} you’ve done`} seal={!!mine?.verified} />
            <Side who={name} color={c.them} time={clock(theirs.secs)} sub={`${theirs.name}, ${theirs.date.slice(0, 4)}`} seal={theirs.verified} />
          </View>
        )}
        {!!theirs?.secs && !!ours && <T kind="bold">{timeGap(type, ours, theirs.secs, name, state.units)}</T>}
        {!types.length && <T>{name} has no race times to compare yet.</T>}
        {long.map(([k, x, y]) => <T key={k} kind="small">{TYPES[k].name} finishes: you {x}, {name} {y}</T>)}
      </View>

      <View style={{ gap: 12 }}>
        <View>
          <T kind="heading">Training</T>
          <T kind="small">A usual week, from the last {WEEKS} full weeks</T>
        </View>
        {!b.length ? <T>{name} hasn’t logged any training in that time.</T> : <PairBars lines={rows} name={name} />}
        {!!b.length && !a.length && <T>You have no full weeks yet. Tick off sessions in Train, and yours show up here next week.</T>}
        {!!out && (
          <View style={[s.card, { backgroundColor: c.soft, gap: 10 }]}>
            <T kind="bold">{out}</T>
            <T>Learn from it, but don’t copy it. {main ? 'Your plan adds a little each week, and that’s the safer way to get there.' : 'Add a little each week, not all of it at once.'}</T>
            {!!main && <Button quiet title="See my whole plan" onPress={() => router.push({ pathname: '/whole-plan', params: { race: main.id } })} />}
          </View>
        )}
        {[...a, ...b].some((p) => p.about) && <T kind="small">Sessions ticked off without a distance or time count as what the plan asked for.</T>}
      </View>

      {!!b.length && (
        <View>
          <T kind="heading">What {name} did</T>
          {byWeek(b).map((w, i) => <WeekOf key={w.week} week={w.week} list={w.list} first={!i} />)}
        </View>
      )}
      {!!next && (
        <View>
          <T kind="heading">Training for</T>
          <Row first title={next.name} sub={toGo(next)} left={<DateTile race={next} mine={!!state.mine[next.id]} />} onPress={() => router.push({ pathname: '/race/[id]', params: { id: next.id } })} />
        </View>
      )}
      <GearUsed person={who} />
      {who.friend && <Button quiet title={`See ${name}’s profile`} onPress={() => router.push({ pathname: '/person/[id]', params: { id: who.id } })} />}
      {LIVE && !who.friend && (
        <View style={s.pair}>
          <Button style={s.flex} quiet title="Report" onPress={() => reportIt('person', who.id)} />
          <Button style={s.flex} quiet title="Block" onPress={() => block(who.id, who.name, () => router.back())} />
        </View>
      )}
    </Screen>
  );
}

function Side({ who, color, time, sub, seal }: { who: string; color: string; time: string; sub: string; seal: boolean }) {
  const c = useColors();
  return (
    <View style={[s.card, s.flex, { borderWidth: 1.5, borderColor: c.rule, gap: 3 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
        <T kind="small" style={s.flex}>{who}</T>
        {seal && <Seal />}
      </View>
      <T kind="title" maxFontSizeMultiplier={1.2} numberOfLines={1} adjustsFontSizeToFit>{time}</T>
      <T kind="small">{sub}</T>
    </View>
  );
}

const ICONS = { run: ['figure.run', 'directions_run'], ride: ['figure.outdoor.cycle', 'directions_bike'], swim: ['figure.pool.swim', 'pool'], gym: ['dumbbell.fill', 'fitness_center'], race: ['flag.checkered', 'flag'] } as const;
/** One of their weeks. Tap it for each session. */
function WeekOf({ week, list, first }: { week: string; list: Piece[]; first: boolean }) {
  const { state: { units } } = useStore();
  const c = useColors();
  const [open, setOpen] = useState(first);
  const total = totalsLine(list.map((p) => ({ title: p.title, log: { meters: p.meters || null, secs: p.secs || null, feel: null, note: null } })), units);
  return (
    <View style={{ borderTopColor: c.rule, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { tap(); setOpen(!open); }} style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}>
        <View style={s.flex}>
          <T kind="bold">Week of {format(parse(week))}</T>
          <T kind="small">{[`${list.length} ${list.length === 1 ? 'workout' : 'workouts'}`, total].filter(Boolean).join(' · ')}</T>
        </View>
        <Icon ios={open ? 'chevron.up' : 'chevron.down'} web={open ? 'expand_less' : 'expand_more'} size={16} color={c.dim} />
      </Pressable>
      {open && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 12, marginBottom: 12 }]}>
          {list.map((p, i) => {
            const what = [p.meters && distance(p.meters, p.kind, units, 1), p.secs && span(p.secs)].filter(Boolean).join(' · ');
            return (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon ios={ICONS[p.kind][0]} web={ICONS[p.kind][1]} size={20} />
                <View style={s.flex}>
                  <T kind="bold">{p.title}</T>
                  {!!what && <T kind="small">{p.about ? `About ${what}` : what}</T>}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
