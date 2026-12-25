import { Tabs } from 'expo-router';

import { Icon, useColors } from '@/components/ui';

const TABS = [['index', 'Map', 'map'], ['races', 'Races', 'flag'], ['crew', 'Crew', 'group'], ['train', 'Train', 'checklist'], ['you', 'You', 'account_circle']];

/** Browser stand-in for the native iPhone tab bar. */
export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.red, tabBarStyle: { position: 'absolute', height: 62, backgroundColor: c.bg } }}>
      {TABS.map(([name, title, web]) => (
        <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color }) => <Icon ios="" web={web} color={String(color)} /> }} />
      ))}
    </Tabs>
  );
}
