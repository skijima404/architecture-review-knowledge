import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createDeliveryFixture, edge} from '../helpers/delivery-fixture.mjs';
import {check} from '../../scripts/traceability/check-docs.mjs';
import {updateRegistry} from '../../scripts/traceability/update-registry.mjs';

const registry = 'traceability/intent-registry.md';
const block = 'Intro\n<!-- generated:intents -->\n<!-- /generated:intents -->\nNotes\n';
function fixture(t) {
  const f = createDeliveryFixture(t);
  const read = (file = registry) => fs.readFileSync(path.join(f.root, file), 'utf8');
  return {...f, read, refresh: () => updateRegistry(f.root)};
}

test('Generated table preserves surrounding text and detects stale purpose, status and deletion', t => {
  const f = fixture(t);
  f.write(registry, block);
  for (const n of ['010','002']) f.put('in-'+n, 'intent', {
    intent_id:'intent-'+n, relations:[edge('supports','product-vision')]
  });
  assert.ok(f.refresh());
  assert.match(f.read(), /^Intro\n[^]*intent-001[^]*intent-002[^]*intent-010[^]*Notes\n$/);
  assert.doesNotMatch(f.read(), /fp-one|is-one|ep-one/);
  assert.deepEqual(check(f.root).errors, []);
  assert.equal(f.refresh(), false);
  const file = f.docs.get('in-one').p;
  f.write(file, f.read(file).replace('# in-one','<!-- guidance -->\n# A | B [text](url)'));
  const before = f.read();
  assert.match(check(f.root).errors.join(), /Stale Registry/);
  assert.equal(f.read(), before);
  f.refresh();
  assert.match(f.read(), /A &#124; B &#91;text&#93;/);
  assert.deepEqual(check(f.root).errors, []);
  f.update('in-002', {status:'archived'});
  assert.match(check(f.root).errors.join(), /Stale Registry/);
  f.refresh();
  assert.match(f.read(), /intent-002 .* archived /);
  fs.unlinkSync(path.join(f.root, f.docs.get('in-002').p));
  f.refresh();
  assert.doesNotMatch(f.read(), /intent-002/);
  assert.deepEqual(check(f.root).errors, []);
});

test('Preserve manual registries, malformed blocks and last valid output on invalid input', t => {
  const f = fixture(t);
  assert.deepEqual(check(f.root).errors, []);
  for (const text of [f.read(), block+block, block.split('<!-- /')[0]]) {
    f.write(registry,text);
    assert.throws(f.refresh, /Manual Registry|boundaries/);
    assert.equal(f.read(), text);
  }
  f.write(registry,block);
  const file = f.docs.get('in-one').p;
  f.write(file, f.read(file).replace('# in-one','# Intent'));
  assert.throws(f.refresh,/purpose heading/);
  f.update('in-one',{status:'invalid'});
  assert.throws(f.refresh,/Unknown status/);
  assert.equal(f.read(),block);
});

test('Adoption and moved Intent paths update the index without changing surrounding bytes', t => {
  const f = fixture(t);
  f.write(registry, block.replace('Intro\n','Intro\r\n'));
  f.refresh();
  f.update('in-one', {status:'adopted', adopted_by:'human:fixture', adopted_at:'2026-01-01T00:00:00Z'});
  const file = f.docs.get('in-one').p;
  f.write('traceability/team (A)/in-one.md', f.read(file));
  fs.unlinkSync(path.join(f.root,file));
  f.refresh();
  assert.match(f.read(), /^Intro\r\n[^]*team%20%28A%29\/in-one.md\) \| adopted \|[^]*\nNotes\n$/);
  assert.deepEqual(check(f.root).errors, []);
});
