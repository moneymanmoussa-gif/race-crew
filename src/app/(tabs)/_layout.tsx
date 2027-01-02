import { NativeTabs } from 'expo-router/native-tabs';

import { useColors } from '@/components/ui';
import { useReminders } from '@/lib/remind';
import { calledMe } from '@/lib/callout';
import { invites } from '@/lib/challenge';
import { useClips } from '@/lib/clips';
import { goldenNews } from '@/lib/golden';
import { raceAsks } from '@/lib/private';
import { myNudges } from '@/lib/select';
import { useStore } from '@/lib/store';
import { meetAsks, newComments } from '@/lib/together';

export default function TabsLayout() {
  const c = useColors();
  const { state } = useStore(), { clips } = useClips();
  const waiting = state.asks.length + goldenNews(state).length + calledMe(state).length + state.plans.length + raceAsks(state).length + invites(state).length + meetAsks(state).length + newComments(state).length;
  const nudges = myNudges(state).length;
  useReminders(state, Object.keys(clips).filter((race) => !clips[race].opened));
  return (
    <NativeTabs tintColor={c.red}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="map.fill" md="map" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="races">
        <NativeTabs.Trigger.Label>Races</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="flag.checkered" md="flag" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="friends">
        <NativeTabs.Trigger.Label>Friends</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2.fill" md="group" />
        {waiting > 0 && <NativeTabs.Trigger.Badge>{String(waiting)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="train">
        <NativeTabs.Trigger.Label>Train</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
        {nudges > 0 && <NativeTabs.Trigger.Badge>{String(nudges)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="you">
        <NativeTabs.Trigger.Label>You</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle.fill" md="account_circle" />
        {state.toCheck > 0 && <NativeTabs.Trigger.Badge>{String(state.toCheck)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
