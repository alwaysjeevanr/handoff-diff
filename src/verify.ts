import { script, type Bundle, type Revision, type Run, type Report } from './schema'

export const sampleNote = [
  'We are on main.',
  'Start with npm run serve.',
  'All 12 tests pass.',
  'The build passed.',
  'The release is live.',
].join('\n')

export const statuses = ['Verified', 'Stale', 'Contradicted', 'Unverified'] as const
export type Status = typeof statuses[number]
export type Claim = {
  line: number
  text: string
  kind: 'branch' | 'commit' | 'script' | Run | 'review'
  value: string
}
export type Result = Claim & {
  status: Status
  reason: string
  refs: { path: string; observed: string }[]
  suggestion?: string
  commandChanged?: boolean
}

export function extract(note: string): Claim[] {
  if (note.length > 12000) throw new Error('Use a handoff of up to 12,000 characters.')
  const claims: Claim[] = []
  note.split(/\r?\n/).forEach((raw, i) => {
    const text = raw.trim().replace(/^[-*] +/, '')
    if (!text) return
    const line = i + 1
    const normalized = text.replace(/[.!]$/, '')
      .replace(/^`([^`]+)`$/, '$1')
      .replace(/^((?:Start with|Run|We are on|Branch(?: is|:)?) )`([^`]+)`$/i, '$1$2')
    const branch = /^(?:We are on |Branch(?: is|:)? )([\w./-]+)$/i.exec(normalized)
    const command = /^(?:(?:Start with|Run) )?npm run ([\w:-]+)$/i.exec(normalized)
    const tests = /^(?:All )?([1-9]\d{0,8}) tests? pass(?:ed)?$/i.exec(normalized)
    const add = (kind: Claim['kind'], value = '') => claims.push({ line, text, kind, value })
    const commit = /^HEAD is ([a-f0-9]{40}|[a-f0-9]{64})$/.exec(normalized)
    if (commit) add('commit', commit[1])
    else if (branch) add('branch', branch[1])
    else if (command && script.test(command[1])) add('script', command[1])
    else if (tests) add('tests', tests[1])
    else if (/^(?:The )?build (?:passed|succeeded)$/i.test(normalized)) add('build')
    else if (/^(?:The )?release is live$/i.test(normalized)) add('release')
    else add('review')
  })
  if (!claims.length || claims.length > 100) throw new Error('Enter 1–100 claims, one per line.')
  return claims
}

type Entry = { record: Report; index: number }

// Retain one witness and the first conflict. Repeated identical reports need only one citation.
function indexReports(data: Bundle) {
  const groups = new Map<string, Entry[]>()
  data.reports.forEach((record, index) => {
    if (record.project !== data.project) return
    const key = record.revision + '/' + record.type
    const items = groups.get(key)
    if (!items) groups.set(key, [{ record, index }])
    else if (items.length === 1) {
      const other = items[0].record
      if (other.passed !== record.passed || other.count !== record.count) items.push({ record, index })
    }
  })
  return (revision: string, kind: Run) => groups.get(revision + '/' + kind) ?? []
}

export function compare(claims: Claim[], data: Bundle, key: Revision) {
  const lookup = indexReports(data)
  return claims.map(claim => verify(claim, data, key, lookup))
}

function verify(claim: Claim, data: Bundle, key: Revision, lookup: ReturnType<typeof indexReports>): Result {
  const current = data[key]
  const prior = data.source
  const revisionLabel = current.revision.startsWith('snap-')
    ? (key === 'target' ? 'the current snapshot' : 'the saved snapshot')
    : 'revision ' + current.revision
  const { kind, value } = claim
  const refs: Result['refs'] = []
  const result = (status: Status, reason: string, suggestion?: string): Result =>
    ({ ...claim, status, reason, refs, suggestion })
  if (kind === 'review') return result('Unverified', 'Review this line manually. It does not match a supported claim.')
  if (kind === 'commit') {
    if (!current.head) return result('Unverified', 'No saved commit ID for this snapshot.')
    if (key === 'target' && prior.head) refs.push({ path: 'source.head', observed: prior.head })
    refs.push({ path: key + '.head', observed: current.head })
    if (current.head === value) return result('Verified', 'HEAD matches. Uncommitted file changes are not covered.')
    return result(key === 'target' && prior.head === value ? 'Stale' : 'Contradicted',
      'HEAD now points to ' + current.head + '. Review changes before resuming.')
  }
  if (kind === 'branch') {
    if (!current.branch) return result('Unverified', 'The selected snapshot has no branch record.')
    if (key === 'target' && prior.branch) refs.push({ path: 'source.branch', observed: prior.branch })
    refs.push({ path: key + '.branch', observed: current.branch })
    if (current.branch === value) return result('Verified', `The snapshot records ${value} as the current branch.`)
    return result(key === 'target' && prior.branch === value ? 'Stale' : 'Contradicted',
      `The selected snapshot records ${current.branch} instead of ${value}.`)
  }
  if (kind === 'script') {
    const path = '.scripts.' + value
    const existed = Object.hasOwn(prior.scripts, value)
    const exists = Object.hasOwn(current.scripts, value)
    if (key === 'target') refs.push({ path: 'source' + path, observed: existed ? prior.scripts[value] : 'Missing' })
    refs.push({ path: key + path, observed: exists ? current.scripts[value] : 'Missing' })
    if (key === 'target' && existed && exists && prior.scripts[value] !== current.scripts[value]) {
      return { ...result('Verified', 'The script name is still defined. Its command changed. Review it before use.'), commandChanged: true }
    }
    if (exists) return result('Verified', 'This script is defined in the selected snapshot. It has not been run here.')
    if (key === 'source' || !existed) return result('Contradicted', 'The supplied script list has no matching entry.')
    const alternatives = Object.keys(current.scripts).filter(name =>
      !Object.hasOwn(prior.scripts, name) && current.scripts[name] === prior.scripts[value])
    const suggestion = alternatives.length === 1 ? alternatives[0] : undefined
    if (suggestion) refs.push({ path: 'target.scripts.' + suggestion, observed: current.scripts[suggestion] })
    return result('Stale', `The “${value}” script was removed in ${revisionLabel}.` +
      (suggestion ? ` The new “${suggestion}” script uses the same command.` : ''), suggestion)
  }

  const matching = lookup(current.revision, kind)
  const shown = matching.length ? matching : lookup(prior.revision, kind)
  shown.forEach(({ record, index }) => refs.push({
    path: `reports[${index}]`,
    observed: `${record.revision} · ${record.type} · ${record.passed ? 'passed' : 'failed'}` +
      (record.count ? ` · ${record.count} tests` : '') + (record.step ? ` · ${record.step}` : ''),
  }))
  if (!matching.length) return result('Unverified', shown.length
    ? `The report is stale. It covers revision ${prior.revision}, so the result at ${current.revision} is unknown.`
    : `No matching ${kind} record was supplied for ${revisionLabel}.`)
  const first = matching[0].record
  if (matching.length > 1)
    return result('Unverified', 'These reports disagree. Review the conflicting records before resuming.')
  if (!first.passed) return result('Contradicted', `The ${kind} report records a failure at ${revisionLabel}.`)
  if (kind === 'tests' && String(first.count) !== value)
    return result('Contradicted', `The report records ${first.count} tests instead of ${value}.`)
  return result('Verified', 'A passing record matches this project, revision and claim.')
}

const names = { commit: 'Git commit', tests: 'Tests', build: 'Build', branch: 'Branch', script: 'Script', release: 'Release', review: 'Manual review' }

// Generate from structured values only. Never carry arbitrary prose, commands or report excerpts into Markdown.
export function markdown(data: Bundle, key: Revision, results: Result[], accepted: number[]) {
  const sections = new Map<string, string[]>([
    ['Supported facts', []], ['Changes and corrections', []], ['Open checks', []], ['Next steps', []],
  ])
  const add = (section: string, text: string) => sections.get(section)!.push('- ' + text)
  for (const r of results) {
    const ref = r.refs.length ? ' [' + r.refs.map(x => '\x60' + x.path + '\x60').join(', ') + ']' : ''
    const label = names[r.kind]
    if (r.status === 'Verified') {
      const fact = r.kind === 'branch' ? 'Branch \x60' + r.value + '\x60'
        : r.kind === 'commit' ? 'HEAD at ' + r.value + ' (working files unchecked)'
        : r.kind === 'script' ? '\x60npm run ' + r.value + '\x60 is defined (execution unchecked)'
        : r.kind === 'tests' ? r.value + ' tests passed'
        : r.kind === 'release' ? 'Release recorded as live' : 'Build passed'
      add('Supported facts', fact + ref)
      if (r.commandChanged) add('Changes and corrections', 'Review npm run ' + r.value + ' — command changed.' + ref)
    } else if (r.status === 'Stale' && r.kind === 'script') {
      const fix = r.suggestion && accepted.includes(r.line)
        ? ' \x60npm run ' + r.suggestion + '\x60 is defined but has not been run here.' : ' Review the replacement.'
      add('Changes and corrections', 'Stale — \x60npm run ' + r.value + '\x60 was removed.' + fix + ref)
    } else if (r.kind === 'review') {
      add('Open checks', `Line ${r.line} — unverified. Review privately before acting. Any pending approvals remain required.`)
    } else {
      add(r.status === 'Unverified' ? 'Open checks' : 'Changes and corrections',
        `${label} (line ${r.line}) — ${r.status}. ${r.reason}${ref}`)
      if (r.kind === 'build' && r.status === 'Contradicted') add('Next steps', 'Inspect the failed build first.' + ref)
    }
  }
  add('Next steps', 'Resolve open checks and confirm permissions before taking action.')
  return [`# ${data.project} — revision ${data[key].revision}`,
    ...Array.from(sections, ([title, lines]) => `## ${title}\n${lines.join('\n') || 'None.'}`)].join('\n\n')
}
