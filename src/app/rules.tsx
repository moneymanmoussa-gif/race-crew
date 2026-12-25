import { router } from 'expo-router';

import { Rules } from '@/components/rules';

export default function RulesScreen() {
  return <Rules onClose={() => router.back()} />;
}
