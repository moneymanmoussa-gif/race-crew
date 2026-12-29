import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { CLUB_TAGS, cityLabel, clubsByCity, clubsIn, DAYS, friendsLine, nextRun, searchClubs, timeWord } from '@/lib/club';
import { farAway } from '@/lib/near';
import { ME } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Club, ClubTag, Person } from '@/lib/types';
import { Button, Chips, Field, FIXED, Icon, Row, s, Screen, T, useColors } from './ui';

/** Rows drawn before "Show more", so the list opens fast. */
const PAGE = 30;
const open = (id: string) => router.push({ pathname: '/club/[id]', params: { id } });

/** The weekday and time of a run. A calendar when we do not know the day. */
export function DayTile({ day, time, mine }: { day?: number; time?: string; mine?: boolean }) {
  const c = useColors();
  const ink = mine ? FIXED.white : c.ink;
  return (
    <View style={{ width: 64, minHeight: 52, borderRadius: 8, paddingVertical: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: mine ? FIXED.red : c.soft }}>
      {day === undefined ? <Icon ios="calendar" web="calendar_month" color={ink} /> : (
        <>
          <T kind="heading" maxFontSizeMultiplier={1.2} color={ink} style={{ lineHeight: 25 }}>{DAYS[day].slice(0, 3)}</T>
          <T kind="small" maxFontSizeMultiplier={1.1} color={ink} style={{ fontSize: 13, lineHeight: 16 }}>{timeWord(time ?? '')}</T>
        </>
      )}
    </View>
  );
}

export function ClubRow({ club, first, weekday = null, city, of, onPress }: { club: Club; first?: boolean; weekday?: number | null; city?: boolean; /** Whose profile this is on */ of?: string; onPress?: () => void }) {
  const { state } = useStore();
  const mine = state.clubs.includes(club.id);
  const next = nextRun(club, weekday);
  const where = next ? next.run[2] || next.run[3] : 'See their page for days';
  return (
    <Row
      first={first} title={club.name} left={<DayTile day={next?.day} time={next?.run[1]} mine={mine} />}
      sub={[city && cityLabel(club.city), where, club.cost, mine && of !== ME && 'You run here', friendsLine(state, club.id, of)].filter(Boolean).join(' · ')} onPress={onPress ?? (() => open(club.id))}
    />
  );
}

/** The run clubs someone runs with, on their profile. */
export function TheirClubs({ person, title, onPress }: { person: Person; title: string; onPress?: (id: string) => void }) {
  const clubs = clubsIn(person.clubs);
  if (!clubs.length) return null;
  return (
    <View>
      <T kind="heading">{title}</T>
      {clubs.map((club, i) => <ClubRow key={club.id} club={club} first={!i} city of={person.id} onPress={onPress && (() => onPress(club.id))} />)}
    </View>
  );
}

/** Every run club, the nearest city first. */
export function ClubsView({ top, q, setQ }: { top: ReactNode; q: string; setQ: (q: string) => void }) {
  const { state } = useStore();
  const [tag, setTag] = useState<ClubTag | ''>('');
  const [day, setDay] = useState('');
  const [shown, setShown] = useState(PAGE);
  const weekday = day ? Number(day) : null, today = new Date().getDay();
  const days = [['', 'Any day'], ...DAYS.map((_, i) => (today + i) % 7).map((d, i) => [String(d), i ? DAYS[d] : 'Today'])] as [string, string][];
  const found = searchClubs(q, tag, weekday);
  const mine = q.trim() || tag || day ? [] : clubsIn(state.clubs);
  const again = () => setShown(PAGE);
  let left = shown;
  const groups = clubsByCity(found, state.home, weekday).flatMap((g) => { const clubs = g.clubs.slice(0, left); left -= clubs.length; return clubs.length ? [{ ...g, clubs }] : []; });
  return (
    <Screen>
      <T kind="title">Run clubs</T>
      {top}
      <Field value={q} onChangeText={(t) => { setQ(t); again(); }} placeholder="Find a club, city or place" autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" />
      <Chips items={days} value={day} onChange={(d) => { setDay(d); again(); }} />
      <Chips items={CLUB_TAGS} value={tag} onChange={(t) => { setTag(t); again(); }} />
      {!!mine.length && (
        <View>
          <T kind="sub">Your clubs</T>
          {mine.map((club, i) => <ClubRow key={club.id} club={club} first={!i} city />)}
        </View>
      )}
      {groups.map(({ city, km, clubs }) => (
        <View key={city}>
          <T kind="sub">{cityLabel(city)}</T>
          <T kind="small">{km < 16 ? 'Close to home' : `${farAway(km, state.units)} from ${state.home}`}</T>
          {clubs.map((club, i) => <ClubRow key={club.id} club={club} first={!i} weekday={weekday} />)}
        </View>
      ))}
      {found.length > shown && <Button quiet title={`Show more clubs (${found.length - shown} left)`} onPress={() => setShown(shown + PAGE)} />}
      {!found.length && <T>No club like that yet. Try another day, or the nearest big city.</T>}
      <T kind="small">From public listings, checked in December 2026. Clubs change times, so look at their page before you go.</T>
    </Screen>
  );
}
