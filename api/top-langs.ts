import { topLangs } from '@stats-organization/github-readme-stats-core';
import { imageResponse, PROFILE_LOGIN } from '../lib/image-response.js';
import { renderStatsCard } from '../lib/stats-card.js';

export default imageResponse((token) => renderStatsCard(topLangs, {
    username: PROFILE_LOGIN,
    layout: 'compact',
    langs_count: '6',
    theme: 'tokyonight',
    card_width: '400',
}, token));
