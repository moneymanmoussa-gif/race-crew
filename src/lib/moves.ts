export type Move = { how: string[]; watch: string; swap?: string };

// How to do each exercise in the plans. A qualified coach should review these before launch.
export const MOVES: Record<string, Move> = {
  Squat: { how: ['Stand with your feet about shoulder width apart.', 'Sit down between your hips until your thighs are level with the floor.', 'Push the floor away and stand tall.'], watch: 'Knees point the same way as your toes, and your heels stay down.', swap: 'Hold one dumbbell at your chest.' },
  Deadlift: { how: ['Stand with the weight over the middle of your feet.', 'Push your hips back, bend your knees a little and grip it with a flat back.', 'Push the floor away and stand tall, keeping the weight close to your legs.'], watch: 'Your back stays flat from start to finish. Start light.', swap: 'Use one kettlebell or a loaded backpack.' },
  'Split squat': { how: ['Stand in a long stride with your weight on the front foot.', 'Lower straight down until your back knee nearly touches the floor.', 'Push through your front heel to stand.'], watch: 'Stay tall, and don’t bounce off your back foot.', swap: 'Hold a wall for balance.' },
  'Pogo hop': { how: ['Stand tall with your knees almost straight.', 'Hop on the spot off the balls of your feet, both together.', 'Spend as little time on the ground as you can.'], watch: 'Small, quick and quiet. Skip these if your calves or Achilles are sore.', swap: 'Jump rope.' },
  Row: { how: ['Lean forward from the hips with a flat back.', 'Pull the weight to your lower ribs.', 'Lower it slowly until your arms are straight.'], watch: 'Your back stays still. Only your arms and shoulders move.', swap: 'Pull on a band tied to a door handle.' },
  'Overhead press': { how: ['Hold the weight at your shoulders.', 'Squeeze your glutes and press straight up.', 'Finish with your arms by your ears.'], watch: 'Do not lean back. If you do, the weight is too heavy.', swap: 'Do pike push-ups with your hips high.' },
  Lunge: { how: ['Take a long step forward.', 'Lower until your back knee gently touches the floor.', 'Drive through your front foot and step into the next one.'], watch: 'Your chest stays up and your front heel stays down.' },
  'Wall ball': { how: ['Hold the ball at your chest, an arm’s length from the wall.', 'Squat down, then stand up fast and throw it to the target.', 'Catch it and go straight into the next squat.'], watch: 'Your legs do the throwing. Break into sets before you have to.', swap: 'Squat and press a dumbbell in one move.' },
  'Sled push': { how: ['Grip the poles and lean in with straight arms or bent elbows.', 'Take short, fast steps.', 'Keep it moving, because starting again is the hardest part.'], watch: 'Hips low and in line with your back.', swap: 'Do walking lunges with weight.' },
  'Sled pull': { how: ['Stand strong and sit back with the rope in your hands.', 'Pull hand over hand, or walk backward and pull.', 'Clear the rope away from your feet.'], watch: 'Use your body weight, not just your arms.', swap: 'Do heavy rows.' },
  'Rowing machine': { how: ['Push with your legs first.', 'Swing your body back a little, then pull to your ribs.', 'Go back in the other order: arms, body, legs.'], watch: 'Long, strong pulls beat fast, short ones.', swap: 'Run 400 meters hard.' },
  SkiErg: { how: ['Reach up tall and grab the handles.', 'Pull down with your stomach and arms and bend your knees.', 'Stand up tall again and breathe in.'], watch: 'Your body does the work. Your arms just hold on.', swap: 'Do 40 slams with a ball or a band.' },
  'Burpee broad jump': { how: ['Drop your chest to the floor.', 'Step or jump your feet back in under you.', 'Jump forward and land softly with both feet.'], watch: 'A steady rhythm beats big jumps.' },
  'Farmers carry': { how: ['Pick up a heavy weight in each hand with a flat back.', 'Stand tall with your shoulders back.', 'Walk with short, quick steps.'], watch: 'Do not let the weights pull your shoulders forward.', swap: 'Carry two full shopping bags.' },
  'Sandbag lunge': { how: ['Rest the bag across your upper back.', 'Step forward and lower your back knee to the floor.', 'Stand up and step through with the other leg.'], watch: 'Look ahead and keep the bag high on your back.', swap: 'Hold a dumbbell in each hand.' },
  'Dead hang': { how: ['Hold a bar with your thumbs wrapped around it.', 'Pull your shoulders down a little, away from your ears.', 'Hang still and breathe.'], watch: 'Step down before your grip slips.' },
  'Pull-up': { how: ['Start from a hang.', 'Pull your elbows down to your sides until your chin is over the bar.', 'Lower yourself slowly.'], watch: 'No swinging. Slow on the way down.', swap: 'Loop a band around the bar and put a foot in it.' },
  'Push-up': { how: ['Put your hands a little wider than your shoulders.', 'Lower your chest to the floor in one straight line.', 'Push back up without letting your hips drop.'], watch: 'Elbows point back at an angle, not straight out.', swap: 'Put your hands on a bench or a table.' },
  'Bucket carry': { how: ['Squat down and hug the bucket.', 'Stand up with it high against your chest.', 'Hold one wrist with the other hand and walk.'], watch: 'Do not lean back. Take small steps downhill.', swap: 'Hug a heavy backpack.' },
  'Bear crawl': { how: ['Start on your hands and feet with your knees just off the floor.', 'Move the opposite hand and foot together.', 'Take small steps.'], watch: 'Your hips stay low and level.' },
  Burpee: { how: ['Put your hands down and jump or step your feet back.', 'Lower your chest to the floor.', 'Come back up and finish with a small jump.'], watch: 'Pick a pace you can hold for all of them.' },
  'Calf raise': { how: ['Stand on a step with your heels hanging off.', 'Rise up as high as you can.', 'Lower slowly until your heels are below the step.'], watch: 'Slow on the way down. That part protects your Achilles.' },
  'Glute bridge': { how: ['Lie on your back with your knees bent.', 'Push through your heels and lift your hips.', 'Hold for 2 seconds, then lower.'], watch: 'You should feel it behind you, not in your lower back.' },
  'Single-leg deadlift': { how: ['Stand on one leg with that knee a little bent.', 'Lean forward from the hip as your other leg goes back.', 'Stand up by squeezing your glute.'], watch: 'Your hips stay level, like a table.', swap: 'Touch a wall lightly for balance.' },
  'Step-up': { how: ['Put one whole foot on a box or bench.', 'Drive through that foot and stand up.', 'Step down slowly.'], watch: 'Do not push off your back foot.' },
  Plank: { how: ['Rest on your forearms and toes.', 'Squeeze your stomach and glutes.', 'Hold a straight line from head to heels.'], watch: 'Stop when your hips sag.' },
  'Side plank': { how: ['Lie on your side on one forearm.', 'Lift your hips until your body is straight.', 'Hold, then switch sides.'], watch: 'Your elbow sits right under your shoulder.', swap: 'Keep your bottom knee on the floor.' },
  'Dead bug': { how: ['Lie on your back with your arms up and knees over your hips.', 'Lower the opposite arm and leg slowly.', 'Bring them back and switch.'], watch: 'Your lower back stays pressed into the floor.' },
};

/** What you do in a hybrid race like HYROX, in order, with a 1 km run before each one. Weights are for the Open division, women and then men. */
export const STATIONS: [amount: string, move: string, weight?: string][] = [
  ['1,000 m', 'SkiErg'], ['50 m', 'Sled push', '102 kg or 152 kg with the sled'], ['50 m', 'Sled pull', '78 kg or 103 kg with the sled'], ['80 m', 'Burpee broad jump'],
  ['1,000 m', 'Rowing machine'], ['200 m', 'Farmers carry', '2 × 16 kg or 2 × 24 kg'], ['100 m', 'Sandbag lunge', '10 kg or 20 kg'], ['100 reps', 'Wall ball', '4 kg or 6 kg'],
];
