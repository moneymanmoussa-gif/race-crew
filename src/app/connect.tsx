import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Close } from '@/components/race-bits';
import { DoneRow, openExtra, openWorkout } from '@/components/training';
import { Button, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { ask } from '@/lib/ask';
import { LIVE } from '@/lib/backend';
import { timeAgo } from '@/lib/dates';
import { me, workouts } from '@/lib/select';
import { demoActivity } from '@/lib/sample';
import { useStore } from '@/lib/store';
import type { Source } from '@/lib/types';
import { APPS, EXTRAS } from '@/lib/workout';

const FOR: Record<Source, string> = { garmin: 'For Garmin watches and bike computers', strava: 'For anything you record with Strava' };
const KEYS = Object.keys(APPS) as Source[];
const FACTS = [
  ['What comes over', 'The kind of workout, the day, the distance and the time. Not your route, heart rate or weight.'],
  ['Where it goes', 'If it fits a session in your plan, that gets ticked off. Anything else is added as an extra workout.'],
  ['Who sees it', 'Your friends, like any workout you log. You can change or remove each one.'],
  ['If you connect both', 'The same workout often reaches Garmin and Strava. You’ll only see it once.'],
] as const;

/** Let Garmin or Strava add my workouts. The demo makes them up. The real app needs the steps in docs/connect-apps.md first. */
export default function Connect() {
  const { state, setLink, bringIn } = useStore();
  const c = useColors();
  const [news, setNews] = useState<[title: string, sub: string]>();
  const on = KEYS.filter((k) => state.links[k]);
  const came = workouts(state, me(state)).filter((w) => w.log?.from).slice(0, 10);

  const turnOn = (app: Source) =>
    ask(`Connect ${APPS[app]}?`, `Race Crew will get the kind, day, distance and time of each workout you finish from now on. Your friends see them like any workout you log.\n\nIn the real app, you’d sign in to ${APPS[app]} next.`, [
      { text: `Connect ${APPS[app]}`, onPress: () => { setLink(app, true); setNews(undefined); success(); } },
    ]);
  const turnOff = (app: Source) =>
    ask(`Disconnect ${APPS[app]}?`, 'New workouts stop coming in. The ones already here stay.', [{ text: 'Disconnect', danger: true, onPress: () => { setLink(app, false); setNews(undefined); } }]);
  const finish = () => {
    // One workout, sent by every app that is connected, the way it happens for real
    const workout = demoActivity(state), at = Date.now();
    const { landed: [x], left } = bringIn(on.map((source) => ({ ...workout, source, id: `${source}-${at}` })));
    if (!x) return setNews(['Nothing added', 'You already have six extra workouts today.']);
    success();
    const twice = left.includes('twice') ? ` ${APPS[on.find((k) => k !== x.log.from)!]} sent it too, so we kept one.` : '';
    setNews(x.race ? [`${x.title}: ticked off`, `It came from ${APPS[x.log.from!]} and fits your plan.${twice}`] : [`${EXTRAS[x.kind]}: added`, `It came from ${APPS[x.log.from!]} and isn’t in your plan, so it’s an extra workout.${twice}`]);
  };

  if (LIVE) return <Screen sheet><View style={s.between}><T kind="title">Connect your apps</T><Close /></View><T>This isn’t ready yet.</T></Screen>;
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Connect your apps</T>
          <T>Connect once, and every workout you finish adds itself. No typing.</T>
        </View>
        <Close />
      </View>
      <View>
        {KEYS.map((k, i) => {
          const link = state.links[k];
          return (
            <Row
              key={k} first={!i} title={APPS[k]} sub={!link ? FOR[k] : link.last ? `Connected · last workout ${timeAgo(link.last)}` : 'Connected · waiting for your next workout'}
              right={<Button quiet={!!link} title={link ? 'Disconnect' : 'Connect'} onPress={() => (link ? turnOff(k) : turnOn(k))} />}
            />
          );
        })}
      </View>
      {!!on.length && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
          <View>
            <T kind="sub">Try it</T>
            <T>This is the demo, so the workouts are made up. Tap to see what happens when you finish one.</T>
          </View>
          <Button title="Finish a workout" onPress={finish} />
          {!!news && (
            <View accessibilityLiveRegion="polite">
              <T kind="bold">{news[0]}</T>
              <T>{news[1]}</T>
            </View>
          )}
        </View>
      )}
      {!!came.length && (
        <View>
          <T kind="heading">Added for you</T>
          {came.map((w, i) => <DoneRow key={w.key} first={!i} item={w} onPress={() => (w.extra ? openExtra(w.key) : openWorkout(w.race.id, w.week, w.i))} />)}
        </View>
      )}
      {!!came.length && <Button quiet title="See it in the Train tab" onPress={() => router.dismissTo('/train')} />}
      {FACTS.map(([title, text]) => (
        <View key={title}>
          <T kind="sub">{title}</T>
          <T>{text}</T>
        </View>
      ))}
    </Screen>
  );
}
