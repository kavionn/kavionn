import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import nock from 'nock';
import contributions from '../api/contributions.js';
import stats from '../api/stats.js';
import topLangs from '../api/top-langs.js';

const testToken = 'mock-profile-token';
const originalToken = process.env.STATS_TOKEN;
const origin = 'https://kavionn-profile.vercel.app';
const github = 'https://api.github.com';

beforeEach(() => {
  process.env.STATS_TOKEN = testToken;
  nock.disableNetConnect();
});

afterEach(() => {
  nock.cleanAll();
  nock.enableNetConnect();
  if (originalToken === undefined) delete process.env.STATS_TOKEN;
  else process.env.STATS_TOKEN = originalToken;
});

async function assertSvg(response: Response, heading: string) {
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.equal(response.headers.get('cache-control'), 'no-cache');
  assert.equal(response.headers.get('vercel-cdn-cache-control'), 'max-age=60, stale-while-revalidate=120');
  const svg = await response.text();
  assert.match(svg.trim(), /^<svg[\s\S]+<\/svg>$/);
  assert.ok(svg.includes(heading));
  assert.ok(!svg.includes(testToken));
  return svg;
}

test('stats renders the existing card using the server token and fixed profile', async () => {
  const remote = nock(github, { reqheaders: { authorization: `bearer ${testToken}` } })
    .post('/graphql', ({ variables }) => variables.login === 'kavionn')
    .reply(200, { data: { user: {
      name: 'Nugraha Pratama',
      login: 'kavionn',
      commits: { totalCommitContributions: 14 },
      reviews: { totalPullRequestReviewContributions: 0 },
      repositoriesContributedTo: { totalCount: 5 },
      pullRequests: { totalCount: 3 },
      openIssues: { totalCount: 1 },
      closedIssues: { totalCount: 2 },
      followers: { totalCount: 7 },
      repositories: {
        totalCount: 1,
        nodes: [{ name: 'sample', stargazerCount: 9 }],
        pageInfo: { hasNextPage: false, endCursor: null },
      },
    } } });

  const image = await stats.fetch(new Request(`${origin}/api/stats?username=other`));
  const svg = await assertSvg(image, 'GitHub Stats');
  assert.match(svg, /width="400"/);
  assert.match(svg, />14<\/text>/);
  remote.done();
});

test('top languages renders language totals using the same server token', async () => {
  const remote = nock(github, { reqheaders: { authorization: `token ${testToken}` } })
    .post('/graphql', ({ variables }) => variables.login === 'kavionn')
    .reply(200, { data: { user: { repositories: { nodes: [{
      name: 'sample',
      languages: { edges: [{ size: 1_000, node: { name: 'TypeScript', color: '#3178c6' } }] },
    }] } } } });

  const image = await topLangs.fetch(new Request(`${origin}/api/top-langs`));
  const svg = await assertSvg(image, 'TypeScript');
  assert.match(svg, /width="400"/);
  remote.done();
});

test('contributions renders 31 days and keeps zero contributions and month boundaries', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-06T12:00:00Z') });
  const remote = nock(github, { reqheaders: { authorization: `Bearer ${testToken}` } })
    .post('/graphql', ({ variables }) => variables.login === 'kavionn'
      && variables.from === '2026-11-06T00:00:00.000Z'
      && variables.to === '2026-12-06T12:00:00.000Z')
    .reply(200, { data: { user: { contributionsCollection: { contributionCalendar: {
      weeks: [{ contributionDays: [
        { date: '2026-11-05', contributionCount: 99 },
        { date: '2026-11-30', contributionCount: 2 },
      ] }, { contributionDays: [
        { date: '2026-12-01', contributionCount: 4 },
        { date: '2026-12-06', contributionCount: 0 },
        { date: '2026-12-07', contributionCount: 999 },
      ] }],
    } } } } });

  const image = await contributions.fetch(new Request(`${origin}/api/contributions`));
  const svg = await assertSvg(image, "Nugraha Pratama's Contribution Graph");
  assert.deepEqual(Array.from(svg.matchAll(/ct:value="(\d+)"/g), (match) => match[1]), ['2', '4', '0']);
  assert.match(svg, /class="ct-area"/);
  remote.done();
});

test('compact contributions keep every day and show spaced date labels on a phone-sized chart', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-06T12:00:00Z') });
  const contributionDays = Array.from({ length: 31 }, (_, index) => ({
    date: new Date(Date.UTC(2026, 10, 6 + index)).toISOString().slice(0, 10),
    contributionCount: index % 5,
  }));
  const remote = nock(github).post('/graphql').reply(200, {
    data: { user: { contributionsCollection: { contributionCalendar: {
      weeks: [{ contributionDays }],
    } } } },
  });

  const image = await contributions.fetch(new Request(new URL('/api/contributions?layout=compact', origin)));
  const svg = await assertSvg(image, 'Daily Contributions');
  assert.match(svg, /viewBox="0 0 360 220"/);
  assert.deepEqual(
    Array.from(svg.matchAll(/ct:value="(\d+)"/g), (match) => Number(match[1])),
    contributionDays.map(({ contributionCount }) => contributionCount),
  );
  assert.deepEqual(
    Array.from(svg.matchAll(/class="ct-label ct-horizontal ct-end">([^<]+)<\/text>/g), (match) => match[1]),
    ['Nov 6', 'Nov 13', 'Nov 20', 'Nov 27', 'Dec 4'],
  );
  remote.done();
});

test('without a configured PAT, all three endpoints return an uncached 503', async () => {
  delete process.env.STATS_TOKEN;
  for (const endpoint of [stats, topLangs, contributions]) {
    const response = await endpoint.fetch(new Request(origin));
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
});

test('an upstream GraphQL error never leaks error details or gets cached as an image', async () => {
  const remote = nock(github).post('/graphql').reply(200, { errors: [{ message: testToken }] });
  const response = await contributions.fetch(new Request(`${origin}/api/contributions`));
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(!(await response.text()).includes(testToken));
  remote.done();
});

test('stats rejects bad credentials instead of serving the upstream error card', async () => {
  const remote = nock(github).post('/graphql').reply(401, { message: 'Bad credentials' });
  const response = await stats.fetch(new Request(`${origin}/api/stats`));
  assert.equal(response.status, 502);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  remote.done();
});

test('endpoints accept HEAD and reject other methods', async () => {
  const day = new Date().toISOString().slice(0, 10);
  const remote = nock(github).post('/graphql').reply(200, { data: { user: {
    contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: [
      { date: day, contributionCount: 0 },
    ] }] } },
  } } });
  const response = await contributions.fetch(new Request(`${origin}/api/contributions`, { method: 'HEAD' }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/svg+xml; charset=utf-8');
  assert.equal(await response.text(), '');
  remote.done();

  const rejected = await contributions.fetch(new Request(`${origin}/api/contributions`, { method: 'POST' }));
  assert.equal(rejected.status, 405);
  assert.equal(rejected.headers.get('allow'), 'GET, HEAD');
});
