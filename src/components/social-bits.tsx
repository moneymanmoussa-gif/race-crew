import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { firstName, listNames } from '@/lib/select';
import { describe } from '@/lib/social';
import { useStore } from '@/lib/store';
import { newFives } from '@/lib/together';
import type { Act, Person } from '@/lib/types';
import { ActRow, openTalk } from './friend-bits';
import { Avatar, Button, Row, T } from './ui';

const FEW = 5;

/** What friends did, the newest first. A few to start with, so the rest of the page stays close. */
export function Latest({ feed }: { feed: Act[] }) {
  const [most, setMost] = useState(FEW);
  if (!feed.length) return null;
  return (
    <View>
      <T kind="heading">Latest</T>
      {feed.slice(0, most).map((a, i) => <ActRow key={`${a.who} ${a.item}`} act={a} first={!i} />)}
      {feed.length > most && <Button quiet title="Show more" onPress={() => setMost(most + 10)} />}
    </View>
  );
}

/** The last things a friend did, on their profile, to high five or write about. */
export function LatestFrom({ person }: { person: Person }) {
  const { state } = useStore();
  const feed = state.feed.filter((a) => a.who === person.id && describe(state, a)).slice(0, 3);
  if (!feed.length) return null;
  return (
    <View>
      <T kind="heading">Latest from {firstName(person)}</T>
      {feed.map((a, i) => <ActRow key={a.item} act={a} first={!i} />)}
    </View>
  );
}

/** Who high fived what I did since I last looked. Leaving the page counts as having looked. */
export function NewFives() {
  const { state, markFives } = useStore();
  useFocusEffect(useCallback(() => () => markFives(), [markFives]));
  const list = newFives(state).flatMap(({ act, from }) => { const text = describe(state, act); return text ? [{ act, from, text }] : []; });
  if (!list.length) return null;
  const shown = list.slice(0, FEW), more = list.length - shown.length;
  return (
    <View>
      <T kind="heading">New high fives</T>
      {shown.map(({ act, from, text }, i) => <Row key={act.item} first={!i} title={`High five from ${listNames(from.map(firstName))}`} sub={text.title} left={<Avatar person={from[0]} />} onPress={() => openTalk(act)} />)}
      {more > 0 && <T kind="small">And on {more} more {more === 1 ? 'thing' : 'things'} you did.</T>}
    </View>
  );
}
