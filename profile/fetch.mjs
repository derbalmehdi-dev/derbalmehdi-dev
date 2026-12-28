import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN provided. Skipping GitHub API fetch (cards will use sample data).');
  process.exit(0);
}

const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
const username = process.env.GITHUB_USERNAME || config.githubUsername;

if (!username || username === 'YOUR-GITHUB-USERNAME') {
  console.log('Placeholder githubUsername in profile/config.json. Skipping fetch.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests(first: 1) {
      totalCount
    }
    issues(first: 1) {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'profile-cards-generator',
  },
  body: JSON.stringify({ query, variables: { login: username } }),
});

if (!response.ok) {
  const text = await response.text();
  throw new Error(`GitHub GraphQL API error (${response.status}): ${text}`);
}

const json = await response.json();
if (json.errors?.length) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data?.user;
if (!user) {
  throw new Error(`GitHub user "${username}" not found.`);
}

const totalStars = user.repositories.nodes.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);

const langMap = new Map();
for (const repo of user.repositories.nodes) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node.name;
    const prev = langMap.get(name) || { name, color: edge.node.color || '#E1141A', size: 0 };
    prev.size += edge.size;
    langMap.set(name, prev);
  }
}

const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
const totalLangSize = languages.reduce((sum, l) => sum + l.size, 0);

const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
const levelMap = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

const normalizedDays = days.map((d) => ({
  date: d.date,
  count: d.contributionCount,
  level: levelMap[d.contributionLevel] ?? 0,
}));

// Compute current and longest streaks
let longestStreak = { count: 0, start: '', end: '' };
let run = { count: 0, start: '', end: '' };
for (const day of normalizedDays) {
  if (day.count > 0) {
    if (run.count === 0) run.start = day.date;
    run.end = day.date;
    run.count += 1;
    if (run.count > longestStreak.count) {
      longestStreak = { ...run };
    }
  } else {
    run = { count: 0, start: '', end: '' };
  }
}

let currentStreak = { count: 0, start: '', end: '' };
for (let i = normalizedDays.length - 1; i >= 0; i--) {
  const day = normalizedDays[i];
  if (day.count > 0) {
    if (currentStreak.count === 0) currentStreak.end = day.date;
    currentStreak.start = day.date;
    currentStreak.count += 1;
  } else if (i === normalizedDays.length - 1) {
    // Allow today to have 0 contributions without breaking yesterday's streak
    continue;
  } else {
    break;
  }
}

const result = {
  fetchedAt: new Date().toISOString(),
  username: user.login,
  stats: {
    commits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: totalStars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount,
  },
  languages: languages.slice(0, 6).map((l) => ({
    name: l.name,
    color: l.color,
    size: l.size,
    percent: totalLangSize > 0 ? Math.round((l.size / totalLangSize) * 1000) / 10 : 0,
  })),
  contributions: {
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    longestStreak,
    currentStreak,
    weeks: user.contributionsCollection.contributionCalendar.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        count: d.contributionCount,
        level: levelMap[d.contributionLevel] ?? 0,
      }))
    ),
  },
};

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(outPath, JSON.stringify(result, null, 2), 'utf8');
console.log(`Saved GitHub data for ${user.login} to ${path.relative(rootDir, outPath)}`);
