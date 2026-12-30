import type { SourceKey } from './library';

/** What a session is for, how hard it should feel, and what helps. The steps themselves are in sessions.ts. */
export type Guide = { why: string; effort: string; tips: string[]; links: SourceKey[] };

// Like the plans, a qualified coach should review these before launch.
const EASY = '3 out of 10. You can talk in full sentences.';
export const GUIDES: Record<string, Guide> = {
  Strength: {
    why: 'Strong hips, legs and core hold your form together when you’re tired. Heavy lifting with small jumps also helps you use less energy at the same pace.',
    effort: '7 out of 10. Stop each set with two good reps left.',
    tips: ['Add a little weight only when every rep looks the same.', 'Heavy means a weight you could lift about 2 more times, not your maximum.', 'New to lifting? Ask someone at the gym to check your squat and deadlift.'],
    links: ['strength', 'balance'],
  },
  'Race-pace runs': {
    why: 'Your race has eight 1 km runs. This teaches you the pace you can hold for all of them.',
    effort: '7 out of 10. The last one should be as fast as the first.',
    tips: ['The rests get shorter through the plan, because there are none on race day.', 'If the last one is much slower, start slower next week.'],
    links: ['hyroxPlan', 'intervals'],
  },
  Stations: {
    why: 'Gets you used to working hard with heavy legs, which is most of a hybrid race.',
    effort: '8 out of 10 on the stations, easy in between.',
    tips: ['Break wall balls into sets before you have to.', 'No sled? Tap a move below to see what to do instead.', 'The three stations change every week, so you practice all eight.'],
    links: ['hyroxMoves', 'hyroxWeights'],
  },
  'Compromised run': {
    why: 'Running on tired legs is what makes hybrid racing hard. This is practice for exactly that.',
    effort: '7 out of 10. Find your running rhythm again quickly.',
    tips: ['Take short, quick steps for the first 100 meters after the lunges.', 'Slow the lunges down before you slow the run down.'],
    links: ['hyroxMoves'],
  },
  'Race simulation': {
    why: 'A rehearsal. You find out what goes wrong while it doesn’t count.',
    effort: '8 out of 10, starting at 6.',
    tips: ['Do it at the time of day you’ll race, in your race shoes.', 'Swap in what your gym has if a station is missing.', 'Sleep well and keep the next day easy.'],
    links: ['hyroxPlan', 'obstacle'],
  },
  'Easy run': {
    why: 'Easy miles build your engine without wearing you out. About 80% of your running should feel like this.',
    effort: EASY,
    tips: ['Start slower than you think you should.', 'Walk for a minute whenever you can’t talk.', 'Finish feeling like you could do more.'],
    links: ['marathon', 'easy'],
  },
  'Marathon-pace run': {
    why: 'Teaches your body and your head what race pace feels like.',
    effort: '6 out of 10. You can say a sentence, not tell a story.',
    tips: ['Take a drink or gel on the way, like you will on race day.', 'Hold back in the first mile. It always feels too easy.'],
    links: ['marathon', 'easy'],
  },
  'Steady run': {
    why: 'A notch above easy. It gets you ready for tempo runs.',
    effort: '5 out of 10. You can speak in short sentences.',
    tips: ['Keep every mile about the same.', 'If you’re gasping, that’s a tempo run. Ease off.'],
    links: ['tempo'],
  },
  'Tempo run': {
    why: 'Raises the pace you can hold for about an hour, which helps every race from a hybrid race to a marathon.',
    effort: '7 out of 10. You can say a few words at a time.',
    tips: ['Even pace beats a fast start.', 'You should finish feeling you could do one more part.'],
    links: ['tempo'],
  },
  'Speed repeats': {
    why: 'Short, fast running makes your race pace feel easier and tidies up your form.',
    effort: '8 out of 10. Fast but smooth, never a sprint.',
    tips: ['A track or a flat path is best.', 'Stop if you slow down by more than a few seconds.', 'Keep the jogs slow. They’re what lets you run the next one well.'],
    links: ['intervals', 'tempo'],
  },
  'Hill repeats': {
    why: 'Hills build power in your legs and lungs, with less pounding than sprinting.',
    effort: '8 out of 10 going up, very easy coming down.',
    tips: ['Take short steps with tall hips.', 'Stop when a climb is clearly slower than the first.', 'No hill? Use a treadmill at 5 to 8%.'],
    links: ['intervals', 'ultra'],
  },
  'Long run': {
    why: 'The most important run of the week. It gets you ready to be on your feet for a long time.',
    effort: EASY,
    tips: ['Eat something 1 to 2 hours before.', 'One run much longer than any in the past month raises your chance of getting hurt, so don’t catch up on missed miles.', 'Try your race shoes and gels here, never for the first time on race day.'],
    links: ['easy', 'jump', 'gut'],
  },
  Swim: {
    why: 'Swimming is mostly technique, so regular time in the water matters more than speed.',
    effort: '5 out of 10 on longer sets, 7 out of 10 on threshold sets.',
    tips: ['Threshold pace is the fastest you could hold for about 1,500 yards. The speed test every 8 weeks finds it.', 'Breathe out under water and keep your hips high.', 'Never swim alone in open water.'],
    links: ['css', 'keyTri'],
  },
  'Bike intervals': {
    why: 'Harder riding raises what you can hold, so race effort feels easier.',
    effort: '7 to 8 out of 10 in the hard parts, very easy between them.',
    tips: ['An indoor bike is fine, and often better.', 'FTP is the most power you could hold for about an hour. No power meter? Go by how hard it feels.', 'Keep your legs turning quickly, about 85 to 95 turns a minute.'],
    links: ['bike', 'keyTri'],
  },
  Run: {
    why: 'Keeps your legs used to running while the bike and swim build your engine.',
    effort: '4 out of 10, a bit more in the quicker parts.',
    tips: ['Take quick, light steps.', 'If your legs are heavy from the bike, keep all of it easy.'],
    links: ['tri'],
  },
  'Swim and strength': {
    why: 'Gets a second swim in and keeps your shoulders, hips and core strong.',
    effort: '5 out of 10 in the water, 7 out of 10 in the gym.',
    tips: ['Swim first, while you’re fresh.', 'Short on time? Keep the swim and do two of the moves.'],
    links: ['css', 'strength'],
  },
  'Long ride': {
    why: 'The bike is the longest part of the day. This builds the legs and the eating habits for it.',
    effort: '4 out of 10, and 5 to 6 in the race parts.',
    tips: ['Eat every 20 to 30 minutes from the start.', 'Spend time in the position you’ll race in.', 'Carry a spare tube and know how to fit it.'],
    links: ['bike', 'keyTri', 'carbs'],
  },
  'Ride then run': {
    why: 'Your legs feel strange when you get off the bike. Practice makes that go away sooner.',
    effort: '6 out of 10 on the bike, and find an easy rhythm on the run.',
    tips: ['Put your run shoes next to the bike before you start.', 'Eat and drink like you will on race day.'],
    links: ['keyTri', 'tri'],
  },
  'Grip and pull': {
    why: 'Most failed obstacles come down to tired hands. This builds the grip and pull to stay on.',
    effort: '7 out of 10. Let go before your form does.',
    tips: ['Rest 90 seconds between sets, so your hands come back.', 'Leave a day between this and climbing or heavy carries.'],
    links: ['spartan', 'obstacle'],
  },
  'Carry circuit': {
    why: 'Carries, crawls and burpees all show up on race day, often one after another.',
    effort: '8 out of 10 while working.',
    tips: ['Keep your back flat when you pick things up.', 'No bucket? Hug a heavy backpack or a bag of sand.'],
    links: ['spartan', 'obstacle'],
  },
  'Trail run': {
    why: 'Uneven ground trains your ankles, balance and patience.',
    effort: '4 out of 10. Walk the steep parts.',
    tips: ['Tell someone where you’re going.', 'Look a few steps ahead, not at your feet.', 'Take short steps on the way down.'],
    links: ['spartan', 'jump'],
  },
  'Long trail run': {
    why: 'Time on your feet is what gets you through an ultra. Time matters more than pace.',
    effort: '3 out of 10. You should be able to eat and talk.',
    tips: ['Tell someone your route and when you’ll be back.', 'Hike the climbs from the very first one.', 'Slow down before you skip food.'],
    links: ['ultra', 'cts', 'jump'],
  },
  'Tired-legs run': {
    why: 'Running the day after your long run feels like the last part of an ultra, without the damage.',
    effort: EASY,
    tips: ['Turn a sharp pain into a walk home.', 'Really sore? Walk the whole thing. It still counts.'],
    links: ['ultra', 'cts'],
  },
  Shakeout: {
    why: 'Loosens your legs and settles your nerves. You can’t get fitter now, only more tired.',
    effort: '2 out of 10.',
    tips: ['Go to bed early tonight. The night before the race is often short, and that’s fine.', 'Try nothing new this week.'],
    links: ['taper'],
  },
  'Race day': {
    why: 'This is what all of it was for.',
    effort: 'Start easier than you want to.',
    tips: ['Wear and eat only what you’ve tried in training.', 'Thank a volunteer, and enjoy it.'],
    links: ['gut', 'carbs'],
  },
};
