import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

test('the profile shows the self-hosted streak card in place of the contribution graph', () => {
    const streakTag = readme.match(/<img\b[^>]*\bsrc="(https:\/\/kavionn-profile\.vercel\.app\/api\/streak)"[^>]*>/);
    assert.ok(streakTag, 'README should embed the self-hosted /api/streak card');
    assert.doesNotMatch(streakTag[0], /\bheight="/, 'Responsive streak SVG should omit fixed height attribute');
    assert.doesNotMatch(readme, /streak-stats\.demolab\.com/);
    assert.doesNotMatch(readme, /\/api\/contributions\b/);
});

test('the profile stacks the name banner tightly above the typing tagline without fixed mobile heights', () => {
    const header = readme.split('## About Me', 1)[0];
    const blocks = [...header.matchAll(/<p align="center">([\s\S]*?)<\/p>/g)];
    assert.equal(blocks.length, 1, 'Header banner and typing tagline should share one centered paragraph');

    const pictures = [...blocks[0][1].matchAll(/<picture>([\s\S]*?)<\/picture>/g)];
    assert.equal(pictures.length, 2, 'Header should include both the banner and typing tagline pictures');
    assert.match(blocks[0][1], /<\/picture>\s*<br\s*\/?>\s*<picture>/, 'Header pictures should be separated by a single line break');

    const [bannerTag, typingTag] = pictures.map(([, picture]) => {
        const tag = picture.match(/<img\b[^>]*>/);
        assert.ok(tag, 'Each picture should embed an img element');
        assert.doesNotMatch(tag[0], /\bheight="/, 'Responsive header SVGs must omit fixed height attributes to avoid mobile letterboxing gaps');
        return tag[0];
    });

    const [banner, typing] = [bannerTag, typingTag].map((tag) => {
        const image = tag.match(/\bsrc="(https:\/\/[^"\s]+)"/);
        assert.ok(image, 'Each header img should embed a provider URL');
        return new URL(image[1].replaceAll('&amp;', '&'));
    });

    assert.equal(banner.hostname, 'capsule-render.vercel.app');
    assert.equal(banner.pathname, '/api');
    assert.equal(banner.searchParams.get('type'), 'waving');
    assert.equal(banner.searchParams.get('animation'), 'twinkling');
    assert.equal(banner.searchParams.get('text'), 'Nugraha Pratama');
    assert.ok(Number(banner.searchParams.get('height')) <= 150, 'Banner height should stay compact');
    assert.equal(typing.hostname, 'readme-typing-svg.demolab.com');
    assert.ok(Number(typing.searchParams.get('height')) <= 36, 'Typing SVG height should stay compact');
    assert.deepEqual(typing.searchParams.get('lines')?.split(';'), [
        'Welcome to My GitHub Profile! 🚀',
        'Small tools for everyday tasks',
    ]);
    assert.equal(typing.searchParams.get('repeat'), 'true');
});

test('the about block uses single-line strings without concatenation and allows emojis', () => {
    const aboutBlock = readme.match(/## About Me\s+```js\r?\n([\s\S]*?)```/);
    assert.ok(aboutBlock, 'README should include a JavaScript About Me block');

    const code = aboutBlock[1];
    assert.doesNotMatch(code, /"\s*\+/, 'About Me strings should not be split with + concatenation');
    assert.match(code, /funFact:\s*"My bugs behave perfectly in front of witnesses\.\s*😂",/);
    assert.match(code, /goal:\s*"Build small tools people actually use\.[^"]*",/);
});

test('both animated wrappers provide static SVGs for reduced motion', () => {
    const sources = [...readme.matchAll(/<source\b[^>]*media="\(prefers-reduced-motion: reduce\)"[^>]*srcset="(assets\/[^"\s]+\.svg)"/g)];
    assert.equal(sources.length, 2);
    for (const [, source] of sources) {
        const svg = readFileSync(new URL(`../${source}`, import.meta.url), 'utf8');
        assert.match(svg, /<svg\b/);
        assert.doesNotMatch(svg, /<animate\b|@keyframes\b/);
    }
    const bannerSvg = readFileSync(new URL('../assets/profile-banner.svg', import.meta.url), 'utf8');
    assert.match(bannerSvg, /viewBox="0 0 854 150"/);
});

test('the tech stack displays all eight Shields.io badges with their tool logos', () => {
    const stack = readme.match(/## Tech Stack\s+<p>([\s\S]*?)<\/p>/);
    assert.ok(stack, 'README should group the tech stack badges in one paragraph');
    assert.doesNotMatch(stack[1], /<br\b/);

    const badges = [...stack[1].matchAll(/<img\b[^>]*src="(https:\/\/img\.shields\.io\/badge\/[^"\s]+)"/g)];
    const logos = badges.map(([, url]) => new URL(url.replaceAll('&amp;', '&')).searchParams.get('logo'));

    assert.deepEqual(logos, ['javascript', 'typescript', 'nodedotjs', 'nextdotjs', 'vuedotjs', 'docker', 'vercel', 'curl']);
});
