import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));

export function findPython(platform = process.platform, run = spawnSync) {
  const candidates = platform === 'win32'
    ? [['py', '-3'], ['python'], ['python3']]
    : [['python3'], ['python']];
  for (const [command, ...args] of candidates) {
    const probe = run(command, [...args, '-c', 'import sys; print(sys.version_info.major)'],
      {cwd: root, encoding: 'utf8', windowsHide: true});
    if (probe.status === 0 && probe.stdout.trim() === '3') return [command, ...args];
  }
  throw new Error('Python 3 が見つかりません。Windows では py -3 または python、その他の環境では python3 を確認してください。');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [command, ...args] = findPython();
    const result = spawnSync(command, [...args, 'scripts/validate_repository.py'],
      {cwd: root, stdio: 'inherit'});
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
