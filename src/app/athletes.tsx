import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { CompareSwitch, openCompare } from '@/components/compare-bits';
import { addMedal, Seal } from '@/components/medals';
import { PlusCard, useLocked } from '@/components/plus-bits';
import { Close } from '@/components/race-bits';
import { Avatar, Button, Chips, Row, s, Screen, T, useColors } from '@/components/ui';
import { getAthletes, type Lists } from '@/lib/athletes';
import { explain } from '@/lib/backend';
import { gapText, inWords, mark } from '@/lib/compare';
import { best, clock, STANDARDS } from '@/lib/medals';
import { friendsOf, mainRace, me } from '@/lib/select';
import { useStore } from '@/lib/store';
import { TYPES, type Division, type Listed, type RaceType } from '@/lib/types';

const KINDS = (Object.keys(TYPES) as RaceType[]).map((k) => [k, TYPES[k].name] as const);
const FIELDS = [['', 'Everyone'], ['m', 'Men'], ['w', 'Women']] as const;
const finishes = (n: number) => `${n} ${n === 1 ? 'finish' : 'finishes'}`;

/** Friends, people just ahead of me and top athletes, for one kind of race. */
export default function Athletes() {
  const { type: from } = useLocalSearchParams<{ type?: RaceType }>();
  const { state } = useStore();
  const c = useColors(), locked = useLocked();
  const [type, setType] = useState<RaceType>(() => (from && TYPES[from] ? from : mainRace(state, me(state))?.type ?? state.medals[0]?.type ?? 'marathon'));
  const [field, setField] = useState<Division>('');
  const [lists, setLists] = useState<Lists>();
  const [error, setError] = useState('');
  const timed = !!STANDARDS[type], at = timed ? mark(state, type) : null;
  // Someone who ran my goal time has done it. Someone with my own best time is not ahead of me.
  const secs = at && (at.goal ? at.secs : at.secs - 1);
  const latest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latest.current;
    try {
      const got = await getAthletes(type, timed ? field : '', secs);
      if (mine !== latest.current) return;
      setLists(got);
      setError('');
    } catch (e) {
      if (mine === latest.current) setError(explain(e));
    }
  }, [type, timed, field, secs]);
  useEffect(() => { setLists(undefined); load(); }, [load]);

  const plain = inWords(type), one = `${/^[aeiou]/i.test(plain) ? 'an' : 'a'} ${plain}`;
  const gap = (t: number | null) => (!at || !t ? '' : t === at.secs ? `Same as your ${at.goal ? 'goal' : 'best'}` : `${gapText(Math.abs(at.secs - t))} ${t < at.secs ? 'faster' : 'slower'} than your ${at.goal ? 'goal' : 'best'}`);
  const pals = friendsOf(state)
    .map((p) => ({ p, top: timed ? best(type, p.medals) : undefined, n: p.medals.filter((m) => m.type === type).length }))
    .filter((x) => (timed ? !!x.top : x.n > 0))
    .sort((a, b) => (timed ? a.top!.secs! - b.top!.secs! : b.n - a.n));
  const near = lists?.near.filter((x) => !x.friend) ?? [];

  const line = (x: Listed, i: number, sub: string) => (
    <Row
      key={x.id} first={!i} title={x.name} sub={`${sub}\n${[x.friend && 'Friend', x.home].filter(Boolean).join(' · ')}`} onPress={() => openCompare(x.id, type)}
      left={<Avatar person={{ ...x, medals: timed ? [{ id: x.id, type, name: x.race, date: x.date, secs: x.secs, rank: x.rank, shown: true, verified: x.verified }] : [] }} />}
      right={<Result text={timed ? clock(x.secs) : finishes(x.finishes)} seal={x.verified} />}
    />
  );
  return (
    <Screen sheet onRefresh={load}>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Compare</T>
        <Close />
      </View>
      <View style={{ gap: 8 }}>
        <Chips items={KINDS} value={type} onChange={setType} />
        {timed && <Chips items={FIELDS} value={field} onChange={setField} />}
      </View>
      <View style={[s.card, { backgroundColor: c.soft, gap: 10 }]}>
        {!timed ? <T>Courses differ too much to compare times here, so this goes by checked finishes.</T>
          : at ? <T kind="bold">{at.goal ? `Your ${plain} goal` : `Your best ${plain}`}: {clock(at.secs)}</T>
          : <><T>Add {one} you’ve done, or set a goal time, to see who’s just ahead of you.</T><Button title="Add a race I’ve done" onPress={() => addMedal()} /></>}
      </View>

      <View>
        <T kind="heading">Friends</T>
        {pals.map(({ p, top, n }, i) => (
          <Row
            key={p.id} first={!i} title={p.name} sub={top ? gap(top.secs) || top.name : 'Compare your training'} left={<Avatar person={p} />} onPress={() => openCompare(p.id, type)}
            right={<Result text={top ? clock(top.secs) : finishes(n)} seal={!!top?.verified} />}
          />
        ))}
        {!pals.length && <T kind="small">None of your friends has {one} {timed ? 'time' : 'finish'} yet. You can still compare training from a friend’s page.</T>}
      </View>

      {!!error && <T kind="bold">{error}</T>}
      {!lists && !error && !locked && <T kind="small">Looking for people…</T>}
      {locked && <PlusCard perk="compare" />}
      {!locked && !!lists && !!at && (
        <View>
          <T kind="heading">{at.goal ? 'Already hit your goal' : 'Just ahead of you'}</T>
          {near.map((x, i) => line(x, i, gap(x.secs)))}
          {!near.length && <T kind="small">Nobody yet. People show up here once they let others compare.</T>}
        </View>
      )}
      {!locked && !!lists && (
        <View>
          <T kind="heading">{timed ? 'Top athletes' : 'Most checked finishes'}</T>
          {lists.top.map((x, i) => line(x, i, `${x.race}, ${x.date.slice(0, 4)}`))}
          {!lists.top.length && <T kind="small">{timed ? `Nobody yet. Gold and elite ${plain} athletes show up here once their result is checked and they let others compare.` : 'Nobody yet. People show up here once a finish is checked and they let others compare.'}</T>}
        </View>
      )}
      <CompareSwitch />
    </Screen>
  );
}

function Result({ text, seal }: { text: string; seal: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      {seal && <Seal />}
      <T kind="sub">{text}</T>
    </View>
  );
}
