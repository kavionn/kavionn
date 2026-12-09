import type { CardTheme } from './image-response.js';

export interface StreakDay {
  date: string;
  contributionCount: number;
}

export interface StreakSpan {
  length: number;
  start: string | null;
  end: string | null;
}

export interface StreakStats {
  totalContributions: number;
  firstContribution: string | null;
  currentStreak: StreakSpan;
  longestStreak: StreakSpan;
  referenceYear: number;
}

interface YearsResponse {
  data?: {
    user?: {
      createdAt?: string;
      contributionsCollection?: {
        contributionYears?: number[];
      };
    } | null;
  };
  errors?: unknown[];
}

interface CalendarCollection {
  contributionCalendar?: {
    weeks?: { contributionDays?: StreakDay[] }[];
  };
}

interface CalendarsResponse {
  data?: {
    user?: Record<string, CalendarCollection | undefined> | null;
  };
  errors?: unknown[];
}

const YEARS_QUERY = `
  query ProfileStreakYears($login: String!) {
    user(login: $login) {
      createdAt
      contributionsCollection {
        contributionYears
      }
    }
  }
`;

const DAY_MS = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const NUMBER_FORMAT = new Intl.NumberFormat('en-US');
const SHORT_DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const FULL_DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

function parseUtcDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function isNextCalendarDay(prevIso: string, currIso: string): boolean {
  return parseUtcDate(currIso).getTime() - parseUtcDate(prevIso).getTime() === DAY_MS;
}

function previousCalendarDay(isoDate: string): string {
  return new Date(parseUtcDate(isoDate).getTime() - DAY_MS).toISOString().slice(0, 10);
}

function formatUtcDate(isoDate: string, includeYear: boolean): string {
  const date = parseUtcDate(isoDate);
  return includeYear ? FULL_DATE_FORMAT.format(date) : SHORT_DATE_FORMAT.format(date);
}

function formatStreakRange(span: StreakSpan, referenceYear: number): string {
  if (!span.start || !span.end || span.length <= 0) return '';
  const startYear = Number(span.start.slice(0, 4));
  const endYear = Number(span.end.slice(0, 4));
  if (span.start === span.end) {
    return formatUtcDate(span.start, startYear !== referenceYear);
  }
  const includeYear = startYear !== referenceYear || endYear !== referenceYear;
  return `${formatUtcDate(span.start, includeYear)} - ${formatUtcDate(span.end, includeYear)}`;
}

function formatTotalRange(firstContribution: string | null, referenceYear: number): string {
  if (!firstContribution) return '';
  const includeYear = Number(firstContribution.slice(0, 4)) !== referenceYear;
  return `${formatUtcDate(firstContribution, includeYear)} - Present`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function calculateStreakStats(
  days: StreakDay[],
  today: string,
  fallbackFirstDate?: string | null,
): StreakStats {
  if (!DATE_PATTERN.test(today)) {
    throw new Error('Invalid reference date');
  }

  const byDate = new Map<string, number>();
  for (const { date, contributionCount } of days) {
    if (!DATE_PATTERN.test(date) || !Number.isSafeInteger(contributionCount) || contributionCount < 0) {
      throw new Error('GitHub returned invalid contribution days');
    }
    const existing = byDate.get(date);
    byDate.set(date, existing === undefined ? contributionCount : Math.max(existing, contributionCount));
  }

  let latestActive: string | null = null;
  for (const [date, count] of byDate) {
    if (count > 0 && (latestActive === null || date > latestActive)) {
      latestActive = date;
    }
  }

  const effectiveToday = latestActive !== null && latestActive > today ? latestActive : today;
  const referenceYear = Number(effectiveToday.slice(0, 4));

  const sortedDates = [...byDate.keys()].filter((date) => date <= effectiveToday).sort();

  let totalContributions = 0;
  let firstContribution: string | null = null;
  let runLength = 0;
  let runStart: string | null = null;
  let runEnd: string | null = null;
  let latestRun: StreakSpan = { length: 0, start: null, end: null };
  let longestStreak: StreakSpan = { length: 0, start: null, end: null };

  for (const date of sortedDates) {
    const count = byDate.get(date) ?? 0;
    totalContributions += count;

    if (count > 0) {
      if (firstContribution === null) firstContribution = date;

      if (runLength > 0 && runEnd !== null && isNextCalendarDay(runEnd, date)) {
        runLength += 1;
        runEnd = date;
      } else {
        runLength = 1;
        runStart = date;
        runEnd = date;
      }

      latestRun = { length: runLength, start: runStart, end: runEnd };
      if (runLength >= longestStreak.length) {
        longestStreak = { length: runLength, start: runStart, end: runEnd };
      }
    } else {
      runLength = 0;
      runStart = null;
      runEnd = null;
    }
  }

  const yesterday = previousCalendarDay(effectiveToday);
  const currentStreak =
    latestRun.end === effectiveToday || latestRun.end === yesterday
      ? latestRun
      : { length: 0, start: null, end: null };

  if (firstContribution === null && fallbackFirstDate && DATE_PATTERN.test(fallbackFirstDate)) {
    firstContribution = fallbackFirstDate;
  }

  return {
    totalContributions,
    firstContribution,
    currentStreak,
    longestStreak,
    referenceYear,
  };
}

interface StreakPalette {
  background: string;
  border: string;
  divider: string;
  ring: string;
  fire: string;
  currentLabel: string;
  number: string;
  sideLabel: string;
  date: string;
}

const STREAK_PALETTES: Record<CardTheme, StreakPalette> = {
  dark: {
    background: '#0d1117',
    border: '#30363d',
    divider: '#30363d',
    ring: '#a78bfa',
    fire: '#f472b6',
    currentLabel: '#a78bfa',
    number: '#f0f6fc',
    sideLabel: '#c9d1d9',
    date: '#8b949e',
  },
  light: {
    background: '#ffffff',
    border: '#d0d7de',
    divider: '#d8dee4',
    ring: '#7c3aed',
    fire: '#db2777',
    currentLabel: '#7c3aed',
    number: '#1f2328',
    sideLabel: '#424a53',
    date: '#656d76',
  },
};

export function renderStreakCardSvg(stats: StreakStats, theme: CardTheme = 'dark'): string {
  const palette = STREAK_PALETTES[theme];
  const totalNumber = escapeXml(NUMBER_FORMAT.format(stats.totalContributions));
  const totalRange = escapeXml(formatTotalRange(stats.firstContribution, stats.referenceYear));
  const currentNumber = escapeXml(NUMBER_FORMAT.format(stats.currentStreak.length));
  const currentRange = escapeXml(formatStreakRange(stats.currentStreak, stats.referenceYear));
  const longestNumber = escapeXml(NUMBER_FORMAT.format(stats.longestStreak.length));
  const longestRange = escapeXml(formatStreakRange(stats.longestStreak, stats.referenceYear));
  const currentUnit = stats.currentStreak.length === 1 ? 'day' : 'days';
  const longestUnit = stats.longestStreak.length === 1 ? 'day' : 'days';
  const title = escapeXml(
    `Total Contributions: ${stats.totalContributions}, Current Streak: ${stats.currentStreak.length} ${currentUnit}, Longest Streak: ${stats.longestStreak.length} ${longestUnit}`,
  );

  // Card layout and flame geometry adapted from GitHub Readme Streak Stats (MIT):
  // https://github.com/DenverCoder1/github-readme-streak-stats
  return `<svg xmlns="http://www.w3.org/2000/svg" width="495" height="195" viewBox="0 0 495 195" style="isolation: isolate" direction="ltr" role="img" aria-labelledby="streak-title">
  <title id="streak-title">${title}</title>
  <defs>
    <clipPath id="outer_rectangle">
      <rect width="495" height="195" rx="4.5"/>
    </clipPath>
    <mask id="mask_out_ring_behind_fire">
      <rect width="495" height="195" fill="white"/>
      <ellipse cx="247.5" cy="32" rx="13" ry="18" fill="black"/>
    </mask>
  </defs>
  <g clip-path="url(#outer_rectangle)">
    <g style="isolation: isolate">
      <rect stroke="${palette.border}" fill="${palette.background}" rx="4.5" x="0.5" y="0.5" width="494" height="194"/>
    </g>
    <g style="isolation: isolate">
      <line x1="165" y1="28" x2="165" y2="170" vector-effect="non-scaling-stroke" stroke-width="1" stroke="${palette.divider}" stroke-linejoin="miter" stroke-linecap="square" stroke-miterlimit="3"/>
      <line x1="330" y1="28" x2="330" y2="170" vector-effect="non-scaling-stroke" stroke-width="1" stroke="${palette.divider}" stroke-linejoin="miter" stroke-linecap="square" stroke-miterlimit="3"/>
    </g>
    <g style="isolation: isolate" font-family="&quot;Segoe UI&quot;, Ubuntu, sans-serif" text-anchor="middle">
      <g transform="translate(82.5, 48)">
        <text x="0" y="32" fill="${palette.number}" font-weight="700" font-size="28px">${totalNumber}</text>
      </g>
      <g transform="translate(82.5, 84)">
        <text x="0" y="32" fill="${palette.sideLabel}" font-weight="400" font-size="14px">Total Contributions</text>
      </g>
      <g transform="translate(82.5, 114)">
        <text x="0" y="32" fill="${palette.date}" font-weight="400" font-size="12px">${totalRange}</text>
      </g>
    </g>
    <g style="isolation: isolate" font-family="&quot;Segoe UI&quot;, Ubuntu, sans-serif" text-anchor="middle">
      <g transform="translate(247.5, 108)">
        <text x="0" y="32" fill="${palette.currentLabel}" font-weight="700" font-size="14px">Current Streak</text>
      </g>
      <g transform="translate(247.5, 145)">
        <text x="0" y="21" fill="${palette.date}" font-weight="400" font-size="12px">${currentRange}</text>
      </g>
      <g mask="url(#mask_out_ring_behind_fire)">
        <circle cx="247.5" cy="71" r="40" fill="none" stroke="${palette.ring}" stroke-width="5"/>
      </g>
      <g transform="translate(247.5, 19.5)">
        <path d="M 1.5 0.67 C 1.5 0.67 2.24 3.32 2.24 5.47 C 2.24 7.53 0.89 9.2 -1.17 9.2 C -3.23 9.2 -4.79 7.53 -4.79 5.47 L -4.76 5.11 C -6.78 7.51 -8 10.62 -8 13.99 C -8 18.41 -4.42 22 0 22 C 4.42 22 8 18.41 8 13.99 C 8 8.6 5.41 3.79 1.5 0.67 Z M -0.29 19 C -2.07 19 -3.51 17.6 -3.51 15.86 C -3.51 14.24 -2.46 13.1 -0.7 12.74 C 1.07 12.38 2.9 11.53 3.92 10.16 C 4.31 11.45 4.51 12.81 4.51 14.2 C 4.51 16.85 2.36 19 -0.29 19 Z" fill="${palette.fire}"/>
      </g>
      <g transform="translate(247.5, 48)">
        <text x="0" y="32" fill="${palette.number}" font-weight="700" font-size="28px">${currentNumber}</text>
      </g>
    </g>
    <g style="isolation: isolate" font-family="&quot;Segoe UI&quot;, Ubuntu, sans-serif" text-anchor="middle">
      <g transform="translate(412.5, 48)">
        <text x="0" y="32" fill="${palette.number}" font-weight="700" font-size="28px">${longestNumber}</text>
      </g>
      <g transform="translate(412.5, 84)">
        <text x="0" y="32" fill="${palette.sideLabel}" font-weight="400" font-size="14px">Longest Streak</text>
      </g>
      <g transform="translate(412.5, 114)">
        <text x="0" y="32" fill="${palette.date}" font-weight="400" font-size="12px">${longestRange}</text>
      </g>
    </g>
  </g>
</svg>`;
}

async function queryGitHubGraphQL<T>(token: string, query: string, variables: Record<string, unknown>): Promise<T> {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'kavionn-github-profile',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

function buildCalendarsQuery(years: number[]): string {
  const fields = years.map(
    (year) => `
      y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {
        contributionCalendar {
          weeks {
            contributionDays { date contributionCount }
          }
        }
      }`,
  );
  return `query ProfileStreakCalendars($login: String!) { user(login: $login) {${fields.join('\n')}\n  } }`;
}

export async function renderStreak(login: string, token: string, theme: CardTheme = 'dark'): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const yearsResult = await queryGitHubGraphQL<YearsResponse>(token, YEARS_QUERY, { login });
  const user = yearsResult.data?.user;
  const rawYears = user?.contributionsCollection?.contributionYears;
  if (yearsResult.errors?.length || !user || !Array.isArray(rawYears)) {
    throw new Error('GitHub returned no contribution years');
  }

  const years = [...new Set(rawYears)]
    .filter((year) => Number.isSafeInteger(year) && year >= 2005 && year <= 2100)
    .sort((a, b) => a - b);

  const createdDate = typeof user.createdAt === 'string' && DATE_PATTERN.test(user.createdAt.slice(0, 10))
    ? user.createdAt.slice(0, 10)
    : null;

  if (years.length === 0) {
    return renderStreakCardSvg(calculateStreakStats([], today, createdDate), theme);
  }

  const calendarsResult = await queryGitHubGraphQL<CalendarsResponse>(token, buildCalendarsQuery(years), { login });
  const calendarUser = calendarsResult.data?.user;
  if (calendarsResult.errors?.length || !calendarUser) {
    throw new Error('GitHub returned no contribution calendars');
  }

  const days: StreakDay[] = [];
  for (const year of years) {
    const weeks = calendarUser[`y${year}`]?.contributionCalendar?.weeks;
    if (!Array.isArray(weeks)) {
      throw new Error(`GitHub returned invalid contribution calendar for ${year}`);
    }
    for (const week of weeks) {
      if (!Array.isArray(week.contributionDays)) {
        throw new Error(`GitHub returned invalid contribution days for ${year}`);
      }
      days.push(...week.contributionDays);
    }
  }

  const stats = calculateStreakStats(days, today, createdDate);
  return renderStreakCardSvg(stats, theme);
}
