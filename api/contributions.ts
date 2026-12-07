import { renderContributions } from '../lib/contributions.js';
import { imageResponse, PROFILE_LOGIN } from '../lib/image-response.js';

export default imageResponse((token, request) => {
  const compact = new URL(request.url).searchParams.get('layout') === 'compact';
  return renderContributions(PROFILE_LOGIN, token, compact);
});
