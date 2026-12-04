/**
 * module: [[whygraph-documentation-contracts]]
 * RH4 and RH5 pin what AGENTS.md and the bundled memod tarball must keep stating.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { harness as h } from './support.mjs';
import { contract, flat, read } from './readme-text.mjs';

contract('RH4', 'AGENTS.md links the bundled memod, says the source is private and names the pinned commit, and keeps the owns rule', () => {
  const text = read('AGENTS.md'); const top = flat(text);
  assert.doesNotMatch(text, /gitlab\.com/); assert.doesNotMatch(text, /README\.md#/);
  assert.match(text, /\]\((?:\.\/)?vendor\/memod-0\.2\.0\.tgz\)/);
  assert.match(top, /source (?:repo )?is private/); assert.doesNotMatch(top, /memod[^.]*\bis public\b/i);
  assert.match(text, /\b[0-9a-f]{40}\b/, 'AGENTS.md lost the pinned memod commit');
  assert.ok(text.includes('owns: [[topic]]') && text.includes('node_modules/.bin/memod topics'), 'AGENTS.md lost the owns rule');
});
contract('RH5', 'the bundled memod tarball carries the MIT license text and names MIT in its package.json', () => {
  const tarball = join(h.subject, 'vendor/memod-0.2.0.tgz');
  const inside = name => execFileSync('tar', ['-xOzf', tarball, `package/${name}`], { encoding: 'utf8' });
  assert.equal(inside('LICENSE'), read('LICENSE'), 'package/LICENSE differs from the repository LICENSE');
  assert.equal(JSON.parse(inside('package.json')).license, 'MIT');
});
