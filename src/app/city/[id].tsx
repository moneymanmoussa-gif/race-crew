import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ClubRow } from '@/components/club-bits';
import { Close, RaceRow } from '@/components/race-bits';
import { Avatar, Button, FIXED, Icon, Row, s, Screen, success, T } from '@/components/ui';
import { CITIES } from '@/lib/cities';
import { cityLabel } from '@/lib/club';
import { farAway, kmBetween } from '@/lib/near';
import { around, aroundWords, cityKey, cityLine, cityName, MOST_CITIES } from '@/lib/places';
import { useStore } from '@/lib/store';

const FEW = 6;

/** Everything around one city: races, friends and run clubs, with a way to keep it on my map. */
export default function CitySheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, setFocus, setCity } = useStore();
  const [all, setAll] = useState(false);
  const city = cityKey(id) ?? '';
  useEffect(() => {
    if (city) setFocus({ city });
    return () => setFocus({});
  }, [city, setFocus]);
  if (!city) return <Screen sheet><View style={s.between}><T kind="title">City</T><Close /></View><T>We don’t have that city.</T></Screen>;

  const { races, friends, clubs } = around(state, city), name = cityName(city), home = city === state.home, mine = state.cities.includes(city), full = !mine && state.cities.length >= MOST_CITIES;
  const far = CITIES[state.home] ? farAway(kmBetween(CITIES[state.home], CITIES[city]), state.units) : '';
  const shown = all ? races : races.slice(0, FEW);
  const add = () => router.push({ pathname: '/add-race', params: { city } });
  // The Races tab finds clubs by the name of their city, which can be the next town over.
  const seeClubs = () => router.dismissTo({ pathname: '/races', params: { clubs: clubs.some((x) => x.city === city) ? city : clubs[0].city } });
  return (
    <Screen
      sheet
      header={
        <>
          <View style={s.between}>
            <View style={[s.flex, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
              <Icon ios="mappin" web="location_on" color={FIXED.white} />
              <T kind="bold" color={FIXED.white} style={s.flex}>{home ? 'Your home city' : far === 'Close to home' ? far : `About ${far} from ${cityName(state.home)}`}</T>
            </View>
            <Close />
          </View>
          <T kind="hero" color={FIXED.white} numberOfLines={3} style={{ fontSize: name.length > 14 ? 40 : 52, lineHeight: name.length > 14 ? 42 : 54 }}>{cityLabel(city)}</T>
          <T color={FIXED.white}>{cityLine(state, city)}</T>
        </>
      }>
      <View style={{ gap: 8 }}>
        <View style={s.pair}>
          {!home && <Button style={s.flex} quiet={mine} disabled={full} title={mine ? 'On your map' : 'Add to my map'} onPress={() => { if (!mine) success(); setCity(city, !mine); }} />}
          <Button style={s.flex} quiet title="Add a race here" onPress={add} />
        </View>
        {!home && <T kind="small">{mine ? 'Tap again to take it off. Only you see the cities on your map.' : full ? `You can have up to ${MOST_CITIES} cities on your map. Take one off first.` : 'It gets a pin with the number of races nearby. Only you see it.'}</T>}
      </View>
      <View>
        <T kind="heading">Races within {aroundWords(state.units)}</T>
        {shown.map((race, i) => <RaceRow key={race.id} race={race} first={!i} />)}
        {!races.length && <T>None that we know of. If you know one, add it.</T>}
        {races.length > shown.length && <Button quiet title={`Show all ${races.length} races`} onPress={() => setAll(true)} />}
      </View>
      {!!friends.length && (
        <View>
          <T kind="heading">Friends here</T>
          {friends.map((p, i) => <Row key={p.id} first={!i} title={p.name} sub={p.home} left={<Avatar person={p} />} onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })} />)}
        </View>
      )}
      {!!clubs.length && (
        <View>
          <T kind="heading">Run clubs</T>
          {clubs.slice(0, 3).map((club, i) => <ClubRow key={club.id} club={club} first={!i} city />)}
          {clubs.length > 3 && <Button quiet title={`See all ${clubs.length} run clubs`} onPress={seeClubs} />}
        </View>
      )}
    </Screen>
  );
}
