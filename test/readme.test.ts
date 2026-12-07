import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

test('the profile shows a streak card for Kavionn in place of the contribution graph', () => {
    const streakCard = readme.match(/<img\b[^>]*\bsrc="(https:\/\/streak-stats\.demolab\.com\/[^"\s]+)"/);
    assert.ok(streakCard, 'README should embed a streak card');

    const source = new URL(streakCard[1].replaceAll('&amp;', '&'));
    assert.equal(source.searchParams.get('user'), 'kavionn');
    assert.doesNotMatch(readme, /\/api\/contributions\b/);
});

test('the profile puts the name banner above two alternating Readme Typing SVG messages', () => {
    const header = readme.split('## About Me', 1)[0];
    const rows = [...header.matchAll(/<p align="center">\s*<picture>([\s\S]*?)<\/picture>\s*<\/p>/g)];
    assert.equal(rows.length, 2, 'Each header image should have its own centered row');

    const [banner, typing] = rows.map(([, row]) => {
        const image = row.match(/<img\b[^>]*src="(https:\/\/[^"\s]+)"/);
        assert.ok(image, 'Each row should embed a provider image');
        return new URL(image[1].replaceAll('&amp;', '&'));
    });

    assert.equal(banner.hostname, 'capsule-render.vercel.app');
    assert.equal(banner.pathname, '/api');
    assert.equal(banner.searchParams.get('type'), 'waving');
    assert.equal(banner.searchParams.get('animation'), 'twinkling');
    assert.equal(banner.searchParams.get('text'), 'Nugraha Pratama');
    assert.equal(typing.hostname, 'readme-typing-svg.demolab.com');
    assert.deepEqual(typing.searchParams.get('lines')?.split(';'), [
        'Welcome to My GitHub Profile! 🚀',
        'Small tools for everyday tasks',
    ]);
    assert.equal(typing.searchParams.get('repeat'), 'true');
});

test('both animated wrappers provide static SVGs for reduced motion', () => {
    const sources = [...readme.matchAll(/<source\b[^>]*media="\(prefers-reduced-motion: reduce\)"[^>]*srcset="(assets\/[^"\s]+\.svg)"/g)];
    assert.equal(sources.length, 2);
    for (const [, source] of sources) {
        const svg = readFileSync(new URL(`../${source}`, import.meta.url), 'utf8');
        assert.match(svg, /<svg\b/);
        assert.doesNotMatch(svg, /<animate\b|@keyframes\b/);
    }
});

test('the tech stack displays all eight Shields.io badges with their tool logos', () => {
    const stack = readme.match(/## Tech Stack\s+<p>([\s\S]*?)<\/p>/);
    assert.ok(stack, 'README should group the tech stack badges in one paragraph');
    assert.doesNotMatch(stack[1], /<br\b/);

    const badges = [...stack[1].matchAll(/<img\b[^>]*src="(https:\/\/img\.shields\.io\/badge\/[^"\s]+)"/g)];
    const logos = badges.map(([, url]) => new URL(url.replaceAll('&amp;', '&')).searchParams.get('logo'));

    assert.deepEqual(logos, ['javascript', 'typescript', 'nodedotjs', 'nextdotjs', 'vuedotjs', 'docker', 'vercel', 'curl']);
});
