"""Render the GitHub profile panels from Muntakim23's public GitHub data."""

import json
import math
import re
from collections import Counter
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from xml.etree import ElementTree

USER = "Muntakim23"
ROOT = Path(__file__).resolve().parents[1]
API = "https://api.github.com"
PROFILE = f"https://github.com/{USER}"


def fetch(url, as_json=True):
    request = Request(url, headers={"User-Agent": f"{USER}-profile-renderer"})
    with urlopen(request, timeout=30) as response:
        body = response.read().decode()
    return json.loads(body) if as_json else body


def search(kind, query):
    return fetch(f"{API}/search/{kind}?{urlencode({'q': query})}")["total_count"]


def contribution_days():
    page = fetch(f"https://github.com/users/{USER}/contributions", as_json=False)
    days = {}
    cells = re.findall(r'<td\b[^>]*data-date="([^"]+)"[^>]*id="(contribution-day-component-[^"]+)"', page)
    labels = dict(re.findall(r'<tool-tip\b[^>]*for="(contribution-day-component-[^"]+)"[^>]*>([^<]+)', page))
    for day, cell in cells:
        count = re.match(r"(No|[\d,]+) contributions?\b", labels[cell].strip())
        if not count:
            raise ValueError(f"Missing contribution count for {day}")
        value = count[1]
        days[date.fromisoformat(day)] = 0 if value == "No" else int(value.replace(",", ""))
    if not 365 <= len(days) <= 371:
        raise ValueError(f"Expected one year of contributions, got {len(days)} days")
    start, end = min(days), max(days)
    assert (end - start).days + 1 == len(days)
    return days, start, end


def rect(x, y, w, h, color, radius=0, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{color}" {extra}/>'


def label(x, y, content, color, size=13, extra=""):
    return f'<text x="{x}" y="{y}" fill="{color}" font-size="{size}" {extra}>{escape(str(content))}</text>'


def polygon(points, color):
    coordinates = " ".join(f"{x:.1f},{y:.1f}" for x, y in points)
    return f'<polygon points="{coordinates}" fill="{color}"/>'


def city_walk(bg, orange, blue, cyan, purple):
    sprites = (
        (cyan, ("01100110", "11111111", "11011011", "01111110"), 2),
        (blue, ("00111100", "01111110", "11111111", "11011011", "01111110"), 2),
        (purple, ("01000010", "01111110", "11111111", "10111101", "11111111"), 2),
        (orange, ("011111111110", "011111111110", "010111110110",
                  "111111111111", "111110011111", "011111111110"), 3),
    )
    art = '''<style>
@media(prefers-reduced-motion:no-preference){
  .city-walk{animation:city-march 18s linear infinite alternate}
  .city-step{animation:city-hop .5s ease-in-out infinite alternate;animation-delay:var(--delay)}
  .city-feet{animation:city-stride .5s steps(2,end) infinite alternate;animation-delay:var(--delay)}
}
@keyframes city-march{to{transform:translateX(485px)}}
@keyframes city-hop{to{transform:translateY(-3px)}}
@keyframes city-stride{to{transform:translateX(2px)}}
</style><g class="city-walk" aria-hidden="true" shape-rendering="crispEdges">'''
    for index, (color, rows, pixel) in enumerate(sprites):
        x = (110, 135, 160, 188)[index]
        height = len(rows) * pixel
        y = 215 - height
        art += f'<g transform="translate({x} {y})"><g class="city-step" style="--delay:-{index * 120}ms">'
        for row, pixels in enumerate(rows):
            for column, value in enumerate(pixels):
                if value == "1":
                    art += rect(column * pixel, row * pixel, pixel, pixel, color)
        art += '<g class="city-feet">'
        for column in ((1, 3, 8, 10) if index == 3 else (2, 5)):
            art += rect(column * pixel, height, pixel, 3, color)
        art += "</g>"
        if index == 3:
            art += rect(6, 6, 3, 3, bg) + rect(24, 6, 3, 3, bg)
        art += "</g></g>"
    return art + "</g>"


def render(p, repos, languages, stats, days, start, end):
    bg, border, ink, muted, orange, blue, cyan, green, purple = p
    assets = {}

    def panel(name, w, h, title, content):
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-labelledby="title">
<title id="title">{escape(title)}</title>
<style>
@media(prefers-reduced-motion:no-preference){{
  .enter{{animation:enter .55s ease-out backwards;animation-delay:var(--delay,0s)}}
  .cursor{{animation:blink 1.1s step-end infinite}}
  .rover{{animation:drive 18s linear infinite alternate}}
}}
@keyframes enter{{from{{opacity:0;transform:translateY(4px)}}}}
@keyframes blink{{50%{{opacity:0}}}}
@keyframes drive{{to{{transform:translate(572px,0)}}}}
</style>
{rect(.5, .5, w-1, h-1, bg, 6, f'stroke="{border}"')}
<g font-family="ui-monospace, SFMono-Regular, Consolas, monospace">{content}</g>
</svg>
'''
        ElementTree.fromstring(svg)
        assets[name] = svg

    terminal = "".join(f'<circle cx="{16 + i*13}" cy="17" r="3.5" fill="{color}"/>' for i, color in enumerate((orange, purple, green)))
    terminal += label(397, 21, f"{USER} / github", muted, 12, 'text-anchor="middle"')
    terminal += f'<path d="M1 33h792" stroke="{border}"/>'
    terminal += label(18, 57, "$ whoami", green, 14)
    terminal += label(18, 81, "MUNTAKiM", orange, 23, 'font-weight="700" class="enter"')
    terminal += label(18, 101, "To all developers taking refuge among the repositories: we are here. We are waiting.", ink, 13, 'class="enter"')
    terminal += label(18, 122, "$ ls work/", green, 14, 'class="enter" style="--delay:.22s"')
    terminal += label(18, 143, " / ".join(repo["name"] for repo in repos), cyan, 14, 'class="enter" style="--delay:.42s"')
    terminal += rect(18, 149, 8, 12, orange, extra='class="cursor"')
    terminal += label(772, 151, "PUBLIC GITHUB", muted, 11, 'text-anchor="end"')
    panel("terminal", 794, 170, f"{USER} terminal. To all developers taking refuge among the repositories: we are here. We are waiting. Public repositories: " + ", ".join(repo["name"] for repo in repos), terminal)

    descriptions = {"timefold": "Local-first notebook and calendar", USER: "Animated GitHub profile"}
    for repo in repos:
        name = repo["name"]
        description = descriptions.get(name, repo.get("language") or "Public repository")
        card = f'<path d="M14 14h12v18H14zm3 5h6m-6 4h6m-6 4h4" fill="none" stroke="{purple}" stroke-width="1.4"/>'
        card += label(36, 20, name, ink, 14, 'font-weight="700"')
        card += label(36, 37, description, muted, 12)
        card += label(378, 22, repo["language"] or "", blue, 12, 'text-anchor="end"')
        card += label(378, 37, f'★ {repo["stargazers_count"]}', orange, 11, 'text-anchor="end"')
        panel(f"card-{name}", 394, 48, f"{name}: {description}", card)

    stars, commits, prs, merged, repo_count, followers = stats
    metrics = [(stars, "Stars", blue), (commits, "Commits", cyan), (prs, "PRs", green),
               (repo_count, "Repos", purple), (followers, "Followers", orange)]
    overview = label(15, 21, "overview", ink, 14, 'font-weight="700"')
    for index, (value, caption, color) in enumerate(metrics):
        x = 44 + index * 76
        overview += label(x, 52, f"{value:,}", color, 22, 'text-anchor="middle" class="enter"')
        overview += label(x, 68, caption, muted, 11, 'text-anchor="middle"')
    fraction = merged / prs if prs else 0
    overview += rect(15, 81, 364, 4, border, 2) + rect(15, 81, round(364 * fraction, 2), 4, orange, 2)
    overview += label(15, 101, f"{merged:,} / {prs:,} public PRs merged  ·  commits in the last year", muted, 10)
    panel("overview", 394, 110, f"{stars} stars, {commits} public commits in the last year, {merged} of {prs} public pull requests merged, {repo_count} public repositories and {followers} followers.", overview)

    language_panel = label(15, 21, "languages", ink, 14, 'font-weight="700"')
    total_bytes = sum(languages.values())
    leading = languages.most_common(4)
    if len(languages) > len(leading):
        leading.append(("Other", total_bytes - sum(count for _, count in leading)))
    position = 15
    language_summary = []
    for index, ((name, count), color) in enumerate(zip(leading, (blue, orange, green, purple, cyan))):
        fraction = count / total_bytes
        width = 364 * fraction
        language_panel += rect(round(position, 2), 33, round(width, 2), 7, color)
        position += width
        x, y = 15 + (index % 2) * 184, 61 + (index // 2) * 17
        language_panel += f'<circle cx="{x+4}" cy="{y-4}" r="3.5" fill="{color}"/>'
        language_panel += label(x + 14, y, f"{name}  {fraction:.1%}", ink, 11)
        language_summary.append(f"{name} {fraction:.1%}")
    panel("languages", 394, 110, "Public repository languages by bytes: " + ", ".join(language_summary), language_panel)

    total = sum(days.values())
    active = sum(count > 0 for count in days.values())
    peak = max(days.values())
    city = label(16, 24, "contribution city", ink, 15, 'font-weight="700"')
    city += label(16, 43, f"{start:%b %Y} — {end:%b %Y}  /  one block per day", muted, 12)
    city += label(774, 38, f"{total:,}", orange, 30, 'text-anchor="end" font-weight="700" class="enter"')
    city += label(774, 56, "contributions", muted, 11, 'text-anchor="end"')
    city += label(774, 73, f"{active} active days  /  best day {peak}", muted, 11, 'text-anchor="end"')
    city += polygon([(125, 105), (762, 148), (710, 204), (73, 161)], border)
    for day, count in sorted(days.items(), key=lambda item: ((item[0] - start).days % 7, item[0])):
        week, weekday = divmod((day - start).days, 7)
        x = 127 + week * 11.9 - weekday * 7.2
        y = 107 + week * .8 + weekday * 8.4
        height = 3 + 15 * math.log2(count + 1)
        tile = [(x, y - height), (x+10, y+1-height), (x+4, y+7-height), (x-6, y+6-height)]
        a, b, c, d = tile
        city += polygon([d, c, (c[0], c[1]+height), (d[0], d[1]+height)], orange if count else bg)
        city += polygon([b, c, (c[0], c[1]+height), (b[0], b[1]+height)], muted if count else bg)
        city += polygon(tile, cyan if count else muted).replace("/>", f' opacity="{1 if count else .29}"/>')
    city += f'<path d="M106 219H718" stroke="{border}" stroke-width="2" stroke-dasharray="8 6"/>'
    city += city_walk(bg, orange, blue, cyan, purple)
    panel("city-walk", 794, 240, f"{total} public contributions across {len(days)} days. {active} active days, peak {peak}. A Claude-style pixel mascot leads three companions in front of the calendar.", city)

    topics = ["Local-first apps", "Mobile development", "Data visualization"]
    interests = label(16, 22, "project interests", ink, 14, 'font-weight="700"')
    for i, (topic, color) in enumerate(zip(topics, (cyan, purple, orange))):
        x = 16 + i * 185
        interests += label(x, 44, f"• {topic}", color, 13)
    panel("interests", 794, 58, "Project interests: " + ", ".join(topics), interests)
    return assets


def main():
    account = fetch(f"{API}/users/{USER}")
    repos = fetch(f"{API}/users/{USER}/repos?per_page=100&sort=pushed")
    assert len(repos) == account["public_repos"] and all(not repo["private"] for repo in repos)
    languages = Counter()
    for repo in repos:
        languages.update(fetch(repo["languages_url"]))
    days, start, end = contribution_days()
    stats = (sum(repo["stargazers_count"] for repo in repos),
             search("commits", f"author:{USER} author-date:{start}..{end}"),
             search("issues", f"author:{USER} is:pr"),
             search("issues", f"author:{USER} is:pr is:merged"),
             account["public_repos"], account["followers"])
    assert stats[3] <= stats[2]
    palettes = {
        "": ("#1a1b26", "#34394e", "#c0caf5", "#9aa4c9", "#f09473", "#91b4ff", "#7dcfff", "#a9d87b", "#c6a5fc"),
        "-light": ("#f1f2f7", "#cbd0e2", "#343b58", "#60698a", "#a44528", "#245db0", "#006783", "#456729", "#6943a6"),
    }
    output = ROOT / "assets"
    output.mkdir(exist_ok=True)
    for suffix, palette in palettes.items():
        for name, svg in render(palette, repos, languages, stats, days, start, end).items():
            (output / f"{name}{suffix}.svg").write_text(svg, encoding="utf-8", newline="\n")
    print(f"Rendered {len(palettes) * (5 + len(repos))} SVGs; {len(days)} days, {sum(days.values())} contributions; stats {stats}; languages {languages.most_common()}")


if __name__ == "__main__":
    main()
