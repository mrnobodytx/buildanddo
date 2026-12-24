// ─── CGRF Header ───────────────────────────────────────────────
// File:        apps/edge/src/__tests__/journal.test.js
// Stage:       08_TEST
// SRS:         SRS-BUILDANDDO-UPGRADE-001
// CAPS:        pending
// CK:          pending
// Dispatch:    VCC-BUILDANDDO-UPGRADE-001
// Seat:        C-ONE
// Owner:       Citadel Nexus Inc.
// Created:     2026-12-24
// Depends:     apps/edge/src/journal.js, apps/edge/src/index.js
// EnumType:    Test
// EnumEdges:   VALIDATES apps/edge/src/journal.js; VALIDATES apps/edge/src/index.js
// DAG Node:    none
// Intent:      Fail if the blog's posts could carry anything but approved post fields, or if a failed read could look like content.
// ───────────────────────────────────────────────────────────────

import { afterEach, describe, expect, it, vi } from 'vitest';

import worker from '../index.js';
import { handleJournal, PATH, SOURCE } from '../journal.js';

const PAGE = `https://buildanddo.com${PATH}`;
const POST = {
	id: 'how-a-post-gets-here-1a2b3c4d',
	title: 'How a post gets here',
	author: 'Forge',
	guild: 'builder',
	published_at: '2026-12-24T15:00:00+00:00',
	paragraphs: ['First paragraph.', 'Second paragraph.'],
};
const feed = (posts, extra = {}) => Response.json({ schema: 'citadel.site-posts/v1', site: 'buildanddo', posts, ...extra });

function upstream(answer) {
	const calls = vi.fn(async () => answer());
	vi.stubGlobal('fetch', calls);
	return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe('the journal route', () => {
	it('gives the page the approved posts, with the named fields only', async () => {
		upstream(() => feed([{ ...POST, approved_by: 'someone', queue_id: 'internal' }]));
		const response = await worker.fetch(new Request(PAGE));
		expect(response.status).toBe(200);
		expect(response.headers.get('Cache-Control')).toBe('public, max-age=60');
		const body = await response.json();
		expect(body.state).toBe('OK');
		expect(body.posts).toEqual([{
			id: POST.id, title: POST.title, author: 'Forge', published_at: '2026-12-24T15:00:00.000Z', paragraphs: POST.paragraphs,
		}]);
	});

	it('reads one fixed address and forwards nothing of the visitor', async () => {
		const calls = upstream(() => feed([]));
		await worker.fetch(new Request(`${PAGE}?site=halo`, { headers: { cookie: 'session=fixture', authorization: 'Bearer fixture' } }));
		expect(calls).toHaveBeenCalledTimes(1);
		const [url, init] = calls.mock.calls[0];
		expect(url).toBe(SOURCE);
		expect(init.headers).toEqual({ Accept: 'application/json' });
		expect(init.redirect).toBe('manual');
	});

	it.each([
		['an HTML page', () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })],
		['a server error', () => Response.json({ detail: 'no' }, { status: 503 })],
		['a redirect', () => new Response(null, { status: 302, headers: { Location: 'https://example.com' } })],
		['broken JSON', () => new Response('{', { headers: { 'Content-Type': 'application/json' } })],
		['another site\'s posts', () => feed([POST], { site: 'halo' })],
		['another schema', () => feed([POST], { schema: 'x' })],
		['an oversized answer', () => feed([{ ...POST, paragraphs: ['x'.repeat(200_001)] }])],
		['no answer', () => { throw new Error('unreachable'); }],
	])('answers %s with an empty list that is not cached', async (_name, answer) => {
		upstream(answer);
		const response = await handleJournal(new Request(PAGE));
		expect(response.status).toBe(200);
		expect(response.headers.get('Cache-Control')).toBe('no-store');
		expect(await response.json()).toMatchObject({ state: 'UNAVAILABLE', posts: [] });
	});

	it.each([
		['no title', { title: '' }],
		['an id that is not a plain anchor', { id: 'x" onload="' }],
		['no date', { published_at: 'soon' }],
		['no text', { paragraphs: [] }],
		['a paragraph that is not text', { paragraphs: ['ok', { html: '<b>' }] }],
	])('leaves out a post with %s and keeps the rest', async (_name, change) => {
		upstream(() => feed([{ ...POST, ...change }, POST]));
		const { posts } = await (await handleJournal(new Request(PAGE))).json();
		expect(posts.map((p) => p.id)).toEqual([POST.id]);
	});

	it('takes GET only and leaves every other path alone', async () => {
		const calls = upstream(() => feed([]));
		expect((await handleJournal(new Request(PAGE, { method: 'POST', body: '{}' }))).status).toBe(405);
		expect(await handleJournal(new Request('https://buildanddo.com/api/v1/public/challenges/demo'))).toBeNull();
		expect(await handleJournal(new Request('https://buildanddo.com/blog'))).toBeNull();
		expect(calls).not.toHaveBeenCalled();
	});
});
