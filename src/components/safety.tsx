import { ask, type Choice } from '@/lib/ask';
import { useStore } from '@/lib/store';

const REASONS = ['Rude or hateful', 'Spam or fake', 'Unsafe or sexual'];

/** Report and block, used on people, posts and races that someone added. */
export function useSafety() {
  const { report, setBlock } = useStore();
  const reportIt = (kind: 'post' | 'person' | 'race', target: string) =>
    ask('Why are you reporting this?', undefined, REASONS.map((text): Choice => ({ text, onPress: () => { report(kind, target, text); } })));
  const block = (id: string, name: string, then?: () => void) =>
    ask(`Block ${name}?`, 'You will not see each other anywhere in the app. They are not told.', [
      { text: 'Block', danger: true, onPress: () => { setBlock(id, name, true); then?.(); } },
    ]);
  const postMenu = (post: { id: string; who: string }, name: string) =>
    ask(`Post by ${name}`, undefined, [
      { text: 'Report this post', danger: true, onPress: () => reportIt('post', post.id) },
      { text: `Block ${name}`, danger: true, onPress: () => block(post.who, name) },
    ]);
  return { reportIt, block, postMenu };
}
