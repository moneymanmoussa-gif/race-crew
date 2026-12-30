import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { LinkRow } from '@/components/plan-bits';
import { Close } from '@/components/race-bits';
import { Chips, s, Screen, T, useColors } from '@/components/ui';
import { inWords } from '@/lib/compare';
import { plansFor } from '@/lib/library';
import { LEVELS, TYPES, type Level, type RaceType } from '@/lib/types';

const KINDS = (Object.keys(TYPES) as RaceType[]).map((k) => [k, TYPES[k].name] as const);

/** Training plans other people have published, for every kind of race. */
export default function Plans() {
  const { type: asked } = useLocalSearchParams<{ type?: string }>();
  const c = useColors();
  const [type, setType] = useState<RaceType>(asked && asked in TYPES ? (asked as RaceType) : 'marathon');
  const [level, setLevel] = useState<'' | '0' | '1' | '2'>('');
  const list = plansFor(type, level === '' ? null : (Number(level) as Level));
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Plans from other coaches</T>
          <T>Public training plans for every kind of race. Each one opens on its own site.</T>
        </View>
        <Close />
      </View>
      <View style={{ gap: 10 }}>
        <Chips items={KINDS} value={type} onChange={setType} />
        <Chips items={[['', 'Any level'], ['0', LEVELS[0]], ['1', LEVELS[1]], ['2', LEVELS[2]]] as const} value={level} onChange={setLevel} />
      </View>
      <View>
        <T kind="heading">{list.length} {inWords(type)} {list.length === 1 ? 'plan' : 'plans'}</T>
        {list.map((p, i) => (
          <LinkRow
            key={p.url + p.name} first={!i} title={p.name === p.by ? p.name : `${p.by}: ${p.name}`} url={p.url}
            sub={`${[p.weeks, p.levels.length === 3 ? 'All levels' : p.levels.map((l) => LEVELS[l]).join(' and '), p.cost === 'App' ? 'In their app, most of it paid' : p.cost].filter(Boolean).join(' · ')}\n${p.note}`}
          />
        ))}
      </View>
      <View style={[s.card, { backgroundColor: c.soft, gap: 6 }]}>
        <T kind="bold">Using one of these?</T>
        <T>Log each workout with “Log another workout” in your Train tab, so your friends still see you training.</T>
      </View>
      <T kind="small">These plans belong to the people who made them, and they don’t work with Race Crew. We last looked in December 2026, so some may have changed.</T>
    </Screen>
  );
}
