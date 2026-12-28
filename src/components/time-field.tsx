import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';

import { s, T } from './ui';

/** A time of day as HH:MM */
export function TimeField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [h, m] = value.split(':').map(Number);
  return (
    <View style={s.between}>
      <T kind="bold" style={{ fontSize: 15 }}>{label}</T>
      <DateTimePicker mode="time" display="compact" minuteInterval={5} value={new Date(2027, 0, 1, h, m)} onChange={(_, d) => { if (d) onChange(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`); }} />
    </View>
  );
}
