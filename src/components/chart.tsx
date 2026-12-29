import { Pressable, StyleSheet, View } from 'react-native';

import { format, monday, parse } from '@/lib/dates';
import { say, scale, sum, type Look, type Week } from '@/lib/progress';
import type { Units } from '@/lib/types';
import { T, tap, useColors } from './ui';

const TALL = 150, SIDE = 46;

/** One column for each week. Tap one to read it. */
export function WeekChart({ weeks, look, units, pick, onPick }: { weeks: Week[]; look: Look; units: Units; pick: string; onPick: (week: string) => void }) {
  const c = useColors();
  const { top, marks } = scale(look, Math.max(...weeks.map((w) => sum(look, w.list))), units);
  return (
    <View>
      <View style={{ height: TALL, marginTop: 8 }}>
        {marks.map((m) => (
          <View key={m.at} style={{ position: 'absolute', left: 0, right: 0, bottom: m.at * TALL, flexDirection: 'row', alignItems: 'center', height: 0 }} accessible={false} importantForAccessibility="no-hide-descendants">
            <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: m.at ? c.rule : c.dim }} />
            <T kind="small" allowFontScaling={false} numberOfLines={1} style={{ width: SIDE, textAlign: 'right', fontSize: 12, lineHeight: 16 }}>{m.label}</T>
          </View>
        ))}
        <View style={{ flexDirection: 'row', height: TALL, marginRight: SIDE }}>
          {weeks.map((w) => {
            const n = sum(look, w.list), on = w.week === pick;
            return (
              <Pressable
                key={w.week} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPick(w.week); }}
                accessibilityLabel={`${w.week === monday() ? 'This week' : `Week of ${format(parse(w.week), { month: 'long', day: 'numeric' })}`}: ${say(look, n, units)}`}
                style={{ flex: 1, height: TALL, alignItems: 'center', justifyContent: 'flex-end' }}>
                {on && <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 4, backgroundColor: c.soft }} />}
                {/* A solid sheet behind, so the lines do not show through */}
                <View style={{ width: '62%', maxWidth: 24, height: n ? Math.max(3, (n / top) * TALL) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.bg }}>
                  <View style={{ flex: 1, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.red, opacity: on ? 1 : 0.55 }} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginRight: SIDE, marginTop: 6, height: 18 }} accessible={false} importantForAccessibility="no-hide-descendants">
        {weeks.map((w, i) => {
          const month = w.week.slice(0, 7), first = i === 0 ? weeks[1]?.week.slice(0, 7) === month : weeks[i - 1].week.slice(0, 7) !== month;
          return <View key={w.week} style={{ flex: 1 }}>{first && <T kind="small" allowFontScaling={false} numberOfLines={1} style={{ width: 44, fontSize: 12, lineHeight: 16 }}>{format(parse(w.week), { month: 'short' })}</T>}</View>;
        })}
      </View>
    </View>
  );
}
