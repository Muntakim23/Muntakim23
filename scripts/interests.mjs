// Research interests as one row of chips. Each chip's outline brightens in
// turn, slowly. A small network sits at the end with a few signals crossing it.

import { INTERESTS } from './config.mjs';
import { EASE, FULL, anim, frame, n, text, textWidth } from './kit.mjs';
import { icon } from './icons.mjs';
import { C } from './palette.mjs';

export function drawInterests({ freeze } = {}) {
  const Y = 28;
  let x = 10;
  const chips = INTERESTS.map((item, i) => {
    const w = 8 + 12 + 6 + textWidth(item.text) + 9;
    const chip = `<rect x="${x + 0.5}" y="${Y + 0.5}" width="${w - 1}" height="21" rx="10.5" fill="${C.bgDark}" stroke="${C.line}"/>
<rect class="a chip" style="--d:${n(-i * 2)}s" x="${x + 0.5}" y="${Y + 0.5}" width="${w - 1}" height="21" rx="10.5" fill="none" stroke="${C[item.tint]}" opacity="0.5"/>
${icon(item.icon, x + 8, Y + 5, C[item.tint], 12)}${text(x + 26, Y + 4, item.text)}`;
    x += w + 10;
    return chip;
  }).join('\n');

  // ---- a small network: three layers, a signal crossing some of the edges
  const layers = [3, 4, 2];
  const x0 = Math.max(x + 16, FULL - 120), x1 = FULL - 18, top = 8, bottom = 52;
  if (x0 > x1 - 60) throw new Error('The chips leave no room for the network');
  const node = (l, k) => [n(x0 + (l * (x1 - x0)) / (layers.length - 1)), n(top + ((k + 0.5) * (bottom - top)) / layers[l])];
  let edges = '', signals = '', nodes = '';
  let count = 0;
  layers.forEach((size, l) => {
    for (let k = 0; k < size; k++) {
      const [nx0, ny0] = node(l, k);
      nodes += `<circle cx="${nx0}" cy="${ny0}" r="2.6" fill="${C.bg}" stroke="${[C.purple, C.cyan, C.ink][l]}" stroke-width="1.4"/>`;
      if (l === layers.length - 1) continue;
      for (let m = 0; m < layers[l + 1]; m++) {
        const [nx, ny] = node(l + 1, m);
        edges += `M${nx0} ${ny0}L${nx} ${ny}`;
        if (count++ % 4 === 0) signals += `<circle class="a signal" style="--dx:${n(nx - nx0)}px;--dy:${n(ny - ny0)}px;--d:${n(-(count * 0.9) % 5)}s" cx="${nx0}" cy="${ny0}" r="1.4" fill="${C.fg}" opacity="0"/>`;
      }
    }
  });
  const net = `<path d="${edges}" stroke="${C.line}" stroke-width="0.9" fill="none"/>${signals}${nodes}`;

  // The outlines breathe in turn. A signal eases out of one node and into the next.
  const css = `.chip{${anim('chip', 8, `${EASE.sine} infinite`)}}
@keyframes chip{0%,40%,100%{opacity:.35}18%{opacity:.95}}
.signal{${anim('signal', 5, `${EASE.inOut} infinite`)}}
@keyframes signal{0%{transform:translate(0,0);opacity:0}6%{opacity:.9}34%{opacity:.9}40%,100%{transform:translate(var(--dx),var(--dy));opacity:0}}`;

  return frame({
    width: FULL,
    height: 58,
    head: { icon: icon('telescope', 10, 6, C.purple, 13), text: 'research interests' },
    label: `Research interests: ${INTERESTS.map((item) => item.text).join(', ')}.`,
    css,
    body: `${chips}\n${net}`,
    freeze,
  });
}
