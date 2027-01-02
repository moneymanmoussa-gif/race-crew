import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { useSend } from '@/components/pictures';
import { Close } from '@/components/race-bits';
import { Story } from '@/components/story';
import { Button, FIXED, s, Screen, T, tap } from '@/components/ui';
import { pageWords, storyOf } from '@/components/year-pages';
import { explain, LIVE } from '@/lib/backend';
import { useStore } from '@/lib/store';
import { ENOUGH, yearNow, type Year } from '@/lib/year';

/** The pages have their own colors in light and dark, and so do the buttons under them. */
const Pill = ({ title, red, disabled, onPress }: { title: string; red?: boolean; disabled?: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.button, { borderColor: red ? FIXED.red : FIXED.white, backgroundColor: red ? FIXED.red : FIXED.white }, (pressed || disabled) && { opacity: 0.6 }]}>
    <T kind="bold" maxFontSizeMultiplier={1.3} color={red ? FIXED.white : FIXED.ink}>{title}</T>
  </Pressable>
);

/** My year, page by page. In December it is this one, and in January the one that just ended. */
export default function YearScreen() {
  const { state, getYear } = useStore();
  const { view, busy, send } = useSend();
  const [y, setY] = useState<Year | null>(null), [wrong, setWrong] = useState('');
  const which = yearNow() ?? new Date().getFullYear() - (LIVE ? 0 : 1);
  const load = useCallback(() => { setWrong(''); getYear(which).then(setY, (e) => setWrong(explain(e).replace(/ ?That was not saved\.|, and that was not saved/, ''))); }, [getYear, which]);
  useEffect(load, [load]);
  const home = state.home, units = state.units, name = state.name || 'You';
  const pages = useMemo(() => (y && y.total >= ENOUGH ? storyOf({ y, name, home, units }) : []), [y, name, home, units]);

  if (!y && !wrong) return (
    <View style={{ flex: 1, backgroundColor: FIXED.blue, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <ActivityIndicator color={FIXED.white} /><T kind="heading" color={FIXED.white}>Adding up your {which}…</T>
    </View>
  );
  if (!y || !pages.length) return (
    <Screen sheet>
      <View style={s.between}><T kind="title" style={s.flex}>Your {which}</T><Close /></View>
      <T>{wrong || `You logged ${y?.total ?? 0} ${y?.total === 1 ? 'workout' : 'workouts'} this year. It takes ${ENOUGH} to make a good story, so this one is for next time.`}</T>
      {!!wrong && <Button title="Try again" onPress={load} />}
    </Screen>
  );
  const foot = (at: number, go: (to: number) => void) => {
    const words = pageWords(pages[at].page, { y, name, home, units }), last = at === pages.length - 1;
    return (
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, paddingTop: 6 }}>
        {last && <Pill title="Watch again" onPress={() => go(0)} />}
        {/* The page with friends on it stays here. */}
        {!!words.message && <Pill red={last} title={last ? 'Share my year' : 'Share this page'} disabled={busy} onPress={() => { send(words.message); }} />}
      </View>
    );
  };
  return <Story ref={view} pages={pages} foot={foot} onClose={() => router.back()} />;
}
