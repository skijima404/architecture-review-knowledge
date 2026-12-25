import {createDeliveryFixture} from '../helpers/delivery-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {snapshot,impact,validateBaseline} from '../../scripts/traceability/graph.mjs';
import {check} from '../../scripts/traceability/check-docs.mjs';
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'doc-graph-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const write=(p,s)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),s);};
 write('traceability/intent-registry.md','# Intent Registry');
 write('traceability.config.json',JSON.stringify({mode:'project'}));
 const put=(id,edges=[],body='Original',area='docs',status='review')=>{
  const adopted=status==='adopted'?'adopted_by: human:test\nadopted_at: 2026-10-19T12:00:00+09:00\n':'';
  write(`${area}/${id}.md`,`---\nid: ${id}\ntype: document\nstatus: ${status}\n${adopted}created_by: agent:test\ncontent_language: en\nrelations: ${JSON.stringify(edges)}\n---\n# ${id}\n${body}\n`);
 };
 return {root,put,write};
}
const edge=(type,target)=>({type,target});
test('Snapshot identifies bytes and paths and ignores fixtures',t=>{
 const {root,put,write}=fixture(t);put('a');write('tests/fixtures/broken.md','Not a node');
 const first=snapshot(root);assert.deepEqual(first.structural_errors,[]);assert.equal(first.nodes.length,1);
 assert.equal(first.nodes[0].path,'docs/a.md');assert.match(first.nodes[0].sha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(snapshot(root),first);
 put('a',[],'Changed');assert.notEqual(snapshot(root).nodes[0].sha256,first.nodes[0].sha256);
});
test('Changed source finds direct and indirect derivations without treating siblings as proof',t=>{
 const {root,put}=fixture(t);put('a');put('b',[edge('derived_from','a')]);put('c',[edge('derived_from','b')]);
 const before=snapshot(root);put('a',[],'Changed');const result=impact(snapshot(root),{baseline:before});
 assert.deepEqual(result.changes,[{id:'a',change:'changed'}]);
 assert.equal(result.candidates.find(c=>c.id==='b').distance,1);
 assert.equal(result.candidates.find(c=>c.id==='c').distance,2);
 assert.equal(result.candidates.find(c=>c.id==='c').route[0].direction,'reverse');
 assert.match(result.interpretation,/no automatic revisions/);
 assert.deepEqual(impact(snapshot(root),{ids:['c']}).candidates,[]);
});
test('Evidence changes reach supported claims and their dependents',t=>{
 const {root,put}=fixture(t);put('claim');put('evidence',[edge('supports','claim')]);put('derived',[edge('derived_from','claim')]);
 const r=impact(snapshot(root),{ids:['evidence']});assert.ok(r.candidates.some(c=>c.id==='derived'));
});
test('Context references and history do not expand',t=>{
 const {root,put}=fixture(t);put('a');put('b',[edge('references','a')]);put('c',[edge('derived_from','b')]);
 const r=impact(snapshot(root),{ids:['a']});assert.equal(r.candidates[0].kind,'context_only');assert.ok(!r.candidates.some(c=>c.id==='c'));
 put('b',[edge('supersedes','a')]);assert.ok(!impact(snapshot(root),{ids:['a']}).candidates.some(c=>c.id==='c'));
});
test('A semantic route is expanded even after a context-only encounter',t=>{
 const {root,put}=fixture(t);put('a');put('b',[edge('references','a')]);put('c',[edge('derived_from','a')]);
 put('d',[edge('derived_from','b')]);put('b',[edge('references','a'),edge('derived_from','c')]);
 const r=impact(snapshot(root),{ids:['a']});assert.equal(r.candidates.find(c=>c.id==='b').kind,'review_candidate');assert.ok(r.candidates.some(c=>c.id==='d'));
});
test('Deleted nodes remain seeds using the baseline edges and expose dangling links',t=>{
 const {root,put}=fixture(t);put('a');put('b',[edge('derived_from','a')]);const before=snapshot(root);
 fs.unlinkSync(path.join(root,'docs/a.md'));const r=impact(snapshot(root),{baseline:before});
 assert.deepEqual(r.changes,[{id:'a',change:'deleted'}]);assert.ok(r.candidates.some(c=>c.id==='b'));assert.ok(r.structural_errors.some(e=>e.includes('Missing target ID')));
});
test('Removed edges are still considered and moved IDs remain stable',t=>{
 const {root,put}=fixture(t);put('a');put('b',[edge('derived_from','a')]);const before=snapshot(root);
 put('b',[]);fs.mkdirSync(path.join(root,'design'));fs.renameSync(path.join(root,'docs/a.md'),path.join(root,'design/a.md'));
 const r=impact(snapshot(root),{baseline:before});assert.ok(r.candidates.some(c=>c.origin==='a'&&c.id==='b'));
 assert.ok(r.changes.some(c=>c.id==='a'&&c.change==='moved_or_changed'));
});
test('Adoption and files remain untouched by inspection',t=>{
 const {root,put}=fixture(t);put('a');put('b',[edge('derived_from','a')],'Adopted content','docs','adopted');
 const before=fs.readFileSync(path.join(root,'docs/b.md'),'utf8');impact(snapshot(root),{ids:['a']});
 assert.equal(fs.readFileSync(path.join(root,'docs/b.md'),'utf8'),before);assert.equal(snapshot(root).nodes.find(n=>n.id==='b').status,'adopted');
});
test('Bidirectional relations terminate in cycles without truth inheritance',t=>{
 const {root,put}=fixture(t);put('a',[edge('supports','b')]);put('b',[edge('supports','a')]);
 assert.deepEqual(check(root).errors,[]);assert.equal(impact(snapshot(root),{ids:['a']}).candidates.length,1);
});
for (const type of ['derived_from','supersedes']) test(`${type} cycles fail structure validation`,t=>{
 const {root,put}=fixture(t);put('a',[edge(type,'b')]);put('b',[edge(type,'a')]);
 assert.ok(check(root).errors.some(e=>e.includes(`Circular ${type}`)));
});
test('Unchanged baseline has no seeds; additions and multiple explicit IDs work',t=>{
 const {root,put}=fixture(t);put('a');const before=snapshot(root);assert.deepEqual(impact(before,{baseline:before}).seeds,[]);
 put('b');const now=snapshot(root);assert.deepEqual(impact(now,{baseline:before}).changes,[{id:'b',change:'added'}]);
 assert.deepEqual(impact(now,{ids:['a','b','a']}).seeds,['a','b']);
 assert.throws(()=>impact(now,{ids:['unknown']}),/Unknown node/);
});
test('Invalid baselines fail instead of yielding a false clean impact',t=>{
 const {root,put}=fixture(t);put('a');const valid=snapshot(root);validateBaseline(valid);
 for (const invalid of [{}, {...valid,schema_version:2}, {...valid,structural_errors:['broken']}, {...valid,nodes:[{...valid.nodes[0],sha256:'bad'}]}, {...valid,nodes:[...valid.nodes,...valid.nodes]}]) assert.throws(()=>impact(valid,{baseline:invalid}));
});
test('CLI rejects unknown commands and unknown IDs and emits pure JSON for snapshot',()=>{
 const script=path.resolve('scripts/traceability/graph.mjs');
 const ok=spawnSync(process.execPath,[script,'snapshot'],{encoding:'utf8'});assert.equal(ok.status,0);assert.equal(JSON.parse(ok.stdout).schema_version,1);
 const bad=spawnSync(process.execPath,[script,'not-a-command'],{encoding:'utf8'});assert.equal(bad.status,2);
 const missing=spawnSync(process.execPath,[script,'impact','--id','unknown'],{encoding:'utf8'});assert.equal(missing.status,2);
});

test('Product Vision change reaches capability and realization contracts',t=>{
 const {root}=createDeliveryFixture(t);
 const current=snapshot(root);assert.deepEqual(current.structural_errors,[]);
 const result=impact(current,{ids:['product-vision']});
 assert.equal(result.candidates.find(c=>c.id==='in-one').distance,1);
 assert.ok(result.candidates.some(c=>c.id==='fp-one'));
 assert.ok(result.candidates.some(c=>c.id==='is-one'));
});
