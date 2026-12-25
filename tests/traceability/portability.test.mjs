import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createDeliveryFixture} from '../helpers/delivery-fixture.mjs';
import {impact} from '../../scripts/traceability/impact.mjs';
import {findPython} from '../../scripts/check-knowledge.mjs';
import {check} from '../../scripts/traceability/check-docs.mjs';
import {updateRegistry} from '../../scripts/traceability/update-registry.mjs';

test('PowerShell paths resolve like repository paths for documents, assets and tests', t => {
  const f = createDeliveryFixture(t);
  for (const file of [f.docs.get('in-one').p,'skills/sample/SKILL.md','tests/acceptance.md']) {
    const normal = impact(f.root,file);
    assert.ok(normal.candidates.length);
    assert.deepEqual(impact(f.root,'.\\'+file.replaceAll('/','\\')), normal);
    assert.ok(normal.candidates.every(c => !c.file.includes('\\') && !c.via.includes('\\')));
  }
  for (const bad of ['..\\x','C:\\skills\\sample\\SKILL.md','\\\\host\\share\\x']) {
    assert.throws(()=>impact(f.root,bad),/Not a current registered/);
  }
});

test('CRLF index round trips with a Japanese heading', t => {
  const f=createDeliveryFixture(t);
  const index='traceability/intent-registry.md';
  const doc=f.docs.get('in-one').p;
  f.write(doc,fs.readFileSync(path.join(f.root,doc),'utf8').replace('# in-one','# 初めての開発').replaceAll('\n','\r\n'));
  f.write(index,'<!-- generated:intents -->\r\n<!-- /generated:intents -->\r\n');
  assert.ok(updateRegistry(f.root));
  const actual=fs.readFileSync(path.join(f.root,index),'utf8');
  assert.match(actual,/初めての開発/);
  assert.doesNotMatch(actual,/(?<!\r)\n/);
  assert.deepEqual(check(f.root).errors,[]);
  assert.equal(updateRegistry(f.root),false);
});

test('Python discovery handles the Windows launcher, missing commands and Python 2', () => {
  const ok={status:0,stdout:'3\r\n'};
  assert.deepEqual(findPython('win32',()=>ok),['py','-3']);
  assert.deepEqual(findPython('win32',cmd=>cmd==='python'?ok:{status:null}),['python']);
  assert.deepEqual(findPython('win32',cmd=>cmd==='python3'?ok:{status:0,stdout:'2'}),['python3']);
  assert.deepEqual(findPython('darwin',()=>ok),['python3']);
  assert.throws(()=>findPython('win32',()=>({status:null})),/Python 3/);
});
