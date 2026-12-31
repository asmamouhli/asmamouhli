// ============================================================================
//  Asma Mouhli — self-hosted GitHub stats
//  Generates branded French SVG cards into assets/stats/ (no external service
//  at display time). Run manually or from the GitHub Actions workflow.
//  Usage: node scripts/update-stats.mjs
//  Data: GitHub GraphQL when GITHUB_TOKEN is set, public fallback otherwise.
// ============================================================================

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'stats');
const USER = 'asmamouhli';
const TOKEN = process.env.GITHUB_TOKEN || '';
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

const T = {
  eyebrow: 'GITHUB · ACTIVITÉ PUBLIQUE',
  metrics: [['Contributions (12 mois)', 'contrib'], ['Jours actifs', 'active'], ['Plus longue série · jours', 'longest'], ['Dépôts publics', 'repos']],
  perMonth: 'Par mois · 12 derniers mois',
  updated: (d) => `Mis à jour le ${d}`,
  calTitle: 'Calendrier des contributions',
  calSub: '12 derniers mois · contributions publiques',
  months: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'],
  weekdays: ['Lun', 'Mer', 'Ven'],
  less: 'Moins', more: 'Plus',
  langTitle: 'Répartition des langages',
  langSub: 'Dépôts publics · parts calculées par volume de code',
  langEmpty: 'Les langages apparaîtront ici dès la publication de dépôts de code.',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function githubJson(url, opts = {}) {
  const res = await fetch(url, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'asma-profile-stats', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}), ...(opts.headers || {}) },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status} on ${url}`);
  return res.json();
}

async function getContributions() {
  if (TOKEN) {
    try {
      const q = `query($login:String!){ user(login:$login){ contributionsCollection { contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } } } }`;
      const data = await githubJson('https://api.github.com/graphql', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: q, variables: { login: USER } }) });
      const cal = data?.data?.user?.contributionsCollection?.contributionCalendar;
      if (cal) {
        const days = cal.weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))).sort((a, b) => a.date.localeCompare(b.date));
        return { total: cal.totalContributions, days };
      }
    } catch (e) {
      console.warn('GraphQL unavailable, using public fallback:', e.message);
    }
  }
  const res = await fetch(`https://github-contributions-api.jogruber.de/v4/${USER}?y=last`, { headers: { 'User-Agent': 'asma-profile-stats' } });
  if (!res.ok) throw new Error(`Contributions API ${res.status}`);
  const data = await res.json();
  const days = (data.contributions || []).map((d) => ({ date: d.date, count: d.count })).sort((a, b) => a.date.localeCompare(b.date));
  return { total: data.total?.lastYear ?? days.reduce((s, d) => s + d.count, 0), days };
}

async function getProfile() {
  const user = await githubJson(`https://api.github.com/users/${USER}`);
  const repos = await githubJson(`https://api.github.com/users/${USER}/repos?per_page=100&type=owner`).catch(() => []);
  const stars = Array.isArray(repos) ? repos.reduce((s, r) => s + (r.stargazers_count || 0), 0) : 0;
  return { publicRepos: user.public_repos ?? 0, followers: user.followers ?? 0, stars, repos: Array.isArray(repos) ? repos : [] };
}

async function getLanguages(repos) {
  const totals = new Map();
  let bytes = 0;
  for (const r of repos) {
    // Exclut les forks et le dépôt de profil (qui ne contient que ce script, pas du code de projet).
    if (!r || r.fork || r.name.toLowerCase() === USER.toLowerCase()) continue;
    try {
      const langs = await githubJson(`https://api.github.com/repos/${USER}/${r.name}/languages`);
      for (const [name, count] of Object.entries(langs || {})) {
        totals.set(name, (totals.get(name) || 0) + count);
        bytes += count;
      }
    } catch { /* empty repository or API unavailable */ }
  }
  if (!bytes) return [];
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, pct: (count / bytes) * 100 }));
}

function computeStats({ days }, profile) {
  const counts = days.map((d) => d.count);
  const active = counts.filter((c) => c > 0).length;
  let longest = 0, run = 0;
  for (const c of counts) { if (c > 0) { run += 1; longest = Math.max(longest, run); } else run = 0; }
  let current = 0;
  for (let i = counts.length - 1; i >= 0; i--) { if (counts[i] > 0) current += 1; else break; }
  const last = days.slice(-365);
  const byMonth = new Map();
  for (const d of last) {
    const key = d.date.slice(0, 7);
    byMonth.set(key, (byMonth.get(key) || 0) + d.count);
  }
  const months = [...byMonth.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12).map(([k, v]) => ({ key: k, month: Number(k.slice(5, 7)) - 1, total: v }));
  return {
    total: last.reduce((s, d) => s + d.count, 0),
    active,
    longest,
    current,
    repos: profile.publicRepos,
    stars: profile.stars,
    followers: profile.followers,
    months,
    last,
  };
}

const fmtDate = () => new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');

function shell(W, H, label, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0A1120"/><stop offset="0.6" stop-color="#0B1222"/><stop offset="1" stop-color="#121C33"/></linearGradient>
  <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#B58AF5"/><stop offset="0.6" stop-color="#7C9BF0"/><stop offset="1" stop-color="#38BDF8"/></linearGradient>
  <radialGradient id="glow" cx="0.92" cy="0.08" r="0.65"><stop offset="0" stop-color="#38BDF8" stop-opacity="0.12"/><stop offset="1" stop-color="#38BDF8" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="0.04" cy="0.96" r="0.65"><stop offset="0" stop-color="#8B5CF6" stop-opacity="0.18"/><stop offset="1" stop-color="#8B5CF6" stop-opacity="0"/></radialGradient>
</defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="20" fill="url(#bg)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="20" fill="url(#glow)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="20" fill="url(#glow2)"/>
<rect x="26" y="1" width="${W - 52}" height="2.4" fill="url(#edge)" opacity="0.85"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="20" fill="none" stroke="#233150" stroke-width="1.4"/>
${body}
</svg>`;
}

function overviewSvg(s) {
  const W = 1000, H = 212;
  const values = { contrib: s.total, active: s.active, longest: s.longest, repos: s.repos };
  const cols = [42, 208, 374, 540];
  const metrics = T.metrics.map(([label, key], i) => `
    <text x="${cols[i]}" y="126" font-family="${SERIF}" font-weight="700" font-size="50" fill="#F5F2EC">${values[key]}</text>
    <text x="${cols[i]}" y="154" font-family="${SANS}" font-size="12.5" fill="#A7B4CC">${esc(label)}</text>${i > 0 ? `
    <line x1="${cols[i] - 15}" y1="96" x2="${cols[i] - 15}" y2="158" stroke="#1E2A46" stroke-width="1"/>` : ''}`).join('');

  const max = Math.max(1, ...s.months.map((m) => m.total));
  const bx = 716, step = 20, bw = 13, base = 156, maxH = 62;
  const bars = s.months.map((m, i) => {
    const h = m.total > 0 ? Math.max(5, Math.round((m.total / max) * maxH)) : 2;
    const fill = m.total > 0 ? 'url(#bar)' : '#1C2742';
    const label = T.months[m.month]?.slice(0, 1) ?? '';
    const val = m.total > 0 ? `<text x="${bx + i * step + bw / 2}" y="${base - h - 5}" text-anchor="middle" font-family="${SANS}" font-size="9.5" fill="#C9D4E8">${m.total}</text>` : '';
    return `${val}<rect x="${bx + i * step}" y="${base - h}" width="${bw}" height="${h}" rx="2.5" fill="${fill}"/>
    <text x="${bx + i * step + bw / 2}" y="174" text-anchor="middle" font-family="${SANS}" font-size="10" fill="#7E8DA8">${esc(label)}</text>`;
  }).join('');

  const body = `
<defs><linearGradient id="bar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6D4FC4"/><stop offset="1" stop-color="#9C74EE"/></linearGradient></defs>
<text x="42" y="48" font-family="${SANS}" font-size="12" font-weight="600" letter-spacing="2.6" fill="#B58AF5">${esc(T.eyebrow)}</text>
${metrics}
<line x1="700" y1="42" x2="700" y2="170" stroke="#1E2A46" stroke-width="1"/>
<text x="${bx}" y="52" font-family="${SANS}" font-size="11.5" fill="#8B99B5">${esc(T.perMonth)}</text>
${bars}
<line x1="${bx}" y1="${base + 0.5}" x2="${bx + 11 * step + bw}" y2="${base + 0.5}" stroke="#263351" stroke-width="1"/>
<text x="${W - 36}" y="194" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="#66748F">${esc(T.updated(fmtDate()))}</text>`;
  return shell(W, H, `Activité GitHub publique : ${s.total} contributions sur 12 mois, ${s.active} jours actifs, plus longue série ${s.longest} jours, ${s.repos} dépôts publics`, body);
}

function calendarSvg(s) {
  const W = 1000, H = 236;
  const cell = 12, step = 15, gridX = 58, gridY = 86;
  const last = s.last;
  const start = new Date(`${last[0].date}T00:00:00Z`);
  const offset = (start.getUTCDay() + 6) % 7;
  const weeks = Math.ceil((last.length + offset) / 7);
  const level = (c) => (c === 0 ? 0 : c < 2 ? 1 : c < 5 ? 2 : c < 9 ? 3 : 4);
  const fills = ['#141D33', '#2E2557', '#5A3FB0', '#9C74EE', '#7DD3FC'];
  const cells = [];
  const monthLabels = [];
  let lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const idx = w * 7 + d - offset;
      if (idx < 0 || idx >= last.length) continue;
      const day = last[idx];
      const x = gridX + w * step;
      const y = gridY + d * step;
      cells.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fills[level(day.count)]}"><title>${day.date} · ${day.count}</title></rect>`);
      const m = Number(day.date.slice(5, 7)) - 1;
      if (m !== lastMonth) {
        if (w > 0 && Number(day.date.slice(8, 10)) <= 7) monthLabels.push(`<text x="${x}" y="${gridY - 10}" font-family="${SANS}" font-size="9.5" fill="#7E8DA8">${esc(T.months[m])}</text>`);
        lastMonth = m;
      }
    }
  }
  const wd = [0, 2, 4].map((row, i) => `<text x="${gridX - 10}" y="${gridY + row * step + 10}" text-anchor="end" font-family="${SANS}" font-size="9.5" fill="#7E8DA8">${esc(T.weekdays[i])}</text>`).join('');
  const legend = [1, 2, 3, 4].map((l, i) => `<rect x="${846 + i * 12}" y="212" width="10" height="10" rx="2.5" fill="${fills[l]}"/>`).join('');
  const body = `
<text x="36" y="40" font-family="${SANS}" font-size="15" font-weight="600" fill="#E9EDF8">${esc(T.calTitle)}</text>
<text x="36" y="59" font-family="${SANS}" font-size="11" fill="#8B99B5">${esc(T.calSub)}</text>
<text x="${W - 36}" y="46" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="#66748F">${esc(T.updated(fmtDate()))}</text>
${wd}${monthLabels.join('')}
${cells.join('')}
<text x="838" y="221" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="#7E8DA8">${esc(T.less)}</text>
<rect x="846" y="212" width="10" height="10" rx="2.5" fill="${fills[0]}"/>
${legend}
<text x="912" y="221" font-family="${SANS}" font-size="10.5" fill="#7E8DA8">${esc(T.more)}</text>`;
  return shell(W, H, `${T.calTitle} : ${s.total} contributions sur 12 mois`, body);
}

function languagesSvg(langs) {
  const W = 1000, rowH = 30, top = 86;
  const H = top + langs.length * rowH + 34;
  const colors = ['#B58AF5', '#38BDF8', '#8C74F0', '#5EC8F7', '#D2B4FC', '#7DD3FC'];
  const rows = langs.map((l, i) => {
    const y = top + i * rowH;
    const w = Math.max(4, Math.round((l.pct / 100) * 620));
    return `<text x="36" y="${y + 13}" font-family="${SANS}" font-size="13" font-weight="600" fill="#E9EDF8">${esc(l.name)}</text>
    <rect x="180" y="${y + 1}" width="620" height="14" rx="7" fill="#131C30"/>
    <rect x="180" y="${y + 1}" width="${w}" height="14" rx="7" fill="${colors[i % colors.length]}"/>
    <text x="${W - 36}" y="${y + 13}" text-anchor="end" font-family="${SANS}" font-size="12.5" fill="#A7B4CC">${l.pct.toFixed(1).replace('.', ',')} %</text>`;
  }).join('');
  const body = `
<text x="36" y="40" font-family="${SANS}" font-size="15" font-weight="600" fill="#E9EDF8">${esc(T.langTitle)}</text>
<text x="36" y="59" font-family="${SANS}" font-size="11" fill="#8B99B5">${esc(T.langSub)}</text>
<text x="${W - 36}" y="46" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="#66748F">${esc(T.updated(fmtDate()))}</text>
${rows}
<text x="${W - 36}" y="${H - 14}" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="#66748F">${esc(T.updated(fmtDate()))}</text>`;
  return shell(W, H, `${T.langTitle} : ${langs.map((l) => `${l.name} ${l.pct.toFixed(1)} %`).join(', ')}`, body).replace(`<text x="${W - 36}" y="46" text-anchor="end" font-family="${SANS}" font-size="10.5" fill="#66748F">${esc(T.updated(fmtDate()))}</text>`, '');
}

async function main() {
  const contrib = await getContributions();
  const profile = await getProfile();
  const stats = computeStats(contrib, profile);
  const langs = await getLanguages(profile.repos);
  await fs.mkdir(OUT, { recursive: true });
  await fs.writeFile(path.join(OUT, 'overview-fr.svg'), overviewSvg(stats), 'utf8');
  await fs.writeFile(path.join(OUT, 'calendar-fr.svg'), calendarSvg(stats), 'utf8');
  const langFile = path.join(OUT, 'languages-fr.svg');
  if (langs.length) {
    await fs.writeFile(langFile, languagesSvg(langs), 'utf8');
    console.log('Languages card:', langs.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(', '));
  } else {
    await fs.rm(langFile, { force: true });
    console.log('No public language data yet: languages card not generated.');
  }
  // Insère ou retire automatiquement la carte des langages dans le README
  await updateReadmeLanguages(langs);
  console.log(`Stats updated: ${stats.total} contributions (12 mo), ${stats.active} active days, longest streak ${stats.longest}, ${stats.repos} public repos.`);
}

// Met à jour le bloc situé entre <!-- stats:languages:start --> et <!-- stats:languages:end -->.
async function updateReadmeLanguages(langs) {
  const readmeFile = path.join(ROOT, 'README.md');
  let md;
  try { md = await fs.readFile(readmeFile, 'utf8'); } catch { return; }
  const start = '<!-- stats:languages:start -->';
  const end = '<!-- stats:languages:end -->';
  const i = md.indexOf(start);
  const j = md.indexOf(end);
  if (i === -1 || j === -1 || j < i) return;
  const block = langs.length
    ? `\n<p align="center">\n  <img src="assets/stats/languages-fr.svg" width="100%" alt="Répartition des langages dans mes dépôts publics">\n</p>\n`
    : '\n';
  const next = md.slice(0, i + start.length) + block + md.slice(j);
  if (next !== md) {
    await fs.writeFile(readmeFile, next, 'utf8');
    console.log('README.md: languages block updated.');
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
