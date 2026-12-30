import { useState } from 'react';
import { View } from 'react-native';

import { MoveList } from '@/components/moves';
import { Sources } from '@/components/plan-bits';
import { Close } from '@/components/race-bits';
import { openRoutine } from '@/components/training';
import { Icon, Mark, Row, s, Screen, Search, Switch, T, useColors } from '@/components/ui';
import { KIND_ICONS } from '@/components/week-strip';
import { GUIDES } from '@/lib/guide';
import { EFFORTS, findMoves, ROUTINES } from '@/lib/routines';
import { kindOf } from '@/lib/workout';

const VIEWS = [['routines', 'Routines'], ['moves', 'Exercises'], ['sessions', 'Sessions']] as const;
const SESSIONS = Object.keys(GUIDES).filter((t) => t !== 'Race day').sort();

/** Everything there is to look up about training, whatever someone is training for. */
export default function Library() {
  const c = useColors();
  const [view, setView] = useState<(typeof VIEWS)[number][0]>('routines');
  const [q, setQ] = useState(''), [open, setOpen] = useState('');
  const moves = findMoves(q.trim());
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Training library</T>
        <Close />
      </View>
      <Switch items={VIEWS} value={view} onChange={setView} />
      {view === 'routines' && (
        <View>
          {ROUTINES.map((r, i) => <Row key={r.id} first={!i} title={r.title} sub={`${r.mins} min · ${r.when}`} left={<Mark ios={r.icon[0]} web={r.icon[1]} />} onPress={() => openRoutine(r.id)} />)}
        </View>
      )}
      {view === 'moves' && (
        <>
          <View style={{ borderRadius: 24, borderWidth: 1.5, borderColor: c.rule }}><Search value={q} onChange={setQ} placeholder="Find an exercise" /></View>
          {moves.length ? <MoveList title={`${moves.length} ${moves.length === 1 ? 'exercise' : 'exercises'}`} note="Tap one to see how to do it." moves={moves.map((name) => ({ name }))} /> : <T>No exercise by that name. Try a shorter word, like “squat”.</T>}
        </>
      )}
      {view === 'sessions' && (
        <>
          <View style={[s.card, { backgroundColor: c.soft, gap: 10 }]}>
            <T kind="bold">How hard is 7 out of 10?</T>
            {EFFORTS.map(([score, name, feels]) => (
              <View key={name} style={{ flexDirection: 'row', gap: 12 }}>
                <T kind="sub" style={{ minWidth: 52 }}>{score}</T>
                <View style={s.flex}><T kind="bold">{name}</T><T kind="small">{feels}</T></View>
              </View>
            ))}
          </View>
          <View>
            <T kind="sub">Every kind of session</T>
            {SESSIONS.map((title, i) => {
              const on = open === title, g = GUIDES[title], [ios, web] = KIND_ICONS[kindOf(title)];
              return (
                <View key={title}>
                  <Row
                    first={!i} title={title} left={<Icon ios={ios} web={web} size={22} />} onPress={() => setOpen(on ? '' : title)}
                    right={<Icon ios={on ? 'chevron.up' : 'chevron.down'} web={on ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={16} color={c.dim} />}
                  />
                  {on && (
                    <View style={[s.card, { backgroundColor: c.soft, gap: 10, marginBottom: 12 }]}>
                      <T>{g.why}</T>
                      <T><T kind="bold">How hard: </T>{g.effort}</T>
                      {g.tips.map((tip) => <T key={tip}>{tip}</T>)}
                      <Sources title="Read more" keys={g.links} />
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </>
      )}
      <T kind="small">Not written by a coach. Stop if something hurts, and check with a doctor before you start if you have a health condition.</T>
    </Screen>
  );
}
