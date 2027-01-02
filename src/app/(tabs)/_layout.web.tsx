import { Tabs } from 'expo-router';

import { Icon, useColors } from '@/components/ui';
import { calledMe } from '@/lib/callout';
import { invites } from '@/lib/challenge';
import { goldenNews } from '@/lib/golden';
import { myNudges } from '@/lib/select';
import { useStore } from '@/lib/store';
import { meetAsks, newComments } from '@/lib/together';

const TABS = [['index', 'Map', 'map'], ['races', 'Races', 'flag'], ['friends', 'Friends', 'group'], ['train', 'Train', 'checklist'], ['you', 'You', 'account_circle']];

/** Browser stand-in for the native iPhone tab bar. */
export default function TabsLayout() {
  const c = useColors();
  const { state } = useStore();
  const waiting = state.asks.length + goldenNews(state).length + calledMe(state).length + state.plans.length + invites(state).length + meetAsks(state).length + newComments(state).length;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.red, tabBarInactiveTintColor: c.dim, tabBarStyle: { position: 'absolute', height: 62, backgroundColor: c.bg } }}>
      {TABS.map(([name, title, web]) => (
        <Tabs.Screen key={name} name={name} options={{ title, tabBarBadge: (name === 'friends' ? waiting : name === 'train' ? myNudges(state).length : name === 'you' ? state.toCheck : 0) || undefined, tabBarIcon: ({ color }) => <Icon ios="" web={web} color={String(color)} /> }} />
      ))}
    </Tabs>
  );
}
