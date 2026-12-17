import { useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Check, ChevronLeft, ChevronRight, CircleCheck, CircleDashed, CircleHelp, CircleX, Clock3,
  Download, FileCode2, FileText, FlaskConical, GitBranch, GitCommitHorizontal, Hammer, ListChecks, LockKeyhole,
  PanelRightOpen, Plus, RotateCcw, Search, Terminal, Upload, Cloud, Undo2, ArrowUp, ArrowRight,
} from 'lucide-react'
import '@fontsource-variable/inter/wght.css'
import example from './paper-kite.json'
import { parseBundle, type Bundle, type Revision } from './schema'
import { extract, statuses, compare, sampleNote, type Result, type Status } from './verify'
import { Commands, Dialog, Export, Guide, Import } from './dialogs'
import './style.css'

const sample = parseBundle(JSON.stringify(example))
const icons = { commit: GitCommitHorizontal, branch: GitBranch, script: Terminal, tests: FlaskConical, build: Hammer, release: Cloud, review: FileText }
const states = { Verified: CircleCheck, Stale: Clock3, Contradicted: CircleX, Unverified: CircleDashed }

function Badge({ status }: { status: Status }) {
  const Icon = states[status]
  return <span className={'badge ' + status}><Icon size={14}/>{status}</span>
}

function displayValue(value: string) {
  return /^sha256-[a-f0-9]{64}$/.test(value) ? 'SHA-256 · ' + value.slice(7, 19) + '…' : value
}

function Evidence({ row, data, applied, toggle, local }: {
  row: Result; data: Bundle; applied: boolean; local: boolean; toggle: () => void
}) {
  const isScript = row.kind === 'script'
  const diff = isScript && !!row.suggestion
  return <div className="evidence-body">
    <div className="eyebrow">Handoff · Line {row.line}</div>
    <h3>{row.text}</h3>
    {row.commandChanged && <div className="warning">Command changed · Inspect package.json before running</div>}
    <p className="explanation">{row.reason}</p>
    {row.refs.length > 0 && <div className="records">
      <div className="file"><FileCode2 size={16}/>{isScript ? 'package.json' : 'evidence.json'}
        <span>{isScript ? 'scripts' : row.kind === 'branch' ? 'branch' : row.kind === 'commit' ? 'head' : 'reports'}</span>
      </div>
      {diff ? <div className="diff">
        {row.refs.filter((_, i) => i !== 1).map(({path, observed}, i) =>
          <div key={path} className={i ? 'added' : 'removed'}>
            <span>{local ? (i ? 'Now' : 'Then') : (i ? data.target.revision : data.source.revision)}</span>
            <b>{i ? '+' : '−'}</b>
            <code>{JSON.stringify(path.split('.').at(-1))}: {JSON.stringify(displayValue(observed))}</code>
          </div>)}
      </div> : row.refs.map(({path, observed}) => <div key={path} className="ref">
        <code>{path}</code><span title={observed}>{displayValue(observed)}</span>
      </div>)}
    </div>}
    {local && isScript && <p className="fingerprint">Command fingerprints hide script contents. Compare the original files before running anything.</p>}
    {diff && <div className="correction">
      <div className="eyebrow">{applied ? 'Included in export' : 'Suggested correction'}</div>
      <div className="fix"><code>npm run {row.suggestion}</code>
        <button className="btn small" onClick={toggle}>{applied ? <><Undo2/>Undo</> : <><Check/>Apply fix</>}</button>
      </div>
      <p>Updates the handoff only. No command will run.</p>
    </div>}
    {row.kind === 'build' && row.status === 'Contradicted' && <p className="hint">Inspect the failed build before continuing.</p>}
    {row.kind === 'review' && <p className="hint">The export will reference this line without including its text.</p>}
  </div>
}

type Modal = 'commands' | 'import' | 'export' | 'guide' | 'original'
const titles = { commands: 'Switch assistants', import: 'Import handoff', export: 'Export handoff', guide: 'How it works', original: 'Original handoff' }

function initialProject() {
  const payload = document.getElementById('local-review')
  if (!payload) return { bundle: sample, note: sampleNote }
  const { bundle, note, label } = JSON.parse(payload.textContent || '{}')
  extract(note)
  return { bundle: parseBundle(JSON.stringify(bundle)), note: String(note), label: String(label) }
}

function startingLine(data: Bundle, note: string) {
  const rows = compare(extract(note), data, 'target')
  return (rows.find(row => row.status === 'Stale' || row.commandChanged) ?? rows[0]).line
}

function App() {
  const [project, setProject] = useState<{bundle: Bundle; note: string; label?: string}>(initialProject)
  const local = Boolean(project.label)
  const { bundle, note } = project
  const demo = bundle === sample
  const [side, setSide] = useState<Revision>('target')
  const [withReport, setWithReport] = useState(false)
  const [line, setLine] = useState(() => startingLine(bundle, note))
  const [filter, setFilter] = useState<Status>()
  const [applied, setApplied] = useState<number[]>([])
  const [editing, setEditing] = useState(false)
  const [modal, setModal] = useState<Modal>()
  const detail = useRef<HTMLElement>(null)
  const list = useRef<HTMLElement>(null)
  const data = useMemo<Bundle>(() => !demo || !withReport ? bundle : ({
    ...bundle, reports: [...bundle.reports, { project: bundle.project, revision: bundle.target.revision,
      type: 'tests', passed: true, count: 12 }],
  }), [bundle, demo, withReport])
  const claims = useMemo(() => extract(note), [note])
  const rows = useMemo(() => compare(claims, data, side), [claims, data, side])
  const visible = filter ? rows.filter(r => r.status === filter) : rows
  const row = visible.find(r => r.line === line) ?? visible[0]
  const index = visible.indexOf(row)
  const count = (status: Status) => rows.filter(r => r.status === status).length
  const select = (n: number) => {
    setLine(n)
    if (window.matchMedia('(max-width: 850px)').matches) {
      detail.current?.focus({preventScroll: true})
      detail.current?.scrollIntoView({ block: 'start' })
    }
  }
  const open = (bundle = sample, note = sampleNote) => {
    setProject({ bundle, note })
    setSide('target')
    setLine(startingLine(bundle, note))
    setFilter(undefined)
    setWithReport(false)
    setApplied([])
    setModal(undefined)
  }
  const accepted = side === 'target' ? applied : []
  return <>
    <header><div className="wrap nav">
      <div className="brand"><img src="/mark.svg" width="33" height="33" alt=""/>HandoffDiff</div>
      <span className="tagline">Verify before you resume.</span>
      <span className="local"><LockKeyhole/>Local only</span>
      <button className="plain command-link" onClick={() => setModal('commands')}><Terminal/>Switch assistants</button>
      <button className="plain guide" aria-label="How it works" onClick={() => setModal('guide')}><CircleHelp/>How it works</button>
    </div></header>
    <main className="wrap">
      <div className="heading">
        <div><h1>Handoff review</h1><p>{local ? 'Saved handoff compared with your current checkout.' : 'Check each claim against your project evidence.'}</p></div>
        <div className="actions">
          <button className="btn" onClick={() => {setEditing(false); setModal('import')}}><Upload/>Import</button>
          <button className="btn primary" onClick={() => setModal('export')}><Download/>Export handoff</button>
        </div>
      </div>
      <section className="project panel" aria-label="Project settings">
        <div className="project-name">
          <svg className="kite" aria-hidden="true" width="42" height="42" viewBox="0 0 42 42">
            <rect width="42" height="42" rx="11" fill="#fff0e5"/>
            <path d="M6 19 35 7 25 34 19 24Z" fill="#f36327"/>
            <path d="M14 23 35 7 19 24 15 31Z" fill="#b33511"/>
            <path d="M15 31 19 24 22 27Z" fill="#fa9c6b"/>
            <path d="M6 19 35 7 14 23Z" fill="#ff9656"/>
          </svg>
          <div><strong>{project.label ?? data.project}</strong>{local && <span className="sample">Local CLI</span>}{demo && <span className="sample">Sample</span>}
            <div className="branch"><GitBranch/>{data[side].branch ?? 'Unknown branch'}</div>
          </div>
        </div>
        <div className="revision">Compare against
          <div className="switch" role="group" aria-label="Compare against revision">
            {(['source', 'target'] as const).map(k => <button key={k} aria-pressed={side === k}
              onClick={() => {setSide(k); setFilter(undefined)}} title={data[k].revision}>{local ? (k === 'source' ? 'Saved' : 'Current') : 'Revision ' + data[k].revision}</button>)}
          </div>
        </div>
        {demo ? <button className="btn small report" aria-pressed={withReport} onClick={() => {
          setSide('target'); setWithReport(!withReport); setFilter(undefined); select(3)
        }}>{withReport ? <><Undo2/>Remove B report</> : <><Plus/>Add B test report</>}</button>
          : <button className="btn small report" onClick={() => open()}><RotateCcw/>Load sample</button>}
      </section>
      <div className="grid">
        <section className="panel claims" ref={list} tabIndex={-1} aria-label="Claims">
          <div className="panel-heading"><ListChecks/><h2>Handoff claims</h2><span className="count">{rows.length}</span>
            <button className="plain original" onClick={() => setModal('original')}><FileText/>View original</button>
          </div>
          <div className="summary" aria-live="polite">
            <div className="bar">{statuses.map(s => count(s) > 0 && <span key={s} style={{flex: count(s)}} className={s}/>)}</div>
            <div className="filters">{statuses.map(s =>
              <button key={s} className={s} aria-pressed={filter === s} disabled={!count(s)}
                onClick={() => {setFilter(filter === s ? undefined : s); setLine(rows.find(r => r.status === s)!.line)}}>
                <i/>{count(s)} {s}
              </button>)}</div>
          </div>
          {filter && <button className="clear plain" onClick={() => setFilter(undefined)}>Show all {rows.length} claims <ArrowRight/></button>}
          <div className="rows">{visible.map(r => {
            const Icon = icons[r.kind]
            return <button key={r.line} className="row" aria-pressed={row === r} onClick={() => select(r.line)}>
              <span className="type"><Icon/></span>
              <span className="text">{r.text}{r.commandChanged && <small className="command-alert">Command changed</small>}{accepted.includes(r.line) && <small>Correction added to export</small>}</span>
              <Badge status={r.status}/><ChevronRight className="caret"/>
            </button>
          })}</div>
        </section>
        <section className="panel detail" ref={detail} tabIndex={-1} aria-label="Evidence details">
          <div className="panel-heading"><Search/><h2>Evidence</h2>
            <div className="pager">{index + 1} of {visible.length}
              <button aria-label="Previous claim" disabled={!index} onClick={() => setLine(visible[index - 1].line)}><ChevronLeft/></button>
              <button aria-label="Next claim" disabled={index === visible.length - 1} onClick={() => setLine(visible[index + 1].line)}><ChevronRight/></button>
            </div>
          </div>
          <div aria-live="polite">
            <div className="mobile-badge"><Badge status={row.status}/></div>
            <Evidence local={local} row={row} data={data} applied={accepted.includes(row.line)} toggle={() =>
              setApplied(applied.includes(row.line) ? applied.filter(x => x !== row.line) : [...applied, row.line])}/>
          </div>
          <button className="plain back" onClick={() => {list.current?.focus(); list.current?.scrollIntoView()}}><ArrowUp/>Back to claims</button>
        </section>
      </div>
      <footer><LockKeyhole/> {local ? 'Local snapshot only. Run handoffdiff open again to capture new changes.' : 'Your data stays in this tab. Reloading clears your work.'}</footer>
    </main>
    {modal && <Dialog title={titles[modal]} close={() => setModal(undefined)}>
      {modal === 'commands' && <Commands/>}
      {modal === 'guide' && <Guide/>}
      {modal === 'original' && <><p>{data.project} · Revision {data.source.revision}</p><pre>{note}</pre>
        <button className="btn" onClick={() => {setEditing(true); setModal('import')}}><PanelRightOpen/>Edit inputs</button></>}
      {modal === 'import' && <Import note={editing ? note : undefined} data={editing ? data : undefined} open={open}/>}
      {modal === 'export' && <Export data={data} side={side} rows={rows} accepted={accepted}/>}
    </Dialog>}
  </>
}

createRoot(document.getElementById('root')!).render(<App/>)
