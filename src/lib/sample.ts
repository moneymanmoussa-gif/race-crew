import type { Person, SamplePost } from './types';

// Made-up people so the map and crews are not empty while accounts are being built.
// Set SHOW_SAMPLE_PEOPLE to false before submitting to the App Store.
export const SHOW_SAMPLE_PEOPLE = true;

const PEOPLE: Person[] = [
  {"id":"maya","name":"Maya R.","home":"Salt Lake City","races":[{"race":"hx-phx","stage":2},{"race":"ha-zio","stage":1}],"week":[3,4]},
  {"id":"theo","name":"Theo K.","home":"El Paso","races":[{"race":"hx-phx","stage":2},{"race":"ma-aus","stage":1}],"week":[4,4]},
  {"id":"priya","name":"Priya S.","home":"Dallas","races":[{"race":"hx-phx","stage":1},{"race":"tr-tex","stage":2}],"week":[2,4]},
  {"id":"marcus","name":"Marcus W.","home":"Los Angeles","races":[{"race":"hx-phx","stage":1},{"race":"ma-lax","stage":2}],"week":[0,4]},
  {"id":"sofia","name":"Sofia D.","home":"San Diego","races":[{"race":"hx-phx","stage":2},{"race":"hx-san","stage":2}],"week":[4,4]},
  {"id":"jonah","name":"Jonah B.","home":"Seattle","races":[{"race":"hx-pdx","stage":2},{"race":"tr-sac","stage":1}],"week":[3,5]},
  {"id":"aisha","name":"Aisha M.","home":"Atlanta","races":[{"race":"ob-atl","stage":2},{"race":"hx-mia","stage":1}],"week":[4,4]},
  {"id":"ben","name":"Ben C.","home":"Boston","races":[{"race":"ma-bos","stage":2},{"race":"tr-lak","stage":1}],"week":[5,5]},
  {"id":"lucia","name":"Lucía G.","home":"Mexico City","races":[{"race":"hx-pue","stage":2},{"race":"ma-nyc","stage":0}],"week":[3,4]},
  {"id":"kenji","name":"Kenji T.","home":"San Francisco","races":[{"race":"ma-tyo","stage":2},{"race":"ul-wes","stage":1}],"week":[4,5]},
  {"id":"hannah","name":"Hannah V.","home":"Minneapolis","races":[{"race":"ma-dul","stage":2},{"race":"hx-chi","stage":2}],"week":[4,4]},
  {"id":"diego","name":"Diego P.","home":"Miami","races":[{"race":"hx-mia","stage":2},{"race":"tr-jax","stage":2}],"week":[1,4]},
  {"id":"zoe","name":"Zoe L.","home":"New York","races":[{"race":"ma-nyc","stage":1},{"race":"tr-lak","stage":2},{"race":"ma-bos","stage":2}],"week":[4,5]},
  {"id":"omar","name":"Omar F.","home":"Detroit","races":[{"race":"hx-chi","stage":2},{"race":"ma-chi","stage":1}],"week":[2,4]},
  {"id":"grace","name":"Grace N.","home":"Nashville","races":[{"race":"ob-atl","stage":1},{"race":"ma-chi","stage":2}],"week":[3,4]},
  {"id":"tyler","name":"Tyler J.","home":"Kansas City","races":[{"race":"tr-tul","stage":2},{"race":"ma-chi","stage":1}],"week":[3,4]},
  {"id":"nina","name":"Nina H.","home":"Denver","races":[{"race":"ul-lea","stage":2},{"race":"ha-den","stage":2},{"race":"ob-cos","stage":1}],"week":[5,5]},
  {"id":"sam","name":"Sam O.","home":"Billings","races":[{"race":"ul-lea","stage":1},{"race":"ob-cos","stage":2}],"week":[2,4]},
  {"id":"ivy","name":"Ivy Z.","home":"Vancouver","races":[{"race":"hx-pdx","stage":2},{"race":"ma-syd","stage":0}],"week":[4,4]},
  {"id":"rafael","name":"Rafael A.","home":"Houston","races":[{"race":"tr-tex","stage":2},{"race":"ma-aus","stage":2}],"week":[4,5]},
  {"id":"chloe","name":"Chloe E.","home":"London","races":[{"race":"ma-lon","stage":2},{"race":"ma-ber","stage":2},{"race":"ma-nyc","stage":1}],"week":[4,4]},
  {"id":"andre","name":"Andre Y.","home":"Washington, DC","races":[{"race":"ma-mcm","stage":2},{"race":"ma-bos","stage":0}],"week":[3,4]},
  {"id":"mei","name":"Mei X.","home":"Toronto","races":[{"race":"tr-lak","stage":2},{"race":"hx-chi","stage":1}],"week":[4,5]},
  {"id":"will","name":"Will Q.","home":"Charlotte","races":[{"race":"ob-atl","stage":2},{"race":"tr-jax","stage":1}],"week":[3,4]},
  {"id":"tess","name":"Tess I.","home":"Boise","races":[{"race":"ul-wes","stage":2},{"race":"ul-har","stage":0}],"week":[5,5]},
  {"id":"leo","name":"Leo U.","home":"New Orleans","races":[{"race":"tr-tex","stage":1},{"race":"ob-atl","stage":1}],"week":[1,4]},
];

const POSTS: SamplePost[] = [
  {"id":"hx-phx0","race":"hx-phx","who":"theo","ago":"2 h ago","text":"All four sessions done. The sled still hates me."},
  {"id":"hx-phx1","race":"hx-phx","who":"sofia","ago":"5 h ago","text":"Anyone want to go doubles? My partner hurt a knee and I have the entry."},
  {"id":"hx-phx2","race":"hx-phx","who":"maya","ago":"1 d ago","text":"Booked the rental near the venue. Two beds left if anyone wants in."},
  {"id":"hx-phx3","race":"hx-phx","who":"priya","ago":"2 d ago","text":"First full run-through of all 8 stations. Went out far too fast."},
  {"id":"ma-bos0","race":"ma-bos","who":"ben","ago":"3 h ago","text":"Ran the last six miles of the course today. Those hills are real."},
  {"id":"ma-bos1","race":"ma-bos","who":"zoe","ago":"1 d ago","text":"Taking the train up on Saturday. Dinner on me if you beat my time."},
  {"id":"hx-chi0","race":"hx-chi","who":"hannah","ago":"4 h ago","text":"Wall balls every single day from here to Chicago."},
  {"id":"hx-chi1","race":"hx-chi","who":"omar","ago":"1 d ago","text":"Missed two sessions with a cold. Back at it tomorrow."},
  {"id":"ul-lea0","race":"ul-lea","who":"nina","ago":"6 h ago","text":"Snowshoes on the upper trail this morning. Slow and happy."},
  {"id":"tr-lak0","race":"tr-lak","who":"mei","ago":"1 d ago","text":"Indoor bike season is officially open."},
  {"id":"tr-lak1","race":"tr-lak","who":"zoe","ago":"2 d ago","text":"Pool pass renewed. No more excuses."},
  {"id":"ob-atl0","race":"ob-atl","who":"aisha","ago":"2 h ago","text":"Hung from a bar for 90 seconds. Personal best."},
  {"id":"ob-atl1","race":"ob-atl","who":"grace","ago":"1 d ago","text":"Is anyone doing the 21K or are we all on the 10K?"},
];

export const SAMPLE_PEOPLE = SHOW_SAMPLE_PEOPLE ? PEOPLE : [];
export const SAMPLE_POSTS = SHOW_SAMPLE_PEOPLE ? POSTS : [];
