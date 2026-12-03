// Datasets and pages beside the main price table: non-text model prices (media.json, /prices/media.html) and
// open-weight models across hosting platforms (/prices/hosting.html), free API quotas (free.json, /prices/free.html).
import { readFileSync, writeFileSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../lib.mjs';
import { loadMedia, buildMedia, mediaCsv } from './media.mjs';
import { renderMediaPages } from './media-page.mjs';
import { renderHostingPages } from './hosting-page.mjs';
import { loadFree, buildFree, buildRouter } from './free.mjs';
import { renderFreePages } from './free-page.mjs';

export function validateExtras() {
  const media = loadMedia();
  return { errors: [...media.errors, ...loadFree().errors], count: media.docs.reduce((n, d) => n + d.models.length, 0) };
}

function check(ajv, schemaFile, data, label) {
  const valid = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schema', schemaFile), 'utf8')));
  if (!valid(data)) {
    for (const e of valid.errors.slice(0, 50)) console.error(`✗ ${label} ${e.instancePath} ${e.message}`);
    process.exit(1);
  }
}

// Writes the extra data files into dist/v1 and the pages into dist. Exits on a source or schema error.
export function buildExtras({ ajv, fx, models, offersSet, openWeights, dist, siteUrl, repoUrl, generatedAt, rank }) {
  const mediaSrc = loadMedia();
  if (mediaSrc.errors.length) {
    for (const e of mediaSrc.errors) console.error('✗ ' + e);
    process.exit(1);
  }
  const media = buildMedia(mediaSrc.docs, fx, { homepage: siteUrl, repository: repoUrl, generatedAt, rank });
  check(ajv, 'media.schema.json', media, 'media.json');
  writeFileSync(join(dist, 'v1', 'media.json'), JSON.stringify(media, null, 1) + '\n');
  writeFileSync(join(dist, 'v1', 'media.csv'), mediaCsv(media));
  cpSync(join(ROOT, 'schema', 'media.schema.json'), join(dist, 'v1', 'media.schema.json'));
  cpSync(join(ROOT, 'schema', 'media-source.schema.json'), join(dist, 'v1', 'media-source.schema.json'));
  renderMediaPages({ media, dist, siteUrl });
  const open = renderHostingPages({ models, offersSet, openWeights, dist, siteUrl });
  const freeSrc = loadFree();
  if (freeSrc.errors.length) {
    for (const e of freeSrc.errors) console.error('✗ ' + e);
    process.exit(1);
  }
  const free = buildFree(freeSrc.docs, { homepage: siteUrl, repository: repoUrl, generatedAt, rank });
  check(ajv, 'free.schema.json', free, 'free.json');
  writeFileSync(join(dist, 'v1', 'free.json'), JSON.stringify(free, null, 1) + '\n');
  cpSync(join(ROOT, 'schema', 'free.schema.json'), join(dist, 'v1', 'free.schema.json'));
  const router = buildRouter(freeSrc.docs, { generatedAt });
  check(ajv, 'free-router.schema.json', router, 'free-router.json');
  writeFileSync(join(dist, 'v1', 'free-router.json'), JSON.stringify(router, null, 1) + '\n');
  cpSync(join(ROOT, 'schema', 'free-router.schema.json'), join(dist, 'v1', 'free-router.schema.json'));
  cpSync(join(ROOT, 'schema', 'free-source.schema.json'), join(dist, 'v1', 'free-source.schema.json'));
  renderFreePages({ free, router, dist, siteUrl });
  return `${media.models.length} media models; ${open} open models on the hosting page; ${free.offers.length} free offers`;
}
