import { copyFileSync, writeFileSync } from 'node:fs';

/**
 * Prepares apps/web/dist for GitHub Pages:
 *
 * 1. 404.html — an exact copy of index.html. Pages serves this file for any
 *    unknown path, which is what lets the client-side router own deep links
 *    like /Antony-course-selling/courses/foo on refresh.
 * 2. .nojekyll — opts out of Jekyll so every asset is served as-is.
 */
const dist = new URL('../apps/web/dist/', import.meta.url);

copyFileSync(new URL('index.html', dist), new URL('404.html', dist));
writeFileSync(new URL('.nojekyll', dist), '');
