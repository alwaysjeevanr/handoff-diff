import test from 'node:test'
import { strict as assert } from 'node:assert'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'

const cli = fileURLToPath(new URL('../dist-cli/handoffdiff.mjs', import.meta.url))
const read = path => readFileSync(path, 'utf8')
const make = (dir, name) => {
  const path = join(dir, name)
  mkdirSync(path)
  return path
}

function fixture() {
  const home = mkdtempSync(join(tmpdir(), 'handoffdiff-'))
  const cwd = make(home, 'test project')
  const env = { ...process.env, USERPROFILE: home, HOME: home }
  const opts = { cwd, env, encoding: 'utf8', windowsHide: true }
  assert.equal(execFileSync(process.execPath, ['-p', 'require("node:os").homedir()'], opts).trim(), home)
  const git = (...args) => execFileSync('git', args, opts)
  git('init', '-q', '--initial-branch=main')
  const invoke = (...args) => spawnSync(process.execPath, [cli, ...args], opts)
  const run = (...args) => {
    const result = invoke(...args)
    assert.equal(result.status, 0, result.stderr)
    return result.stdout
  }
  const pkg = (scripts, name = '@example/kite') =>
    writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name, scripts }))
  return { home, cwd, opts, git, invoke, run, pkg }
}

test('save → check → resume retains permissions, detects drift and leaves the worktree untouched', () => {
  const { cwd, git, invoke, run, pkg } = fixture()
  pkg({serve: 'vite', build: 'synthetic-body', test: 'another-body'})
  assert.match(invoke('check').stderr, /No baseline/)
  run('init')
  run('save', '--note', 'Approval needed before release.', '--claim', 'All 12 tests pass.')
  git('switch', '-q', '-c', 'feature/preview')
  pkg({dev: 'vite', build: 'different-body', test: 'another-body'})
  assert.match(run('init'), /preserved/)
  const output = run('check')
  assert.match(output, /Stale \| branch/)
  assert.match(output, /Stale \| npm run serve/)
  assert.match(output, /Review replacement: npm run dev/)
  assert.match(output, /command changed/)
  assert.match(output, /Unverified \| tests/)
  const out = output.split('Review and evidence: ')[1].trim()
  const evidence = read(join(out, 'evidence.json'))
  assert.doesNotMatch(evidence, /synthetic-body|another-body|different-body|Approval needed/)
  assert.deepEqual(JSON.parse(evidence).reports, [])
  assert.doesNotMatch(read(join(out, 'review.md')), /Approval needed/)
  const resumed = run('resume')
  assert.match(resumed, /Approval needed before release/)
  assert.match(resumed, /npm run dev/)
  assert.match(resumed, /command changed/)
  assert.match(run('check'), /Stale \| branch/)
  run('save')
  assert.match(run('resume'), /Approval needed/)
  assert.deepEqual(readdirSync(cwd).sort(), ['.git', 'package.json'])
})

test('works without package.json, resolves subdirectories and isolates nested packages', () => {
  const { cwd, opts, run, invoke, home } = fixture()
  writeFileSync(join(home, 'package.json'), '{"name":"outside","scripts":{"outside":"private"}}')
  const invalid = invoke('save', '--claim', 'npm run serve')
  assert.equal(invalid.status, 1, invalid.stdout)
  assert.match(invalid.stderr, /need package.json/)
  assert.match(run('save', '--note', 'Git only'), /test project/)
  assert.doesNotMatch(run('check'), /outside/)
  opts.cwd = make(cwd, 'web')
  assert.match(run('resume'), /Git only/)
  writeFileSync(join(opts.cwd, 'package.json'), '{"name":"web"}')
  assert.match(invoke('resume').stderr, /No baseline/)
  run('save')
  assert.doesNotMatch(run('resume'), /Git only/)
})

test('declines broken inputs and invalid arguments without advancing the baseline', () => {
  const { pkg, cwd, run, invoke } = fixture()
  pkg({start:'test'})
  run('init')
  assert.match(invoke('resume','--note','wrong option').stderr, /with save/)
  assert.match(invoke('save','--claim','too long'.repeat(1550)).stderr, /12,000/)
  writeFileSync(join(cwd, 'package.json'), '{')
  assert.match(invoke('save').stderr, /package.json/)
  pkg({}, 'other')
  assert.match(invoke('resume').stderr, /identity changed/)
  pkg({start:'test'})
  assert.match(run('check'), /Verified \| npm run start/)
})

test('open serves an isolated snapshot without notes, unsafe markup or filesystem endpoints', {timeout: 15000}, async t => {
  const { opts, run, pkg } = fixture()
  pkg({serve: 'example-private-command'})
  run('save', '--note', 'private-example', '--claim', '</script><strong>untrusted</strong>')
  pkg({dev: 'example-private-command'})
  const child = spawn(process.execPath, [cli, 'open', '--no-browser'], { ...opts, stdio: ['ignore', 'pipe', 'pipe'] })
  t.after(() => child.kill())
  let url
  for await (const line of createInterface({ input: child.stdout })) {
    if (line.startsWith('Local review: ')) {
      url = line.slice('Local review: '.length)
      break
    }
  }
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]+\/$/)
  const response = await fetch(url)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const html = await response.text()
  assert.doesNotMatch(html, /example-private-command|private-example|<strong>untrusted/)
  const state = JSON.parse(html.match(/id="local-review">(.+?)<\/script>/)[1])
  assert.match(state.note, /npm run serve/)
  assert.equal(state.bundle.source.scripts.serve, state.bundle.target.scripts.dev)
  const asset = html.match(/src="(\/assets\/[^"]+\.js)"/)[1]
  assert.equal((await fetch(new URL(asset, url))).status, 200)
  for (const path of ['/', '/package.json', '/notes.md', '/.git/config', '/evidence.json']) {
    assert.equal((await fetch(new URL(path, url))).status, 404)
  }
})
