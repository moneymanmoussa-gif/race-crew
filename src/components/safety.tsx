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
  /** For a post in the crew chat, or a message from someone, which is reported with the person. */
  const postMenu = (post: { who: string } & ({ id: string; person?: undefined } | { person: true }), name: string) =>
    ask(post.person ? `Message from ${name}` : `Post by ${name}`, undefined, [
      { text: post.person ? 'Report this message' : 'Report this post', danger: true, onPress: () => (post.person ? reportIt('person', post.who) : reportIt('post', post.id)) },
      { text: `Block ${name}`, danger: true, onPress: () => block(post.who, name) },
    ]);
  return { reportIt, block, postMenu };
}
