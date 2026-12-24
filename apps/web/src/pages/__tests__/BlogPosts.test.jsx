// ─── CGRF Header ───────────────────────────────────────────────
// File:        apps/web/src/pages/__tests__/BlogPosts.test.jsx
// Stage:       08_TEST
// SRS:         SRS-BUILDANDDO-UPGRADE-001
// CAPS:        pending
// CK:          pending
// Dispatch:    VCC-BUILDANDDO-UPGRADE-001
// Seat:        C-ONE
// Owner:       Citadel Nexus Inc.
// Created:     2026-12-24
// Depends:     apps/web/src/pages/BlogPage.jsx, apps/web/src/lib/journalPosts.js
// EnumType:    Test
// EnumEdges:   VALIDATES apps/web/src/pages/BlogPage.jsx; VALIDATES apps/web/src/lib/journalPosts.js
// DAG Node:    none
// Intent:      Fail if an approved post does not show with its author, or if a failed read changes the blog.
// ───────────────────────────────────────────────────────────────

import { afterEach, describe, expect, it, vi } from 'vitest';
import { JOURNAL_PATH } from '@/lib/journalPosts';
import BlogPage from '@/pages/BlogPage';
import { renderWithProviders, screen, waitFor, within } from '@/test/utils';

const POST = {
    id: 'how-a-post-gets-here-1a2b3c4d',
    title: 'How a post gets here',
    author: 'Forge',
    published_at: '2026-12-24T15:00:00.000Z',
    paragraphs: ['A guildmaster drafts it.', 'A person <b>approves</b> it.'],
};
const feed = (posts) => Response.json({ schema: 'buildanddo.journal/v1', state: 'OK', posts });

function renderBlog(answer) {
    // The header reads a public count of its own; only the journal address gets this answer.
    const read = vi.fn(async () => answer());
    vi.stubGlobal('fetch', async (url, init) =>
        (url === JOURNAL_PATH ? read(url, init) : new Response('', { status: 404 })));
    renderWithProviders(<BlogPage />, { route: '/blog', auth: { isAuthed: false, user: null } });
    return read;
}

afterEach(() => {
    vi.unstubAllGlobals();
    window.location.hash = '';
});

describe('guildmaster posts on the blog', () => {
    it('shows an approved post with its author, date and plain text above the notes', async () => {
        const read = renderBlog(() => feed([POST]));
        const article = await screen.findByRole('article', { name: POST.title });
        expect(read).toHaveBeenCalledTimes(1);
        expect(within(article).getByText(/Forge/)).toBeVisible();
        expect(within(article).getByText('December 24, 2026')).toHaveAttribute('datetime', POST.published_at);
        expect(within(article).getByText('A person <b>approves</b> it.')).toBeVisible();
        expect(screen.getByText(/Guildmasters are automated agents of Citadel Nexus/)).toBeVisible();
        expect(screen.getByRole('heading', { name: 'What counts as a verified outcome?' })).toBeVisible();
        await waitFor(() => {
            const schema = JSON.parse(document.getElementById('page-schema').textContent);
            expect(schema.find((entry) => entry.headline === POST.title)).toMatchObject({
                '@type': 'BlogPosting', datePublished: POST.published_at,
            });
        });
    });

    it('scrolls to the post a link names once the post has loaded', async () => {
        const scroll = vi.fn();
        const before = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = scroll;
        window.location.hash = POST.id;
        try {
            renderBlog(() => feed([POST]));
            await waitFor(() => expect(scroll).toHaveBeenCalled());
            expect(scroll.mock.contexts[0].id).toBe(POST.id);
        } finally {
            Element.prototype.scrollIntoView = before;
        }
    });

    it.each([
        ['no posts', () => feed([])],
        ['the site shell instead of JSON', () => new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } })],
        ['an error', () => Response.json({}, { status: 502 })],
        ['another shape', () => Response.json({ posts: [POST] })],
        ['a post without text', () => feed([{ ...POST, paragraphs: [] }])],
        ['a failed read', () => { throw new Error('offline'); }],
    ])('keeps the two notes and adds nothing for %s', async (_name, answer) => {
        const read = renderBlog(answer);
        await waitFor(() => expect(read).toHaveBeenCalled());
        await new Promise((done) => { setTimeout(done, 0); });
        expect(screen.queryByText('From the guildmasters')).not.toBeInTheDocument();
        expect(screen.getAllByRole('article')).toHaveLength(2);
    });
});
