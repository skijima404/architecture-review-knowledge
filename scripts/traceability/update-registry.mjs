import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkNodes} from './check-docs.mjs';
import {generatedRegistry, registryGroups} from './registry.mjs';

export function updateRegistry(root) {
  const {errors, nodes, engineering} = checkNodes(root);
  const groups = registryGroups(root, nodes, errors, engineering);
  if (errors.length) throw new Error(errors.join('\n'));
  const changes = [];
  for (const {file, intents} of groups) {
    if (fs.lstatSync(path.join(root, 'traceability')).isSymbolicLink() ||
        fs.lstatSync(path.dirname(file)).isSymbolicLink() || !fs.lstatSync(file).isFile())
      throw new Error('Registry must be a regular file inside traceability');
    const text = fs.readFileSync(file, 'utf8');
    const next = generatedRegistry(file, text, intents);
    if (next === null) throw new Error('Manual Registry preserved. See scripts/traceability/README.md for migration.');
    if (text !== next) changes.push({file, next});
  }
  // Validate both tables before modifying either.
  for (const {file, next} of changes) fs.writeFileSync(file, next);
  return changes.length > 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 2) throw new Error('Usage: npm run registry');
    const root = fileURLToPath(new URL('../../', import.meta.url));
    console.log(updateRegistry(root) ? 'Registry updated.' : 'Registry current.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
