import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { DateField } from '@/components/date-field';
import { FriendPicker } from '@/components/friend-picker';
import { Close, RaceRow } from '@/components/race-bits';
import { RaceMedal } from '@/components/race-medal';
import { SpotMap } from '@/components/spot-map';
import { Button, Chip, Chips, CityField, Field, s, Screen, success, T, useColors } from '@/components/ui';
import { CITIES } from '@/lib/cities';
import { iso, midnight, parse } from '@/lib/dates';
import { DREAMS } from '@/lib/first-race';
import { farAway, kmBetween } from '@/lib/near';
import { guessType, similar, toDraft, toRace, whatsMissing, type Draft } from '@/lib/new-race';
import { cityFor, cityKey, cityName } from '@/lib/places';
import { toInvite } from '@/lib/private';
import { crewOf, findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import { TYPES, type RaceType } from '@/lib/types';

/** A real event of each kind, so it is clear which one to pick */
const LIKE = new Map(DREAMS.map(([type, , like]) => [type, like.name]));
const KINDS = (Object.keys(TYPES) as RaceType[]).map((k) => [k, TYPES[k].name] as const);
const WHO = [['invited', 'Only people I invite'], ['all', 'Everyone']] as const;
const inFourMonths = () => { const d = midnight(); d.setMonth(d.getMonth() + 4); return iso(d); };

/** Add a race that is not listed, or change one I added. A search or a city page can fill in the start of it. */
export default function AddRace() {
  const { name: called = '', city: from = '', edit } = useLocalSearchParams<{ name?: string; city?: string; edit?: string }>();
  const { state, addRace, changeRace } = useStore();
  const c = useColors();
  const old = edit ? findRace(state, edit) : undefined;
  const [d, setD] = useState<Draft>(() => old ? toDraft(old) : { type: guessType(called) ?? 'marathon', name: called.slice(0, 50), city: cityKey(from) ?? state.home, start: inFourMonths(), end: '', at: null, place: '', dist: '', site: '', note: '' });
  const set = (part: Partial<Draft>) => setD((x) => ({ ...x, ...part }));
  // The name says what kind of race it is, until someone picks the kind themselves.
  const [chose, setChose] = useState(!!old);
  const [more, setMore] = useState(!!(old?.dist || old?.site));
  // Private first: a race shown to everyone by mistake cannot be taken back.
  const [who, setWho] = useState<'invited' | 'all'>('invited');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const friends = toInvite(state), hidden = who === 'invited';
  const missing = whatsMissing(d), twins = old ? [] : similar(state, d);
  const [lat, lon] = d.at ?? CITIES[d.city] ?? CITIES.Denver, at = useMemo(() => ({ latitude: lat, longitude: lon }), [lat, lon]);
  const away = d.at ? kmBetween(d.at, CITIES[d.city]) : 0, closer = d.at && away > 40 ? cityFor(d.at) : '';

  if (edit && !old?.mine) return <Screen sheet><View style={s.between}><T kind="title">Change race</T><Close /></View><T>Only the person who added this race can change it.</T></Screen>;
  const save = async () => {
    setBusy(true);
    if (old) {
      const saved = await changeRace(old.id, toRace(d));
      setBusy(false);
      if (!saved) return;
      success();
      return router.back();
    }
    const { id, sent } = addRace({ ...toRace(d), mine: true, private: hidden }, hidden ? picked.filter((p) => friends.some((x) => x.person.id === p)) : []);
    const added = await sent;
    setBusy(false);
    if (!added) return;
    success();
    router.back();
    router.push({ pathname: '/race/[id]', params: { id } });
  };
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title">{old ? 'Change race' : 'Add a race'}</T>
        <Close />
      </View>
      {/* It gets its own medal, which changes while you type. */}
      <View style={{ alignItems: 'center' }}><RaceMedal type={d.type} name={d.name} date={d.start} city={d.city} rank={1} size={132} strap={0.3} label="The medal we draw for this race" /></View>
      <Field label="Race name" value={d.name} onChangeText={(name) => set({ name, ...(!chose && guessType(name) && { type: guessType(name) }) })} maxLength={50} returnKeyType="done" />
      {!!twins.length && (
        <View style={[s.card, { backgroundColor: c.soft }]}>
          <T kind="sub">Is it {twins.length > 1 ? 'one of these' : 'this one'}?</T>
          <T kind="small">{twins.length > 1 ? 'These are' : 'It’s'} already on Race Crew. Join there and you’ll be with everyone else who’s going.</T>
          {twins.map((race, i) => <RaceRow key={race.id} race={race} first={!i} />)}
        </View>
      )}
      {!old && (
        <View style={{ gap: 6 }}>
          <Chips items={KINDS} value={d.type} onChange={(type) => { setChose(true); set({ type }); }} />
          <T kind="small">Like {LIKE.get(d.type)}</T>
        </View>
      )}
      <View style={{ gap: 10 }}>
        <DateField value={d.start} onChange={(start) => set({ start })} label={d.end ? 'First day' : 'Race date'} />
        {!!d.end && <DateField value={d.end} onChange={(end) => set({ end })} label="Last day" />}
        <View style={{ flexDirection: 'row' }}><Chip label="More than one day" on={!!d.end} onPress={() => set({ end: d.end ? '' : iso(new Date(+parse(d.start) + 36 * 36e5)) })} /></View>
        {!!old && d.start !== old.start && crewOf(state, old.id).length > 1 && <T kind="small">Everyone on this race will see that the date changed.</T>}
      </View>
      <CityField label="City or nearest town" value={d.city} onChange={(city) => set({ city, at: null })} />
      <View style={{ gap: 8 }}>
        <T kind="bold" style={{ fontSize: 15 }}>Where it starts</T>
        <SpotMap at={at} onMove={(p) => set({ at: [Math.round(p.latitude * 1e5) / 1e5, Math.round(p.longitude * 1e5) / 1e5] })} />
        <T kind="small">{!d.at ? `The pin is in the middle of ${cityName(d.city)}. Slide the map to put it on the start.` : `${farAway(away, state.units) === 'Close to home' ? 'Close to' : `About ${farAway(away, state.units)} from`} the middle of ${cityName(d.city)}.`}</T>
        {!!d.at && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {!!closer && closer !== d.city && <Chip label={`Change the city to ${closer}`} on onPress={() => set({ city: closer })} />}
            <Chip label="Back to the middle" on={false} onPress={() => set({ at: null })} />
          </View>
        )}
        <Field value={d.place} onChangeText={(place) => set({ place })} maxLength={60} placeholder="Park, venue or street" accessibilityLabel="Name of the place" />
      </View>
      <Field label="Details" value={d.note} onChangeText={(note) => set({ note })} maxLength={300} multiline placeholder="Start time, where to park, how to sign up" />
      {more ? (
        <>
          <Field label="Distance" value={d.dist} onChangeText={(dist) => set({ dist })} maxLength={24} placeholder={d.type === 'ultra' ? '50K' : 'Like 13.1 miles or 10K'} />
          <Field label="Website" value={d.site} onChangeText={(site) => set({ site })} maxLength={130} placeholder="myrace.com" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
        </>
      ) : <Button quiet title="Add a distance or website" onPress={() => setMore(true)} />}
      {!old && (
        <View style={{ gap: 8 }}>
          <T kind="bold" style={{ fontSize: 15 }}>Who can see it</T>
          <Chips items={WHO} value={who} onChange={setWho} />
          <T kind="small">{hidden ? 'Nobody else can find this race or see that you’re on it. You can invite more friends later.' : 'Everyone on Race Crew can see this race with its details, and join it. Pick this only if the race is open to the public.'}</T>
        </View>
      )}
      {!old && hidden && !!friends.length && (
        <View>
          <T kind="heading">Who to invite</T>
          <FriendPicker choices={friends} picked={picked} onChange={setPicked} />
        </View>
      )}
      {!!missing && !!d.name.trim() && <T>{missing}</T>}
      <Button title={old ? 'Save changes' : !hidden ? 'Put it on the map' : picked.length ? `Add it and invite ${picked.length}` : 'Add private race'} disabled={busy || !!missing} onPress={save} />
    </Screen>
  );
}
