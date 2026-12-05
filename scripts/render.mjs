// Reads GitHub and draws every panel in assets/, once for dark pages
// (name.svg) and once for light ones (name-light.svg). No dependencies; needs
// Node 20 or newer and a GitHub token.
//
//   GH_TOKEN=$(gh auth token) node scripts/render.mjs    write whatever changed
//   node scripts/render.mjs --dry-run                    print what was read, write nothing
//   node scripts/render.mjs --freeze=5 --out=DIR         stills at second 5, for previews
//
// Rules:
//   - Only public facts are read. A private repository is refused.
//   - If any request fails, the script exits non-zero and nothing is written:
//     the last panels stay in place.
//   - A run with nothing new leaves every file byte-for-byte identical, so
//     nothing is committed.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { drawCard } from './card.mjs';
import { drawCity } from './city.mjs';
import { LANGUAGE_TINTS, LISTING, OWNER, PROJECTS } from './config.mjs';
import { drawDeck } from './deck.mjs';
import { drawInterests } from './interests.mjs';
import { setTheme } from './palette.mjs';
import { drawLanguages, drawOverview } from './stats.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
const dryRun = process.argv.includes('--dry-run');
const freeze = arg('freeze') == null ? undefined : Number(arg('freeze'));
const outDir = arg('out') ? resolve(arg('out')) : resolve(root, 'assets');
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) throw new Error('Set GITHUB_TOKEN or GH_TOKEN: the contribution calendar needs the GraphQL API');

async function github(path, init = {}) {
  const res = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'profile-readme-render',
      Authorization: `Bearer ${token}`,
    },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`${init.method || 'GET'} ${path} returned ${res.status}`);
  return res.json();
}

// ---- read. A failure anywhere here throws before anything is written. ------

const user = await github(`/users/${OWNER}`);
const repos = (await github(`/users/${OWNER}/repos?per_page=100&type=owner`)).filter((repo) => !repo.private);
if (repos.length === 100) throw new Error('More than 100 repositories: add paging');
const own = repos.filter((repo) => !repo.fork);

const stars = new Map(repos.map((repo) => [repo.name, repo.stargazers_count]));
for (const { name } of [...PROJECTS, ...LISTING]) if (!stars.has(name)) throw new Error(`${name} is not a public repository of ${OWNER}`);

// Languages by bytes, summed over the repositories that are not forks.
const bytes = new Map();
for (const repo of own) {
  for (const [name, size] of Object.entries(await github(`/repos/${OWNER}/${repo.name}/languages`))) bytes.set(name, (bytes.get(name) ?? 0) + size);
}
const allBytes = [...bytes.values()].reduce((a, b) => a + b, 0);
const ranked = [...bytes].sort((a, b) => b[1] - a[1]);
const shown = ranked.slice(0, LANGUAGE_TINTS.length - 1).map(([name, size]) => ({ name, share: size / allBytes }));
const languages = [...shown, { name: 'other', share: 1 - shown.reduce((sum, lang) => sum + lang.share, 0) }];

const merged = await github(`/search/issues?q=${encodeURIComponent(`author:${OWNER} type:pr is:merged is:public`)}&per_page=1`);
const opened = await github(`/search/issues?q=${encodeURIComponent(`author:${OWNER} type:pr is:public`)}&per_page=1`);

// The calendar as the profile page shows it. The range is pinned to whole UTC
// days; GitHub still assigns each contribution to a day in the asker's timezone.
const to = new Date(new Date().toISOString().slice(0, 10) + 'T23:59:59Z');
const from = new Date(to.getTime() - 364 * 86_400_000);
from.setUTCHours(0, 0, 0, 0);
const query = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){totalCommitContributions contributionCalendar{totalContributions weeks{contributionDays{weekday contributionLevel contributionCount}}}}}}`;
const answer = await github('/graphql', { method: 'POST', body: JSON.stringify({ query, variables: { login: OWNER, from: from.toISOString(), to: to.toISOString() } }) });
if (answer.errors || !answer.data?.user) throw new Error(`GraphQL: ${JSON.stringify(answer.errors || 'no such user')}`);
const collection = answer.data.user.contributionsCollection;
const days = collection.contributionCalendar.weeks.flatMap((week) => week.contributionDays);
const year = {
  total: collection.contributionCalendar.totalContributions,
  weeks: collection.contributionCalendar.weeks.map((week) => week.contributionDays.map((day) => ({ weekday: day.weekday, level: day.contributionLevel, count: day.contributionCount }))),
  days: days.length,
  activeDays: days.filter((day) => day.contributionCount > 0).length,
  best: Math.max(...days.map((day) => day.contributionCount)),
  recent: days.slice(-31).map((day) => day.contributionCount),
};

const overview = {
  stars: own.reduce((sum, repo) => sum + repo.stargazers_count, 0),
  commits: collection.totalCommitContributions,
  pulls: merged.total_count,
  pullsOpened: opened.total_count,
  repos: user.public_repos,
  followers: user.followers,
};

// ---- draw and compare ------------------------------------------------------

// The dark panels keep the plain names; README.md offers the light ones to
// light pages through <picture>.
const panels = {};
for (const [theme, suffix] of [['dark', ''], ['light', '-light']]) {
  setTheme(theme);
  panels[`deck-hey${suffix}.svg`] = drawDeck({ freeze });
  panels[`overview${suffix}.svg`] = drawOverview(overview, { freeze });
  panels[`languages${suffix}.svg`] = drawLanguages(languages, { freeze });
  panels[`city-large${suffix}.svg`] = drawCity(year, { freeze });
  panels[`interests${suffix}.svg`] = drawInterests({ freeze });
  PROJECTS.forEach((project, i) => {
    panels[`card-${project.name}${suffix}.svg`] = drawCard(project, stars.get(project.name), i, { freeze });
  });
}

const read = (path) => {
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return null;
  }
};
const writes = Object.entries(panels).map(([file, svg]) => [resolve(outDir, 'ref-' + file), svg]).filter(([path, svg]) => svg !== read(path));

// ---- write -----------------------------------------------------------------

console.log(`stars ${overview.stars} · commits/yr ${overview.commits} · pull requests ${overview.pulls} · repositories ${overview.repos} · followers ${overview.followers}`);
console.log(`languages: ${languages.map((lang) => `${lang.name} ${Math.round(lang.share * 100)}%`).join(', ')}`);
console.log(`year: ${year.total} contributions, ${year.activeDays}/${year.days} active days, best day ${year.best}`);
const names = writes.map(([path]) => path.replace(root + '/', '')).join(', ');
if (writes.length === 0) console.log('no change');
else if (dryRun) console.log(`dry run: would write ${names}`);
else {
  mkdirSync(outDir, { recursive: true });
  for (const [path, content] of writes) writeFileSync(path, content);
  console.log(`wrote ${names}`);
}
