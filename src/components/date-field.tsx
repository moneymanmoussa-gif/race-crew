import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';

import { iso, midnight, parse } from '@/lib/dates';
import { s, T } from './ui';

/** `past` takes days up to today, as far back as `from`. Otherwise it takes today onwards. */
export function DateField({ value, onChange, past, from, label = 'Race date' }: { value: string; onChange: (v: string) => void; past?: boolean; from?: Date; label?: string }) {
  return (
    <View style={s.between}>
      <T kind="bold" style={{ fontSize: 15 }}>{label}</T>
      <DateTimePicker mode="date" display="compact" value={parse(value)} minimumDate={past ? from ?? new Date(1950, 0, 1) : midnight()} maximumDate={past ? midnight() : undefined} onChange={(_, d) => { if (d) onChange(iso(d)); }} />
    </View>
  );
}
