// Print the model ids, names and aliases already in the dataset, for deploy/server/almanac-live.py --known.
//   node news/scripts/known.mjs > known.json
import { loadAll } from '../../prices/scripts/lib.mjs';

const { providers, platforms } = loadAll();
const models = [];
for (const d of [...providers, ...platforms]) {
  for (const m of d.models) {
    models.push({ id: m.id, name: m.name, aliases: m.aliases || [] });
    if (m.canonical) models.push({ id: m.canonical.split('/').slice(1).join('/'), name: m.name, aliases: [] });
  }
}
process.stdout.write(JSON.stringify({ models }) + '\n');
