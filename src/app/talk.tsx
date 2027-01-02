import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ActMedal, FiveButton, openPerson } from '@/components/friend-bits';
import { Close } from '@/components/race-bits';
import { useSafety } from '@/components/safety';
import { Avatar, Button, Chip, Field, IconButton, Row, s, Screen, T, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { timeAgo } from '@/lib/dates';
import { findPerson, firstName, ME } from '@/lib/select';
import { describe, fivesLine, medalOf, quickLines } from '@/lib/social';
import { useStore } from '@/lib/store';
import { commentsOn } from '@/lib/together';

/** What friends wrote under something in the feed. */
export default function Talk() {
  const { who, item } = useLocalSearchParams<{ who: string; item: string }>();
  const { state, comment, deleteComment, markRead, refresh } = useStore();
  const { commentMenu } = useSafety();
  const c = useColors();
  const [text, setText] = useState('');
  useEffect(() => {
    if (!LIVE) return;
    refresh();
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, [refresh]);
  const act = state.feed.find((f) => f.who === who && f.item === item);
  const person = findPerson(state, who), words = act && describe(state, act);
  const said = act ? commentsOn(state, act) : [], last = said.at(-1)?.at;
  useEffect(() => { if (last) markRead(who, item); }, [last, who, item, markRead]);
  if (!act || !person || !words) return <Screen sheet><View style={s.between}><T kind="title">Comments</T><Close /></View><T>This has left the feed. It shows the last two weeks.</T></Screen>;

  const mine = who === ME, fives = fivesLine(state, act), lines = quickLines(state, act);
  const send = () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    // Put the words back if they were turned down, so they can be fixed.
    comment(who, item, body).then((ok) => { if (!ok) setText((now) => now || body); });
  };
  const remove = (id: string) => ask('Delete this comment?', undefined, [{ text: 'Delete', danger: true, onPress: () => { deleteComment(id); } }]);
  return (
    <Screen sheet onRefresh={LIVE ? refresh : undefined}>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <Avatar person={person} />
        <View style={s.flex}>
          <T kind="heading">{words.title}</T>
          {!!words.note && <T>“{words.note}”</T>}
          <T color={c.dim}>{medalOf(state, act) ? timeAgo(act.at) : words.sub}</T>
        </View>
        <Close />
      </View>
      <ActMedal act={act} />
      {(!mine || !!fives) && (
        <View style={s.between}>
          <T kind="small" style={s.flex}>{fives || 'No high fives yet'}</T>
          {!mine && <FiveButton act={act} person={person} />}
        </View>
      )}
      <View>
        <T kind="heading">Comments</T>
        {said.map((k, i) => {
          const by = findPerson(state, k.who)!;
          return (
            <Row
              key={k.id} first={!i} title={`${by.id === ME ? 'You' : by.name} · ${timeAgo(k.at)}`} sub={k.text} left={<Avatar person={by} />}
              right={
                by.id === ME ? <IconButton ios="trash" web="delete" label="Delete this comment" onPress={() => remove(k.id)} />
                  : LIVE ? <IconButton ios="ellipsis" web="more_horiz" label={`Report or block ${by.name}`} onPress={() => commentMenu({ id: k.id, who: by.id }, by.name, mine ? () => { deleteComment(k.id); } : undefined)} /> : null
              }
            />
          );
        })}
        {!said.length && <T>{mine ? 'Nobody has written anything yet.' : `Say something nice to ${firstName(person)}.`}</T>}
      </View>
      {!!lines.length && <View style={s.wrap}>{lines.map((line) => <Chip key={line} label={line} on={text === line} onPress={() => setText(line)} />)}</View>}
      <View style={s.pair}>
        <Field placeholder={mine ? 'Write back' : `Write to ${firstName(person)}`} value={text} onChangeText={setText} maxLength={240} onSubmitEditing={send} returnKeyType="send" />
        <Button title="Send" disabled={!text.trim()} onPress={send} />
      </View>
      <T kind="small">{mine ? 'Your friends see what you write here.' : `${firstName(person)} sees what you write, and so do friends you both have.`}</T>
      {!mine && <Button quiet title={`Open ${firstName(person)}’s profile`} onPress={() => openPerson(person.id)} />}
    </Screen>
  );
}
