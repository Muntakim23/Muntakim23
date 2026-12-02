import json, datetime, html
from pathlib import Path

root = Path(__file__).resolve().parent.parent
data = json.loads((root / 'data/contributions.json').read_text(encoding='utf-8'))
days = data['days']
if not days:
    raise ValueError('Contribution data is empty')
colors = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353']
start = datetime.date.fromisoformat(days[0]['date'])
start -= datetime.timedelta(days=(start.weekday() + 1) % 7)
parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="860" height="174" viewBox="0 0 860 174" role="img" aria-label="GitHub contribution calendar for Muntakim23">', '<rect width="860" height="174" rx="12" fill="#0d1117"/>', '<text x="24" y="30" fill="#e6edf3" font-family="monospace" font-size="15">Muntakim23 / contribution activity</text>']
for day in days:
    date = datetime.date.fromisoformat(day['date'])
    offset = (date - start).days
    week, weekday = divmod(offset, 7)
    count = day['count']
    level = 0 if count == 0 else 1 if count <= 2 else 2 if count <= 5 else 3 if count <= 9 else 4
    x, y = 24 + week * 15, 45 + weekday * 15
    parts.append(f'<rect x="{x}" y="{y}" width="11" height="11" rx="2" fill="{colors[level]}"><title>{html.escape(day["date"])}: {count} contributions</title><animate attributeName="opacity" from="0" to="1" dur="0.25s" begin="{week * 0.025 + weekday * 0.035:.3f}s" fill="freeze"/></rect>')
parts.append(f'<text x="24" y="164" fill="#8b949e" font-family="monospace" font-size="12">{data["total_contributions"]:,} contributions in the displayed period</text></svg>')
(root / 'contrib-heatmap.svg').write_text('\n'.join(parts), encoding='utf-8')
print('Rendered', len(days), 'days')
