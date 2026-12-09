import { imageResponse, PROFILE_LOGIN } from '../lib/image-response.js';
import { renderStreak } from '../lib/streak.js';

export default imageResponse((token) => renderStreak(PROFILE_LOGIN, token));
