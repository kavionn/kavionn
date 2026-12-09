import { api } from '@stats-organization/github-readme-stats-core';
import { imageResponse, parseCardTheme, PROFILE_LOGIN } from '../lib/image-response.js';
import { renderStatsCard, statsThemeOptions } from '../lib/stats-card.js';

export default imageResponse((token, request) => renderStatsCard(api, {
    username: PROFILE_LOGIN,
    show_icons: 'true',
    include_all_commits: 'false',
    ...statsThemeOptions(parseCardTheme(request)),
    line_height: '20',
    card_width: '400',
}, token));
