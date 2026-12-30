import { View } from 'react-native';

import { FIXED, Icon, T, useColors } from './ui';
import type { Kind } from '@/lib/workout';

export const KIND_ICONS = { run: ['figure.run', 'directions_run'], ride: ['figure.outdoor.cycle', 'directions_bike'], swim: ['figure.pool.swim', 'pool'], gym: ['dumbbell.fill', 'fitness_center'], race: ['flag.checkered', 'flag'] } as const;
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export type Day = { kind: Kind; done: boolean } | null;
/** Monday to Sunday at a glance: what each day asks for, and what is done. `today` counts from Monday. */
export function WeekStrip({ days, today }: { days: Day[]; today: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={DAYS.map((d, i) => `${d}: ${days[i] ? `${days[i]!.kind === 'gym' ? 'gym session' : days[i]!.kind}${days[i]!.done ? ', done' : ''}` : 'rest'}`).join('. ')}>
      {DAYS.map((d, i) => {
        const day = days[i], now = i === today, [ios, web] = KIND_ICONS[day?.kind ?? 'run'];
        return (
          <View key={d} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 8, borderRadius: 14, backgroundColor: now ? c.soft : 'transparent' }}>
            <T kind="small" maxFontSizeMultiplier={1.1} color={now ? c.ink : c.dim} style={{ fontSize: 13, lineHeight: 16, fontWeight: now ? '700' : '500' }}>{d}</T>
            <View style={[{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }, day && (day.done ? { backgroundColor: FIXED.red } : { borderWidth: 1.5, borderColor: now ? c.red : c.edge, backgroundColor: c.bg })]}>
              {day ? <Icon ios={day.done ? 'checkmark' : ios} web={day.done ? 'check' : web} size={19} color={day.done ? FIXED.white : now ? c.red : c.ink} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.edge }} />}
            </View>
          </View>
        );
      })}
    </View>
  );
}
