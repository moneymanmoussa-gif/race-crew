import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ClubsView } from '@/components/club-bits';
import { RaceRow } from '@/components/race-bits';
import { Button, Chip, Chips, FIXED, IconButton, Mark, Row, s, Screen, Search, Switch, T } from '@/components/ui';
import { cityLabel } from '@/lib/club';
import { format, parse } from '@/lib/dates';
import { byDistance, farAway } from '@/lib/near';
import { citiesNamed, cityLine, cityName } from '@/lib/places';
import { searchRaces } from '@/lib/select';
import { useStore } from '@/lib/store';
import { FILTERS, type Race } from '@/lib/types';

/** Rows drawn before "Show more", so the list opens fast with a long calendar. */
const PAGE = 30;
const VIEWS = [['races', 'Races'], ['clubs', 'Run clubs']] as const;

export default function RacesScreen() {
  const { state, filter, setFilter } = useStore();
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [sort, setSort] = useState<'date' | 'near'>('date');
  const [from, setFrom] = useState('');
  // The map can ask for the nearest races first, for run clubs near me, or for the clubs in one city.
  const { near, clubs } = useLocalSearchParams<{ near?: string; clubs?: string }>();
  useEffect(() => {
    if (!near && !clubs) return;
    if (near) { setSort('near'); setFrom(''); }
    setFilter(clubs ? 'clubs' : 'all');
    setQ(clubs && clubs !== 'near' ? clubs : '');
    router.setParams({ near: '', clubs: '' });
  }, [near, clubs, setFilter]);
  // The map shows whichever of the two is open here.
  const top = <Switch items={VIEWS} value={filter === 'clubs' ? 'clubs' : 'races'} onChange={(v) => { setFilter(v === 'clubs' ? 'clubs' : 'all'); setQ(''); setShown(PAGE); }} />;
  if (filter === 'clubs') return <ClubsView top={top} q={q} setQ={setQ} />;
  const all = searchRaces(state, q, filter);
  // Distances count from home, or from another city on my map.
  const base = state.cities.includes(from) ? from : state.home, bases = [state.home, ...state.cities.filter((n) => n !== state.home)].map((n) => [n, `From ${cityName(n)}`] as const);
  const rows: { race: Race; group: string; away?: string }[] = sort === 'near'
    ? byDistance(all, base, state.units).flatMap((g) => g.races.map(({ race, km }) => ({ race, group: g.title, away: farAway(km, state.units) })))
    : all.map((race) => ({ race, group: format(parse(race.start), { month: 'long', year: 'numeric' }) }));
  const cities = citiesNamed(q, 2, all);
  const groups = new Map<string, typeof rows>();
  for (const r of rows.slice(0, shown)) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  return (
    <Screen
      header={
        <>
          <View style={s.between}>
            <T kind="title" color={FIXED.white}>Races</T>
            <IconButton ios="plus" web="add" label="Add a race" onPress={() => router.push('/add-race')} />
          </View>
          <Search value={q} onChange={(t) => { setQ(t); setShown(PAGE); }} placeholder="Find a race, city, state or month" />
        </>
      }>
      {top}
      <Chips items={FILTERS} value={filter} onChange={(k) => { setFilter(k); setShown(PAGE); }} />
      {!!cities.length && (
        <View>
          {cities.map((n, i) => <Row key={n} first={!i} title={cityLabel(n)} sub={cityLine(state, n)} left={<Mark ios="mappin" web="location_on" />} onPress={() => router.push({ pathname: '/city/[id]', params: { id: n } })} />)}
        </View>
      )}
      {sort === 'near' && bases.length > 1 && !!groups.size && <Chips items={bases} value={base} onChange={(n) => { setFrom(n); setShown(PAGE); }} />}
      {[...groups].map(([title, list], n) => (
        <View key={title}>
          <View style={s.between}>
            <T kind="heading" style={s.flex}>{title}</T>
            {!n && <Chip label={sort === 'near' ? 'Nearest first' : 'Soonest first'} on={false} onPress={() => { setSort(sort === 'near' ? 'date' : 'near'); setShown(PAGE); }} />}
          </View>
          {list.map((r, i) => <RaceRow key={r.race.id} race={r.race} away={r.away} first={!i} />)}
        </View>
      ))}
      {rows.length > shown && <Button quiet title={`Show more races (${rows.length - shown} left)`} onPress={() => setShown(shown + PAGE)} />}
      {!groups.size && !!q.trim() && <Button title={cities.length ? 'Add a race' : `Add “${q.trim()}”`} onPress={() => router.push({ pathname: '/add-race', params: cities.length ? { city: cities[0] } : { name: q.trim() } })} />}
      {!groups.size && <T>{q.trim() ? cities.length ? 'No race has that name. Look around the city above, or add a race you know.' : 'Nothing found. Check the spelling. If it’s a race you know, add it yourself.' : filter === 'friends' ? 'None of your friends has picked a race yet. Send them your plan.' : 'No races of this type yet. Add one above.'}</T>}
      <T kind="small">Dates come from public listings. Confirm with the race before you book.</T>
    </Screen>
  );
}
