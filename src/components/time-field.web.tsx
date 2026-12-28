import { Field } from './ui';

export function TimeField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <Field label={label} value={value} onChangeText={onChange} placeholder="HH:MM" />;
}
