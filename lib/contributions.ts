import { Card } from './activity-graph/GraphCards.js';
import type { ContributionDay } from './activity-graph/types.js';

const QUERY = `
  query ProfileContributions($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          weeks {
            contributionDays { date contributionCount }
          }
        }
      }
    }
  }
`;

interface ContributionsResponse {
  data?: {
    user?: {
      contributionsCollection?: {
        contributionCalendar?: { weeks: { contributionDays: ContributionDay[] }[] };
      };
    } | null;
  };
  errors?: unknown[];
}

const compactDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export async function renderContributions(login: string, token: string, compact = false) {
  const to = new Date();
  const from = new Date(to);
  from.setUTCHours(0, 0, 0, 0);
  from.setUTCDate(from.getUTCDate() - 30);

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'kavionn-github-profile',
    },
    body: JSON.stringify({ query: QUERY, variables: { login, from: from.toISOString(), to: to.toISOString() } }),
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);

  const result: ContributionsResponse = await response.json();
  const weeks = result.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (result.errors?.length || !Array.isArray(weeks) || weeks.length === 0) {
    throw new Error('GitHub returned no contribution calendar');
  }

  const firstDate = from.toISOString().slice(0, 10);
  const lastDate = to.toISOString().slice(0, 10);
  const days = weeks.flatMap((week) => week.contributionDays)
    .filter(({ date }) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= firstDate && date <= lastDate)
    .map(({ date, contributionCount }) => ({
      date: compact ? compactDate.format(new Date(date)) : String(Number(date.slice(-2))),
      contributionCount,
    }));
  if (days.length === 0 || days.some(({ contributionCount }) => !Number.isSafeInteger(contributionCount) || contributionCount < 0)) {
    throw new Error('GitHub returned invalid contribution days');
  }

  const graph = new Card(compact ? 220 : 420, compact ? 360 : 1_200, 0, {
    areaColor: '70a5fd',
    bgColor: '1a1b27',
    borderColor: '0000',
    color: '70a5fd',
    titleColor: '70a5fd',
    lineColor: '70a5fd',
    pointColor: 'a9b1d6',
  }, compact ? 'Daily Contributions' : "Nugraha Pratama's Contribution Graph", true);

  return graph.buildGraph(days, compact);
}
