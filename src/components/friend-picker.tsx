import { View } from 'react-native';

import type { Person } from '@/lib/types';
import { Avatar, Check, Row } from './ui';

export type Choice = { person: Person; note: string; off?: boolean };

/** Tick friends to send something to. Those who are `off` are shown with the reason why. */
export function FriendPicker({ choices, picked, onChange }: { choices: Choice[]; picked: string[]; onChange: (ids: string[]) => void }) {
  return (
    <View>
      {choices.map(({ person, note, off }, i) => {
        const on = picked.includes(person.id);
        return (
          <Row
            key={person.id} first={!i} title={person.name} sub={note} left={<Avatar person={person} />} right={off ? null : <Check on={on} />}
            checked={off ? undefined : on} onPress={off ? undefined : () => onChange(on ? picked.filter((x) => x !== person.id) : [...picked, person.id])}
          />
        );
      })}
    </View>
  );
}
