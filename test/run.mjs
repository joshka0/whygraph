/** Run the independent failure-list contracts and retain all evidence.
 * The tests that test/known-red.json names must be red: a new red test fails the gate, and so does a named test that passes.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
const scratch = resolve(root, 'test-results/scratch', runId);
mkdirSync(scratch, { recursive: true });
const report = resolve(root, 'test-results', `${runId}.tap`);
const start = performance.now();
console.log(`TAP report: ${report}\nRetained scratch: ${scratch}`);
const child = spawn(process.execPath, [
  '--test', '--test-reporter=spec', '--test-reporter-destination=stdout',
  '--test-reporter=tap', `--test-reporter-destination=${report}`,
  ...process.argv.slice(2), resolve(root, 'test/contracts.test.mjs'), resolve(root, 'test/docs.test.mjs'), resolve(root, 'test/carry.test.mjs'), resolve(root, 'test/search.test.mjs'), resolve(root, 'test/embed.test.mjs'), resolve(root, 'test/terms.test.mjs'), resolve(root, 'test/wider.test.mjs'), resolve(root, 'test/search-author.test.mjs'), resolve(root, 'test/order-author.test.mjs'), resolve(root, 'test/unused.test.mjs'), resolve(root, 'test/load-size.test.mjs'), resolve(root, 'test/cut-reranker.test.mjs'), resolve(root, 'test/readme-order.test.mjs'), resolve(root, 'test/readme-claims.test.mjs'), resolve(root, 'test/repo-hygiene.test.mjs'), resolve(root, 'test/readme-picture.test.mjs'),
], {
  cwd: root, stdio: 'inherit',
  env: {
    ...process.env, RELATE_TELEMETRY: '0', DO_NOT_TRACK: '1', WHYGRAPH_TEST_RUN_DIR: scratch,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${resolve(root, 'test/search-offline.mjs')}`.trim(),
    // README checks use fresh homes. Supply the public cached model through
    // the offline fixture transport rather than contacting Hugging Face.
    WHYGRAPH_TEST_MODEL_FIXTURE_CACHE: resolve(homedir(), '.cache/whygraph'),
  },
});
child.on('error', error => { console.error(error); process.exitCode = 1; });
child.on('exit', (code, signal) => {
  const summary = { report, scratch, exitCode: code, signal, wallSeconds: (performance.now() - start) / 1000 };
  writeFileSync(resolve(scratch, 'run.json'), JSON.stringify(summary, null, 2) + '\n');
  const known = JSON.parse(readFileSync(resolve(root, 'test/known-red.json'), 'utf8')).suite.map(entry => entry.name);
  const lines = [...readFileSync(report, 'utf8').matchAll(/^(not ok|ok) \d+ - (.*?)(?: # .*)?$/gm)];
  const red = lines.filter(line => line[1] === 'not ok').map(line => line[2]);
  const added = red.filter(name => !known.includes(name));
  const fixed = lines.filter(line => line[1] === 'ok' && known.includes(line[2])).map(line => line[2]);
  for (const name of added) console.log(`NEW RED ${name}`);
  for (const name of fixed) console.log(`KNOWN RED PASSES, remove it from test/known-red.json: ${name}`);
  const gate = code === 0 || (code === 1 && red.length > 0 && added.length === 0) ? (fixed.length ? 1 : 0) : (code ?? 1);
  console.log(`Suite wall time: ${summary.wallSeconds.toFixed(3)}s; exit ${code ?? signal}; ${red.length - added.length} known red tests (test/known-red.json); gate ${gate}`);
  process.exitCode = gate;
});
