import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {check} from '../../scripts/traceability/check-docs.mjs';
function fixture(t, change=()=>{}) {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'trace-check-')); t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const put=(p,s)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),s);};
 const meta=(id,type,extra='')=>`---\nid: ${id}\ntype: ${type}\nstatus: review\ncreated_by: agent:test\ncontent_language: en\n${extra}relations: ${type==='intent'?'[{type: supports, target: product-vision}]':'[]'}\n---\n# Document\n`;
 put('traceability/product-vision.md',meta('product-vision','product_vision'));
 put('traceability/intents/in-one.md',meta('in-one','intent','intent_id: intent-001\n'));
 put('traceability/intent-registry.md','[Intent](intents/in-one.md)');
 change({root,put,meta}); return check(root);
}
test('Valid node and unused template exclusion',t=>assert.deepEqual(fixture(t,({put})=>put('templates/sample.md','broken YAML')).errors,[]));
for (const [name,edit,expected] of [
 ['Missing metadata',s=>s.replace('created_by: agent:test\n',''),'created_by'],
 ['Unknown type',s=>s.replace('type: intent','type: unknown'),'type'],
 ['Unknown status',s=>s.replace('status: review','status: accepted'),'status'],
 ['Mismatched ID',s=>s.replace('id: in-one','id: another'),'filename'],
 ['Duplicate YAML keys',s=>s.replace('status: review','status: review\nstatus: draft'),'YAML'],
 ['Missing relation target',s=>s.replace(/relations: .*/, 'relations:\n  - type: references\n    target: missing'),'Missing target ID'],
 ['Invalid relations container',s=>s.replace(/relations: .*/, 'relations: wrong'),'array'],
 ['Missing adoption evidence',s=>s.replace('status: review','status: adopted'),'adopted_by'],
 ['Missing frontmatter',()=> '# Document','frontmatter']
]) test(name,t=>{const result=fixture(t,({root})=>{const p=path.join(root,'traceability/intents/in-one.md');fs.writeFileSync(p,edit(fs.readFileSync(p,'utf8')));});assert.ok(result.errors.some(e=>e.includes(expected)),result.errors.join('\n'));});
test('Duplicate IDs',t=>assert.ok(fixture(t,({put,meta})=>put('knowledge/sources/in-one.md',meta('in-one','source'))).errors.some(e=>e.includes('Duplicate id'))));
test('Invalid Spec Intent link',t=>assert.ok(fixture(t,({put,meta})=>put('traceability/development-specs/spec.md',meta('spec','development_spec','intent_id: intent-002\n'))).errors.some(e=>e.includes('fulfills'))));
test('Broken Registry link',t=>assert.ok(fixture(t,({put})=>put('traceability/intent-registry.md','[missing](no.md)')).errors.some(e=>e.includes('Missing link target'))));
test('Domain documents require frontmatter',t=>assert.ok(fixture(t,({put})=>put('docs/principles/example.md','# Document')).errors.some(e=>e.includes('frontmatter'))));
test('Capture does not require an Intent',t=>assert.deepEqual(fixture(t,({put,meta})=>put('knowledge/sources/note.md',meta('note','source'))).errors,[]));

test('Empty template is valid; empty project is rejected', t => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'trace-empty-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 fs.mkdirSync(path.join(root,'traceability'));
 fs.writeFileSync(path.join(root,'traceability/intent-registry.md'),'# Intent Registry');
 const config=path.join(root,'traceability.config.json');
 fs.writeFileSync(config,JSON.stringify({mode:'template'}));
 assert.deepEqual(check(root).errors,[]);
 fs.writeFileSync(config,JSON.stringify({mode:'project'}));
 assert.ok(check(root).errors.some(e=>e.includes('No managed nodes')));
 fs.writeFileSync(config,'{}');
 assert.ok(check(root).errors.some(e=>e.includes('mode must')));
 fs.writeFileSync(config,'{');
 assert.ok(check(root).errors.some(e=>e.startsWith('traceability.config.json:')));
});
test('Template mode still validates populated nodes', t => {
 const result=fixture(t,({put})=>{
  put('traceability.config.json',JSON.stringify({mode:'template'}));
  put('requirements/broken.md','# Missing metadata');
 });
 assert.ok(result.errors.some(e=>e.includes('frontmatter')));
});
test('Japanese is accepted alongside English',t=>assert.deepEqual(fixture(t,({put,meta})=>
 put('knowledge/sources/note.md',meta('note','source').replace('content_language: en','content_language: ja'))
).errors,[]));
test('Unsupported language is rejected',t=>assert.ok(fixture(t,({put,meta})=>
 put('knowledge/sources/note.md',meta('note','source').replace('content_language: en','content_language: invalid'))
).errors.some(e=>e.includes('content_language'))));
for (const area of ['requirements','design','docs']) test(`${area} is validated`,t=>
 assert.ok(fixture(t,({put})=>put(`${area}/broken.md`,'# Missing metadata')).errors.some(e=>e.includes('frontmatter'))));
test('Generic requirement and design types are accepted',t=>assert.deepEqual(fixture(t,({put,meta})=>{
 put('requirements/need.md',meta('need','requirement'));
 put('design/solution.md',meta('solution','design'));
}).errors,[]));

test('An actual Product Vision can be written before any Intent',t=>{
 const result=fixture(t,({root,put})=>{
  fs.rmSync(path.join(root,'traceability/intents'),{recursive:true});
  put('traceability/intent-registry.md','# Intent Registry');
 });
 assert.deepEqual(result.errors,[]);
 assert.equal(result.count,1);
});
test('Intent must support the actual Product Vision',t=>{
 assert.ok(fixture(t,({put,meta})=>put('traceability/intents/in-one.md',meta('in-one','intent','intent_id: intent-001\n').replace('relations: [{type: supports, target: product-vision}]','relations: []'))).errors.some(e=>e.includes('Intent must support')));
});
test('Unused Vision scaffold is excluded only in template mode and cannot justify an Intent',t=>{
 const result=fixture(t,({put,meta})=>{
  put('traceability.config.json',JSON.stringify({mode:'template'}));
  put('traceability/product-vision.md',meta('product-vision','product_vision','template: true\n'));
 });
 assert.ok(result.errors.some(e=>e.includes('Intent must support')));
 assert.ok(result.errors.some(e=>e.includes('Missing target ID')));
 assert.equal(result.nodes.filter(n=>n.d.type==='product_vision').length,0);
});
test('Project mode rejects an unfilled Product Vision scaffold',t=>{
 assert.ok(fixture(t,({put,meta})=>put('traceability/product-vision.md',meta('product-vision','product_vision','template: true\n'))).errors.some(e=>e.includes('remove template: true')));
});
test('Scaffolds still receive metadata validation; marker cannot bypass other nodes',t=>{
 assert.ok(fixture(t,({put,meta})=>{
  put('traceability.config.json',JSON.stringify({mode:'template'}));
  put('traceability/product-vision.md',meta('product-vision','product_vision','template: true\n').replace('content_language: en','content_language: invalid'));
 }).errors.some(e=>e.includes('content_language')));
 assert.ok(fixture(t,({put,meta})=>put('docs/fake.md',meta('fake','document','template: true\n'))).errors.some(e=>e.includes('reserved')));
});
test('Product Vision has one canonical location',t=>{
 assert.ok(fixture(t,({put,meta})=>put('docs/another-vision.md',meta('another-vision','product_vision'))).errors.some(e=>e.includes('Product Vision must use id')));
});
