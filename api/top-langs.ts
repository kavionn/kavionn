import { topLangs } from '@stats-organization/github-readme-stats-core';
import { imageResponse, parseCardTheme, PROFILE_LOGIN } from '../lib/image-response.js';
import { renderStatsCard, statsThemeOptions } from '../lib/stats-card.js';

export default imageResponse((token, request) => renderStatsCard(topLangs, {
    username: PROFILE_LOGIN,
    layout: 'compact',
    langs_count: '6',
    ...statsThemeOptions(parseCardTheme(request)),
    card_width: '400',
}, token));
