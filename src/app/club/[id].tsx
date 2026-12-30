import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import { DayTile } from '@/components/club-bits';
import { Close } from '@/components/race-bits';
import { Avatar, Button, IconButton, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { cityLabel, clubLink, daysOf, findClub, friendsAt, isClock, MOST_CLUBS, nextRun, placeLink, runLine, tagLine } from '@/lib/club';
import { useStore } from '@/lib/store';

const go = (url: string) => { Linking.openURL(url).catch(() => {}); };

export default function ClubSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, setClub } = useStore();
  const c = useColors();
  const club = findClub(id);
  if (!club) return <Screen sheet><View style={s.between}><T kind="title">Run club</T><Close /></View><T>This run club is no longer listed.</T></Screen>;
  const mine = state.clubs.includes(club.id), full = !mine && state.clubs.length >= MOST_CLUBS;
  const friends = friendsAt(state, club.id);
  // A meetup needs a day and a real time.
  const next = nextRun(club, null, undefined, (r) => isClock(r[1]));
  const meet = () => next && router.push({ pathname: '/new-meet', params: { day: next.date, time: next.run[1], place: next.run[2].slice(0, 60), note: `Running with ${club.name}`.slice(0, 140) } });
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="heading">{club.name}</T>
          <T color={c.dim}>{[cityLabel(club.city), club.cost].filter(Boolean).join(' · ')}</T>
          {!!club.tags?.length && <T kind="small">{tagLine(club)}</T>}
        </View>
        <Close />
      </View>
      {!!club.about && <T>{club.about}</T>}
      <View style={{ gap: 8 }}>
        <Button quiet={mine} disabled={full} title={mine ? 'You run here' : full ? `You already have ${MOST_CLUBS} clubs` : 'I run here'} onPress={() => { if (!mine) success(); setClub(club.id, !mine); }} />
        <T kind="small">{mine ? 'Your friends can see this. Tap again to take it off.' : full ? 'Take one of your clubs off to add this one.' : 'Your friends will see that you run here. Nobody else does.'}</T>
      </View>
      <View>
        <T kind="heading">When and where</T>
        {club.runs.map((run, i) => (
          <Row
            key={i} first={!i} title={runLine(run)} sub={[run[2], run[3]].filter(Boolean).join('\n') || 'See their page for the place'} left={<DayTile day={daysOf(run)[0]} time={run[1]} mine={mine} />}
            right={run[2] ? <IconButton ios="map" web="map" label={`Show ${run[2]} in Maps`} onPress={() => go(placeLink(club, run[2]))} /> : null}
          />
        ))}
        {!club.runs.length && <T>We couldn’t confirm the days, so look at their page.</T>}
      </View>
      <Button quiet title={club.site ? `Open ${club.site.split('/')[0]}` : 'Look them up online'} onPress={() => go(clubLink(club))} />
      <T kind="small">From public listings, checked in December 2026. Clubs change times, so look at their page before you go.{club.cost ? '' : ' We couldn’t find a price.'}</T>
      {!!next && <Button quiet title="Go with friends" onPress={meet} />}
      {!!friends.length && (
        <View>
          <T kind="heading">Friends who run here</T>
          {friends.map((p, i) => <Row key={p.id} first={!i} title={p.name} sub={p.home} left={<Avatar person={p} />} onPress={() => router.replace({ pathname: '/person/[id]', params: { id: p.id } })} />)}
        </View>
      )}
    </Screen>
  );
}
