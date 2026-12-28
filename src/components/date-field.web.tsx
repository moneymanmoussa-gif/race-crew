import { Field } from './ui';

export function DateField({ value, onChange }: { value: string; onChange: (v: string) => void; past?: boolean }) {
  return <Field label="Race date" value={value} onChangeText={onChange} placeholder="YYYY-MM-DD" />;
}
