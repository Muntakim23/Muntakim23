// The header: the name on a dot-matrix display built from Gohu's own bitmaps,
// that powers on once, and a shell that types two commands at a human pace.
// One gleam crosses the name when the shell is done. Static data, no dependencies.

import { LISTING, MOTTO, PROJECTS } from './config.mjs';
import { CH, CW, EASE, FULL, anim, frame, glyph, n, text, textWidth } from './kit.mjs';
import { C } from './palette.mjs';

const NAME = 'MUNTAKIM';

// Small deterministic generator, so the twinkling dots never move between builds.
function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
}

export function drawDeck({ freeze } = {}) {
  // ---- dot-matrix band: one dot per pixel of the font
  const bitmaps = [...NAME].map(glyph);
  const inked = bitmaps.flatMap((rows) => rows.map((row, r) => (row.includes('X') ? r : -1)).filter((r) => r >= 0));
  const r0 = Math.min(...inked), r1 = Math.max(...inked);
  const P = 4.6;
  const COLS = NAME.length * CW, ROWS = r1 - r0 + 3;
  const gx = (FULL - COLS * P) / 2, gy = 26;
  const at = (col, row) => [n(gx + (col + 0.5) * P), n(gy + (row + 0.5) * P)];

  const lit = new Set();
  bitmaps.forEach((rows, i) => {
    for (let r = r0; r <= r1; r++) [...rows[r]].forEach((cell, c) => cell === 'X' && lit.add(`${i * CW + c},${r - r0 + 1}`));
  });
  const dots = [...lit].map((key) => {
    const [cx, cy] = at(...key.split(',').map(Number));
    return `<circle cx="${cx}" cy="${cy}" r="1.75"/>`;
  }).join('');

  // A dozen points on the display flare now and then, each on its own clock.
  const random = seeded(11);
  let twinkle = '';
  for (let made = 0; made < 12; ) {
    const col = Math.floor(random() * COLS), row = Math.floor(random() * ROWS);
    if (lit.has(`${col},${row}`)) continue;
    const [cx, cy] = at(col, row);
    const period = n(5 + random() * 5);
    twinkle += `<circle class="a tw" style="animation-duration:${period}s;--d:${n(-random() * period)}s" cx="${cx}" cy="${cy}" r="1.1" fill="${made % 3 ? C.blue : C.cyan}" opacity="0.18"/>`;
    made++;
  }

  const bandH = n(ROWS * P);
  const defs = `<pattern id="grid" x="${n(gx)}" y="${gy}" width="${P}" height="${P}" patternUnits="userSpaceOnUse"><circle cx="${P / 2}" cy="${P / 2}" r="0.8" fill="${C.line}"/></pattern>
<linearGradient id="name" gradientUnits="userSpaceOnUse" x1="${n(gx)}" y1="0" x2="${n(FULL - gx)}" y2="0"><stop offset="0" stop-color="${C.name[0]}"/><stop offset="0.55" stop-color="${C.name[1]}"/><stop offset="1" stop-color="${C.name[2]}"/></linearGradient>
<linearGradient id="shine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${C.gleam.colour}" stop-opacity="0"/><stop offset="0.5" stop-color="${C.gleam.colour}" stop-opacity="${C.gleam.strength}"/><stop offset="1" stop-color="${C.gleam.colour}" stop-opacity="0"/></linearGradient>
<mask id="lit"><g fill="#fff">${dots}</g></mask>`;
  const band = `<rect x="${n(gx)}" y="${gy}" width="${n(COLS * P)}" height="${bandH}" fill="url(#grid)"/>
${twinkle}
<g fill="url(#name)"${C.halo ? ' filter="url(#glow)"' : ''}>${dots}</g>
<g mask="url(#lit)"><rect class="a sweep" x="${n(gx - 120)}" y="${gy}" width="120" height="${bandH}" fill="url(#shine)" transform="translate(-400 0)"/></g>
<rect class="a power" x="${n(gx - 2)}" y="${gy - 2}" width="${n(COLS * P + 4)}" height="${n(bandH + 4)}" fill="${C.bg}" transform="scale(0 1)"/>`;

  // ---- shell
  const X = 20, TX = X + CW * 2, LH = 16;
  const y = (line) => n(gy + bandH + 8 + line * LH);
  const cmd1 = 'whoami', cmd2 = 'ls work/';
  const prompt = (line, cls) => text(X, y(line), '>', { fill: C.ink, cls });
  const cover = (line, s, cls) => `<rect class="a ${cls}" x="${TX - 0.5}" y="${y(line)}" width="${textWidth(s) + 1}" height="${CH}" fill="${C.bg}" transform="translate(${textWidth(s) + 1} 0)"/>`;

  let lx = X;
  const tintOf = ({ name, tint }) => C[tint ?? PROJECTS.find((p) => p.name === name).tint];
  const listing = [...LISTING.map((item) => [item.name, tintOf(item)]), ['....', C.muted]].map(([word, fill], k) => {
    const out = `<g class="a ls" style="--k:${k}">${text(lx, y(3), word, { fill })}</g>`;
    lx += textWidth(word) + CW * 2;
    return out;
  }).join('');
  if (lx - CW * 2 > FULL - X) throw new Error('The project listing is wider than the shell');

  const shell = `${prompt(0)}
${text(TX, y(0), cmd1)}${cover(0, cmd1, 'type1')}
<g class="a s1">${text(X, y(1), MOTTO, { fill: C.yellow })}</g>
${prompt(2, 'a s2')}
<g class="a s2">${text(TX, y(2), cmd2)}</g>${cover(2, cmd2, 'type2')}
${listing}
${prompt(4, 'a s4')}
<g class="a cursor" transform="translate(0 ${4 * LH})"><rect class="a blink" x="${TX}" y="${y(0)}" width="${CW}" height="${CH}" fill="${C.ink}"/></g>`;

  const height = Math.ceil(y(4) + CH + 7);
  // ---- timeline, in seconds. Everything here plays once.
  //   0.15  the display powers on, left to right
  //   1.0   whoami is typed, at an uneven human pace; a beat; the answer prints
  //   2.7   ls work/ is typed; a beat; the names print one after another
  //   4.3   the prompt returns. From here only the cursor and the sparks move.
  //   4.8   one gleam crosses the name
  const keys = (start, word, seed) => {
    const r = seeded(seed);
    let t = start;
    return [...word].map(() => (t += 0.07 + r() * 0.11)); // the moment each key lands
  };
  const k1 = keys(1.0, cmd1, 3), k2 = keys(2.7, cmd2, 8);
  const OUT1 = k1.at(-1) + 0.32, P2 = OUT1 + 0.35, OUT2 = k2.at(-1) + 0.3, END = OUT2 + 0.42;
  const pct = (t) => n((t / END) * 100);
  // A cover slides off the command one character per keystroke.
  const typed = (cls, times) => `.${cls}{animation:${cls} ${n(END)}s steps(1,end) 1 backwards;animation-delay:calc(0s - var(--t,0s))}
@keyframes ${cls}{0%{transform:translateX(0)}${times.map((t, k) => `${pct(t)}%{transform:translateX(${(k + 1) * CW}px)}`).join('')}100%{transform:translateX(${times.length * CW + 1}px)}}`;
  const once = (cls, t) => `.${cls}{animation:show .01s linear 1 backwards;animation-delay:calc(${n(t)}s - var(--t,0s))}`;
  const cursorAt = (times, line) => times.map((t, k) => `${pct(t)}%{transform:translate(${(k + 1) * CW}px,${line * LH}px)}`).join('');
  const css = `.power{transform-box:fill-box;transform-origin:right center;animation:power .7s steps(26,end) 1 backwards;animation-delay:calc(.15s - var(--t,0s))}
@keyframes power{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.sweep{animation:sweep 1.8s ${EASE.inOut} 1;animation-delay:calc(${n(END + 0.5)}s - var(--t,0s))}
@keyframes sweep{from{transform:translateX(0)}to{transform:translateX(${n(COLS * P + 240)}px)}}
.tw{${anim('tw', 7, `${EASE.sine} infinite`)}}
@keyframes tw{0%,16%,100%{opacity:.08}8%{opacity:.9}}
.blink{${anim('blink', 1.1, 'steps(1) infinite')}}
@keyframes blink{0%{opacity:1}55%{opacity:0}}
@keyframes show{from{opacity:0}to{opacity:1}}
${typed('type1', k1)}
${typed('type2', k2)}
${once('s1', OUT1)}${once('s2', P2)}${once('s4', END)}
.ls{animation:show .01s linear 1 backwards;animation-delay:calc(${n(OUT2)}s + var(--k) * 45ms - var(--t,0s))}
.cursor{animation:cursor ${n(END)}s steps(1,end) 1 backwards;animation-delay:calc(0s - var(--t,0s))}
@keyframes cursor{0%{transform:translate(0,0)}${cursorAt(k1, 0)}${pct(P2)}%{transform:translate(0,${2 * LH}px)}${cursorAt(k2, 2)}100%{transform:translate(0,${4 * LH}px)}}`;

  return frame({
    width: FULL,
    height,
    title: 'Muntakim23@github: ~',
    label: `beautifulremi. A terminal: whoami prints “${MOTTO}”; ls work/ lists ${LISTING.map((item) => item.name).join(', ')} and more.`,
    css,
    defs,
    body: `${band}\n${shell}`,
    freeze,
  });
}
