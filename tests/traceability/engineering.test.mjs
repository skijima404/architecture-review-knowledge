import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import {check} from '../../scripts/traceability/check-docs.mjs';
import {impact} from '../../scripts/traceability/impact.mjs';
import {updateRegistry} from '../../scripts/traceability/update-registry.mjs';

function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'engineering-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  fs.cpSync('traceability', path.join(root,'traceability'), {recursive:true});
  fs.copyFileSync('traceability.config.json', path.join(root,'traceability.config.json'));
  // Stand in for registered files without copying knowledge or invoking tools.
  const project = check(process.cwd());
  assert.deepEqual(project.errors, []);
  for (const {d} of project.nodes.filter(n => n.d.type === 'implementation_spec')) {
    for (const file of [...(d.assets ?? []), ...(d.verification_assets ?? [])]) {
      const dest = path.join(root,file);
      if (fs.existsSync(dest)) continue;
      fs.mkdirSync(path.dirname(dest), {recursive:true});
      fs.writeFileSync(dest,'');
    }
  }
  for (const dir of ['knowledge/raw-notes','docs/adr']) {
    fs.mkdirSync(path.join(root,dir),{recursive:true});
    fs.writeFileSync(path.join(root,dir,'example.md'),'# Outside Engineering');
  }
  assert.deepEqual(check(root).errors, []);
  return root;
}

test('Engineering resolves Skill ownership and excludes domain Markdown', t => {
  const root = workspace(t);
  const result = impact(root,'skills/develop-harness/SKILL.md');
  assert.ok(result.candidates.some(c => c.id === 'is-harness-development'));
  assert.ok(check(root).nodes.every(n => n.file.startsWith(path.join(root,'traceability')+path.sep)));
  fs.mkdirSync(path.join(root,'traceability/product'));
  assert.match(check(root).errors.join(), /only accepts the Engineering track/);
});

test('Engineering detects stale headings, regenerates once and rejects missing evidence', t => {
  const root = workspace(t);
  const intent = path.join(root,'traceability/engineering/intents/intent-001.md');
  fs.writeFileSync(intent,fs.readFileSync(intent,'utf8').replace(/^# /m,'# Updated '));
  assert.match(check(root).errors.join(),/Stale Registry/);
  assert.ok(updateRegistry(root));
  assert.deepEqual(check(root).errors,[]);
  assert.ok(!updateRegistry(root));
  const evidence = path.join(root,'tests/contribution/harness.md');
  fs.unlinkSync(evidence);
  assert.match(check(root).errors.join(),/harness.md/);
  fs.writeFileSync(evidence,'Restored');
  assert.deepEqual(check(root).errors,[]);
});

test('newcomer summary lists each verification path once', () => {
  const output = execFileSync(process.execPath, ['scripts/traceability/impact.mjs',
    '--summary','skills/develop-harness/SKILL.md'], {encoding:'utf8'});
  assert.match(output,/is-harness-development/);
  assert.equal(output.split('tests/contribution/harness.md').length, 2);
});
