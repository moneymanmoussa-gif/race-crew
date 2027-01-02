import { reps, setsOf, type Part } from './follow';
import type { Source } from './library';
import { MOVES, type Move } from './moves';
import type { Amount } from './sessions';

// Warm-ups, stretches and extra strength around the plan. Where they come from is in docs/routine-sources.md.
// A qualified coach should review these before launch.

/** Moves that are only in the routines below. */
export const DRILLS: Record<string, Move> = {
  'Brisk walk': { how: ['Walk faster than you normally would.', 'Stand tall and swing your arms.', 'Speed up a little in the last minute.'], watch: 'You should feel warmer, not tired.' },
  'Leg swing': { how: ['Hold a wall or a fence.', 'Swing one leg forward and back, small at first.', 'Let the swing grow a little each time.'], watch: 'Stay in control. Don’t throw your leg.' },
  'Hip circle': { how: ['Stand with your feet shoulder width apart and your hands on your hips.', 'Draw big, slow circles with your hips.', 'Then go the other way.'], watch: 'Your feet stay flat on the floor.' },
  'Heel flick': { how: ['Jog gently on the spot or forward.', 'Flick your heels up toward your backside.', 'Stay on the balls of your feet.'], watch: 'Your knees point down.' },
  'Ankle roll': { how: ['Stand on one foot. Hold a wall if you like.', 'Roll your other ankle in big circles.', 'Go the other way, then switch feet.'], watch: 'Slow and smooth. It shouldn’t hurt.' },
  'March on the spot': { how: ['March on the spot, then forward and back.', 'Pump your arms in time with your steps.', 'Keep your fists loose.'], watch: 'Keep going without stopping.' },
  'Heel dig': { how: ['Put one heel out in front with your toes up.', 'Bring it back and switch.', 'Aim for about one a second.'], watch: 'Keep a small bend in the leg you stand on.' },
  'Knee lift': { how: ['Stand tall.', 'Bring one knee up to touch the opposite hand.', 'Switch sides, about one a second.'], watch: 'Your back stays straight and your stomach tight.' },
  'Shoulder roll': { how: ['Keep marching on the spot.', 'Roll your shoulders forward 5 times and back 5 times.', 'Let your arms hang loose.'], watch: 'Big, easy circles.' },
  'Knee bend': { how: ['Stand with your feet shoulder width apart and your arms out in front.', 'Bend your knees and lower about 4 inches.', 'Come up and repeat.'], watch: 'Your back stays straight.' },
  'Buttock stretch': { how: ['Lie on your back with both knees bent.', 'Cross one ankle over the other thigh.', 'Hold the back of the lower leg and pull it toward you.'], watch: 'A gentle pull, never a sharp one.' },
  'Hamstring stretch': { how: ['Lie on your back with one knee bent and that foot on the floor.', 'Raise your other leg and hold it below the knee.', 'Pull it toward you, keeping it straight.'], watch: 'Ease off if you feel it behind the knee.' },
  'Inner thigh stretch': { how: ['Sit with a straight back and your knees bent.', 'Put the soles of your feet together and hold them.', 'Let your knees sink toward the floor.'], watch: 'Don’t bounce or push your knees down.' },
  'Calf stretch': { how: ['Step one leg forward and bend that knee. Hold a wall if you like.', 'Keep your back leg straight.', 'Press your back heel down to the floor.'], watch: 'Both feet point straight ahead.' },
  'Thigh stretch': { how: ['Lie on one side.', 'Hold the top of your upper foot and pull your heel toward your backside.', 'Keep your knees touching.'], watch: 'Don’t arch your back.' },
};
/** Every move in the app, from the plans and from the routines */
export const ALL_MOVES: Record<string, Move> = { ...MOVES, ...DRILLS };

export type Routine = { id: string; title: string; when: string; mins: number; why: string; moves: Amount[]; tips: string[]; links: Source[]; icon: [ios: string, web: string] };
const RUNNA: Source = { label: 'Runna: warming up before a run', url: 'https://www.runna.com/blog/a-beginners-guide-to-warming-up-before-a-run' };
const NHS_WARM: Source = { label: 'NHS: how to warm up', url: 'https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/' };
const NHS_STRETCH: Source = { label: 'NHS: how to stretch after exercise', url: 'https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising' };
const STRETCH_RUN: Source = { label: 'Study review: stretching right before a run', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7857312' };
const SORE: Source = { label: 'Cochrane: does stretching stop soreness?', url: 'https://www.cochrane.org/evidence/CD004577_stretching-prevent-or-reduce-muscle-soreness-after-exercise' };
const EXPERTS: Source = { label: 'Study: what 20 experts agree on about stretching', url: 'https://pubmed.ncbi.nlm.nih.gov/40513717/' };
const HIP_CORE: Source = { label: 'Study: hip and core exercises for new runners', url: 'https://pubmed.ncbi.nlm.nih.gov/38724071/' };

export const ROUTINES: Routine[] = [
  {
    id: 'before-run', title: 'Before a run', when: 'Before any run, most of all a fast one', mins: 8, icon: ['figure.walk', 'directions_walk'],
    why: 'Warms you up and gets your hips and ankles moving, so the first mile feels better.',
    moves: [
      { name: 'Brisk walk', amount: '3 min' }, { name: 'Leg swing', amount: '10 each side' }, { name: 'Lunge', amount: '10 each side' },
      { name: 'Hip circle', amount: '10 each way' }, { name: 'Heel flick', amount: '20' }, { name: 'Ankle roll', amount: '10 each way, both feet' },
    ],
    tips: ['Then run the first 2 or 3 minutes very easily.', 'Save stretches that you hold for after the run. Holding one for a minute or more right before can make you a little slower.'],
    links: [RUNNA, STRETCH_RUN],
  },
  {
    id: 'before-gym', title: 'Before the gym or a ride', when: 'Before strength, stations or the bike', mins: 6, icon: ['flame.fill', 'local_fire_department'],
    why: 'Gets your heart rate up and your joints moving. You only need a bit of floor.',
    moves: [
      { name: 'March on the spot', amount: '3 min' }, { name: 'Heel dig', amount: '60 s' }, { name: 'Knee lift', amount: '30 s' },
      { name: 'Shoulder roll', amount: '2 × 10' }, { name: 'Knee bend', amount: '10' },
    ],
    tips: ['Lifting today? Do one light set of each move next.', 'Still cold? Go round again.'],
    links: [NHS_WARM],
  },
  {
    id: 'after', title: 'Stretch after training', when: 'While you’re still warm', mins: 5, icon: ['figure.cooldown', 'self_improvement'],
    why: 'Helps you move more freely. It won’t stop you being sore tomorrow, so skip it if you’re short on time.',
    moves: [
      { name: 'Buttock stretch', amount: '20 s each side' }, { name: 'Hamstring stretch', amount: '20 s each side' }, { name: 'Inner thigh stretch', amount: '20 s' },
      { name: 'Calf stretch', amount: '20 s each side' }, { name: 'Thigh stretch', amount: '20 s each side' },
    ],
    tips: ['Breathe slowly and never bounce.', 'Injured or pregnant? Ask a physical therapist which of these suit you.'],
    links: [NHS_STRETCH, SORE, EXPERTS],
  },
  {
    id: 'hips-core', title: 'Hips and core', when: 'Twice a week, before an easy run or on its own', mins: 25, icon: ['figure.core.training', 'fitness_center'],
    why: 'Strong hips and a strong core help you hold your form when you’re tired. New runners who trained both with a physical therapist got fewer overuse injuries in one study. These moves are our own pick, so we can’t promise the same.',
    moves: [
      { name: 'Glute bridge', amount: '2 × 12' }, { name: 'Lunge', amount: '2 × 8 each side' }, { name: 'Side plank', amount: '2 × 30 s each side' },
      { name: 'Single-leg deadlift', amount: '2 × 8 each side' }, { name: 'Dead bug', amount: '2 × 10 each side' }, { name: 'Plank', amount: '2 × 40 s' },
    ],
    tips: ['The moves and sets are our pick. In the study a physical therapist chose them for each runner, 2 to 4 times a week.', 'Already doing the strength session in your plan? That covers most of this.'],
    links: [HIP_CORE],
  },
];
export const findRoutine = (id: string) => ROUTINES.find((r) => r.id === id);

/** A routine as parts to follow. Strength gets a minute of rest between sets, and the others go straight on. */
export function routineParts(r: Routine): Part[] {
  if (r.id === 'hips-core') return setsOf(r.moves, () => 60);
  return r.moves.flatMap(({ name, amount }): Part[] => {
    const min = /^(\d+) min$/.exec(amount), hold = /^(\d+) s( each side)?$/.exec(amount), one = { kind: 'work' as const, move: name };
    if (min) return [{ ...one, title: name, secs: +min[1] * 60 }];
    if (!hold) return [{ ...one, title: `${name}, ${reps(amount)}` }];
    const ready: Part = { title: 'Get ready', kind: 'rest', secs: 10, move: name, note: `Next: ${name}` }, secs = +hold[1];
    return hold[2] ? [ready, { ...one, title: `${name}, first side`, secs }, { title: 'Switch sides', kind: 'rest', secs: 5, move: name }, { ...one, title: `${name}, other side`, secs }] : [ready, { ...one, title: name, secs }];
  });
}

/** What the numbers in "How hard" mean, in the words the sessions use */
export const EFFORTS: [score: string, name: string, feels: string][] = [
  ['2 to 3', 'Easy', 'You can talk in full sentences.'],
  ['4 to 5', 'Steady', 'You can speak in short sentences.'],
  ['6', 'Marathon pace', 'You can say a sentence, not tell a story.'],
  ['7', 'Tempo', 'You can say a few words at a time.'],
  ['8', 'Hard', 'Fast but smooth, never a sprint.'],
];
/** Moves whose name has every typed word in it */
export const findMoves = (q: string) => Object.keys(ALL_MOVES).filter((m) => q.toLowerCase().split(/\s+/).every((w) => m.toLowerCase().includes(w))).sort();
