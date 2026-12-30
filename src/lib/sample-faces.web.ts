// Browser preview only: drawn portraits for some of the made-up friends in the demo.

type Look = { sky: [string, string]; skin: string; shade: string; hair: string; shirt: string; back?: string; front: string; more?: string };

const LOOKS: Record<string, Look> = {
  maya: {
    sky: ['#ffd9a8', '#ffb067'], skin: '#8d5a3b', shade: '#754730', hair: '#2a1a14', shirt: '#1f4fe0',
    back: '<circle cx="50" cy="16.5" r="8.5"/>',
    front: '<path d="M31.5 43c-1-15 7-21.5 18.5-21.5S69.5 28 68.5 43c-2-7-5-10.5-9-12-6 1.5-13 1.5-19 0-4 1.5-7 5-9 12z"/><path d="M31.8 36.5c10-5 26.4-5 36.4 0l-.4 4.5c-9.5-4.5-26-4.5-35.6 0z" fill="#d92b0b"/>',
  },
  theo: {
    sky: ['#bcd3ff', '#8fb0ff'], skin: '#e8b48f', shade: '#d49a72', hair: '#5b3a22', shirt: '#0b1333',
    front: '<path d="M31.5 42c-2.5-14 6-22 19-22 12 0 20 7 18 21-1.5-3-2.5-7-5-9.5-8 1-17-1-22-4-3.5 3.5-8 7-10 14.5z"/>',
    more: '<path d="M32.7 45c.3 14 8 21.5 17.3 21.5S67 59 67.3 45c-1.5 5-4 7-6.5 7.2-3.5-2.6-18-2.6-21.6 0-2.5-.2-5-2.2-6.5-7.2z"/>',
  },
  sofia: {
    sky: ['#c9f0dc', '#8fdcb8'], skin: '#d9a07a', shade: '#c0855d', hair: '#3a2217', shirt: '#d92b0b',
    back: '<path d="M27 46c-2-19 9-28 23-28s25 9 23 28c-.5 12 2 20 4 28-8 4-46 4-54 0 2-8 4.5-16 4-28z"/>',
    front: '<path d="M31 46c-1.5-16 6-23.5 19-23.5S70.5 30 69 46c-2.5-8-8-13.5-15.5-16.5-5 5-14 8.5-22.5 16.5z"/>',
  },
  ben: {
    sky: ['#ffe28a', '#f7c33a'], skin: '#f0c4a2', shade: '#dca884', hair: '#c98a3c', shirt: '#1f4fe0',
    front: '<g fill="#0b1333"><path d="M31.8 40c-1-13 6.5-20.5 18.2-20.5S69.2 27 68.2 40z"/><path d="M31 39.5c10-3.5 30-3.5 47 1.5 1 .4.7 2-.5 2-13-.8-30-.8-46.5-.2z"/></g>',
  },
  priya: {
    sky: ['#e3d2ff', '#c0a2ff'], skin: '#b87a50', shade: '#9c6340', hair: '#1c1420', shirt: '#0f7f8f',
    back: '<path d="M62 22c14 2 16 16 13 28-1 6 1 10 3 14-8-1-13-7-12-16z"/>',
    front: '<g fill="none" stroke="#1c1420" stroke-width="1.5"><rect x="36.4" y="40.8" width="12" height="9" rx="4"/><rect x="51.6" y="40.8" width="12" height="9" rx="4"/><path d="M48.4 44.5h3.2"/></g><path d="M31.5 44c-1.5-15 6-22 18.5-22s20 7 18.5 22c-2-8-6-12.5-13-14.5-6 2.5-17 5-24 14.5z"/>',
  },
};

const draw = ({ sky, skin, shade, hair, shirt, back = '', front, more = '' }: Look) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs>
<rect width="100" height="100" fill="url(#b)"/><g fill="${hair}">${back}</g>
<path d="M42 58h16v16c0 5-16 5-16 0z" fill="${shade}"/><path d="M12 104c0-19 15-29 30-31 2 6 14 6 16 0 15 2 30 12 30 31z" fill="${shirt}"/><path d="M42 73c2 6 14 6 16 0l3 1c-2 9-20 9-22 0z" fill="#fff" opacity=".85"/>
<g fill="${shade}"><ellipse cx="32.3" cy="46" rx="2.8" ry="4.4"/><ellipse cx="67.7" cy="46" rx="2.8" ry="4.4"/></g><ellipse cx="50" cy="44" rx="17.5" ry="20.5" fill="${skin}"/><g fill="${hair}">${more}</g>
<g fill="#1c1420"><circle cx="43" cy="45" r="1.9"/><circle cx="57" cy="45" r="1.9"/></g><path d="M39.5 40.2q3.4-2.2 6.8-.4M53.7 39.8q3.4-1.8 6.8.4" stroke="${hair}" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M50 46.5q1.8 3-.6 4" stroke="${shade}" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M43.5 53.5q6.5 6.5 13 0q-6.5 2-13 0z" fill="#fff" stroke="${shade}"/><g fill="${hair}">${front}</g></svg>`;

export const SAMPLE_FACES: Record<string, string> = Object.fromEntries(Object.entries(LOOKS).map(([id, look]) => [id, `data:image/svg+xml,${encodeURIComponent(draw(look))}`]));
