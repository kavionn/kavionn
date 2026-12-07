import { api } from '@stats-organization/github-readme-stats-core';
import { imageResponse, PROFILE_LOGIN } from '../lib/image-response.js';
import { renderStatsCard } from '../lib/stats-card.js';

export default imageResponse((token) => renderStatsCard(api, {
    username: PROFILE_LOGIN,
    show_icons: 'true',
    include_all_commits: 'false',
    theme: 'tokyonight',
    line_height: '20',
    card_width: '400',
}, token));
