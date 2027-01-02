import { useState } from 'react';
import { View } from 'react-native';

import { ALL_MOVES } from '@/lib/routines';
import { Icon, Row, s, T, useColors } from './ui';

/** How to do one exercise */
export function MoveCard({ name }: { name: string }) {
  const c = useColors(), move = ALL_MOVES[name];
  if (!move) return null;
  return (
    <View style={[s.card, { backgroundColor: c.soft, gap: 8 }]}>
      {move.how.map((step, k) => (
        <View key={step} style={{ flexDirection: 'row', gap: 10 }}>
          <T kind="sub" style={{ width: 16 }}>{k + 1}</T>
          <T style={s.flex}>{step}</T>
        </View>
      ))}
      <T><T kind="bold">Watch: </T>{move.watch}</T>
      {!!move.swap && <T><T kind="bold">No equipment? </T>{move.swap}</T>}
    </View>
  );
}

/** Exercises that open to show how to do them. */
export function MoveList({ title, note, moves }: { title: string; note?: string; moves: { name: string; amount?: string }[] }) {
  const c = useColors();
  const [open, setOpen] = useState('');
  if (!moves.length) return null;
  return (
    <View>
      <T kind="sub">{title}</T>
      {!!note && <T kind="small">{note}</T>}
      {moves.map(({ name, amount }, i) => {
        const on = open === name;
        return (
          <View key={name}>
            <Row
              first={!i} title={name} sub={amount} onPress={() => setOpen(on ? '' : name)}
              right={<Icon ios={on ? 'chevron.up' : 'chevron.down'} web={on ? 'keyboard_arrow_up' : 'keyboard_arrow_down'} size={16} color={c.dim} />}
            />
            {on && <View style={{ marginBottom: 12 }}><MoveCard name={name} /></View>}
          </View>
        );
      })}
    </View>
  );
}
