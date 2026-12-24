// ─── CGRF Header ───────────────────────────────────────────────
// File:        apps/web/src/lib/journalPosts.js
// Stage:       07_BUILD
// SRS:         SRS-BUILDANDDO-UPGRADE-001
// CAPS:        pending
// CK:          pending
// Dispatch:    VCC-BUILDANDDO-UPGRADE-001
// Seat:        C-ONE
// Owner:       Citadel Nexus Inc.
// Created:     2026-12-24
// Depends:     apps/edge/src/journal.js
// EnumType:    Library
// EnumEdges:   CONSUMES apps/edge/src/journal.js; READ_BY apps/web/src/pages/BlogPage.jsx
// DAG Node:    none
// Intent:      Read the approved guildmaster posts, and give an empty list for anything that is not one.
// ───────────────────────────────────────────────────────────────

export const JOURNAL_PATH = '/api/v1/public/journal';

const words = (value) => typeof value === 'string' && value.trim() !== '';

function readable(post) {
    return (
        words(post?.id) &&
        words(post.title) &&
        words(post.author) &&
        !Number.isNaN(Date.parse(post.published_at)) &&
        Array.isArray(post.paragraphs) &&
        post.paragraphs.length > 0 &&
        post.paragraphs.every(words)
    );
}

/**
 * The posts to show, newest first. Staging has no edge worker, so this address can answer with the
 * site's own HTML and a 200; that, an error and a malformed post all count as no post.
 *
 * @param {AbortSignal} [signal] Cancels the read when the page goes away.
 * @returns {Promise<Array<{id: string, title: string, author: string, published_at: string, paragraphs: string[]}>>}
 */
export async function loadJournalPosts(signal) {
    try {
        const response = await fetch(JOURNAL_PATH, { headers: { Accept: 'application/json' }, signal });
        if (!response.ok || !(response.headers.get('Content-Type') || '').includes('application/json')) return [];
        const data = await response.json();
        if (data?.schema !== 'buildanddo.journal/v1' || !Array.isArray(data.posts)) return [];
        return data.posts.filter(readable);
    } catch {
        return [];
    }
}
