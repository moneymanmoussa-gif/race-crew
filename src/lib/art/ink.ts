// The inks every drawing is made of. A short list on purpose, like the shelf in a print shop, so all medals belong together.
export const INK = {
  cream: '#f4ead5', white: '#ffffff', ink: '#15203a', night: '#22345a', sky: '#86bcd8', pale: '#cfe3e6', teal: '#1f7a78', sea: '#4aa396', forest: '#1f4d3a', leaf: '#6f9a4c',
  mustard: '#dd9f1f', sun: '#f3c550', orange: '#e2702a', brick: '#b0412b', red: '#d0362b', pink: '#f0aca3', plum: '#5d2c4f', brown: '#6b4427', sand: '#dfbf8b', stone: '#b8b3a6', coal: '#2a2b2f', rust: '#8a4a2b',
};
export type Ink = keyof typeof INK;
/** Inks that need dark letters on them */
export const LIGHT = new Set<Ink>(['cream', 'white', 'sky', 'pale', 'mustard', 'sun', 'pink', 'sand', 'stone']);

const n = (x: number) => String(Math.round(x * 100) / 100);
/** A circle, or an ellipse */
export const o = (x: number, y: number, r: number, ry = r) => `M${n(x - r)} ${n(y)}a${n(r)} ${n(ry)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(ry)} 0 1 0 ${n(-2 * r)} 0z`;
export const box = (x: number, y: number, w: number, h: number) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`;
export const poly = (...p: number[]) => `M${p.reduce((s, v, i) => s + (i ? (i % 2 ? ' ' : 'L') : '') + n(v), '')}z`;
export const star = (x: number, y: number, r: number, points = 5, inner = 0.42, turn = -90) =>
  poly(...Array.from({ length: points * 2 }, (_, i) => {
    const a = ((turn + (i * 180) / points) * Math.PI) / 180, k = i % 2 ? r * inner : r;
    return [x + Math.cos(a) * k, y + Math.sin(a) * k];
  }).flat());
/** Rays from a point, for a sun behind something */
export const rays = (x: number, y: number, r0: number, r1: number, count: number, wide: number, from = 0, to = 360) =>
  Array.from({ length: count }, (_, i) => {
    const a = from + ((to - from) * i) / (to - from === 360 ? count : count - 1);
    const p = (d: number, r: number) => `${n(x + Math.cos(((a + d) * Math.PI) / 180) * r)} ${n(y + Math.sin(((a + d) * Math.PI) / 180) * r)}`;
    return `M${p(-wide * 0.45, r0)}L${p(-wide, r1)}L${p(wide, r1)}L${p(wide * 0.45, r0)}z`;
  }).join('');
export const many = (count: number, make: (i: number) => string) => Array.from({ length: count }, (_, i) => make(i)).join('');
/** A pine: three skirts and a trunk */
export const pine = (x: number, foot: number, h: number, w = h * 0.52) =>
  `M${n(x)} ${n(foot - h)}l${n(w * 0.3)} ${n(h * 0.33)}h${n(-w * 0.1)}l${n(w * 0.2)} ${n(h * 0.28)}h${n(-w * 0.12)}l${n(w * 0.22)} ${n(h * 0.29)}h${n(-w)}l${n(w * 0.22)} ${n(-h * 0.29)}h${n(-w * 0.12)}l${n(w * 0.2)} ${n(-h * 0.28)}h${n(-w * 0.1)}z`
  + `M${n(x - h * 0.035)} ${n(foot - h * 0.1)}h${n(h * 0.07)}v${n(h * 0.1)}h${n(-h * 0.07)}z`;
