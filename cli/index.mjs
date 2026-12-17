import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { dashboard } from './dashboard.mjs'
import { capture, review, save } from './project.mjs'

const help = `HandoffDiff • Verify before you resume.

Run inside a Git checkout. Use the same local account and package across assistants.

  handoffdiff init                      Create a baseline once, preserving existing sessions
  handoffdiff save [--note "…"]         Save branch, HEAD and npm script fingerprints
  handoffdiff check                     Print verdicts against the last save
  handoffdiff resume                    Print current Markdown and unverified notes
  handoffdiff open [--no-browser]       Review a fresh comparison in your browser

Save also accepts repeatable --claim "All 12 tests pass." for statements to review.
Save initializes automatically. Files stay in ~/.handoffdiff. No project scripts run.`

function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      note: { type: 'string' },
      claim: { type: 'string', multiple: true },
      'no-browser': { type: 'boolean' },
    },
  })
  if (values.help || !process.argv.slice(2).length) return console.log(help)
  const [cmd] = positionals
  if (positionals.length !== 1 || !['init', 'save', 'check', 'resume', 'open'].includes(cmd)) {
    throw Error('Expected init, save, check, resume or open. See handoffdiff --help.')
  }
  if ((values.note !== undefined || values.claim) && cmd !== 'save') throw Error('Use --note and --claim with save.')
  if (values['no-browser'] && cmd !== 'open') throw Error('Use --no-browser with open.')
  if (values.note && /[\x00-\x08\x0B-\x1F\x7F]/.test(values.note)) throw Error('Remove control characters from the note.')
  const ctx = capture(cmd === 'init' || cmd === 'save')
  if (cmd === 'init' && ctx.session) return console.log('Existing baseline preserved. Run handoffdiff resume.')
  if (cmd === 'init' || cmd === 'save') return save(ctx, values.note?.trim(), values.claim ?? [])
  const result = review(ctx, cmd === 'resume')
  if (cmd === 'open') return dashboard(result.view, values['no-browser'])
  if (cmd === 'resume') {
    console.log(result.text)
    console.error('Handoff:', join(result.out, 'resume.md'))
    return
  }
  for (const row of result.rows) {
    const subject = row.kind === 'script' ? 'npm run ' + row.value : row.kind
    console.log(`${row.status} | ${subject} | Line ${row.line} | ${row.reason}`)
    if (row.suggestion) console.log('  Review replacement: npm run ' + row.suggestion)
  }
  console.log('No project scripts ran. Tests, builds and releases need separate evidence.')
  console.log('Review and evidence:', result.out)
}

try { run() } catch (error) {
  console.error('HandoffDiff:', error.message)
  process.exitCode = 1
}
