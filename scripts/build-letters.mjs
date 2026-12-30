// Writes src/lib/art/letters.json: the outlines of the letters on the medals. Run it only to change a typeface or add characters:
//   npm install --no-save opentype.js @expo-google-fonts/{alfa-slab-one,rye,limelight,cinzel,lilita-one}
//   node scripts/build-letters.mjs
// All of them are under the SIL Open Font License, and src/app/credits.tsx names the people who drew them.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const root = process.env.FONTS_IN ?? join(dirname(fileURLToPath(import.meta.url)), '..'), fonts = 'node_modules/@expo-google-fonts';
const FACES = {
  plain: 'barlow-condensed/800ExtraBold/BarlowCondensed_800ExtraBold.ttf', slab: 'alfa-slab-one/400Regular/AlfaSlabOne_400Regular.ttf', west: 'rye/400Regular/Rye_400Regular.ttf',
  deco: 'limelight/400Regular/Limelight_400Regular.ttf', roman: 'cinzel/900Black/Cinzel_900Black.ttf', round: 'lilita-one/400Regular/LilitaOne_400Regular.ttf',
};
/** Whole numbers on this grid keep the file small. */
const GRID = 360;
const EVERY = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.&'’-/:ÃÉÍÓÖÚÜÅÁÄÑ";
/** Only in the plain letters, which also spell people's names */
const PLAIN = 'ÀÂÆÇÈÊËÌÎÏÒÔÕØÙÛÝĀĂĄĆČĎĐĒĘĚĞĢĪĮİĶĹĻĽŁŃŅŇŌŐŒŔŘŚŞŠȘŤȚŪŮŰŲŹŻŽ?!,';

const join2 = (list) => list.join(' ').replace(/ -/g, '-');
/** An outline as relative steps, without repeating a command that stays the same */
function outline(commands, k) {
  let d = '', px = 0, py = 0, sx = 0, sy = 0, last = '';
  const at = (x, y) => [Math.round(x * k), Math.round(-y * k)];
  for (const c of commands) {
    if (c.type === 'Z') { d += 'z'; [px, py] = [sx, sy]; last = ''; continue; }
    const [x, y] = at(c.x, c.y), dx = x - px, dy = y - py;
    if (c.type === 'M') { d += `m${join2([dx, dy])}`; [sx, sy] = [x, y]; last = 'm'; }
    else if (c.type === 'L') {
      if (!dx && !dy) continue;
      last = !dy ? 'h' : !dx ? 'v' : 'l';
      d += last + (last === 'l' ? join2([dx, dy]) : dx || dy);
    } else {
      const points = (c.type === 'C' ? [...at(c.x1, c.y1), ...at(c.x2, c.y2), x, y] : [...at(c.x1, c.y1), x, y]).map((v, i) => v - (i % 2 ? py : px));
      if (points.every((v) => !v)) continue;
      const kind = c.type.toLowerCase(), text = join2(points);
      d += last === kind ? (text[0] === '-' ? '' : ' ') + text : kind + text;
      last = kind;
    }
    [px, py] = [x, y];
  }
  return d;
}

const out = {};
for (const [name, file] of Object.entries(FACES)) {
  const font = opentype.parse(new Uint8Array(readFileSync(join(root, fonts, file))).buffer), k = GRID / font.unitsPerEm, glyphs = {}, kern = {};
  for (const ch of EVERY + (name === 'plain' ? PLAIN : '')) {
    const g = font.charToGlyph(ch);
    // How far to move on, then the outline
    if (g?.index) glyphs[ch] = Math.round(g.advanceWidth * k) + outline(g.path.commands, k);
  }
  const caps = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
  for (const a of caps) for (const b of caps) {
    let v = 0;
    try { v = Math.round(font.getKerningValue(font.charToGlyph(a), font.charToGlyph(b)) * k); } catch { /* this font has none */ }
    if (Math.abs(v) >= 6) kern[a + b] = v;
  }
  out[name] = { cap: Math.round(font.charToGlyph('H').getBoundingBox().y2 * k), glyphs, kern };
}
writeFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/lib/art/letters.json'), JSON.stringify(out));
console.log(Object.entries(out).map(([name, f]) => `${name}: ${Object.keys(f.glyphs).length} characters`).join(', '));
