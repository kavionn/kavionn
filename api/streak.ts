import { imageResponse, parseCardTheme, PROFILE_LOGIN } from '../lib/image-response.js';
import { renderStreak } from '../lib/streak.js';

export default imageResponse((token, request) => renderStreak(PROFILE_LOGIN, token, parseCardTheme(request)));
