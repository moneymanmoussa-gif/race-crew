import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';

import { MoveCard } from '@/components/moves';
import { Close } from '@/components/race-bits';
import { Button, Chips, FIXED, IconButton, s, Screen, success, T, tap } from '@/components/ui';
import { ask } from '@/lib/ask';
import { isPast, monday, parse } from '@/lib/dates';
import { back, begin, follow, keep, longer, next, notesOf, pause, shown, stop, tick, total, watch, type Part, type Run } from '@/lib/follow';
import { stepPace } from '@/lib/pace';
import { planWeek } from '@/lib/plan';
import { findRoutine, routineParts } from '@/lib/routines';
import { findRace } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import type { Level } from '@/lib/types';
import { FEELS, kindOf, span } from '@/lib/workout';

const Awake = () => { useKeepAwake(undefined, { suppressDeactivateWarnings: true }); return null; };
const AHEAD = 4;

/** A session or a routine, one part at a time, with timers. */
export default function Follow() {
  const { race: id, level: l, week, i: n, routine: rid } = useLocalSearchParams<{ race?: string; level?: string; week?: string; i?: string; routine?: string }>();
  const { state, toggleSession, logWorkout } = useStore();
  const routine = rid ? findRoutine(rid) : undefined, race = id ? findRace(state, id) : undefined;
  const level = Math.min(2, Number(l) || 0) as Level, i = Number(n);
  const session = race && week ? planWeek(race, level, parse(week)).sessions[i] : undefined;
  // The plan stays as it was at the start, even if something changes on the way.
  const [parts] = useState<Part[]>(() => (routine ? routineParts(routine) : session ? follow(session) : []));
  const [run, setRun] = useState<Run | null>(null), [now, setNow] = useState(() => Date.now());
  const [feel, setFeel] = useState(''), [busy, setBusy] = useState(false);
  /** They tapped Save. If it did not get through, the button stays so they can try again. */
  const [tried, setTried] = useState(false);
  const going = !!run && run.end === null, at = run?.at ?? -1;

  useEffect(() => {
    if (!going) return;
    const look = () => { const t = Date.now(); setNow(t); setRun((r) => r && tick(parts, r, t)); };
    const timer = setInterval(look, 250), sub = AppState.addEventListener('change', look);
    return () => { clearInterval(timer); sub.remove(); };
  }, [going, parts]);

  // A buzz for each new part, and a tick for the last three seconds of a timed one.
  const part = parts[at], left = run && part?.secs ? shown(parts, run, now) : 0, paused = !!run && run.paused !== null;
  const was = useRef(-1);
  useEffect(() => { if (at > 0 && at !== was.current) success(); was.current = at; }, [at]);
  useEffect(() => { if (going && !paused && left > 0 && left <= 3) tap(); }, [going, paused, left]);

  const title = routine?.title ?? session?.title ?? '';
  if (!parts.length) return <Screen><View style={s.between}><T kind="title">Follow along</T><Close /></View><T>There’s nothing to follow for this one.</T></Screen>;

  const say = (text: string) => inUnits(text, state.units);
  // When a timer runs out just as they tap, moving on once is enough.
  const act = (change: (r: Run, t: number) => Run) => { const t = Date.now(); setNow(t); setRun((r) => { const x = r && tick(parts, r, t); return x && (x.at === r.at ? change(x, t) : x); }); };

  if (!run) {
    const notes = session ? notesOf(session, 'before').map((x) => [x.name, x.text]) : (routine?.tips.slice(0, 1).map((x) => ['Good to know', x]) ?? []);
    const start = () => { const t = Date.now(); setNow(t); setRun(begin(t)); };
    return (
      <Screen>
        <View style={s.between}><T kind="title" style={s.flex}>{title}</T><Close /></View>
        {!!session && <T kind="heading">{say(session.detail)}</T>}
        <Button title="Start" onPress={start} />
        {notes.map(([name, text]) => <View key={name} style={{ gap: 4 }}><T kind="sub">{name}</T><T>{say(text)}</T></View>)}
        <View style={{ gap: 4 }}>
          <T kind="sub">How it works</T>
          <T>Timed parts count down and move on by themselves. For a distance or reps, tap the button when you’re done.</T>
          <T>Keep this open and your screen stays on. If you lock your phone the time keeps running, but it won’t buzz.</T>
        </View>
        <T kind="small">Example session, not written by a coach. Stop if something hurts.</T>
      </Screen>
    );
  }

  if (run.end !== null) {
    const secs = total(run, now), key = `${id}|${week}`, kind = session ? kindOf(session.title) : 'gym';
    // Only this week of my own plan can be ticked off.
    const mine = race && state.mine[race.id], done = (state.done[key] ?? []).includes(i);
    const canSave = !!session && !!race && !!mine?.stage && mine.level === level && week === monday() && !isPast(race) && (!done || tried);
    // After the pool only the gym part was timed, which is not how long the session took.
    const timed = session?.title !== 'Swim and strength' && secs >= 60 && secs <= 172800;
    const save = async () => {
      if (!race || !week || kind === 'race') return;
      setBusy(true);
      setTried(true);
      const saved = await keep(done, () => toggleSession(race.id, i), timed || feel ? () => logWorkout(race.id, week, i, kind, { meters: null, secs: timed ? secs : null, feel: Number(feel) || null, note: null }) : null);
      setBusy(false);
      if (!saved) return;
      success();
      router.back();
    };
    return (
      <Screen>
        <View style={s.between}><T kind="title" style={s.flex}>{at >= parts.length ? 'All done' : 'Stopped early'}</T><Close /></View>
        <View>
          <T>{title}</T>
          <T kind="huge">{watch(secs)}</T>
        </View>
        {session && notesOf(session, 'after').map((x) => <T key={x.name}>{say(x.text)}</T>)}
        {canSave ? (
          <>
            <View style={{ gap: 8 }}>
              <T kind="bold">How did it feel?</T>
              <Chips items={FEELS} value={feel as '1'} onChange={(k) => setFeel(k === feel ? '' : k)} />
            </View>
            <View style={{ gap: 6 }}>
              <Button title="Save and mark as done" disabled={busy} onPress={save} />
              <T kind="small">{timed ? `Saves ${span(secs)}. ` : ''}Your friends see how it went. You can add a distance or a note afterward in your Train tab.</T>
            </View>
            <Button quiet title="Close without saving" onPress={() => router.back()} />
          </>
        ) : <Button title="Close" onPress={() => router.back()} />}
      </Screen>
    );
  }

  const mine = race && state.mine[race.id];
  const pace = part.effort && race && session && mine?.stage ? stepPace(race, session.title, session.detail, part.effort, mine.aim ?? null, state.medals, state.units) : '';
  const leave = () => ask(`Stop ${routine ? 'this routine' : 'this session'}?`, routine ? undefined : 'You can save it on the next screen.', [{ text: 'Stop', danger: true, onPress: () => act(stop) }]);
  const coming = parts.slice(at + 1, at + 1 + AHEAD), resting = part.kind === 'rest';
  const forward = part.secs ? (resting ? 'Skip' : 'Skip to the next part') : at === parts.length - 1 ? 'Finish' : 'Done, next';
  return (
    <Screen
      tone={part.kind === 'work' ? FIXED.red : part.kind === 'easy' ? FIXED.blue : FIXED.ink}
      header={
        <>
          <Awake />
          <View style={s.between}>
            <T kind="bold" color={FIXED.white} style={s.flex}>{title} · {watch(total(run, now))}</T>
            <IconButton ios="xmark" web="close" label="Stop" onPress={leave} />
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: '#ffffff44', overflow: 'hidden' }} accessible accessibilityLabel={`Part ${at + 1} of ${parts.length}`}>
            <View style={{ height: 6, width: `${(at / parts.length) * 100}%`, backgroundColor: FIXED.white }} />
          </View>
          <View style={{ minHeight: 190, justifyContent: 'center' }}>
            <T kind="bold" color={FIXED.white}>{paused ? 'Paused' : part.count ?? ' '}</T>
            <T kind="title" color={FIXED.white} accessibilityLiveRegion="polite">{say(part.title)}</T>
            <T kind="huge" maxFontSizeMultiplier={1.1} color={FIXED.white} style={{ fontSize: 96, lineHeight: 100, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${watch(shown(parts, run, now))} ${part.secs ? 'left' : 'so far'}`}>{watch(shown(parts, run, now))}</T>
            {!!pace && <T kind="bold" color={FIXED.white}>{pace}</T>}
            {!!part.note && <T color={FIXED.white}>{say(part.note)}</T>}
          </View>
        </>
      }>
      {paused ? <Button title="Keep going" onPress={() => act(pause)} /> : <Button title={forward} onPress={() => act((r, t) => next(parts, r, t))} />}
      <View style={s.pair}>
        <Button style={s.flex} quiet title="Back" disabled={!at} onPress={() => act((r, t) => back(parts, r, t))} />
        <Button style={s.flex} quiet title="Pause" disabled={paused} onPress={() => act(pause)} />
      </View>
      {resting && !!part.secs && !paused && <Button quiet title="30 seconds more" onPress={() => act((r) => longer(r))} />}
      {!!part.move && <MoveCard name={part.move} />}
      {!!coming.length && (
        <View style={{ gap: 6 }}>
          <T kind="sub">Coming up</T>
          {coming.map((p, k) => <T key={at + k}>{say(p.title)}{p.secs ? `, ${watch(p.secs)}` : ''}</T>)}
          {parts.length > at + 1 + AHEAD && <T kind="small">and {parts.length - at - 1 - AHEAD} more</T>}
        </View>
      )}
    </Screen>
  );
}
