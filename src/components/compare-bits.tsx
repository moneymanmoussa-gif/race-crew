import { router } from 'expo-router';
import { View } from 'react-native';

import { ask } from '@/lib/ask';
import type { Line } from '@/lib/compare';
import { useStore } from '@/lib/store';
import type { RaceType } from '@/lib/types';
import { Chips, T, useColors } from './ui';

export const openAthletes = (type?: RaceType) => router.push({ pathname: '/athletes', params: type ? { type } : {} });
export const openCompare = (id: string, type?: RaceType) => router.push({ pathname: '/compare/[id]', params: { id, ...(type && { type }) } });

/** Whether people who are not my friends may compare with me. Off until I say so. */
export function CompareSwitch() {
  const { state, setComparable } = useStore();
  const on = state.comparable;
  const turnOn = () =>
    ask(
      'Let others compare with you?',
      'Anyone in the app can then see your first name, home city, shown medals and times, whether you compare with men’s or women’s times, your gear, the race you’re training for, and the sessions, distances and times from your last 8 full weeks. They don’t see this week, your notes, how it felt, private races, friends, clubs or meetups. You can turn it off any time.',
      [{ text: 'I’m 18 or older, turn it on', onPress: () => { setComparable(true); } }],
    );
  return (
    <View style={{ gap: 8 }}>
      <T kind="bold" style={{ fontSize: 15 }}>Let others compare with me</T>
      <Chips items={[['yes', 'Yes'], ['no', 'No']] as const} value={on ? 'yes' : 'no'} onChange={(v) => { if (v === 'no') { if (on) setComparable(false); } else if (!on) turnOn(); }} />
      <T kind="small">
        {!on ? 'Only your friends can compare with you now.'
          : state.medals.some((m) => m.shown) ? 'Anyone in the app can see your medals, times and past training. This week stays private.' : 'You’re in. Add a race you’ve done so people can find you.'}
      </T>
    </View>
  );
}

/** Me and them, one pair of bars for each line. Each pair has its own scale, because the units differ. */
export function PairBars({ lines, name }: { lines: Line[]; name: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 }} accessible={false} importantForAccessibility="no-hide-descendants">
        {([['You', c.me], [name, c.them]] as const).map(([who, color]) => (
          <View key={color} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
            <T kind="small">{who}</T>
          </View>
        ))}
      </View>
      {lines.map((l) => {
        const top = Math.max(l.mine, l.theirs);
        return (
          <View key={l.key} style={{ gap: 5 }} accessible accessibilityLabel={`${l.label}: you ${l.say(l.mine)}, ${name} ${l.say(l.theirs)}`}>
            <T kind="bold">{l.label}</T>
            <View style={{ gap: 2 }}>
              {([[l.mine, c.me], [l.theirs, c.them]] as const).map(([n, color]) => (
                <View key={color} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <View style={{ width: `${(n / top) * 100}%`, minWidth: n ? 4 : 0, height: 12, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: color }} />
                  </View>
                  <T maxFontSizeMultiplier={1.4} style={{ width: '32%', textAlign: 'right', fontSize: 15, lineHeight: 20 }}>{l.say(n)}</T>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}
