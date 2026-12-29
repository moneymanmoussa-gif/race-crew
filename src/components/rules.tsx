import { Linking, View } from 'react-native';

import { Button, IconButton, s, Screen, T } from './ui';

const PRIVACY = process.env.EXPO_PUBLIC_PRIVACY_URL;

const RULES = [
  ['Be kind.', 'No hate, threats, bullying or harassment.'],
  ['Keep it clean.', 'No sexual content, and nothing that shows or shares anyone without their consent.'],
  ['Be yourself.', 'No pretending to be someone else, no spam and no selling.'],
  ['Look after each other.', 'Do not push anyone to train through an injury.'],
];
const SEEN = [
  ['Your friends', 'People you said yes to see you on their map: first name, home city and all your races. They also see your workouts from the last eight weeks, in and outside your plan, with the distance, time, feeling and note if you add them, your week goal, weeks you take off, challenges you’ve won, the gear you say you use, and the medals and finish times you choose to show. A good luck message only goes to the friend you send it to. A comment is seen by the person you write to and friends you both have.'],
  ['A meetup', 'Only the friends you ask see the time, place and note. Everyone going sees each other’s first names.'],
  ['Your crew', 'People on the same race see your first name, home city, how committed you are, which sessions you did this week but not how they went, your week goal, the gear you use for that kind of race, and the medals and finish times you choose to show.'],
  ['A challenge', 'Everyone in a challenge with you sees your first name and your total, even if you’re not friends. They don’t see the workouts behind it.'],
  ['Everyone else', 'You are just a number in the race’s total. They can’t see you on the map or look you up.'],
  ['If you let others compare', 'This is off until you turn it on, and it’s for people 18 and over. Anyone in the app can then see your first name, home city, shown medals and times, whether you compare with men’s or women’s times, your gear, the race you’re training for, and the sessions, distances and times from your last eight full weeks. They never see this week, your notes, how it felt or private races.'],
  ['Result checks', 'For a gold or elite medal, the people who run Race Crew see the result link, full name, bib number and age on race day you send. Your full name and birth date are erased once it’s decided. Everyone else only sees a verified tick.'],
  ['Only you', 'Your packing list, bib numbers (unless you send one for a result check), medals you keep to yourself, and whose times you compare with, unless you let others compare with you.'],
  ['Your location', 'We never read it. You pick a city yourself.'],
];

/** Shown in a window before sign-in, and as its own screen afterwards. */
export function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Rules and privacy</T>
        <IconButton ios="xmark" web="close" label="Close" onPress={onClose} />
      </View>
      <Section title="Community rules" rows={RULES} />
      <T>We do not tolerate abuse. Break these rules and your posts can be removed and your account closed. To report something, tap a person or the dots beside a post or comment. We review reports within 24 hours.</T>
      <Section title="Who sees what" rows={SEEN} />
      <T>You can delete your account at any time from the You tab. Reports are kept, and a race you added stays, without your name, if other people are on it.</T>
      {!!PRIVACY && <Button quiet title="Read the full privacy policy" onPress={() => { Linking.openURL(PRIVACY).catch(() => {}); }} />}
    </Screen>
  );
}

function Section({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <View style={{ gap: 10 }}>
      <T kind="heading">{title}</T>
      {rows.map(([a, b]) => (
        <View key={a}>
          <T kind="bold">{a}</T>
          <T>{b}</T>
        </View>
      ))}
    </View>
  );
}
