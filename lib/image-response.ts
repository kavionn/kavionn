export const PROFILE_LOGIN = 'kavionn';

export type CardTheme = 'light' | 'dark';

export function parseCardTheme(request: Request): CardTheme {
  return new URL(request.url).searchParams.get('theme') === 'light' ? 'light' : 'dark';
}

export function imageResponse(render: (token: string, request: Request) => Promise<string>) {
  return {
    async fetch(request: Request) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }

      const token = process.env.STATS_TOKEN?.trim();
      if (!token) {
        return new Response('Profile images are unavailable.', {
          status: 503,
          headers: { 'Cache-Control': 'no-store' },
        });
      }

      try {
        const svg = await render(token, request);
        if (!svg.trimStart().startsWith('<svg')) throw new Error('Invalid SVG');

        return new Response(request.method === 'HEAD' ? null : svg, {
          headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'no-cache',
            'Vercel-CDN-Cache-Control': 'max-age=60, stale-while-revalidate=120',
          },
        });
      } catch {
        return new Response('Profile images are temporarily unavailable.', {
          status: 502,
          headers: { 'Cache-Control': 'no-store' },
        });
      }
    },
  };
}
