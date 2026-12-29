export type Guide = { why: string; effort: string; steps: string[] };

// How to do each session in plan.ts. Like the plans, a qualified coach should review these before launch.
const EASY = '3 out of 10. You can talk in full sentences.';
export const GUIDES: Record<string, Guide> = {
  Strength: {
    why: 'Strong hips, legs and core hold your form together when you get tired, and help keep injuries away.',
    effort: '7 out of 10. Stop each set with two good reps left.',
    steps: ['Warm up for 5 minutes, then do one light set of each move.', 'Rest 60 to 90 seconds between sets.', 'Add a little weight only when every rep looks the same.'],
  },
  'Race-pace runs': {
    why: 'HYROX has eight 1 km runs. This teaches you the pace you can hold for all of them.',
    effort: '7 out of 10. The last one should be as fast as the first.',
    steps: ['Jog for 10 minutes, then do 3 short pickups.', 'Run each kilometer at the pace you want on race day.', 'Rest 90 seconds, walking or standing.', 'Jog for 5 minutes to finish.'],
  },
  Stations: {
    why: 'Gets you used to working hard with heavy legs, which is most of a HYROX.',
    effort: '8 out of 10 on the stations, easy in between.',
    steps: ['Warm up for 10 minutes and practice each move slowly.', 'Go through the round without stopping between stations.', 'Rest 2 to 3 minutes between rounds.', 'No sled? Do walking lunges with weight instead.'],
  },
  'Compromised run': {
    why: 'Running on tired legs is what makes HYROX hard. This is practice for exactly that.',
    effort: '7 out of 10. Find your running rhythm again quickly.',
    steps: ['Jog for 10 minutes.', 'Run 1 km, go straight into the lunges, then straight back to running.', 'Rest 2 minutes between rounds.', 'Walk for 5 minutes to finish.'],
  },
  'Easy run': {
    why: 'Easy miles build your engine without wearing you out. Most of your running should feel like this.',
    effort: EASY,
    steps: ['Start slower than you think you should.', 'Walk for a minute whenever you can’t talk.', 'Finish feeling like you could do more.'],
  },
  'Marathon-pace run': {
    why: 'Teaches your body and your head what race pace feels like.',
    effort: '6 out of 10. You can say a sentence, not tell a story.',
    steps: ['Run the first mile easy.', 'Settle into the pace you want for the whole marathon.', 'Take a drink or gel on the way, like you will on race day.', 'Run the last mile easy.'],
  },
  'Steady run': {
    why: 'A notch above easy. It builds the strength to hold a pace.',
    effort: '5 out of 10. You can speak in short sentences.',
    steps: ['Run the first 10 minutes easy.', 'Pick it up until talking takes some effort, and stay there.', 'Run the last 5 minutes easy.'],
  },
  'Tempo run': {
    why: 'Raises the pace you can hold for an hour, which is what a fast half is made of.',
    effort: '7 out of 10. You can say a few words at a time.',
    steps: ['Jog for 10 minutes, then do 3 short pickups.', 'Hold a strong, even pace for the middle miles.', 'Jog the last mile.'],
  },
  'Speed repeats': {
    why: 'Short, fast running makes your race pace feel easier and tidies up your form.',
    effort: '8 out of 10. Fast but smooth, never a sprint.',
    steps: ['Jog for 15 minutes, then do 4 short pickups.', 'Run each repeat at the same pace, a bit faster than your 5K pace.', 'Jog slowly between them.', 'Stop if you slow down by more than a few seconds.', 'Jog for 10 minutes to finish.'],
  },
  'Ride then run': {
    why: 'Your legs feel strange when you get off the bike. Practice makes that go away sooner.',
    effort: '6 out of 10 on the bike, and find an easy rhythm on the run.',
    steps: ['Put your run shoes next to the bike before you start.', 'Ride at the effort you want on race day.', 'Eat and drink like you will on race day.', 'Change quickly and start the run slower than feels natural.'],
  },
  'Long run': {
    why: 'The most important session of the week. It gets you ready to be on your feet for a long time.',
    effort: EASY,
    steps: ['Eat something 1 to 2 hours before.', 'Go a minute or more per mile slower than race pace.', 'Over 75 minutes, take water and a gel every 30 minutes.', 'Try your race-day shoes and gels here, never for the first time on race day.'],
  },
  Swim: {
    why: 'Swimming is mostly technique, so regular time in the water matters more than speed.',
    effort: '5 out of 10, with short rests to keep your form.',
    steps: ['Swim 200 to 400 yards easy.', 'Split the rest into sets of 100 to 200 yards with 15 seconds rest.', 'Breathe out under water and keep your hips high.', 'Never swim alone in open water.'],
  },
  'Bike intervals': {
    why: 'Short hard efforts make your steady race pace feel easier.',
    effort: '8 out of 10 in the hard parts, very easy between them.',
    steps: ['Spin easily for 15 minutes.', 'Ride 5 minutes hard, then 3 minutes easy, and repeat until 10 minutes are left.', 'Spin easily to finish.'],
  },
  Run: {
    why: 'Keeps your legs used to running while the bike and swim build your engine.',
    effort: '4 out of 10. Relaxed but tidy.',
    steps: ['Run the first mile easy.', 'Settle into a pace you could hold for a long time.', 'Take quick, light steps.'],
  },
  'Swim and strength': {
    why: 'Gets a second swim in and keeps your shoulders, hips and core strong.',
    effort: '5 out of 10 in the water, 7 out of 10 in the gym.',
    steps: ['Swim first, while you’re fresh.', 'Then do squats, rows, planks and a shoulder move, 3 × 10.', 'Leave two good reps in every set.'],
  },
  'Long ride': {
    why: 'The bike is the longest part of the day. This builds the legs and the eating habits for it.',
    effort: '4 out of 10. Steady enough to hold for hours.',
    steps: ['Check your tires, brakes and lights, and wear a helmet.', 'Eat every 20 to 30 minutes from the start.', 'Spend time in the position you’ll race in.', 'Some weeks, run for 10 minutes straight after.'],
  },
  'Grip and pull': {
    why: 'Most failed obstacles come down to tired hands. This builds the grip and pull to stay on.',
    effort: '7 out of 10. Let go before your form does.',
    steps: ['Hang from a bar 4 times for as long as you can, less 5 seconds.', 'Do your rows and pull-ups with 90 seconds rest.', 'Finish by carrying something heavy in each hand for 3 minutes.'],
  },
  'Hill repeats': {
    why: 'Hills build power in your legs and lungs, with less pounding than sprinting.',
    effort: '8 out of 10 going up, very easy coming down.',
    steps: ['Jog for 10 minutes to a steady hill.', 'Run up strong with short steps and tall hips.', 'Walk or jog down to recover.', 'Stop when a climb is clearly slower than the first.'],
  },
  'Carry circuit': {
    why: 'Carries, crawls and burpees all show up on race day, often one after another.',
    effort: '8 out of 10 while working.',
    steps: ['Warm up for 10 minutes.', 'Carry a heavy bucket or bag for 2 minutes, crawl 20 yards, then do 15 burpees.', 'Rest 2 minutes between rounds.', 'Keep your back flat when you pick things up.'],
  },
  'Trail run': {
    why: 'Uneven ground trains your ankles, balance and patience.',
    effort: '4 out of 10. Walk the steep parts.',
    steps: ['Tell someone where you’re going.', 'Look a few steps ahead, not at your feet.', 'Take short steps on the way down.'],
  },
  'Long trail run': {
    why: 'Time on your feet is what gets you through an ultra. Distance matters more than pace.',
    effort: '3 out of 10. You should be able to eat and talk.',
    steps: ['Tell someone your route and when you’ll be back.', 'Hike the climbs from the very first one.', 'Eat something every 30 minutes.', 'Carry the pack you’ll race with.'],
  },
  'Tired-legs run': {
    why: 'Running the day after your long run feels like the last part of an ultra, without the damage.',
    effort: EASY,
    steps: ['Expect the first 2 miles to feel stiff.', 'Keep it slow and flat.', 'Turn a sharp pain into a walk home.'],
  },
  Shakeout: {
    why: 'Loosens your legs and settles your nerves. You can’t get fitter now, only more tired.',
    effort: '2 out of 10.',
    steps: ['Jog for 15 minutes.', 'Lay out everything you’ll wear and carry.', 'Go to bed early.'],
  },
  'Race day': {
    why: 'This is what all of it was for.',
    effort: 'Start easier than you want to.',
    steps: ['Eat the breakfast you know.', 'Get there early.', 'Hold back for the first quarter.', 'Thank a volunteer, and enjoy it.'],
  },
};
