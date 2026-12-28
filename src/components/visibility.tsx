import { View } from 'react-native';

import { Chips, T } from './ui';

export function VisibilityChoice({ open, onChange }: { open: boolean; onChange: (open: boolean) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T kind="bold" style={{ fontSize: 15 }}>Who can see you on the map</T>
      <Chips items={[['crew', 'People on my races'], ['all', 'Everyone']] as const} value={open ? 'all' : 'crew'} onChange={(v) => onChange(v === 'all')} />
      <T kind="small">{open ? 'Anyone signed in sees your first name, home city and races.' : 'Only friends and people on the same race see your name. Everyone else just sees you in the count.'}</T>
    </View>
  );
}
