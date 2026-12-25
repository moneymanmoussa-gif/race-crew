import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';

import { iso, midnight, parse } from '@/lib/dates';
import { s, T } from './ui';

export function DateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View style={s.between}>
      <T kind="bold" style={{ fontSize: 15 }}>Race date</T>
      <DateTimePicker mode="date" display="compact" value={parse(value)} minimumDate={midnight()} onChange={(_, d) => { if (d) onChange(iso(d)); }} />
    </View>
  );
}
