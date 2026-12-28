import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const dataPath = path.join(__dirname, 'data', 'github.json');
const cardsDir = path.join(__dirname, 'cards');

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));

let ghData = null;
let isSampleData = true;
try {
  const raw = await fs.readFile(dataPath, 'utf8');
  ghData = JSON.parse(raw);
  isSampleData = false;
} catch {
  // No fetched data yet; use sample data with clear label
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function findSimpleIcon(slug) {
  if (!slug) return null;
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  if (simpleIcons[key]) return simpleIcons[key];
  const lower = slug.toLowerCase();
  for (const v of Object.values(simpleIcons)) {
    if (v && typeof v === 'object' && v.slug === lower) return v;
  }
  return null;
}

function buildSampleData() {
  const rand = seededRandom(20260417);
  const weeks = [];
  const today = new Date();
  const start = new Date(today);
  start.setDate(start.getDate() - 52 * 7 + 1);
  let total = 0;
  let longestStreak = { count: 0, start: '', end: '' };
  let run = { count: 0, start: '', end: '' };
  const allDays = [];

  for (let w = 0; w < 52; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + w * 7 + d);
      const dateStr = dt.toISOString().slice(0, 10);
      const inStreak = w >= 22 && w <= 26 && (w < 26 || d < 4);
      let level = 0;
      if (inStreak) {
        level = 2 + Math.floor(rand() * 3);
      } else {
        const r = rand();
        if (r > 0.35) level = 1;
        if (r > 0.58) level = 2;
        if (r > 0.78) level = 3;
        if (r > 0.92) level = 4;
      }
      const count = level === 0 ? 0 : level * 2 + Math.floor(rand() * 4);
      total += count;
      const dayObj = { date: dateStr, count, level };
      col.push(dayObj);
      allDays.push(dayObj);
      if (count > 0) {
        if (run.count === 0) run.start = dateStr;
        run.end = dateStr;
        run.count += 1;
        if (run.count > longestStreak.count) longestStreak = { ...run };
      } else {
        run = { count: 0, start: '', end: '' };
      }
    }
    weeks.push(col);
  }

  let currentStreak = { count: 0, start: '', end: '' };
  for (let i = allDays.length - 1; i >= 0; i--) {
    if (allDays[i].count > 0) {
      if (currentStreak.count === 0) currentStreak.end = allDays[i].date;
      currentStreak.start = allDays[i].date;
      currentStreak.count += 1;
    } else break;
  }

  return {
    username: config.githubUsername,
    stats: {
      commits: 842,
      prs: 64,
      issues: 38,
      stars: 127,
      repos: 24,
      followers: 42,
    },
    languages: [
      { name: 'TypeScript', color: '#3178C6', percent: 38 },
      { name: 'Dart', color: '#0175C2', percent: 26 },
      { name: 'JavaScript', color: '#F7DF1E', percent: 16 },
      { name: 'CSS / Tailwind', color: '#38BDF8', percent: 11 },
      { name: 'SQL', color: '#E38C00', percent: 9 },
    ],
    contributions: {
      total,
      longestStreak,
      currentStreak,
      weeks,
    },
  };
}

const data = ghData || buildSampleData();

// 5x7 Pixel font for header name
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
};

const FONT_STACK = `'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

function baseSvg(width, height, title, mode, extraCss, body) {
  const palette = config.theme[mode];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  <title>${escapeXml(title)}</title>
  <style>
    text { font-family: ${FONT_STACK}; }
    @keyframes popIn {
      0%, 5% { opacity: 0; transform: scale(0.45); }
      14%, 84% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0; transform: scale(0.6); }
    }
    @keyframes fadeCycle {
      0%, 8% { opacity: 0; transform: translateY(6px); }
      18%, 84% { opacity: 1; transform: translateY(0); }
      94%, 100% { opacity: 0; transform: translateY(-4px); }
    }
    .cell { transform-box: fill-box; transform-origin: center; }
    ${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; opacity: 1 !important; transform: none !important; }
    }
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="18" fill="${palette.card}" stroke="${palette.border}" stroke-width="1.5"/>
  ${body}
</svg>`;
}

function sampleBadge(x, y, palette) {
  if (!isSampleData) return '';
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="96" height="22" rx="6" fill="${palette.squares[0]}" stroke="${palette.border}" stroke-width="1"/>
    <text x="48" y="14.5" text-anchor="middle" font-size="10" font-weight="600" fill="${palette.secondary}">Sample data</text>
  </g>`;
}

async function loadAvatarGrid() {
  const avatarPath = path.resolve(rootDir, config.avatar);
  try {
    const size = 40;
    const { data: pixels } = await sharp(avatarPath)
      .resize(size, size, { fit: 'cover', position: 'attention' })
      .grayscale()
      .normalize()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const grid = [];
    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) {
        row.push(pixels[y * size + x]);
      }
      grid.push(row);
    }
    return grid;
  } catch (err) {
    console.warn(`Could not read avatar at ${avatarPath}, using geometric fallback:`, err.message);
    return Array.from({ length: 40 }, (_, y) =>
      Array.from({ length: 40 }, (_, x) => {
        const dx = x - 19.5;
        const dy = y - 18.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        return Math.min(255, Math.max(0, Math.round(dist * 14)));
      })
    );
  }
}

const avatarGrid = await loadAvatarGrid();

function getAvatarShades(mode) {
  const p = config.theme[mode];
  if (mode === 'light') {
    return [p.squares[0], p.squares[0], p.squares[1], p.squares[2], p.squares[3], p.squares[4], p.text];
  }
  return [p.squares[0], p.squares[0], p.squares[1], p.squares[2], p.squares[3], p.squares[4], '#B3D4FF'];
}

function renderHeader(mode) {
  const p = config.theme[mode];
  const shades = getAvatarShades(mode);
  const parts = [];

  // Left: 40x40 portrait grid
  const cell = 7.4;
  const gap = 1.1;
  const ox = 40;
  const oy = 40;
  parts.push(`<g>`);
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const lum = avatarGrid[y][x];
      // Invert brightness in dark mode so highlights read naturally
      const val = mode === 'dark' ? lum : 255 - lum;
      const bucket = val < 28 ? 0 : Math.min(6, Math.floor((val / 255) * 7));
      const fill = shades[bucket];
      const delay = ((x + y) * 0.018).toFixed(2);
      parts.push(
        `<rect class="cell" x="${(ox + x * (cell + gap)).toFixed(1)}" y="${(oy + y * (cell + gap)).toFixed(1)}" width="${cell}" height="${cell}" rx="1.6" fill="${fill}" style="animation: popIn 12s ${delay}s ease-in-out infinite"/>`
      );
    }
  }
  parts.push(`</g>`);

  // Right: 5x7 Pixel font name inside a contribution square field
  const name = (config.displayName || 'DEV').toUpperCase().slice(0, 8);
  const nameCols = name.length * 6 - 1;
  const totalCols = Math.max(36, nameCols + 6);
  const totalRows = 11;
  const startCol = Math.floor((totalCols - nameCols) / 2);
  const startRow = 2;
  const sq = 16;
  const sqGap = 4;
  const fieldX = 430;
  const fieldY = 58;
  const rand = seededRandom(991122);

  parts.push(`<g>`);
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      let isLetter = false;
      const lc = c - startCol;
      const lr = r - startRow;
      if (lr >= 0 && lr < 7 && lc >= 0 && lc < nameCols) {
        const chIdx = Math.floor(lc / 6);
        const colInCh = lc % 6;
        if (colInCh < 5) {
          const glyph = PIXEL_FONT[name[chIdx]] || PIXEL_FONT[' '];
          if (glyph[lr][colInCh] === '1') isLetter = true;
        }
      }
      const bgLevel = rand() > 0.72 ? 1 : 0;
      const x = fieldX + c * (sq + sqGap);
      const y = fieldY + r * (sq + sqGap);
      const delay = (c * 0.035 + r * 0.01).toFixed(2);
      if (isLetter) {
        parts.push(
          `<rect class="cell" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${p.squares[3]}" style="animation: popIn 12s ${delay}s ease-in-out infinite"/>`
        );
      } else {
        parts.push(
          `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${p.squares[bgLevel]}" opacity="0.65"/>`
        );
      }
    }
  }
  parts.push(`</g>`);

  // Role & location
  const roleLines = wrapText(config.role, 58).slice(0, 2);
  parts.push(`<g style="animation: fadeCycle 12s 0.4s ease-in-out infinite">`);
  roleLines.forEach((line, idx) => {
    parts.push(
      `<text x="${fieldX}" y="${312 + idx * 24}" font-size="16" font-weight="500" fill="${p.text}">${escapeXml(line)}</text>`
    );
  });
  parts.push(
    `<text x="${fieldX}" y="${366}" font-size="13" fill="${p.secondary}">@ ${escapeXml(config.location)}  ·  ${escapeXml(config.fullName)}</text>`
  );
  parts.push(`</g>`);

  return baseSvg(1280, 420, `${config.fullName} — GitHub Profile Header`, mode, '', parts.join('\n'));
}

function renderAbout(mode) {
  const p = config.theme[mode];
  const entries = config.about || [];
  const rowH = 52;
  const topY = 92;
  const height = topY + entries.length * rowH + 34;
  const parts = [];

  parts.push(`<text x="40" y="48" font-size="13" font-weight="700" fill="${p.secondary}" letter-spacing="1.5">ABOUT  ·  $ git log --graph --oneline</text>`);
  parts.push(`<line x1="40" y1="64" x2="1240" y2="64" stroke="${p.border}" stroke-width="1"/>`);

  // Vertical branch line
  const lineEnd = topY + (entries.length - 1) * rowH + 14;
  parts.push(
    `<line x1="56" y1="${topY + 14}" x2="56" y2="${lineEnd}" stroke="${p.squares[3]}" stroke-width="2.5" stroke-linecap="round" style="animation: fadeCycle 12s 0.1s ease-in-out infinite"/>`
  );

  entries.forEach((entry, idx) => {
    const y = topY + idx * rowH;
    const hash = shortHash(entry.message + entry.date);
    const delay = (0.15 + idx * 0.14).toFixed(2);
    parts.push(`<g style="animation: fadeCycle 12s ${delay}s ease-in-out infinite">`);
    parts.push(
      `<rect x="49" y="${y + 7}" width="14" height="14" rx="3" fill="${idx === 0 ? p.squares[4] : p.squares[2]}" stroke="${p.card}" stroke-width="2"/>`
    );
    parts.push(`<text x="80" y="${y + 19}" font-size="14" font-weight="700" fill="${p.squares[3]}">${hash}</text>`);
    if (idx === 0) {
      parts.push(`<rect x="150" y="${y + 3}" width="128" height="22" rx="5" fill="${p.squares[0]}" stroke="${p.squares[3]}" stroke-width="1"/>`);
      parts.push(`<text x="214" y="${y + 18}" text-anchor="middle" font-size="11" font-weight="700" fill="${p.squares[3]}">(HEAD -&gt; main)</text>`);
      parts.push(`<text x="294" y="${y + 19}" font-size="15" font-weight="500" fill="${p.text}">${escapeXml(entry.message)}</text>`);
    } else {
      parts.push(`<text x="156" y="${y + 19}" font-size="15" font-weight="400" fill="${p.text}">${escapeXml(entry.message)}</text>`);
    }
    parts.push(`<text x="1240" y="${y + 19}" text-anchor="end" font-size="13" fill="${p.secondary}">${escapeXml(entry.date)}</text>`);
    parts.push(`</g>`);
  });

  return baseSvg(1280, height, 'About — git log', mode, '', parts.join('\n'));
}

function renderStack(mode) {
  const p = config.theme[mode];
  const items = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(items.length / cols);
  const tileW = 136;
  const tileH = 112;
  const gap = 16;
  const ox = 40;
  const oy = 84;
  const height = oy + rows * tileH + (rows - 1) * gap + 36;
  const parts = [];

  parts.push(`<text x="40" y="48" font-size="13" font-weight="700" fill="${p.secondary}" letter-spacing="1.5">STACK  ·  ${items.length} TOOLS</text>`);
  parts.push(`<line x1="40" y1="64" x2="1240" y2="64" stroke="${p.border}" stroke-width="1"/>`);

  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = ox + col * (tileW + gap);
    const y = oy + row * (tileH + gap);
    const delay = (0.08 + idx * 0.06).toFixed(2);
    const si = findSimpleIcon(item.icon);
    const iconColor = mode === 'dark' ? p.text : p.text;

    parts.push(`<g class="cell" style="animation: popIn 12s ${delay}s ease-in-out infinite">`);
    parts.push(`<rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>`);
    if (si) {
      parts.push(`<g transform="translate(${x + tileW / 2 - 18}, ${y + 24}) scale(1.5)">`);
      parts.push(`<path d="${si.path}" fill="${iconColor}"/>`);
      parts.push(`</g>`);
    } else {
      parts.push(`<rect x="${x + tileW / 2 - 16}" y="${y + 26}" width="32" height="32" rx="6" fill="none" stroke="${p.squares[3]}" stroke-width="2"/>`);
      parts.push(`<text x="${x + tileW / 2}" y="${y + 47}" text-anchor="middle" font-size="13" font-weight="700" fill="${p.squares[3]}">${escapeXml(item.name.slice(0, 2).toUpperCase())}</text>`);
    }
    parts.push(`<text x="${x + tileW / 2}" y="${y + 88}" text-anchor="middle" font-size="12" font-weight="600" fill="${p.text}">${escapeXml(item.name)}</text>`);
    parts.push(`</g>`);
  });

  return baseSvg(1280, height, 'Tech Stack', mode, '', parts.join('\n'));
}

function renderStats(mode) {
  const p = config.theme[mode];
  const width = 630;
  const height = 340;
  const s = data.stats;
  const metrics = [
    { label: 'COMMITS', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'ISSUES', value: s.issues },
    { label: 'STARS', value: s.stars },
    { label: 'REPOS', value: s.repos },
  ];
  const parts = [];

  parts.push(`<text x="32" y="44" font-size="13" font-weight="700" fill="${p.secondary}" letter-spacing="1.5">STATS</text>`);
  parts.push(sampleBadge(width - 128, 26, p));
  parts.push(`<line x1="32" y1="60" x2="${width - 32}" y2="60" stroke="${p.border}" stroke-width="1"/>`);

  const maxLog = Math.max(...metrics.map((m) => Math.log10(m.value + 1)), 1);
  const maxBlocks = 10;
  const blockW = 72;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 282;
  const startX = 52;
  const colStep = 112;

  metrics.forEach((m, mi) => {
    const x = startX + mi * colStep;
    const blocks = Math.max(1, Math.round((Math.log10(m.value + 1) / maxLog) * maxBlocks));
    for (let b = 0; b < blocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, Math.max(1, Math.ceil(((b + 1) / maxBlocks) * 4)));
      const delay = (0.1 + mi * 0.1 + b * 0.04).toFixed(2);
      parts.push(
        `<rect class="cell" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3" fill="${p.squares[shadeIdx]}" style="animation: popIn 12s ${delay}s ease-in-out infinite"/>`
      );
    }
    const labelY = baseY - blocks * (blockH + blockGap) - 10;
    parts.push(
      `<text x="${x + blockW / 2}" y="${labelY}" text-anchor="middle" font-size="18" font-weight="700" fill="${p.text}" style="animation: fadeCycle 12s ${(0.25 + mi * 0.1).toFixed(2)}s ease-in-out infinite">${m.value}</text>`
    );
    parts.push(
      `<text x="${x + blockW / 2}" y="${baseY + 22}" text-anchor="middle" font-size="11" font-weight="600" fill="${p.secondary}">${m.label}</text>`
    );
  });

  return baseSvg(width, height, 'GitHub Stats', mode, '', parts.join('\n'));
}

function renderLanguages(mode) {
  const p = config.theme[mode];
  const width = 630;
  const height = 340;
  const langs = data.languages.slice(0, 5);
  const parts = [];

  parts.push(`<text x="32" y="44" font-size="13" font-weight="700" fill="${p.secondary}" letter-spacing="1.5">LANGUAGES  ·  1 SQ = 1%</text>`);
  parts.push(sampleBadge(width - 128, 26, p));
  parts.push(`<line x1="32" y1="60" x2="${width - 32}" y2="60" stroke="${p.border}" stroke-width="1"/>`);

  // Build 100 cells allocated by percentage
  const cells = [];
  langs.forEach((l) => {
    const count = Math.round(l.percent);
    for (let i = 0; i < count && cells.length < 100; i++) {
      cells.push(l);
    }
  });
  while (cells.length < 100) cells.push(langs[langs.length - 1] || { name: 'Other', color: p.squares[2] });

  const sq = 18;
  const gap = 4;
  const gx = 32;
  const gy = 86;
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const delay = (0.06 + (r + c) * 0.035).toFixed(2);
    parts.push(
      `<rect class="cell" x="${gx + c * (sq + gap)}" y="${gy + r * (sq + gap)}" width="${sq}" height="${sq}" rx="3.5" fill="${cells[i].color}" style="animation: popIn 12s ${delay}s ease-in-out infinite"/>`
    );
  }

  // Legend
  const lx = 290;
  langs.forEach((l, idx) => {
    const y = 104 + idx * 40;
    parts.push(`<g style="animation: fadeCycle 12s ${(0.2 + idx * 0.08).toFixed(2)}s ease-in-out infinite">`);
    parts.push(`<rect x="${lx}" y="${y}" width="16" height="16" rx="4" fill="${l.color}"/>`);
    parts.push(`<text x="${lx + 26}" y="${y + 13}" font-size="14" font-weight="600" fill="${p.text}">${escapeXml(l.name)}</text>`);
    parts.push(`<text x="${width - 32}" y="${y + 13}" text-anchor="end" font-size="14" font-weight="700" fill="${p.secondary}">${Math.round(l.percent)}%</text>`);
    parts.push(`</g>`);
  });

  return baseSvg(width, height, 'Top Languages', mode, '', parts.join('\n'));
}

function renderStreak(mode) {
  const p = config.theme[mode];
  const width = 1280;
  const height = 250;
  const parts = [];
  const contrib = data.contributions;

  parts.push(`<text x="40" y="44" font-size="13" font-weight="700" fill="${p.secondary}" letter-spacing="1.5">STREAK  ·  LAST 12 MONTHS</text>`);
  parts.push(sampleBadge(width - 136, 26, p));
  parts.push(`<line x1="40" y1="60" x2="${width - 40}" y2="60" stroke="${p.border}" stroke-width="1"/>`);

  const weeks = contrib.weeks.slice(-52);
  const sq = 13;
  const gap = 3.5;
  const gx = 40;
  const gy = 86;
  const lsStart = contrib.longestStreak.start;
  const lsEnd = contrib.longestStreak.end;

  weeks.forEach((week, wi) => {
    week.forEach((day, di) => {
      const inLongest = lsStart && lsEnd && day.date >= lsStart && day.date <= lsEnd;
      const fill = inLongest ? p.squares[4] : p.squares[day.level] || p.squares[0];
      const delay = inLongest ? (0.4 + wi * 0.04 + di * 0.015).toFixed(2) : (0.04 + wi * 0.01).toFixed(2);
      parts.push(
        `<rect class="cell" x="${(gx + wi * (sq + gap)).toFixed(1)}" y="${(gy + di * (sq + gap)).toFixed(1)}" width="${sq}" height="${sq}" rx="2.5" fill="${fill}" style="animation: popIn 12s ${delay}s ease-in-out infinite"/>`
      );
    });
  });

  // Right metrics sidebar
  const sx = 946;
  const fmtDays = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const items = [
    { label: 'TOTAL CONTRIBUTIONS', value: `${contrib.total}`, sub: 'past 12 months' },
    { label: 'LONGEST STREAK', value: fmtDays(contrib.longestStreak.count), sub: lsStart ? `${lsStart} → ${lsEnd}` : '—' },
    { label: 'CURRENT STREAK', value: fmtDays(contrib.currentStreak.count), sub: contrib.currentStreak.start ? `${contrib.currentStreak.start} → ${contrib.currentStreak.end}` : '—' },
  ];

  items.forEach((item, idx) => {
    const y = 96 + idx * 48;
    parts.push(`<g style="animation: fadeCycle 12s ${(0.25 + idx * 0.1).toFixed(2)}s ease-in-out infinite">`);
    parts.push(`<text x="${sx}" y="${y}" font-size="10" font-weight="700" fill="${p.secondary}" letter-spacing="1">${item.label}</text>`);
    parts.push(`<text x="${sx}" y="${y + 20}" font-size="18" font-weight="700" fill="${idx === 1 ? p.squares[3] : p.text}">${escapeXml(item.value)}</text>`);
    parts.push(`<text x="${width - 40}" y="${y + 19}" text-anchor="end" font-size="11" fill="${p.secondary}">${escapeXml(item.sub)}</text>`);
    parts.push(`</g>`);
  });

  return baseSvg(width, height, 'Contribution Streak', mode, '', parts.join('\n'));
}

function renderProjectsHeading(mode) {
  const p = config.theme[mode];
  const parts = [
    `<text x="40" y="42" font-size="13" font-weight="700" fill="${p.secondary}" letter-spacing="1.5">SELECTED PROJECTS  ·  CLICK ANY CARD TO OPEN</text>`,
  ];
  for (let i = 0; i < 6; i++) {
    parts.push(
      `<rect class="cell" x="${1140 + i * 18}" y="30" width="12" height="12" rx="2.5" fill="${p.squares[i % 5]}" style="animation: popIn 12s ${(i * 0.08).toFixed(2)}s ease-in-out infinite"/>`
    );
  }
  return baseSvg(1280, 68, 'Selected Projects', mode, '', parts.join('\n'));
}

function renderProjectCard(project, mode) {
  const p = config.theme[mode];
  const width = 630;
  const height = 210;
  const parts = [];
  const descLines = wrapText(project.description, 52).slice(0, 3);

  parts.push(`<rect x="32" y="28" width="14" height="14" rx="3" fill="${p.squares[3]}" class="cell" style="animation: popIn 12s 0.1s ease-in-out infinite"/>`);
  parts.push(`<text x="56" y="41" font-size="19" font-weight="700" fill="${p.text}">${escapeXml(project.name)}</text>`);
  parts.push(`<text x="${width - 32}" y="40" text-anchor="end" font-size="13" fill="${p.squares[3]}">↗</text>`);

  descLines.forEach((line, idx) => {
    parts.push(`<text x="32" y="${78 + idx * 22}" font-size="14" fill="${p.secondary}">${escapeXml(line)}</text>`);
  });

  // Language dot
  parts.push(`<circle cx="39" cy="172" r="6" fill="${project.languageColor || p.squares[3]}"/>`);
  parts.push(`<text x="53" y="176" font-size="12" font-weight="600" fill="${p.text}">${escapeXml(project.language)}</text>`);

  // Tags
  let tx = width - 32;
  const tags = [...(project.tags || [])].slice(0, 3).reverse();
  tags.forEach((tag) => {
    const tw = tag.length * 7.6 + 20;
    tx -= tw;
    parts.push(`<rect x="${tx}" y="158" width="${tw}" height="24" rx="6" fill="${p.squares[0]}" stroke="${p.border}" stroke-width="1"/>`);
    parts.push(`<text x="${tx + tw / 2}" y="174" text-anchor="middle" font-size="11" font-weight="600" fill="${p.secondary}">${escapeXml(tag)}</text>`);
    tx -= 8;
  });

  return baseSvg(width, height, `Project: ${project.name}`, mode, '', parts.join('\n'));
}

function renderLinkButton(link, mode) {
  const p = config.theme[mode];
  const width = 300;
  const height = 74;
  const si = findSimpleIcon(link.icon);
  const parts = [];

  if (si) {
    parts.push(`<g transform="translate(22, 23) scale(1.15)"><path d="${si.path}" fill="${p.squares[3]}"/></g>`);
  } else {
    parts.push(`<rect x="22" y="23" width="28" height="28" rx="6" fill="${p.squares[3]}"/>`);
  }
  parts.push(`<text x="64" y="34" font-size="14" font-weight="700" fill="${p.text}">${escapeXml(link.label)}</text>`);
  parts.push(`<text x="64" y="52" font-size="11" fill="${p.secondary}">${escapeXml(link.handle)}</text>`);
  parts.push(`<text x="${width - 20}" y="42" text-anchor="end" font-size="14" fill="${p.squares[3]}">↗</text>`);

  return baseSvg(width, height, `${link.label} link`, mode, '', parts.join('\n'));
}

function renderFooter(mode) {
  const p = config.theme[mode];
  const width = 1280;
  const height = 96;
  const parts = [];

  parts.push(`<text x="40" y="54" font-size="15" font-weight="700" fill="${p.text}">$ git push origin main</text>`);

  const barX = 278;
  const barY = 39;
  const count = 34;
  for (let i = 0; i < count; i++) {
    const shadeIdx = Math.min(4, 1 + Math.floor((i / count) * 4));
    const delay = (0.1 + i * 0.04).toFixed(2);
    parts.push(
      `<rect class="cell" x="${barX + i * 18}" y="${barY}" width="13" height="18" rx="3" fill="${p.squares[shadeIdx]}" style="animation: popIn 12s ${delay}s ease-in-out infinite"/>`
    );
  }

  parts.push(
    `<text x="${width - 40}" y="54" text-anchor="end" font-size="14" font-weight="700" fill="${p.squares[3]}" style="animation: fadeCycle 12s 1.1s ease-in-out infinite">Everything up-to-date</text>`
  );

  return baseSvg(width, height, 'git push origin main — Everything up-to-date', mode, '', parts.join('\n'));
}

function pictureTag(name, alt, width) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />
  <img alt="${escapeXml(alt)}" src="profile/cards/${name}-dark.svg" width="${width}" />
</picture>`;
}

await fs.mkdir(cardsDir, { recursive: true });

const cardBuilders = [
  ['header', () => renderHeader('light'), () => renderHeader('dark')],
  ['about', () => renderAbout('light'), () => renderAbout('dark')],
  ['stack', () => renderStack('light'), () => renderStack('dark')],
  ['stats', () => renderStats('light'), () => renderStats('dark')],
  ['languages', () => renderLanguages('light'), () => renderLanguages('dark')],
  ['streak', () => renderStreak('light'), () => renderStreak('dark')],
  ['projects-heading', () => renderProjectsHeading('light'), () => renderProjectsHeading('dark')],
  ...(config.projects || []).slice(0, 4).map((proj, i) => [
    `project-${i + 1}`,
    () => renderProjectCard(proj, 'light'),
    () => renderProjectCard(proj, 'dark'),
  ]),
  ...(config.links || []).slice(0, 4).map((link, i) => [
    `link-${i + 1}`,
    () => renderLinkButton(link, 'light'),
    () => renderLinkButton(link, 'dark'),
  ]),
  ['footer', () => renderFooter('light'), () => renderFooter('dark')],
];

let renderedCount = 0;
for (const [name, lightFn, darkFn] of cardBuilders) {
  const lightSvg = lightFn();
  const darkSvg = darkFn();
  if (!lightSvg.startsWith('<svg') || !lightSvg.endsWith('</svg>')) {
    throw new Error(`Invalid light SVG generated for ${name}`);
  }
  if (!darkSvg.startsWith('<svg') || !darkSvg.endsWith('</svg>')) {
    throw new Error(`Invalid dark SVG generated for ${name}`);
  }
  await fs.writeFile(path.join(cardsDir, `${name}-light.svg`), lightSvg, 'utf8');
  await fs.writeFile(path.join(cardsDir, `${name}-dark.svg`), darkSvg, 'utf8');
  renderedCount += 2;
}

// Generate README.md
const projects = (config.projects || []).slice(0, 4);
const links = (config.links || []).slice(0, 4);

const readme = `<div align="center">

${pictureTag('header', `${config.fullName} — GitHub Profile Header`, '100%')}

${pictureTag('about', 'About — git log', '100%')}

${pictureTag('stack', 'Tech Stack', '100%')}

<p align="center">
  ${pictureTag('stats', 'GitHub Stats', '49%')}
  ${pictureTag('languages', 'Top Languages', '49%')}
</p>

${pictureTag('streak', 'Contribution Streak', '100%')}

${pictureTag('projects-heading', 'Selected Projects', '100%')}

<p align="center">
  <a href="${projects[0]?.url || '#'}">${pictureTag('project-1', projects[0]?.name || 'Project 1', '49%')}</a>
  <a href="${projects[1]?.url || '#'}">${pictureTag('project-2', projects[1]?.name || 'Project 2', '49%')}</a>
</p>

<p align="center">
  <a href="${projects[2]?.url || '#'}">${pictureTag('project-3', projects[2]?.name || 'Project 3', '49%')}</a>
  <a href="${projects[3]?.url || '#'}">${pictureTag('project-4', projects[3]?.name || 'Project 4', '49%')}</a>
</p>

<p align="center">
  <a href="${links[0]?.url || '#'}">${pictureTag('link-1', links[0]?.label || 'Link 1', '23%')}</a>
  <a href="${links[1]?.url || '#'}">${pictureTag('link-2', links[1]?.label || 'Link 2', '23%')}</a>
  <a href="${links[2]?.url || '#'}">${pictureTag('link-3', links[2]?.label || 'Link 3', '23%')}</a>
  <a href="${links[3]?.url || '#'}">${pictureTag('link-4', links[3]?.label || 'Link 4', '23%')}</a>
</p>

${pictureTag('footer', 'git push origin main — Everything up-to-date', '100%')}

</div>
`;

await fs.writeFile(path.join(rootDir, 'README.md'), readme, 'utf8');
console.log(`Rendered ${renderedCount} SVG cards (${isSampleData ? 'sample data' : 'live GitHub data'}) and updated README.md.`);
