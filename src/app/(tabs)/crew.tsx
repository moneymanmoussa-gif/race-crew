import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Share, View } from 'react-native';

import { SampleNote } from '@/components/race-bits';
import { useSafety } from '@/components/safety';
import { Avatar, Button, Chips, Field, FIXED, IconButton, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { dateRange, isPast, timeAgo, toGo } from '@/lib/dates';
import { committed, findPerson, ME, myCommitted, progress } from '@/lib/select';
import { cheerKey } from '@/lib/snapshot';
import { useStore } from '@/lib/store';
import { STAGES } from '@/lib/types';

export default function CrewScreen() {
  const { state, cheer, post, deletePost, refresh } = useStore();
  const { postMenu } = useSafety();
  const c = useColors();
  const [pick, setPick] = useState('');
  const [text, setText] = useState('');
  // While this screen is open, look for new posts and check-ins every 20 seconds.
  useFocusEffect(useCallback(() => {
    if (!LIVE) return;
    refresh();
    const t = setInterval(refresh, 20000);
    return () => clearInterval(t);
  }, [refresh]));
  const mine = myCommitted(state);
  const race = mine.find((r) => r.id === pick) ?? mine.find((r) => !isPast(r)) ?? mine[0];
  if (!race) return <NoRace title="Crew" />;

  const crew = committed(state, race.id).map((m) => ({ ...m, week: progress(state, m.person, race) }));
  const done = crew.reduce((n, m) => n + m.week[0], 0);
  const planned = crew.reduce((n, m) => n + m.week[1], 0);
  const posts = state.posts.filter((p) => p.race === race.id).flatMap((p) => { const who = findPerson(state, p.who); return who ? [{ ...p, who }] : []; });
  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    // Put the words back if the post was turned down, so they can be fixed.
    post(race.id, body).then((ok) => { if (!ok) setText((now) => now || body); });
  };
  const remove = (id: string) => ask('Delete this post?', undefined, [{ text: 'Delete', danger: true, onPress: () => { deletePost(id); } }]);

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={
        <>
          <View>
            <T kind="title" color={FIXED.white}>{race.name} crew</T>
            <T color={FIXED.onBlue}>{dateRange(race)} · {toGo(race)}</T>
          </View>
          <View style={[s.between, { justifyContent: 'flex-start' }]}>
            <T kind="huge" color={FIXED.white}>{done} of {planned}</T>
            <T color={FIXED.white} style={s.flex}>sessions done by the crew this week</T>
          </View>
        </>
      }>
      {mine.length > 1 && <Chips items={mine.map((r) => [r.id, r.label] as const)} value={race.id} onChange={setPick} />}
      <View>
        {crew.map(({ person, stage, week: [x, y] }, i) => {
          const sent = !!state.cheers[cheerKey(person.id, race.id)];
          return (
            <View key={person.id} style={[s.row, { borderTopWidth: i ? 1 : 0, borderTopColor: c.rule }]}>
              <Avatar person={person} />
              <View style={s.flex}>
                <T kind="bold">{person.name}</T>
                <T kind="small">{x} of {y} this week · {STAGES[stage]}</T>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: c.rule, marginTop: 5, overflow: 'hidden' }}>
                  <View style={{ height: 8, width: `${Math.min(100, (x / Math.max(1, y)) * 100)}%`, backgroundColor: person.id === ME ? FIXED.red : c.blue }} />
                </View>
              </View>
              {person.id === ME ? (
                <Button title="Check in" onPress={() => router.navigate('/train')} />
              ) : (
                <Button quiet disabled={sent} title={sent ? 'Sent' : x / y < 0.5 ? 'Nudge' : 'Cheer'} onPress={() => { cheer(person.id, race.id); success(); }} />
              )}
            </View>
          );
        })}
      </View>
      {state.cheered > 0 && <T kind="bold" color={c.red}>{state.cheered === 1 ? 'Someone' : `${state.cheered} people`} cheered you on this week.</T>}
      <Button
        quiet title="Invite a friend"
        onPress={() => { Share.share({ message: `I’m in for ${race.name}, ${dateRange(race)}. Train and race it with me?` }).catch(() => {}); }}
      />
      <View style={{ gap: 10 }}>
        <T kind="heading">Crew chat</T>
        <View style={s.pair}>
          <Field placeholder="Write to the crew" value={text} onChangeText={setText} maxLength={240} onSubmitEditing={send} returnKeyType="send" />
          <Button title="Post" onPress={send} />
        </View>
        {posts.map((p, i) => (
          <Row
            key={p.id} first={!i} title={`${p.who.name} · ${timeAgo(p.at)}`} sub={p.text} left={<Avatar person={p.who} />}
            right={
              p.who.id === ME
                ? <IconButton ios="trash" web="delete" label="Delete this post" onPress={() => remove(p.id)} />
                : LIVE ? <IconButton ios="ellipsis" web="more_horiz" label={`Report or block ${p.who.name}`} onPress={() => postMenu({ id: p.id, who: p.who.id }, p.who.name)} /> : null
            }
          />
        ))}
        {!posts.length && <T kind="small">No posts yet. Say hello to the crew.</T>}
      </View>
      <SampleNote />
    </Screen>
  );
}

export function NoRace({ title }: { title: string }) {
  return (
    <Screen>
      <T kind="title">{title}</T>
      <T>Commit to a race first. Tap a bib on the map and press I’m in.</T>
      <Button title="Open the map" onPress={() => router.navigate('/')} />
    </Screen>
  );
}
