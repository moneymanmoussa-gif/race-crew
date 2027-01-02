import { View } from 'react-native';

import { openPage, pageUrl, type Page } from '@/lib/legal';
import { SELLING } from './plus-bits';
import { Button, IconButton, s, Screen, T } from './ui';

/** The parts of site/terms.html people should not have to look for */
const TERMS = [
  ['For adults', 'Race Crew is for people 18 and over.'],
  ['Not medical advice', 'Plans, paces and tips are general information, not from your doctor or coach. Check with a doctor before you start, above all with a health condition, an injury or a pregnancy. Stop if something hurts. Training and racing carry risks, and you take part at your own risk.'],
  ['Not the race', 'Picking a race here doesn’t enter you in it. Dates and details come from public listings and can be wrong, so check with the organizer. Race names belong to their owners. Race Crew isn’t connected to them or endorsed by them.'],
  ['Meeting people', 'We don’t check who people are. Meet in public places and tell someone where you’re going.'],
  ['What you write', 'It stays yours. You let us show it to the people described below, and we can take it down if it breaks the rules.'],
  // Only where Plus can be bought.
  ...(SELLING ? [['Race Crew Plus', 'The app is free. Plus is an optional subscription that renews until you cancel it in your Apple account settings.']] : []),
];
const PAGES: [Page, string][] = [['terms', 'Terms of use'], ['privacy', 'Privacy policy'], ['health-data', 'Health data policy'], ['support', 'Get help']];
const RULES = [
  ['Be kind.', 'No hate, threats, bullying or harassment.'],
  ['Keep it clean.', 'No sexual content, and nothing that shows or shares anyone without their consent.'],
  ['Be yourself.', 'No pretending to be someone else, no spam and no selling.'],
  ['Look after each other.', 'Do not push anyone to train through an injury.'],
];
const SEEN = [
  ['Your friends', 'People you said yes to see you on their map: first name, home city and all your races. Only they see your picture, if you add one. They also see your workouts from the last eight weeks, in and outside your plan, with the distance, time, feeling and note if you add them, your week goal, weeks you take off, challenges you’ve won, the gear you say you use, and the medals and finish times you choose to show. A good luck message only goes to the friend you send it to. A comment is seen by the person you write to and friends you both have.'],
  ['People with your friend code', 'Anyone who types it in sees your first name, so they know it’s you. If you sent it with a race, they also see that you’re on that race, but none of your others.'],
  ['A race you add', 'It’s private unless you show it to everyone. Whoever can see it sees the date, place, pin, distance, website and details you fill in. If you move the date, they see what it was.'],
  ['A meetup', 'Only the friends you ask see the time, place and note. Everyone going sees each other’s first names.'],
  ['Your crew', 'People on the same race see your first name, home city, how committed you are, which sessions you did this week but not how they went, your week goal, the gear you use for that kind of race, and the medals and finish times you choose to show.'],
  ['Calling someone out', 'In the app only the two of you see it, and how it went. The picture you send has their first name on it, so think about where you post it. Names you type for people without the app stay on your phone.'],
  ['A golden bib', 'If you sign up with one, you’re friends with whoever gave it right away, and they see you used it. Your friends see your name in gold for a year. The names you write on yours stay on your phone.'],
  ['A challenge', 'Everyone in a challenge with you sees your first name and your total, even if you’re not friends. They don’t see the workouts behind it.'],
  ['Everyone else', 'You are just a number in the race’s total. They can’t see you on the map or look you up.'],
  ['If you let others compare', 'This is off until you turn it on, and it’s for people 18 and over. Anyone in the app can then see your first name, home city, shown medals and times, whether you compare with men’s or women’s times, your gear, the race you’re training for, and the sessions, distances and times from your last eight full weeks. They never see this week, your notes, how it felt or private races.'],
  ['Result checks', 'For a gold or elite medal, the people who run Race Crew see the result link, full name, bib number and age on race day you send. Your full name and birth date are erased once it’s decided. Everyone else only sees a verified tick.'],
  ['Only you', 'The cities you put on your map, the days you move sessions to, your goal times, your packing list, bib numbers (unless you send one for a result check), medals you keep to yourself, photos of your medals, which stay on your phone, and whose times you compare with, unless you let others compare with you.'],
  ['Notifications', 'If you turn them on, Apple brings them to your phone. They say who did what, like “Theo called you out”, but never what someone wrote or the name of a private race. For that we keep the address Apple gives your phone, and its time zone. Both go when you turn them off, sign out or delete your account.'],
  ['Your message from day one', 'Only you can see it. The video stays on your phone, and we never get it. It goes when you delete it, leave the race or delete the app.'],
  ['Your year', 'In December and January the app adds up your workouts, medals and high fives. Only you see it, unless you share a page. The page that names friends can’t be shared.'],
  ['Your age', 'We ask it once, to check you’re 18 or older. It never leaves your phone and isn’t saved.'],
  ['Your location', 'We never read it. You pick a city yourself.'],
];

/** Shown in a window before sign-in, and as its own screen afterwards. */
export function Rules({ onClose }: { onClose: () => void }) {
  return (
    <Screen sheet>
      <View style={s.between}>
        <T kind="title" style={s.flex}>Terms, rules and privacy</T>
        <IconButton ios="xmark" web="close" label="Close" onPress={onClose} />
      </View>
      <Section title="The short version of the terms" rows={TERMS} />
      <Section title="Community rules" rows={RULES} />
      <T>We do not tolerate abuse. Break these rules and your posts can be removed and your account closed. To report something, tap a person or the dots beside a post or comment. We review reports within 24 hours.</T>
      <Section title="Who sees what" rows={SEEN} />
      <T>You can delete your account at any time from the You tab. Reports are kept, and a race you added stays, without your name, if other people are on it.</T>
      {PAGES.map(([page, title]) => !!pageUrl(page) && <Button key={page} quiet title={title} onPress={() => openPage(page)} />)}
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
