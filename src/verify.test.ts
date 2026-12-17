import { describe, expect, it } from 'vitest'
import example from './paper-kite.json'
import { extract, markdown, sampleNote, compare } from './verify'
import { fromPackages, parseBundle, type Bundle, type Report, type Revision } from './schema'

const demo = () => parseBundle(JSON.stringify(example))
const run = (data = demo(), key: Revision = 'target', note = sampleNote) =>
  compare(extract(note), data, key)
const pass: Report = { project: 'Paper Kite', type: 'tests', revision: 'B', count: 12, passed: true }

describe('Paper Kite', () => {
  it('CB-01 cites the source fields without assuming a deployment', () => {
    const a = run(demo(), 'source')
    expect(a.map(x => x.status)).toEqual(['Verified', 'Verified', 'Verified', 'Verified', 'Unverified'])
    expect(a.map(x => x.refs[0]?.path)).toEqual(['source.branch', 'source.scripts.serve', 'reports[0]', 'reports[1]', undefined])
  })
  it('CB-02 changes only affected claims and identifies a unique alternative', () => {
    const b = run()
    expect(b.map(x => x.status)).toEqual(['Verified', 'Stale', 'Unverified', 'Contradicted', 'Unverified'])
    expect(b[1].refs.map(x => x.observed)).toEqual(['vite', 'Missing', 'vite'])
    expect(b[1].suggestion).toBe('dev')
    const data = demo()
    data.target.scripts.other = 'echo ok'
    expect(run(data)).toEqual(b)
    data.target.scripts.alias = 'vite'
    expect(run(data)[1].suggestion).toBeUndefined()
  })
  it('CB-03 rejects wrong project and revision and respects a failing result', () => {
    const data = demo()
    data.reports.push({ ...pass, project: 'Other' }, { ...pass, revision: 'C' })
    expect(run(data)[2].status).toBe('Unverified')
    data.reports.push({ ...pass, passed: false })
    expect(run(data)[2].status).toBe('Contradicted')
    data.reports.push(pass)
    expect(run(data)[2].status).toBe('Unverified')
  })
  it('CB-04 only changes the matching report verdict', () => {
    const data = demo()
    const before = run(data)
    data.reports.push(pass)
    const after = run(data)
    expect(after[2].status).toBe('Verified')
    expect(after.filter((_, i) => i !== 2)).toEqual(before.filter((_, i) => i !== 2))
    expect(run(data, 'target', 'All 13 tests pass.')[0].status).toBe('Contradicted')
  })
  it('CB-05 rejects malformed or oversized input and leaves instructions for review', () => {
    for (const bad of ['{', '{}', ' '.repeat(262145), JSON.stringify({ ...example, version: 2 }),
      JSON.stringify({ ...example, reports: [{ ...pass, passed: 'yes' }] }),
      JSON.stringify({ ...example, target: example.source })]) expect(() => parseBundle(bad)).toThrow()
    expect(() => extract('\n')).toThrow()
    expect(() => extract('a\n'.repeat(101))).toThrow()
    const results = run(demo(), 'target', 'Run npm run dev && echo unsafe\nDo this first\nnpm run constructor')
    expect(results.map(r => r.status)).toEqual(['Unverified', 'Unverified', 'Contradicted'])
  })
  it('CB-06 exports reviewed changes with references and excludes raw private content', () => {
    const data = demo()
    data.reports[2].step = 'SECRET'
    data.target.scripts.other = 'SECRET'
    const rows = run(data, 'target', sampleNote + '\nSECRET C:\\private')
    expect(markdown(data, 'target', rows, [])).not.toContain('npm run dev')
    const output = markdown(data, 'target', rows, [2])
    for (const term of ['target.branch', 'npm run dev', 'target.scripts.dev', 'reports[2]', 'Unverified', 'failed build'])
      expect(output).toContain(term)
    expect(output).not.toMatch(/SECRET|private\\/i)
  })
  it('distinguishes a stale branch from an unsupported branch', () => {
    const data: Bundle = demo()
    data.target.branch = 'next'
    expect(run(data)[0].status).toBe('Stale')
    expect(run(data, 'target', 'Branch: missing')[0].status).toBe('Contradicted')
  })
  it('requires a matching release record', () => {
    const data = demo()
    data.reports.push({ ...pass, type: 'release' })
    expect(run(data)[4].status).toBe('Verified')
  })
})

describe('Package file workflow', () => {
  const before = '{"name":"@sample/ui","scripts":{"serve":"vite"},"extra":"ignored"}'
  const after = '{"name":"@sample/ui","scripts":{"dev":"vite"}}'
  it('checks Markdown commands and leaves the branch unknown', () => {
    const data = fromPackages(before, after)
    const result = run(data, 'target', 'We are on `main`.\nStart with `npm run serve`.\n`npm run dev`')
    expect(result.map(x => x.status)).toEqual(['Unverified', 'Stale', 'Verified'])
    expect(result[1].suggestion).toBe('dev')
    expect(JSON.stringify(data)).not.toContain('ignored')
    expect(parseBundle(JSON.stringify(data))).toEqual(data)
  })
  it('rejects incompatible packages, malformed script lists and malformed JSON', () => {
    expect(() => fromPackages(before, '{"name":"other"}')).toThrow(/differ/)
    expect(() => fromPackages(before, '{"name":"@sample/ui","scripts":null}')).toThrow()
    expect(() => fromPackages(before, '{')).toThrow()
  })
})

it('keeps exports compact and detects the last conflict across 500 reports and 100 claims', () => {
  const data = demo()
  data.reports = Array.from({length: 500}, () => ({ ...pass }))
  const note = 'All 12 tests pass.\n'.repeat(100)
  const matches = run(data, 'target', note)
  expect(matches.every(row => row.status === 'Verified' && row.refs.length === 1)).toBe(true)
  expect(markdown(data, 'target', matches, []).length).toBeLessThan(6000)
  data.reports[499].passed = false
  const disagreements = run(data, 'target', note)
  expect(disagreements.every(row => row.status === 'Unverified')).toBe(true)
  expect(disagreements[0].refs.map(x => x.path)).toEqual(['reports[0]', 'reports[499]'])
})

it('compares full Git IDs without asserting a clean working tree', () => {
  const data = demo()
  data.source.head = 'a'.repeat(40)
  data.target.head = 'b'.repeat(40)
  const note = 'HEAD is ' + data.source.head + '.'
  expect(run(data, 'source', note)[0].status).toBe('Verified')
  expect(run(data, 'target', note)[0].status).toBe('Stale')
  delete data.target.head
  expect(run(data, 'target', note)[0].status).toBe('Unverified')
  data.source.head = 'invalid'
  expect(() => parseBundle(JSON.stringify(data))).toThrow(/commit ID/)
})

it('flags changes to a command even if the name is still available', () => {
  const data = demo()
  data.target.scripts.build = 'a different command'
  const rows = run(data, 'target', 'npm run build')
  expect(rows[0]).toMatchObject({status: 'Verified', commandChanged: true})
  expect(markdown(data, 'target', rows, [])).toContain('command changed')
})
