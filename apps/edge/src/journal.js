// ─── CGRF Header ───────────────────────────────────────────────
// File:        apps/edge/src/journal.js
// Stage:       07_BUILD
// SRS:         SRS-BUILDANDDO-UPGRADE-001
// CAPS:        pending
// CK:          pending
// Dispatch:    VCC-BUILDANDDO-UPGRADE-001
// Seat:        C-ONE
// Owner:       Citadel Nexus Inc.
// Created:     2026-12-24
// Depends:     apps/edge/src/index.js
// EnumType:    Service
// EnumEdges:   CALLED_BY apps/edge/src/index.js; READ_BY apps/web/src/lib/journalPosts.js
// DAG Node:    none
// Intent:      Give the blog page the guildmasters' approved posts from its own origin, and an empty list whenever they cannot be read.
// ───────────────────────────────────────────────────────────────

/**
 * The page's connect-src allows its own origin only, so the browser cannot read the posts where they are published.
 * This worker reads them and answers at /api/v1/public/journal. It is matched before the voice agent's proxy, which
 * otherwise owns everything under /api/v1/public/.
 *
 * A post is published on the other side only after a person approved it there. This route adds no authority: it reads,
 * it forwards nothing of the visitor's request (no cookie, header or query), and it copies only the fields named in
 * `post()`. Anything unexpected gives an empty list with state UNAVAILABLE, and the blog shows its own notes alone.
 */

const PATH = '/api/v1/public/journal';
const SOURCE = 'https://citadel-nexus.com/api/site-posts/buildanddo';
const SCHEMA = 'citadel.site-posts/v1';
const MAX_BYTES = 200_000;
const MAX_POSTS = 20;
const MAX_PARAGRAPHS = 60;
const TIMEOUT_MS = 4000;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const text = (value, max) => (typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null);

/** One post with the fields the page shows and no others, or null when it does not hold. */
function post(raw) {
	const id = text(raw?.id, 100);
	const title = text(raw?.title, 200);
	const author = text(raw?.author, 60);
	const published = text(raw?.published_at, 40);
	const paragraphs = Array.isArray(raw?.paragraphs) ? raw.paragraphs.map((p) => text(p, 6000)) : [];
	if (!id || !ID.test(id) || !title || !author || !published || Number.isNaN(Date.parse(published))) return null;
	if (!paragraphs.length || paragraphs.length > MAX_PARAGRAPHS || paragraphs.includes(null)) return null;
	return { id, title, author, published_at: new Date(published).toISOString(), paragraphs };
}

function answer(state, posts, maxAge) {
	return Response.json(
		{ schema: 'buildanddo.journal/v1', source: 'buildanddo-edge', as_of: new Date().toISOString(), state, posts },
		{ headers: { 'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store' } },
	);
}

/** @returns {Promise<Response|null>} The posts, a refusal, or null when the path is not this one. */
export async function handleJournal(request) {
	if (new URL(request.url).pathname !== PATH) return null;
	if (request.method !== 'GET') {
		return Response.json({ state: 'INVALID', reason: 'Use GET.' }, { status: 405, headers: { Allow: 'GET', 'Cache-Control': 'no-store' } });
	}
	try {
		const response = await fetch(SOURCE, {
			headers: { Accept: 'application/json' },
			redirect: 'manual',
			signal: AbortSignal.timeout(TIMEOUT_MS),
			cf: { cacheTtl: 60, cacheEverything: true },
		});
		if (response.status !== 200 || !(response.headers.get('Content-Type') || '').includes('application/json')) {
			return answer('UNAVAILABLE', [], 0);
		}
		const body = await response.text();
		if (body.length > MAX_BYTES) return answer('UNAVAILABLE', [], 0);
		const data = JSON.parse(body);
		if (data?.schema !== SCHEMA || data.site !== 'buildanddo' || !Array.isArray(data.posts)) return answer('UNAVAILABLE', [], 0);
		return answer('OK', data.posts.map(post).filter(Boolean).slice(0, MAX_POSTS), 60);
	} catch {
		return answer('UNAVAILABLE', [], 0);
	}
}

// Exported for tests. Not part of the Worker contract.
export { PATH, SOURCE };
