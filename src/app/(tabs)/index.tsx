import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RaceMap } from '@/components/race-map';
import { Button, Chips, Icon, Row, s, T, TAB_BAR, tap, useColors } from '@/components/ui';
import { cityLabel, clubsByCity, searchClubs } from '@/lib/club';
import { CLUBS } from '@/lib/clubs';
import { daysTo, format, parse } from '@/lib/dates';
import { useFace } from '@/lib/faces';
import type { Pin } from '@/lib/map-model';
import { farAway, kmFrom } from '@/lib/near';
import { committed, friendsOf, headcount, mapPeople, ME, nameList, nextRace, searchRaces, upcoming, wordMatch } from '@/lib/select';
import { startSteps } from '@/lib/start';
import { useStore } from '@/lib/store';
import { FILTERS, type Filter, type Person } from '@/lib/types';

const openRace = (id: string) => router.navigate({ pathname: '/race/[id]', params: { id } });
const openClub = (id: string) => router.navigate({ pathname: '/club/[id]', params: { id } });
const CHIPS: [Filter, string][] = [FILTERS[0], FILTERS[1], ['clubs', 'Run clubs'], ...FILTERS.slice(2)];
const openPerson = (id: string) => router.navigate({ pathname: '/person/[id]', params: { id } });

export default function MapScreen() {
  const { state, filter, setFilter, party, setParty } = useStore();
  useEffect(() => {
    if (!party || !state.mine[party]) return;
    setParty(null);
    router.push({ pathname: '/joined', params: { race: party } });
  }, [party, setParty, state.mine]);
  const c = useColors();
  const inset = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const next = nextRace(state);
  const steps = startSteps(state, undefined, !!useFace(ME));
  const pill = [s.shadow, { backgroundColor: c.bg, alignSelf: 'center' as const }];
  // With run clubs on the map, the card at the bottom is about those.
  const near = filter === 'clubs' ? clubsByCity(CLUBS, state.home)[0] : undefined;
  const nearest = next ? undefined : upcoming(state).map((race) => ({ race, km: kmFrom(state.home, race) ?? Infinity })).sort((a, b) => a.km - b.km)[0];

  const find = q.trim();
  const person = (p: Person) => ({ key: p.id, title: p.name, sub: p.home, go: () => openPerson(p.id) });
  const people = find ? mapPeople(state) : [];
  const clubs = find ? searchClubs(find).map((x) => ({ key: x.id, title: x.name, sub: `Run club · ${cityLabel(x.city)}`, go: () => openClub(x.id) })).slice(0, 5) : [];
  // A busy city would fill the list with races, so two spots are kept for clubs.
  const hits = find
    ? [...[
        ...people.filter((p) => wordMatch(find, p.name)).map(person),
        ...searchRaces(state, find).map((r) => ({ key: r.id, title: r.name, sub: `${format(parse(r.start))} · ${r.city}`, go: () => openRace(r.id) })),
        ...people.filter((p) => !wordMatch(find, p.name) && wordMatch(find, p.home)).map(person),
      ].slice(0, 5 - Math.min(2, clubs.length)), ...clubs].slice(0, 5)
    : [];

  const onPin = (pin: Pin) => {
    tap();
    if (pin.kind === 'race') openRace(pin.target);
    else if (pin.kind === 'clubs') router.navigate({ pathname: '/races', params: { clubs: pin.target } });
    else openPerson(pin.target);
  };

  return (
    <View style={s.flex}>
      <RaceMap onPin={onPin} />
      <View style={[m.top, { paddingTop: inset.top + 8 }]} pointerEvents="box-none">
        <View style={[m.search, s.shadow, { backgroundColor: c.bg }]}>
          <Icon ios="magnifyingglass" web="search" color={c.dim} />
          <TextInput
            maxFontSizeMultiplier={1.5} value={q} onChangeText={setQ} placeholder="Find a race, club, city or friend" placeholderTextColor={c.dim} accessibilityLabel="Find a race, club, city or friend"
            autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" style={[m.input, { color: c.ink }]}
          />
        </View>
        {!!find && (
          <View style={[m.hits, s.shadow, { backgroundColor: c.bg }]}>
            {hits.map((h, i) => (
              <Row key={h.key} first={!i} title={h.title} sub={h.sub} onPress={() => { Keyboard.dismiss(); setQ(''); h.go(); }} />
            ))}
            {!hits.length && <T kind="small" style={{ paddingVertical: 14 }}>Nothing found. You can add a race in the Races tab.</T>}
          </View>
        )}
        {!find && <Chips raised items={CHIPS} value={filter} onChange={setFilter} />}
      </View>
      <View style={[m.bottom, { bottom: inset.bottom + TAB_BAR + 12 }]} pointerEvents="box-none">
      {steps.some((x) => !x.done) && !state.startHidden
        ? <Button quiet title={`Getting started: ${steps.filter((x) => x.done).length} of ${steps.length} done`} style={pill} onPress={() => router.push('/start')} />
        : !friendsOf(state).length && <Button quiet title="Add friends to see them here" style={pill} onPress={() => router.push('/add-friend')} />}
      <Pressable
        accessibilityRole="button" onPress={() => { tap(); if (near) router.navigate({ pathname: '/races', params: { clubs: 'near' } }); else if (next) openRace(next.id); else router.navigate({ pathname: '/races', params: { near: '1' } }); }}
        style={[m.next, s.shadow, { backgroundColor: c.bg }]}>
        {near ? (
          <View style={s.flex}>
            <T kind="heading">Run clubs near you</T>
            <T kind="small">{near.clubs.length} in {cityLabel(near.city)}{near.km < 16 ? '' : `, ${farAway(near.km, state.units).toLowerCase()} away`}. {friendsOf(state).some((p) => p.clubs.length) ? 'See where your friends run.' : 'Find one to join.'}</T>
          </View>
        ) : next ? (
          <>
            <T kind="huge" color={c.red}>{Math.max(0, daysTo(next))}</T>
            <View style={s.flex}>
              <T kind="bold">{daysTo(next) === 1 ? 'day' : 'days'} to {next.name}</T>
              <T kind="small">With {nameList(committed(state, next.id).filter((x) => x.person.friend), headcount(state, next.id) - 1) || 'nobody else yet'}</T>
            </View>
          </>
        ) : (
          <View style={s.flex}>
            <T kind="heading">Pick your race</T>
            <T kind="small">{nearest && nearest.km < Infinity ? `Nearest to you: ${nearest.race.name}, ${farAway(nearest.km, state.units).toLowerCase()}${nearest.km < 16 ? '' : ' away'}.` : 'Tap a bib on the map and say you’re in.'}</T>
          </View>
        )}
        <Icon ios="chevron.right" web="chevron_right" size={16} color={c.dim} />
      </Pressable>
      </View>
    </View>
  );
}

const m = StyleSheet.create({
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, gap: 8 },
  search: { height: 48, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15 },
  input: { flex: 1, height: 48, fontSize: 16, minWidth: 0 },
  hits: { borderRadius: 18, paddingHorizontal: 15 },
  bottom: { position: 'absolute', left: 16, right: 16, gap: 10 },
  next: { borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 14 },
});
