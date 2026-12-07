import type { ApiResult, api, topLangs } from '@stats-organization/github-readme-stats-core';

type CardRenderer = (options: Record<string, string>, token: string) => Promise<ApiResult>;

export async function renderStatsCard(renderer: typeof api | typeof topLangs, options: Record<string, string>, token: string) {
  // The package's declarations differ from its runtime API, which accepts partial options and a PAT.
  const render = renderer as unknown as CardRenderer;
  const result = await render(options, token);
  if (result.status !== 'success') throw new Error('GitHub stats unavailable');
  return result.content;
}
