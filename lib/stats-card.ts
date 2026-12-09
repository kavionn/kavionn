import type { ApiResult, api, topLangs } from '@stats-organization/github-readme-stats-core';
import type { CardTheme } from './image-response.js';

type CardRenderer = (options: Record<string, string>, token: string) => Promise<ApiResult>;

export function statsThemeOptions(theme: CardTheme): Record<string, string> {
  if (theme === 'light') {
    return {
      bg_color: 'ffffff',
      border_color: 'd0d7de',
      title_color: '7c3aed',
      icon_color: 'db2777',
      text_color: '1f2328',
      ring_color: '7c3aed',
    };
  }
  return { theme: 'tokyonight' };
}

export async function renderStatsCard(renderer: typeof api | typeof topLangs, options: Record<string, string>, token: string) {
  // The package's declarations differ from its runtime API, which accepts partial options and a PAT.
  const render = renderer as unknown as CardRenderer;
  const result = await render(options, token);
  if (result.status !== 'success') throw new Error('GitHub stats unavailable');
  return result.content;
}
