import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { CrewView } from '@/components/crew-view';
import { FriendsView } from '@/components/friends-view';
import { Chips } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { useStore } from '@/lib/store';
import { newInCrews, withNew } from '@/lib/together';

export default function FriendsScreen() {
  const { state, refresh } = useStore();
  /** The race whose crew to open, when you come here from a race */
  const { crew } = useLocalSearchParams<{ crew?: string }>();
  const [view, setView] = useState<'friends' | 'crew'>('friends');
  const [pick, setPick] = useState('');
  useEffect(() => {
    if (!crew) return;
    setView('crew');
    setPick(crew);
    router.setParams({ crew: '' });
  }, [crew]);
  // While this screen is open, look for new posts, requests and check-ins every 20 seconds.
  useFocusEffect(useCallback(() => {
    if (!LIVE) return;
    refresh();
    const t = setInterval(refresh, 20000);
    return () => clearInterval(t);
  }, [refresh]));
  const top = <Chips items={[['friends', 'Friends'], ['crew', withNew('Race crews', view === 'crew' ? 0 : newInCrews(state))]] as const} value={view} onChange={setView} />;
  return view === 'friends' ? <FriendsView top={top} /> : <CrewView top={top} pick={pick} setPick={setPick} />;
}
