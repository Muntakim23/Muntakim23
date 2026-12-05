// Two cards of numbers: an overview whose figures roll into place beside the
// share of pull requests merged, and the languages as a ring that draws itself.
// Everything lands inside a second, 60 ms apart, top to bottom; each arc of the
// language ring is followed by its swatch.

import { LANGUAGE_TINTS } from './config.mjs';
import { EASE, HALF, anim, frame, n, odometer, text } from './kit.mjs';
import { icon } from './icons.mjs';
import { C } from './palette.mjs';

const H = 110;
const R = HALF - 10;
const row = (i) => 27 + i * 16;
const fmt = (v) => v.toLocaleString('en-US');
const orbit = (cx, cy, r) => `<circle class="a orbit" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.dim}" stroke-width="1" stroke-dasharray="1.5 6" stroke-linecap="round"/>`;
const ORBIT_CSS = `.arc{${anim('draw', 0.5, `${EASE.out} 1 backwards`)}}
.orbit{transform-box:fill-box;transform-origin:center;${anim('spin', 40, 'linear infinite')}}
@keyframes spin{to{transform:rotate(360deg)}}`;

export function drawOverview(s, { freeze } = {}) {
  const rows = [
    ['star-fill', 'stars', s.stars, C.yellow],
    ['git-commit', 'commits/yr', s.commits, C.green],
    ['git-pull-request', 'pull requests', s.pulls, C.purple],
    ['repo', 'repositories', s.repos, C.blue],
    ['people', 'followers', s.followers, C.cyan],
  ];
  const list = rows.map(([name, label, value, tint], i) => `${icon(name, 10, row(i) + 1, tint, 12)}${text(28, row(i), label, { fill: C.muted })}${odometer(214, row(i), fmt(value), { anchor: 'end', delay: 0.1 + i * 0.06 })}`).join('\n');

  // Of the pull requests opened in public, the share that was merged.
  const cx = 316, cy = 64, r = 27;
  const share = s.pulls / Math.max(s.pullsOpened, 1);
  const round = 2 * Math.PI * r;
  const ring = `${orbit(cx, cy, r + 8)}
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.line}" stroke-width="6"/>
<circle class="a draw" style="--len:${n(share * round)};--d:.2s" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${n(share * round)} ${n(round)}" transform="rotate(-90 ${cx} ${cy})"/>
${odometer(cx, cy - 7, `${Math.round(share * 100)}%`, { anchor: 'middle', delay: 0.35 })}
${text(R, 6, 'PRs merged', { anchor: 'end', fill: C.muted })}`;

  return frame({
    width: HALF,
    height: H,
    head: { icon: icon('pulse', 10, 6, C.ink, 13), text: 'overview' },
    label: `Overview: ${fmt(s.stars)} stars, ${fmt(s.commits)} commits in the last year, ${fmt(s.pulls)} of ${fmt(s.pullsOpened)} pull requests merged, ${fmt(s.repos)} public repositories, ${fmt(s.followers)} followers.`,
    css: ORBIT_CSS,
    body: `${list}\n${ring}`,
    freeze,
  });
}

export function drawLanguages(languages, { freeze } = {}) {
  const cx = 66, cy = 65, r = 27;
  const round = 2 * Math.PI * r;
  let turned = 0;
  const arcs = languages.map((lang, i) => {
    const len = Math.max(lang.share * round - 1.6, 0.6);
    const arc = `<circle class="a arc" style="--len:${n(len)};--d:${n(0.15 + i * 0.13)}s" cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C[LANGUAGE_TINTS[i]]}" stroke-width="10" stroke-dasharray="${n(len)} ${n(round)}" transform="rotate(${n(turned * 360 - 90)} ${cx} ${cy})"/>`;
    turned += lang.share;
    return arc;
  }).join('');
  const legend = languages.map((lang, i) => `<rect class="a pop" style="--d:${n(0.22 + i * 0.13)}s" x="130" y="${row(i) + 3}" width="8" height="8" rx="2" fill="${C[LANGUAGE_TINTS[i]]}"/>${text(146, row(i), lang.name)}${text(R, row(i), `${Math.round(lang.share * 100)}%`, { anchor: 'end', fill: C.muted })}`).join('\n');

  return frame({
    width: HALF,
    height: H,
    head: { icon: icon('code', 10, 6, C.blue, 13), text: 'languages' },
    label: `Languages by bytes across public repositories: ${languages.map((lang) => `${lang.name} ${Math.round(lang.share * 100)}%`).join(', ')}.`,
    css: ORBIT_CSS,
    body: `${orbit(cx, cy, r + 10)}
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.line}" stroke-width="10"/>
${arcs}
${icon('code', cx - 7, cy - 7, C.muted, 14)}
${legend}`,
    freeze,
  });
}
