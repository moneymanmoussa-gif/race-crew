import { EMPTY, type Person, type Post, type State } from './types';

// Made-up people for the demo, which is what runs when no server is set up. The real app never shows them.

const PEOPLE: Person[] = [
  {"id":"maya","name":"Maya R.","home":"Salt Lake City","races":[{"race":"hx-phx","stage":2},{"race":"ha-zio","stage":1}],"level":0,"done":{"hx-phx":3,"ha-zio":3}},
  {"id":"theo","name":"Theo K.","home":"El Paso","races":[{"race":"hx-phx","stage":2},{"race":"ma-aus","stage":1}],"level":0,"done":{"hx-phx":4,"ma-aus":4}},
  {"id":"priya","name":"Priya S.","home":"Dallas","races":[{"race":"hx-phx","stage":1},{"race":"tr-tex","stage":2}],"level":0,"done":{"hx-phx":2,"tr-tex":2}},
  {"id":"marcus","name":"Marcus W.","home":"Los Angeles","races":[{"race":"hx-phx","stage":1},{"race":"ma-lax","stage":2}],"level":0,"done":{"hx-phx":0,"ma-lax":0}},
  {"id":"sofia","name":"Sofia D.","home":"San Diego","races":[{"race":"hx-phx","stage":2},{"race":"hx-san","stage":2}],"level":0,"done":{"hx-phx":4,"hx-san":4}},
  {"id":"jonah","name":"Jonah B.","home":"Seattle","races":[{"race":"hx-pdx","stage":2},{"race":"tr-sac","stage":1}],"level":0,"done":{"hx-pdx":3,"tr-sac":3}},
  {"id":"aisha","name":"Aisha M.","home":"Atlanta","races":[{"race":"ob-atl","stage":2},{"race":"hx-mia","stage":1}],"level":0,"done":{"ob-atl":4,"hx-mia":4}},
  {"id":"ben","name":"Ben C.","home":"Boston","races":[{"race":"ma-bos","stage":2},{"race":"tr-lak","stage":1}],"level":0,"done":{"ma-bos":5,"tr-lak":5}},
  {"id":"lucia","name":"Lucía G.","home":"Mexico City","races":[{"race":"hx-pue","stage":2},{"race":"ma-nyc","stage":0}],"level":0,"done":{"hx-pue":3,"ma-nyc":3}},
  {"id":"kenji","name":"Kenji T.","home":"San Francisco","races":[{"race":"ma-tyo","stage":2},{"race":"ul-wes","stage":1}],"level":0,"done":{"ma-tyo":4,"ul-wes":4}},
  {"id":"hannah","name":"Hannah V.","home":"Minneapolis","races":[{"race":"ma-dul","stage":2},{"race":"hx-chi","stage":2}],"level":0,"done":{"ma-dul":4,"hx-chi":4}},
  {"id":"diego","name":"Diego P.","home":"Miami","races":[{"race":"hx-mia","stage":2},{"race":"tr-jax","stage":2}],"level":0,"done":{"hx-mia":1,"tr-jax":1}},
  {"id":"zoe","name":"Zoe L.","home":"New York","races":[{"race":"ma-nyc","stage":1},{"race":"tr-lak","stage":2},{"race":"ma-bos","stage":2}],"level":0,"done":{"ma-nyc":4,"tr-lak":4,"ma-bos":4}},
  {"id":"omar","name":"Omar F.","home":"Detroit","races":[{"race":"hx-chi","stage":2},{"race":"ma-chi","stage":1}],"level":0,"done":{"hx-chi":2,"ma-chi":2}},
  {"id":"grace","name":"Grace N.","home":"Nashville","races":[{"race":"ob-atl","stage":1},{"race":"ma-chi","stage":2}],"level":0,"done":{"ob-atl":3,"ma-chi":3}},
  {"id":"tyler","name":"Tyler J.","home":"Kansas City","races":[{"race":"tr-tul","stage":2},{"race":"ma-chi","stage":1}],"level":0,"done":{"tr-tul":3,"ma-chi":3}},
  {"id":"nina","name":"Nina H.","home":"Denver","races":[{"race":"ul-lea","stage":2},{"race":"ha-den","stage":2},{"race":"ob-cos","stage":1}],"level":0,"done":{"ul-lea":5,"ha-den":5,"ob-cos":5}},
  {"id":"sam","name":"Sam O.","home":"Billings","races":[{"race":"ul-lea","stage":1},{"race":"ob-cos","stage":2}],"level":0,"done":{"ul-lea":2,"ob-cos":2}},
  {"id":"ivy","name":"Ivy Z.","home":"Vancouver","races":[{"race":"hx-pdx","stage":2},{"race":"ma-syd","stage":0}],"level":0,"done":{"hx-pdx":4,"ma-syd":4}},
  {"id":"rafael","name":"Rafael A.","home":"Houston","races":[{"race":"tr-tex","stage":2},{"race":"ma-aus","stage":2}],"level":0,"done":{"tr-tex":4,"ma-aus":4}},
  {"id":"chloe","name":"Chloe E.","home":"London","races":[{"race":"ma-lon","stage":2},{"race":"ma-ber","stage":2},{"race":"ma-nyc","stage":1}],"level":0,"done":{"ma-lon":4,"ma-ber":4,"ma-nyc":4}},
  {"id":"andre","name":"Andre Y.","home":"Washington, DC","races":[{"race":"ma-mcm","stage":2},{"race":"ma-bos","stage":0}],"level":0,"done":{"ma-mcm":3,"ma-bos":3}},
  {"id":"mei","name":"Mei X.","home":"Toronto","races":[{"race":"tr-lak","stage":2},{"race":"hx-chi","stage":1}],"level":0,"done":{"tr-lak":4,"hx-chi":4}},
  {"id":"will","name":"Will Q.","home":"Charlotte","races":[{"race":"ob-atl","stage":2},{"race":"tr-jax","stage":1}],"level":0,"done":{"ob-atl":3,"tr-jax":3}},
  {"id":"tess","name":"Tess I.","home":"Boise","races":[{"race":"ul-wes","stage":2},{"race":"ul-har","stage":0}],"level":0,"done":{"ul-wes":5,"ul-har":5}},
  {"id":"leo","name":"Leo U.","home":"New Orleans","races":[{"race":"tr-tex","stage":1},{"race":"ob-atl","stage":1}],"level":0,"done":{"tr-tex":1,"ob-atl":1}},
];

const POSTS: (Omit<Post, 'at'> & { hours: number })[] = [
  {"id":"hx-phx0","race":"hx-phx","who":"theo","text":"All four sessions done. The sled still hates me.","hours":2},
  {"id":"hx-phx1","race":"hx-phx","who":"sofia","text":"Anyone want to go doubles? My partner hurt a knee and I have the entry.","hours":5},
  {"id":"hx-phx2","race":"hx-phx","who":"maya","text":"Booked the rental near the venue. Two beds left if anyone wants in.","hours":24},
  {"id":"hx-phx3","race":"hx-phx","who":"priya","text":"First full run-through of all 8 stations. Went out far too fast.","hours":48},
  {"id":"ma-bos0","race":"ma-bos","who":"ben","text":"Ran the last six miles of the course today. Those hills are real.","hours":3},
  {"id":"ma-bos1","race":"ma-bos","who":"zoe","text":"Taking the train up on Saturday. Dinner on me if you beat my time.","hours":24},
  {"id":"hx-chi0","race":"hx-chi","who":"hannah","text":"Wall balls every single day from here to Chicago.","hours":4},
  {"id":"hx-chi1","race":"hx-chi","who":"omar","text":"Missed two sessions with a cold. Back at it tomorrow.","hours":24},
  {"id":"ul-lea0","race":"ul-lea","who":"nina","text":"Snowshoes on the upper trail this morning. Slow and happy.","hours":6},
  {"id":"tr-lak0","race":"tr-lak","who":"mei","text":"Indoor bike season is officially open.","hours":24},
  {"id":"tr-lak1","race":"tr-lak","who":"zoe","text":"Pool pass renewed. No more excuses.","hours":48},
  {"id":"ob-atl0","race":"ob-atl","who":"aisha","text":"Hung from a bar for 90 seconds. Personal best.","hours":2},
  {"id":"ob-atl1","race":"ob-atl","who":"grace","text":"Is anyone doing the 21K or are we all on the 10K?","hours":24},
];

export const demoState = (): State => ({
  ...EMPTY,
  people: PEOPLE,
  posts: POSTS.map(({ hours, ...p }) => ({ ...p, at: new Date(Date.now() - hours * 36e5).toISOString() })),
});
