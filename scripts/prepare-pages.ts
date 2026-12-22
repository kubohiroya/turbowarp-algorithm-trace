import assert from 'node:assert/strict';
import {cp, readFile, rm} from 'node:fs/promises';
import policy from '../repo-policy.json' with {type: 'json'};

for (const [path, lang] of [['docs/index.html', 'en'], ['docs/ja/index.html', 'ja']] as const) {
  const html = await readFile(path, 'utf8');
  for (const part of ['lang="' + lang + '"', policy.sharedSiteHeader, 'color-scheme',
    'fixtures/interleaved.json', 'getTraceHub', 'subscribe', 'emit', 'dispose']) {
    assert.ok(html.includes(part), path + ' missing ' + part);
  }
}

if (!process.argv.includes('--check')) {
  await rm('_site', {recursive: true, force: true});
  await cp('docs', '_site', {recursive: true});
  for (const dir of ['assets', 'fixtures']) await cp(dir, '_site/' + dir, {recursive: true});
}
