// Shared parts of every panel: the frame, text set in GohuFont uni14, pixel
// art, rolling numbers, the easing curves and the animation plumbing.
// No dependencies.

import { readFileSync } from 'node:fs';
import { C } from './palette.mjs';

// Panels are drawn in units of about 1.065 CSS pixels at the profile's desktop
// width (846 px): a line of text is 15 px tall, the size of ordinary body text,
// and the whole profile fits on one screen.
export const FULL = 794; // a full-width panel, shown at 846 px
export const HALF = 394; // a card, shown at 419 px, two to a row

export const n = (v) => Math.round(v * 100) / 100;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------------------------------------------------------------- text

// GohuFont uni14 as 8 x 14 bitmaps (see dev/build-font.mjs). A visitor's
// browser cannot load a font into an SVG shown as an image, so the glyphs are
// drawn: each one is defined once per file and placed with <use>.
const GOHU = JSON.parse(readFileSync(new URL('./gohu.json', import.meta.url), 'utf8'));
export const CW = GOHU.cell.w, CH = GOHU.cell.h;

const glyphId = (ch) => `g${ch.codePointAt(0).toString(36)}`;
const BY_ID = new Map(Object.keys(GOHU.glyphs).map((ch) => [glyphId(ch), ch]));

export function glyph(ch) {
  const rows = GOHU.glyphs[ch];
  if (!rows) throw new Error(`gohu.json has no glyph for ${JSON.stringify(ch)}; add it in dev/build-font.mjs`);
  return rows;
}

// Runs of set pixels as one path. `key` picks which character counts as set.
function runs(rows, x, y, size, key) {
  let d = '';
  rows.forEach((row, r) => {
    let run = 0;
    for (let c = 0; c <= row.length; c++) {
      if (row[c] === key) run++;
      else if (run) {
        d += `M${n(x + (c - run) * size)} ${n(y + r * size)}h${n(run * size)}v${n(size)}h${n(-run * size)}z`;
        run = 0;
      }
    }
  });
  return d;
}

export const textWidth = (s, scale = 1) => [...String(s)].length * CW * scale;

// Text whose top-left corner is at (x, y). One cell is 8 x 14 units at scale 1.
export function text(x, y, s, { scale = 1, fill = C.fg, anchor = 'start', cls, style } = {}) {
  const chars = [...String(s)];
  const w = chars.length * CW * scale;
  if (anchor === 'end') x -= w;
  else if (anchor === 'middle') x -= w / 2;
  const uses = chars.map((ch, i) => (ch === ' ' ? '' : (glyph(ch), `<use href="#${glyphId(ch)}" x="${i * CW}"/>`))).join('');
  return `<g transform="translate(${n(x)} ${n(y)})${scale === 1 ? '' : ` scale(${scale})`}" fill="${fill}"${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''}>${uses}</g>`;
}

// A number that rolls into place like a counter. Digits sit in a clipped cell
// and a strip of numerals slides through it; at rest the strip shows the value.
export function odometer(x, y, value, { scale = 1, fill = C.fg, anchor = 'start', delay = 0, dur } = {}) {
  const chars = [...String(value)];
  const cw = CW * scale, ch = CH * scale;
  if (anchor === 'end') x -= chars.length * cw;
  else if (anchor === 'middle') x -= (chars.length * cw) / 2;
  let digit = 0;
  return chars.map((c, i) => {
    const cx = n(x + i * cw);
    if (!/\d/.test(c)) return text(cx, y, c, { scale, fill });
    const strip = [...'0123456789', ...'0123456789'.slice(0, Number(c) + 1)];
    const to = n(-(strip.length - 1) * ch);
    const cells = strip.map((glyphChar, k) => `<use href="#${glyphId(glyphChar)}" y="${k * CH}"/>`).join('');
    // digits land left to right, 40 ms apart
    const style = `--to:${to}px;--d:${n(delay + digit++ * 0.04)}s${dur ? `;animation-duration:${dur}s` : ''}`;
    return `<svg x="${cx}" y="${n(y)}" width="${n(cw)}" height="${n(ch)}"><g class="a roll" style="${style}" transform="translate(0 ${to})"><g${scale === 1 ? '' : ` transform="scale(${scale})"`} fill="${fill}">${cells}</g></g></svg>`;
  }).join('');
}

// ---------------------------------------------------------------- pixel art

export function pixels(rows, x, y, size, fill, key = 'X') {
  const d = runs(rows, x, y, size, key);
  return d ? `<path d="${d}" fill="${fill}"/>` : '';
}

// ---------------------------------------------------------------- animation

// Every animation reads its delay as `--d` minus the global `--t`, so a panel
// can be frozen at any moment for a still: render({ freeze: seconds }).
// With reduced motion nothing animates and every element rests in its final,
// fully drawn state.
export const anim = (name, duration, extra = 'infinite') => `animation:${name} ${duration}s ${extra};animation-delay:calc(var(--d,0s) - var(--t,0s))`;

// One set of curves for every panel. Things arriving decelerate, things leaving
// accelerate, things that loop breathe on a sine. Nothing that moves is linear.
export const EASE = {
  out: 'cubic-bezier(.16,1,.3,1)', // arrivals
  in: 'cubic-bezier(.3,0,1,1)', // departures
  inOut: 'cubic-bezier(.4,0,.2,1)', // on-screen moves
  sine: 'cubic-bezier(.37,0,.63,1)', // loops
  back: 'cubic-bezier(.175,.885,.32,1.275)', // a small pop
};

// Entrances play once, when the image loads, and then rest: numbers roll in and
// settle, rings and lines draw themselves, swatches pop. They are short (under
// a second) and staggered by tens of milliseconds, never all at once.
// Ambient motion repeats, small and slow: a dot that breathes, a slow orbit.
const SHARED_CSS = `.roll{${anim('roll', 0.9, `${EASE.out} 1 backwards`)}}
@keyframes roll{from{transform:translateY(0)}82%{transform:translateY(calc(var(--to) - 1.2px))}to{transform:translateY(var(--to))}}
.draw{${anim('draw', 0.9, `${EASE.out} 1 backwards`)}}
@keyframes draw{from{stroke-dashoffset:var(--len)}to{stroke-dashoffset:0}}
.pop{transform-box:fill-box;transform-origin:center;${anim('pop', 0.35, `${EASE.back} 1 backwards`)}}
@keyframes pop{from{transform:scale(0)}to{transform:scale(1)}}
.breathe{transform-box:fill-box;transform-origin:center;${anim('breathe', 2.6, `${EASE.sine} infinite`)}}
@keyframes breathe{0%,100%{opacity:.55;transform:scale(.9)}50%{opacity:1;transform:scale(1.1)}}
.legA{${anim('legA', 0.44, 'steps(1) infinite')}}.legB{${anim('legB', 0.44, 'steps(1) infinite')}}
@keyframes legA{0%{opacity:1}50%{opacity:0}}@keyframes legB{0%{opacity:0}50%{opacity:1}}`;

// ---------------------------------------------------------------- frame

const GLOW = `<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

// Wraps a panel. `title` gives it a terminal title bar; `head` a small label
// with an icon instead.
export function frame({ width, height, label, css = '', defs = '', body, freeze, title, head }) {
  const frozen = freeze == null ? '' : `svg{--t:${freeze}s}.a,.a *{animation-play-state:paused!important}`;
  const chrome = title
    ? `<path d="M1 20.5H${width - 1}" stroke="${C.line}"/><circle cx="13" cy="10.5" r="3" fill="${C.red}"/><circle cx="23.5" cy="10.5" r="3" fill="${C.yellow}"/><circle cx="34" cy="10.5" r="3" fill="${C.green}"/>${text(width / 2, 3, title, { fill: C.muted, anchor: 'middle' })}`
    : head
      ? `${head.icon}${text(28, 6, head.text, { fill: C.muted })}`
      : '';
  const content = `${chrome}\n${body}`;
  const glyphs = [...new Set([...content.matchAll(/href="#(g[0-9a-z]+)"/g)].map((m) => m[1]))]
    .map((id) => `<path id="${id}" d="${runs(glyph(BY_ID.get(id)), 0, 0, 1, 'X')}"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(label)}">
<title>${esc(label)}</title>
<style>
svg{--t:0s}
@media (prefers-reduced-motion:no-preference){
${SHARED_CSS}
${css}
}
${frozen}
</style>
<defs>${GLOW}${glyphs}${defs}</defs>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="6" fill="${C.bg}" stroke="${C.line}"/>
${content}
</svg>
`;
}

// ---------------------------------------------------------------- sprites

// Claude's mascot, decoded pixel for pixel from the block characters of the
// Claude Code welcome screen:
//
//    ▐▛███▜▌
//   ▝▜█████▛▘
//     ▘▘ ▝▝
//
// A terminal cell is twice as tall as it is wide, so each quarter-block is a
// tall pixel; every row is doubled here to keep that proportion on a square
// grid. The mascot has no mouth, so `happy` changes only the eyes: each slit
// becomes a caret of three pixels, ^ ^
// The mascot belongs to Anthropic.
export const CLAWD = {
  body: [
    '..XXXXXXXXXXXXX..',
    '..XXXXXXXXXXXXX..',
    '..XXoXXXXXXXoXX..',
    '..XXoXXXXXXXoXX..',
    'XXXXXXXXXXXXXXXXX',
    'XXXXXXXXXXXXXXXXX',
    '..XXXXXXXXXXXXX..',
    '..XXXXXXXXXXXXX..',
  ],
  happy: [
    '.................',
    '.................',
    '....o.......o....',
    '...oXo.....oXo...',
  ],
  legs: [
    ['..X.X.......X.X..', '..X.X.......X.X..'],
    ['...X.X.....X.X...', '...X.X.....X.X...'],
  ],
};

// Three companions. Original shapes, drawn on a coarser grid (`scale`) so they
// stand at the mascot's size.
export const BOTS = {
  box: { scale: 1.6, body: ['...X..X...', '.XXXXXXXX.', '.XoXXXXoX.', '.XXXXXXXX.', '.XXXXXXXX.'], legs: [['..X....X..'], ['...X..X...']] },
  blob: { scale: 1.6, body: ['..XXXXXX..', '.XXXXXXXX.', 'XXoXXXXoXX', 'XXXXXXXXXX', '.XXXXXXXX.'], legs: [['..X.XX.X..'], ['.X..XX..X.']] },
  ears: { scale: 1.6, body: ['X........X', 'XX......XX', 'XXXXXXXXXX', 'XXoXXXXoXX', '.XXXXXXXX.'], legs: [['..X....X..'], ['...X..X...']] },
};

export function spriteSize(shape, size) {
  const px = size * (shape.scale ?? 1);
  return { w: n(shape.body[0].length * px), h: n((shape.body.length + shape.legs[0].length) * px) };
}

// A sprite whose feet alternate between two frames. A shape with a `happy`
// face shows it at rest; the `.happy` animation decides when it shows in motion.
export function sprite(shape, x, y, size, fill, { eye = C.eye } = {}) {
  const px = n(size * (shape.scale ?? 1));
  const ly = y + shape.body.length * px;
  const smile = shape.happy
    ? `<g class="a happy">${pixels(shape.body, x, y, px, fill, 'o')}${pixels(shape.happy, x, y, px, fill, 'X')}${pixels(shape.happy, x, y, px, eye, 'o')}</g>`
    : '';
  return `${pixels(shape.body, x, y, px, fill)}${pixels(shape.body, x, y, px, eye, 'o')}${smile}<g class="a legA">${pixels(shape.legs[0], x, ly, px, fill)}</g><g class="a legB" opacity="0">${pixels(shape.legs[1], x, ly, px, fill)}</g>`;
}
