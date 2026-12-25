import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createDeliveryFixture, edge} from '../helpers/delivery-fixture.mjs';
import {check} from '../../scripts/traceability/check-docs.mjs';
import {updateRegistry} from '../../scripts/traceability/update-registry.mjs';
import {impact} from '../../scripts/traceability/impact.mjs';

function tracks(t) {
  const f = createDeliveryFixture(t);
  const abs = p => path.join(f.root, 'traceability', p);
  const read = p => fs.readFileSync(abs(p), 'utf8');
  const write = (p, s) => f.write('traceability/'+p, s);
  const product = 'product/intent-registry.md';
  const engineering = 'engineering/intent-registry.md';
  const block = '<!-- generated:intents -->\n<!-- /generated:intents -->\n';
  fs.unlinkSync(abs('intent-registry.md'));
  write(product, block);
  write(engineering, block);
  const intent_id = 'intent-002';
  f.put('in-two','intent',{intent_id,relations:[edge('supports','product-vision')]});
  f.update('ep-one',{intent_id,relations:[edge('fulfills','in-two')]});
  f.put('is-two','implementation_spec',{intent_id,
    relations:[edge('fulfills','in-two'),edge('fulfills','ep-one')],
    assets:['skills/sample/SKILL.md'],verification_assets:['tests/acceptance.md']});
  for (const [id,{p,d}] of f.docs) {
    if (!d.intent_id) continue;
    const track = d.intent_id === intent_id ? 'engineering' : 'product';
    const dir = d.type.endsWith('_proposal') ? 'proposals' : path.basename(path.dirname(p));
    fs.mkdirSync(abs(track+'/'+dir), {recursive:true});
    fs.renameSync(path.join(f.root,p), abs(track+'/'+dir+'/'+id+'.md'));
  }
  return {root:f.root, abs, read, write, product, engineering};
}

test('Separate Intent indexes share one dependency graph and one ID space', t => {
  const {root, read, write, product, engineering} = tracks(t);
  assert.ok(updateRegistry(root));
  assert.equal(updateRegistry(root),false);
  assert.deepEqual(check(root).errors,[]);
  assert.match(read(product), /intent-001.*\(intents\/in-one.md\)/);
  assert.doesNotMatch(read(product), /intent-002/);
  assert.match(read(engineering), /intent-002/);
  assert.doesNotMatch(read(engineering), /intent-001/);
  assert.ok(impact(root,'ep-one').candidates.some(c => c.id === 'fp-one' && c.relation === 'depends_on'));
  const file = 'engineering/intents/in-two.md';
  write(file, read(file).replace('intent-002','intent-001'));
  assert.throws(() => updateRegistry(root), /Duplicate intent_id/);
});

test('Reject a misplaced Spec and a Feature reclassified without moving its Intent', t => {
  const {root, abs, read, write} = tracks(t);
  fs.renameSync(abs('product/implementation-specs/is-one.md'),abs('engineering/implementation-specs/is-one.md'));
  const file = 'product/proposals/fp-one.md';
  write(file,read(file).replace('feature_proposal','enabler_proposal'));
  const errors = check(root).errors.join('\n');
  assert.match(errors,/share its Intent track/);
  assert.match(errors,/Enabler Proposals in Engineering/);
});

test('A missing or malformed second index prevents generation of either table', t => {
  const {root,abs,read,write,product,engineering} = tracks(t);
  const before = read(product);
  write(engineering,'<!-- generated:intents -->');
  assert.throws(() => updateRegistry(root), /boundaries/);
  assert.equal(read(product),before);
  fs.unlinkSync(abs(engineering));
  assert.match(check(root).errors.join(),/Missing Registry/);
  assert.throws(() => updateRegistry(root), /ENOENT/);
  assert.equal(read(product),before);
});

test('Value Stream impact reaches the Spec and shared Proposals retain cross-track dependencies', t => {
  const {root, read, write} = tracks(t);
  const form = name => fs.readFileSync(new URL('../../templates/'+name+'-template.md', import.meta.url), 'utf8');
  write('value-streams/vs-search.md', form('value-stream').replace('replace-with-stable-id','vs-search')
    .replace('# 一連の作業で得たい成果を記入','# Find a document')
    .replace('## 例外と復旧','| step-02 | User | Query | Search | Matching documents returned to user |\n\n## 例外と復旧'));
  const file = 'product/proposals/fp-one.md';
  write(file,form('capability-proposal').replace('replace-with-stable-id','fp-one')
    .replace('replace-with-intent-node-id','in-one\n  - type: supports\n    target: vs-search\n  - type: depends_on\n    target: ep-one')
    .replace('# 提案する解決策を記入','# Document search')
    .replace('## 非機能要件','| req-01 | Return matching documents | vs-search#step-02 | Exact title finds its document |\n\n## 非機能要件'));
  updateRegistry(root);
  assert.deepEqual(check(root).errors,[]); // Mixed old and new Proposals.
  const enabler = 'engineering/proposals/ep-one.md';
  write(enabler,read(enabler).replace('enabler_proposal','capability_proposal'));
  assert.deepEqual(check(root).errors,[]);
  assert.deepEqual(impact(root,'vs-search').candidates.map(c=>c.id).sort(),['fp-one','is-one']);
  assert.ok(impact(root,'ep-one').candidates.some(c=>c.id === 'fp-one'));
  write(file,read(file).replace('target: in-one','target: in-two'));
  assert.match(check(root).errors.join(),/Intent with the same intent_id/);
});

test('Shared Proposal needs an owning track and cannot be replaced by a domain proposal', t => {
  const legacy = createDeliveryFixture(t);
  legacy.update('fp-one',{type:'capability_proposal'});
  assert.match(check(legacy.root).errors.join(),/requires Product or Engineering/);
  const {root,read,write} = tracks(t);
  const file = 'product/proposals/fp-one.md';
  write(file,read(file).replace('feature_proposal','proposal'));
  assert.match(check(root).errors.join(),/Proposal with the same intent_id/);
});

function scenario(track) {
  const key = track === 'product' ? 'one' : 'two';
  return fs.readFileSync(new URL('../../templates/process-design-template.md',import.meta.url),'utf8')
    .replace('replace-with-stable-id','pd-'+key)
    .replace('intent-001', key === 'one' ? 'intent-001' : 'intent-002')
    .replace('replace-with-intent-node-id','in-'+key)
    .replace('replace-with-proposal-node-id',key === 'one' ? 'fp-one' : 'ep-one');
}

test('Optional Process Designs connect multiple Proposals to a Spec across both tracks', t => {
  const {root,read,write} = tracks(t);
  const proposal = 'product/proposals/fp-one.md';
  write(proposal,read(proposal).replace('feature_proposal','capability_proposal'));
  write('product/process-designs/pd-one.md',scenario('product').replace('target: fp-one',
    'target: fp-one\n  - type: informed_by\n    target: ep-one'));
  write('engineering/process-designs/pd-two.md',scenario('engineering'));
  const spec = 'product/implementation-specs/is-one.md';
  write(spec,read(spec).replace('relations:', 'relations:\n  - type: informed_by\n    target: pd-one'));
  updateRegistry(root);
  assert.deepEqual(check(root).errors,[]);
  for (const id of ['fp-one','ep-one']) {
    assert.ok(impact(root,id).candidates.some(c=>c.id==='pd-one'));
  }
  assert.ok(impact(root,'pd-one').candidates.some(c=>c.id==='is-one'));
  write(spec,read(spec).replace('target: fp-one','target: pd-one'));
  assert.match(check(root).errors.join(),/Proposal with the same intent_id/);
});

test('Process Design must match its track, Intent and at least one owning Proposal', t => {
  const {root,write,abs} = tracks(t);
  updateRegistry(root);
  const file = 'product/process-designs/pd-one.md';
  const body = scenario('product');
  for (const target of ['ep-one','in-one','is-one']) {
    write(file,body.replace('target: fp-one','target: '+target));
    assert.match(check(root).errors.join(), /Process Design requires informed_by/);
  }
  write(file,body.replace('target: in-one','target: in-two'));
  assert.match(check(root).errors.join(),/fulfills edge to an Intent/);
  fs.unlinkSync(abs(file));
  write('engineering/process-designs/pd-one.md',body);
  assert.match(check(root).errors.join(),/share its Intent track/);
});
