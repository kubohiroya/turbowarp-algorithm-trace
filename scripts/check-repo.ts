import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import policy from '../repo-policy.json' with {type: 'json'};
import pkg from '../package.json' with {type: 'json'};

assert.equal(pkg.name, '@kubohiroya/' + policy.productName.toLowerCase());
assert.equal(pkg.license.toLowerCase(), policy.licensePolicy);
assert.equal(pkg.repository.url, 'git+https://github.com/' + pkg.name.slice(1) + '.git');
assert.equal(pkg.engines.node, '>=' + policy.node.minimum);
assert.equal((await readFile('.nvmrc', 'utf8')).trim(), '26');
assert.equal(pkg.packageManager, policy.packageManager + '@11.28.8');
assert.match(await readFile('LICENSE', 'utf8'), /Mozilla Public License Version 2\.0/);
assert.doesNotMatch(await readFile(policy.blockIcon, 'utf8'), /<script|foreignObject|\son\w+=|javascript:/i);
for (const readme of [policy.canonicalReadme, policy.localizedReadmes.ja]) {
  const text = await readFile(readme, 'utf8');
  assert.ok(text.startsWith('# ' + policy.productName + '\n'));
  assert.ok(text.includes(policy.blockIcon));
  assert.ok(text.includes(readme === policy.canonicalReadme ? '(README.ja.md)' : '(README.md)'));
  assert.ok(text.includes(pkg.name + '@' + pkg.version));
  assert.ok(text.includes(pkg.license));
}
const result = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--ignore-scripts', '--json'], {
  encoding: 'utf8'
}));
const paths = new Set(result[0].files.map((file: {path: string}) => file.path));
for (const file of [
  ...policy.requiredFiles, policy.blockIcon, 'fixtures/interleaved.json',
  'docs/index.html', 'docs/ja/index.html', ...Object.values(pkg.exports).flatMap(entry => Object.values(entry))
]) {
  assert.ok(paths.has(file.replace(/^\.\//, '')), 'Missing npm file ' + file);
}
