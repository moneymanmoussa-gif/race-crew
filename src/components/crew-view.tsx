import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { dateRange, isPast, timeAgo, toGo } from '@/lib/dates';
import { committed, findPerson, headcount, ME, myCommitted, nudgeState, progress } from '@/lib/select';
import { cheerKey } from '@/lib/snapshot';
import { useStore } from '@/lib/store';
import { newPosts, withNew } from '@/lib/together';
import { STAGES } from '@/lib/types';
import { openPerson, WeekRow } from './friend-bits';
import { NoRace } from './no-race';
import { PuzzleCard } from './puzzle';
import { SampleNote } from './race-bits';
import { TopMedal } from './race-medal';
import { useSafety } from './safety';
import { NudgeButton } from './training';
import { Avatar, Button, Chips, Field, FIXED, IconButton, Row, s, Screen, success, T, useColors } from './ui';

const SHOWN = 30, FEW = 6;

export function CrewView({ top, pick, setPick }: { top: ReactNode; pick: string; setPick: (race: string) => void }) {
  const { state, cheer, post, deletePost, markChat, refresh } = useStore();
  const { postMenu } = useSafety();
  const c = useColors();
  const [text, setText] = useState('');
  /** The race whose whole crew is open */
  const [open, setOpen] = useState('');
  const mine = myCommitted(state);
  const race = mine.find((r) => r.id === pick) ?? mine.find((r) => !isPast(r)) ?? mine[0];
  const id = race?.id;
  // New posts keep their mark while you read. Leaving the page, or picking another race, counts as having seen them.
  useFocusEffect(useCallback(() => { if (id) return () => markChat(id); }, [id, markChat]));
  if (!race) return <NoRace title="Race crews" top={top} />;

  const crew = committed(state, race.id).map((m) => ({ ...m, week: progress(state, m.person, race) }));
  const done = crew.reduce((n, m) => n + m.week[0], 0);
  const planned = crew.reduce((n, m) => n + m.week[1], 0);
  const posts = state.posts.filter((p) => p.race === race.id).flatMap((p) => { const who = findPerson(state, p.who); return who ? [{ ...p, who }] : []; });
  // Long lists are cut short. Friends and the most committed come first.
  const short = open !== race.id && crew.length > FEW + 2;
  const shown = crew.slice(0, short ? FEW : SHOWN), more = headcount(state, race.id) - shown.length;
  const fresh = new Set(newPosts(state, race.id).map((p) => p.id));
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
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={[s.flex, { gap: 10 }]}>
              <View>
                <T kind="title" color={FIXED.white}>{race.name} crew</T>
                <T color={FIXED.onBlue}>{dateRange(race)}{'\n'}{toGo(race)}</T>
              </View>
              <View>
                <T kind="huge" color={FIXED.white}>{done} of {planned}</T>
                <T color={FIXED.white}>sessions done by the crew this week</T>
              </View>
            </View>
            <TopMedal race={race} />
          </View>
        </>
      }>
      {top}
      {mine.length > 1 && <Chips items={mine.map((r) => [r.id, withNew(r.label, r.id === race.id ? 0 : newPosts(state, r.id).length)] as const)} value={race.id} onChange={setPick} />}
      <View>
        {shown.map(({ person, stage, week }, i) => {
          const sent = !!state.cheers[cheerKey(person.id, race.id)];
          return (
            <WeekRow
              key={person.id} first={!i} person={person} week={week} note={STAGES[stage]} onPress={() => openPerson(person.id)}
              right={person.id === ME
                ? <Button title="Check in" onPress={() => router.navigate({ pathname: '/train', params: { race: race.id } })} />
                : nudgeState(state, person, race) !== 'no'
                ? <NudgeButton person={person} race={race} />
                : <Button quiet disabled={sent} title={sent ? 'Sent' : 'Cheer'} onPress={() => { cheer(person.id, race.id); success(); }} />}
            />
          );
        })}
        {short ? <Button quiet title={crew.length > SHOWN ? 'Show more' : `See all ${crew.length}`} onPress={() => setOpen(race.id)} /> : more > 0 && <T kind="small" style={{ paddingTop: 8 }}>And {more} more on this race.</T>}
      </View>
      <PuzzleCard race={race} />
      {state.cheered > 0 && <T kind="bold" color={c.red}>{state.cheered === 1 ? 'Someone' : `${state.cheered} people`} cheered you on this week.</T>}
      <Button quiet title="Send this plan to friends" onPress={() => router.push({ pathname: '/send-plan', params: { race: race.id } })} />
      <View style={{ gap: 10 }}>
        <View style={s.between}>
          <T kind="heading">Crew chat</T>
          {fresh.size > 0 && <T kind="bold" color={c.red}>{fresh.size > 9 ? '9+' : fresh.size} new</T>}
        </View>
        <View style={s.pair}>
          <Field placeholder="Write to the crew" value={text} onChangeText={setText} maxLength={240} onSubmitEditing={send} returnKeyType="send" />
          <Button title="Post" onPress={send} />
        </View>
        {posts.map((p, i) => (
          <Row
            key={p.id} first={!i} title={`${p.who.name} · ${timeAgo(p.at)}${fresh.has(p.id) ? ' · new' : ''}`} sub={p.text} left={<Avatar person={p.who} />}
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
