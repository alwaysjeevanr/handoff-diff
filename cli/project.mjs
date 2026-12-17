import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path'
import { maxSize, parseBundle } from '../src/schema.ts'
import { compare, extract, markdown } from '../src/verify.ts'

const hash = value => createHash('sha256').update(value).digest('hex')
const json = value => JSON.stringify(value, null, 2) + '\n'
const stat = path => lstatSync(path, { throwIfNoEntry: false })
const git = (...args) => execFileSync('git', ['--no-optional-locks', ...args], {
  encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
}).trim()

function read(path) {
  const info = stat(path)
  if (!info?.isFile() || info.size > maxSize) throw Error(`Expected regular ${basename(path)} up to 256 KiB.`)
  return readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
}

function put(path, text) {
  writeFileSync(path, text, { mode: 0o600, flag: 'wx' })
}

function folder(parent, name, create = false) {
  const path = join(parent, name)
  if (create) mkdirSync(path, { mode: 0o700, recursive: true })
  if (stat(path) && !stat(path).isDirectory()) throw Error('Unexpected link or file in local state directory.')
  return path
}

function packageInfo(file) {
  if (!stat(file)) return { name: null, scripts: {}, hasPackage: false }
  let pkg
  try { pkg = JSON.parse(read(file)) }
  catch { throw Error('Use a regular UTF-8 package.json file up to 256 KiB.') }
  if (!pkg || Array.isArray(pkg) || typeof pkg !== 'object' ||
      (pkg.name !== undefined && (typeof pkg.name !== 'string' || pkg.name.length > 214))) {
    throw Error('Invalid package.json or package name.')
  }
  const raw = pkg.scripts === undefined ? {} : pkg.scripts
  if (!raw || Array.isArray(raw) || typeof raw !== 'object') throw Error('Invalid scripts object.')
  const scripts = Object.fromEntries(Object.entries(raw).map(([key, command]) => {
    if (typeof command !== 'string' || !command.trim()) throw Error('Invalid npm script.')
    return [key, 'sha256-' + hash(command)]
  }))
  return { name: pkg.name ?? null, scripts, hasPackage: true }
}

export function capture(create) {
  let root
  try { root = git('rev-parse', '--show-toplevel') }
  catch { throw Error('Run handoffdiff in a Git working tree.') }
  // Windows TEMP can contain an 8.3 alias while Git prints the long path.
  // Resolve both natively and bound the walk before looking for any manifests.
  const top = realpathSync.native(root)
  let cwd = realpathSync.native(process.cwd())
  const within = relative(top, cwd)
  if (isAbsolute(within) || within.split(sep).includes('..')) throw Error('Working directory outside Git root.')
  const depth = within ? within.split(sep).length : 0
  for (let n = 0; n < depth && !stat(join(cwd, 'package.json')); n++) cwd = dirname(cwd)
  const { name, scripts, hasPackage } = packageInfo(join(cwd, 'package.json'))
  // Match the original companion's checkout key so existing snapshots remain usable.
  const id = hash(JSON.stringify([top.replaceAll('\\', '/'), cwd])).slice(0, 20)
  const project = 'Local package ' + id
  const branch = git('branch', '--show-current') || undefined
  const head = git('rev-parse', '--revs-only', 'HEAD') || undefined
  const target = { revision: 'snap-' + randomUUID(), branch, head, scripts }
  const dir = folder(folder(homedir(), '.handoffdiff', create), id, create)
  const pointer = join(dir, 'current')
  const previous = stat(pointer) ? read(pointer) : null
  if (previous !== null && !/^snap-[a-f0-9-]{36}$/.test(previous)) throw Error('Invalid baseline reference.')
  const session = previous && folder(dir, previous)
  const base = session && JSON.parse(read(join(session, 'baseline.json')))
  if (session && (base?.project !== project || base?.source?.revision !== previous ||
      base?.name !== name || (base.hasPackage ?? true) !== hasPackage)) {
    throw Error('Package identity changed. Check the working directory and package name.')
  }
  const source = base ? base.source : { ...target, revision: 'initial' }
  const bundle = parseBundle(json({ version: 1, project, source, target, reports: [] }))
  const label = (name || basename(cwd)).replace(/[^\p{L}\d ._-]/gu, ' ').trim().slice(0, 58)
  return { bundle, name, label: label || project, hasPackage, dir, pointer, session }
}

// Append notes so a short save cannot silently erase pending permissions.
export function save(ctx, note, extra) {
  const { bundle, name, hasPackage, dir, pointer, session } = ctx
  const source = bundle.target
  const lines = []
  if (source.branch) lines.push(`We are on ${source.branch}.`)
  if (source.head) lines.push(`HEAD is ${source.head}.`)
  for (const key of Object.keys(source.scripts)) lines.push(`npm run ${key}`)
  const claims = [...lines, ...extra].join('\n') + '\n'
  const parsed = extract(claims)
  if (!hasPackage && parsed.some(claim => claim.kind === 'script')) {
    throw Error('Script claims need package.json. Run save in the package directory.')
  }
  const former = session ? read(join(session, 'notes.md')).trim() : ''
  const notes = [former, note && `### ${new Date().toISOString()}\n${note}`].filter(Boolean).join('\n\n')
  if (notes.length > 12000) throw Error('Condense the previous notes.md to 12,000 characters before saving.')
  const next = folder(dir, source.revision, true)
  put(join(next, 'baseline.json'), json({ project: bundle.project, name, hasPackage, source }))
  put(join(next, 'claims.txt'), claims)
  put(join(next, 'notes.md'), notes + '\n')
  const temp = join(dir, source.revision + '.tmp')
  put(temp, source.revision)
  renameSync(temp, pointer)
  console.log(`Saved ${lines.length} automatic claims for ${ctx.label}. Run handoffdiff resume in the next session.`)
  console.log('Notes:', join(next, 'notes.md'))
}

export function review(ctx, includeNotes) {
  const { bundle, session, label } = ctx
  if (!session) throw Error('No baseline here. Run handoffdiff save in this checkout first.')
  const note = read(join(session, 'claims.txt'))
  const rows = compare(extract(note), bundle, 'target')
  const notes = includeNotes ? read(join(session, 'notes.md')).trim().replace(/\r\n/g, '\n') : ''
  if (/[\x00-\x08\x0B-\x1F\x7F-\x9F]/.test(notes)) throw Error('Remove control characters from notes.md.')
  if (notes.length > 12000) throw Error('Condense notes.md to 12,000 characters.')
  const out = folder(session, bundle.target.revision, true)
  const suggestions = rows.filter(r => r.suggestion)
    .map(r => `- Consider npm run ${r.suggestion} for line ${r.line}. Inspect the actual command first.`)
  const reviewText = [markdown(bundle, 'target', rows, []), ...suggestions,
    '- Tests, builds and releases require separate evidence. No project scripts ran.'].join('\n') + '\n'
  const text = reviewText + (notes ? '\n## Session notes (unverified, no permissions granted)\n' +
    notes.replaceAll(/^/gm, '> ') + '\n' : '')
  put(join(out, 'evidence.json'), json(bundle))
  put(join(out, 'review.md'), reviewText)
  if (includeNotes) put(join(out, 'resume.md'), text)
  return { rows, text, out, view: { bundle, note, label } }
}
