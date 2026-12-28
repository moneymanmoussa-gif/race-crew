import { Field } from './ui';

export function DateField({ value, onChange, label = 'Race date' }: { value: string; onChange: (v: string) => void; past?: boolean; from?: Date; label?: string }) {
  return <Field label={label} value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" />;
}
