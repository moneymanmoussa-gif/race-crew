// Makes words fit on small phones with large text, where cutting them off would leave people guessing.

/** How wide a letter is on average, compared with the size of the text. Bold words get the width of the widest ones, like Compare and Crew, and a little air. */
const LETTER = 0.47, BOLD = 0.66;

/** The hint in a search field, as long as there is room for: "Find a race, city or month", then "Race, city or month", then "Search". `room` is the width for the text and `size` how big it is. */
export function hint(text: string, room: number, size: number) {
  const short = text.replace(/^Find an? /, ''), all = [text, short.charAt(0).toUpperCase() + short.slice(1)];
  return all.find((t) => t.length * size * LETTER <= room) ?? 'Search';
}

/** How much a bold label of `size` may grow with the phone's text size, up to `most`, before its longest word no longer fits in `room` */
export const growth = (label: string, room: number, size: number, most: number) => Math.max(1, Math.min(most, room / (Math.max(...label.split(' ').map((w) => w.length)) * size * BOLD)));
