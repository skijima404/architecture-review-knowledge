import {test} from 'node:test';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createDeliveryFixture,edge} from '../helpers/delivery-fixture.mjs';
import {check} from '../../scripts/traceability/check-docs.mjs';
import {impact as currentImpact} from '../../scripts/traceability/impact.mjs';
import {impact,snapshot,validateBaseline} from '../../scripts/traceability/graph.mjs';

test('Purpose/capability/realization/file chain is valid',t=>{
 const {root}=createDeliveryFixture(t);assert.deepEqual(check(root).errors,[]);
});
for (const type of ['feature_proposal','enabler_proposal']) test(`${type} needs a matching Intent without Registry registration`,t=>{
 const f=createDeliveryFixture(t);const id=type==='feature_proposal'?'fp-one':'ep-one';
 f.update(id,{relations:[]});assert.ok(check(f.root).errors.some(e=>e.includes('Intent with the same intent_id')));
 f.update(id,{relations:[edge('fulfills','in-one')],intent_id:'intent-002'});assert.ok(check(f.root).errors.some(e=>e.includes('Intent with the same intent_id')));
 f.update(id,{intent_id:'intent-001'});f.write('traceability/intent-registry.md','[Intent](intents/in-one.md)');
 assert.deepEqual(check(f.root).errors,[]);
});
test('Implementation Spec needs both matching purpose and capability',t=>{
 const f=createDeliveryFixture(t);f.update('is-one',{relations:[edge('fulfills','in-one')]});
 assert.ok(check(f.root).errors.some(e=>e.includes('Proposal with the same intent_id')));
 f.update('is-one',{relations:[edge('fulfills','fp-one')]});
 assert.ok(check(f.root).errors.some(e=>e.includes('Intent with the same intent_id')));
});
test('Wrong-intent Proposal cannot be the only capability target',t=>{
 const f=createDeliveryFixture(t);f.put('in-two','intent',{intent_id:'intent-002',relations:[edge('supports','product-vision')]});
 f.put('ep-two','enabler_proposal',{intent_id:'intent-002',relations:[edge('fulfills','in-two')]});f.register();
 f.update('is-one',{relations:[edge('fulfills','in-one'),edge('fulfills','ep-two')]});
 assert.ok(check(f.root).errors.some(e=>e.includes('Proposal with the same intent_id')));
});
test('One realization may fulfill multiple capabilities, including explicit cross-intent scope',t=>{
 const f=createDeliveryFixture(t);f.put('in-two','intent',{intent_id:'intent-002',relations:[edge('supports','product-vision')]});
 f.put('ep-two','enabler_proposal',{intent_id:'intent-002',relations:[edge('fulfills','in-two')]});f.register();
 f.update('is-one',{relations:[edge('fulfills','in-one'),edge('fulfills','fp-one'),edge('fulfills','ep-one'),edge('fulfills','ep-two')]});
 assert.deepEqual(check(f.root).errors,[]);
});
for(const key of ['assets','verification_assets']) test(`${key} requires nonempty existing files`,t=>{
 const f=createDeliveryFixture(t);const original=f.docs.get('is-one').d[key];
 for (const invalid of [undefined,[],{},['missing.md'],['tests']]) {
  f.update('is-one',{[key]:invalid});assert.ok(check(f.root).errors.some(e=>e.includes(key)));
 }
 f.update('is-one',{[key]:original});assert.deepEqual(check(f.root).errors,[]);
});
for(const p of ['../outside.md','/tmp/outside.md','a/../b.md','a//b.md','./a.md','a\\b.md','*.md','a?.md','[a].md','{a,b}.md','C:/a.md','file:outside.md','https://example.com/a.md']) test(`Unsafe registered path is rejected: ${p}`,t=>{
 const f=createDeliveryFixture(t);f.update('is-one',{assets:[p]});assert.ok(check(f.root).errors.some(e=>e.includes('normalized repository-relative')));
});
for (const [kind, target, link, asset] of [
 ['file','tests/acceptance.md','linked.md','linked.md'],
 ['dir','tests','linked-dir','linked-dir/acceptance.md']
]) {
 test('Reject registered paths through a '+kind+' link without requiring link privileges', t => {
  const f=createDeliveryFixture(t);
  const dest=path.join(f.root,link);
  try {
   fs.symlinkSync(path.join(f.root,target),dest,kind);
  } catch (error) {
   if (process.platform !== 'win32' || !['EPERM','EACCES'].includes(error.code)) throw error;
   t.diagnostic('No link privilege. Checking the link rejection branch with simulated lstat.');
   simulateLink(t,dest);
  }
  f.update('is-one',{assets:[asset]});
  assert.ok(check(f.root).errors.some(e=>e.includes('symbolic links')));
 });
}

function simulateLink(t, dest) {
 const original=fs.lstatSync;
 t.mock.method(fs,'lstatSync',(file,...args) =>
  file === dest ? {isSymbolicLink:()=>true} : original(file,...args));
}

test('Simulated intermediate link still triggers the validator on restricted machines', t => {
 const f=createDeliveryFixture(t);
 simulateLink(t,path.join(f.root,'skills'));
 assert.ok(check(f.root).errors.some(e=>e.includes('assets cannot use symbolic links')));
});
test('depends_on cycles and self-dependencies fail',t=>{
 const f=createDeliveryFixture(t);f.update('ep-one',{relations:[edge('fulfills','in-one'),edge('depends_on','fp-one')]});
 assert.ok(check(f.root).errors.some(e=>e.includes('Circular depends_on')));
 f.update('ep-one',{relations:[edge('fulfills','in-one'),edge('depends_on','ep-one')]});assert.ok(check(f.root).errors.some(e=>e.includes('Circular depends_on')));
});
test('Value Stream supports actual Vision; domain content does not require an Intent',t=>{
 const f=createDeliveryFixture(t);f.put('flow','value_stream');assert.ok(check(f.root).errors.some(e=>e.includes('Value Stream must support')));
 f.update('flow',{relations:[edge('supports','product-vision')]});f.put('domain-note','document');assert.deepEqual(check(f.root).errors,[]);
});
test('Legacy Spec is history-only; historical implementation paths may be absent but must be safe',t=>{
 const f=createDeliveryFixture(t);f.put('ds-old','development_spec',{intent_id:'intent-001',relations:[edge('fulfills','in-one')]});f.register();
 assert.ok(check(f.root).errors.some(e=>e.includes('legacy history only')));
 f.update('ds-old',{status:'superseded'});assert.deepEqual(check(f.root).errors,[]);
 f.update('is-one',{status:'archived',assets:['deleted.md'],verification_assets:['old-test.md']});assert.deepEqual(check(f.root).errors,[]);
 f.update('is-one',{assets:['../old.md']});assert.ok(check(f.root).errors.some(e=>e.includes('normalized repository-relative')));
});
test('Current impact finds dependents and exposes actual asset/verification lists',t=>{
 const f=createDeliveryFixture(t);const result=currentImpact(f.root,'ep-one');
 assert.ok(result.candidates.some(c=>c.id==='fp-one'));assert.ok(result.candidates.some(c=>c.id==='is-one'));
 assert.deepEqual(result.assets,['skills/sample/SKILL.md']);assert.deepEqual(result.verification_assets,['tests/acceptance.md']);
});
for(const p of ['skills/sample/SKILL.md','tests/acceptance.md']) test(`Current file impact traces ${p} back to its specification`,t=>{
 const f=createDeliveryFixture(t);const result=currentImpact(f.root,p);assert.ok(result.candidates.some(c=>c.id==='is-one'));
});
test('Current impact includes a seed Spec assets and excludes history',t=>{
 const f=createDeliveryFixture(t);assert.deepEqual(currentImpact(f.root,'is-one').assets,['skills/sample/SKILL.md']);
 f.put('ds-old','development_spec',{intent_id:'intent-001',status:'superseded',relations:[edge('fulfills','in-one')]});f.register();
 assert.ok(!currentImpact(f.root,'in-one').candidates.some(c=>c.id==='ds-old'));
 assert.throws(()=>currentImpact(f.root,'ds-old'),/Not a current registered/);
 assert.throws(()=>currentImpact(f.root,'unknown'),/Not a current registered/);
 f.update('fp-one',{relations:[edge('depends_on','missing')]});assert.throws(()=>currentImpact(f.root,'ep-one'),/Missing target ID/);
});
test('Snapshot comparison detects asset-only and verification-only changes',t=>{
 const f=createDeliveryFixture(t);const before=snapshot(f.root);validateBaseline(before);
 f.write('skills/sample/SKILL.md','# Changed workflow');const changed=snapshot(f.root);
 assert.ok(impact(changed,{baseline:before}).changes.some(c=>c.id==='is-one'&&c.change==='asset_changed'));
 const beforeCheck=snapshot(f.root);f.write('tests/acceptance.md','# Changed procedure');
 assert.ok(impact(snapshot(f.root),{baseline:beforeCheck}).changes.some(c=>c.id==='is-one'&&c.change==='asset_changed'));
});
test('Snapshot exposes depends_on routes and file lists while keeping legacy snapshots readable',t=>{
 const f=createDeliveryFixture(t);const current=snapshot(f.root);const result=impact(current,{ids:['ep-one']});
 assert.ok(result.candidates.some(c=>c.route.some(e=>e.type==='depends_on')));
 assert.deepEqual(result.candidates.find(c=>c.id==='is-one').verification_assets,['tests/acceptance.md']);
 const legacy=JSON.parse(JSON.stringify(current));for(const n of legacy.nodes){delete n.assets;delete n.verification_assets;delete n.asset_versions;}
 assert.doesNotThrow(()=>validateBaseline(legacy));assert.doesNotThrow(()=>impact(current,{baseline:legacy}));
});
test('Adoption metadata is per file and adopted specification does not require implementation completion',t=>{
 const f=createDeliveryFixture(t);f.update('fp-one',{status:'adopted',adopted_by:'human:reviewer',adopted_at:'2026-10-20T12:00:00+09:00'});
 assert.deepEqual(check(f.root).errors,[]);assert.equal(f.docs.get('is-one').d.status,'review');
 f.update('is-one',{status:'adopted',adopted_by:'agent:codex',adopted_at:'2026-10-20T12:00:00+09:00'});
 assert.ok(check(f.root).errors.some(e=>e.includes('human identifier')));
 f.update('is-one',{status:'review'});assert.ok(check(f.root).errors.some(e=>e.includes('Adoption metadata is only valid')));
});

test('Current-impact CLI rejects missing, extra, and unknown targets',()=>{
 const script=path.resolve('scripts/traceability/impact.mjs');
 assert.equal(spawnSync(process.execPath,[script],{encoding:'utf8'}).status,2);
 assert.equal(spawnSync(process.execPath,[script,'a','b'],{encoding:'utf8'}).status,2);
 assert.equal(spawnSync(process.execPath,[script,'unknown'],{encoding:'utf8'}).status,1);
});
test('Malformed optional snapshot file metadata is rejected',t=>{
 const f=createDeliveryFixture(t);const current=snapshot(f.root);
 for(const mutation of [n=>n.assets=['../escape'],n=>n.verification_assets='bad',n=>n.asset_versions={a:'not-a-hash'}]){
  const malformed=JSON.parse(JSON.stringify(current));mutation(malformed.nodes[0]);assert.throws(()=>validateBaseline(malformed));
 }
});

test('Registry is Intent-only while capability, realization, and file impact remain connected',t=>{
 const f=createDeliveryFixture(t);
 assert.deepEqual(check(f.root).errors,[]);
 const registry=fs.readFileSync(path.join(f.root,'traceability/intent-registry.md'),'utf8');
 assert.ok(registry.includes('in-one'));
 for(const id of ['fp-one','ep-one','is-one']) assert.ok(!registry.includes(id));
 const candidates=currentImpact(f.root,'in-one').candidates;
 for(const id of ['fp-one','ep-one','is-one']) assert.ok(candidates.some(c=>c.id===id));
 assert.ok(currentImpact(f.root,'skills/sample/SKILL.md').candidates.some(c=>c.id==='is-one'));
});
test('Missing Intent registration is still rejected',t=>{
 const f=createDeliveryFixture(t);f.write('traceability/intent-registry.md','# Intent Registry');
 assert.ok(check(f.root).errors.some(e=>e.includes('Unregistered intent')));
});
test('Historical Specs do not require Registry entries and retain relation validation',t=>{
 const f=createDeliveryFixture(t);
 f.put('ds-old','development_spec',{intent_id:'intent-001',status:'superseded',relations:[edge('fulfills','in-one')]});
 f.put('is-old','implementation_spec',{intent_id:'intent-001',status:'archived',assets:['deleted.md'],verification_assets:['old-test.md'],relations:[edge('fulfills','in-one'),edge('fulfills','fp-one')]});
 assert.deepEqual(check(f.root).errors,[]);
 f.update('ds-old',{relations:[]});assert.ok(check(f.root).errors.some(e=>e.includes('Intent with the same intent_id')));
});
