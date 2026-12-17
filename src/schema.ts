export type Revision = 'source' | 'target'
export type Snapshot = { revision: string; branch?: string; head?: string; scripts: Record<string, string> }
export type Run = 'build' | 'tests' | 'release'
export type Report = {
  project: string
  revision: string
  type: Run
  passed: boolean
  count?: number
  step?: string
}
export type Bundle = {
  version: 1
  project: string
  source: Snapshot
  target: Snapshot
  reports: Report[]
}

const id = /^[a-zA-Z0-9][\w.-]{0,63}$/
const branch = /^[a-zA-Z0-9][\w./-]{0,79}$/
const project = /^[\p{L}\d][\p{L}\d ._-]{0,59}$/u
export const script = /^[\w][\w:-]{0,47}$/
export const maxSize = 256 * 1024

function requireField(ok: unknown, hint: string): asserts ok {
  if (!ok) throw new Error(hint)
}

function object(data: unknown): data is Record<string, unknown> {
  return typeof data === 'object' && data !== null && !Array.isArray(data)
}

function label(value: unknown, format: RegExp): value is string {
  return typeof value === 'string' && format.test(value)
}

function snapshot(s: unknown, name: string): Snapshot {
  requireField(object(s) && label(s.revision, id) && (s.branch === undefined || (label(s.branch, branch)
    && !s.branch.includes('..'))) && object(s.scripts),
    `Check ${name}. Expected a revision, optional branch and a scripts object.`)
  requireField(s.head === undefined || label(s.head, /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/), 'Invalid Git commit ID.')
  const entries = Object.entries(s.scripts)
  requireField(entries.length <= 200, 'Use 200 scripts or fewer per snapshot.')
  for (const [key, value] of entries) {
    requireField(script.test(key) && typeof value === 'string' && value.trim()
      && value.length <= 500 && !/[\u0000-\u001f]/.test(value),
      `Invalid ${name} script. Use a short script name and a single line of text.`)
  }
  return { revision: s.revision, head: s.head, branch: s.branch, scripts: s.scripts as Snapshot['scripts'] }
}

function report(r: unknown, index: number): Report {
  requireField(object(r) && label(r.project, project) && label(r.revision, id)
    && (r.type === 'tests' || r.type === 'build' || r.type === 'release')
    && typeof r.passed === 'boolean'
    && (r.type !== 'tests' || (typeof r.count === 'number' && Number.isSafeInteger(r.count) && r.count > 0))
    && (r.step === undefined || (typeof r.step === 'string' && r.step.length <= 120)),
    `Invalid reports[${index}]. Check the project, revision, type, passed and test count.`)
  return { project: r.project, revision: r.revision, type: r.type,
    passed: r.passed, count: r.type === 'tests' ? r.count as number : undefined, step: r.step }
}

export function parseBundle(text: string): Bundle {
  requireField(new Blob([text]).size <= maxSize, 'Use a JSON file up to 256 KB.')
  let data: unknown
  try { data = JSON.parse(text) }
  catch { throw new Error('Invalid JSON. Check the quotes, commas and braces.') }
  requireField(object(data) && data.version === 1 && label(data.project, project),
    'Expected version 1 and a project name. Use the example as a template.')
  const source = snapshot(data.source, 'source')
  const target = snapshot(data.target, 'target')
  requireField(source.revision !== target.revision, 'Give the snapshots different revisions.')
  requireField(Array.isArray(data.reports) && data.reports.length <= 500, 'Supply an array of up to 500 reports.')
  return { version: 1, project: data.project, source, target, reports: data.reports.map(report) }
}

export function fromPackages(before: string, after: string): Bundle {
  function read(text: string, revision: string) {
    requireField(new Blob([text]).size <= maxSize, 'Use package files up to 256 KB each.')
    let pkg: unknown
    try { pkg = JSON.parse(text) }
    catch { throw new Error('Check the package.json for revision ' + revision + '.') }
    requireField(object(pkg) && typeof pkg.name === 'string'
      && /^(?:@[\w.-]+\/)?[\w.-]+$/.test(pkg.name) && pkg.name.length <= 100,
      'Each package file needs a valid package name.')
    return { name: pkg.name, snapshot: snapshot({
      revision, scripts: pkg.scripts === undefined ? {} : pkg.scripts,
    }, revision) }
  }
  const a = read(before, 'A')
  const b = read(after, 'B')
  requireField(a.name === b.name, 'The package names differ. Choose two versions of the same project.')
  const name = a.name.replace(/^@/, '').replace('/', ' - ')
  return { version: 1, project: project.test(name) ? name : 'Package comparison',
    source: a.snapshot, target: b.snapshot, reports: [] }
}
