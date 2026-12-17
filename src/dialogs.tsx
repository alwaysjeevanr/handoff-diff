import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, Copy, Download, Upload, X } from 'lucide-react'
import { fromPackages, maxSize, parseBundle, type Bundle, type Revision } from './schema'
import { extract, markdown, sampleNote, type Result } from './verify'
import example from './paper-kite.json'

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} aria-labelledby="title" onCancel={close}>
    <div className="panel-heading"><h2 id="title">{title}</h2>
      <button className="plain close" aria-label="Close" onClick={close}><X/></button>
    </div>
    <div className="dialog-body">{children}</div>
  </dialog>
}

function download(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Guide() {
  return <>
    <h3>1. Compare two revisions</h3>
    <p>Paper Kite is a fictional project. Toggle A and B to see which claims still hold. Select a colored count to filter claims.</p>
    <h3>2. Inspect the evidence</h3>
    <p>Select a claim to see its sources. Add the sample B test report and watch the test claim change. These checks use the records you supply. They cannot authenticate a file or inspect a live system.</p>
    <dl>
      <dt>Verified</dt><dd>Matching evidence supports this claim.</dd>
      <dt>Stale</dt><dd>Newer evidence replaces a previously supported fact.</dd>
      <dt>Contradicted</dt><dd>Current evidence conflicts with the claim.</dd>
      <dt>Unverified</dt><dd>Evidence is missing, ambiguous or outside the selected revision.</dd>
    </dl>
    <h3>3. Prepare the next session</h3>
    <p>Apply a suggested correction to include it in your export. Preview the Markdown and add any pending permissions before sharing it.</p>
    <h3>Try your own data</h3>
    <p>Use Import with one claim per line and a version 1 JSON bundle or two package files. Use the example wording below. Other lines need manual review. Only include sanitized records.</p>
    <pre>{sampleNote}</pre>
    <button className="btn small" onClick={downloadExample}><Download/>Example JSON</button>
  </>
}

const downloadExample = () => download(JSON.stringify(example, null, 2), 'paper-kite.json', 'application/json')

function JsonInput({ label, value, change, busy, setBusy, setError, rows, placeholder }: {
  label: string; value: string; change: (s: string) => void; busy: boolean
  setBusy: (b: boolean) => void; setError: (s: string) => void; rows: number; placeholder: string
}) {
  const id = useId()
  const file = useRef<HTMLInputElement>(null)
  async function load(item?: File) {
    if (!item) return
    change('')
    setError('')
    if (item.size > maxSize) return setError('Use a file up to 256 KB.')
    setBusy(true)
    try { change(await item.text()) }
    catch { setError('Could not read that file. Paste the JSON instead.') }
    finally { setBusy(false) }
  }
  return <>
    <div className="input-heading"><label htmlFor={id}>{label}</label>
      <input type="file" hidden ref={file} accept=".json,application/json" onChange={e => {
        void load(e.target.files?.[0]); e.target.value = ''
      }}/>
      <button type="button" aria-label={'Choose file for ' + label} disabled={busy} className="plain" onClick={() => file.current?.click()}><Upload/>Choose file</button>
    </div>
    <textarea id={id} rows={rows} value={value} disabled={busy} onChange={e => change(e.target.value)}
      placeholder={placeholder} spellCheck={false}/>
  </>
}

export function Import({ data, note, open }: { data?: Bundle; note?: string; open: (b: Bundle, n: string) => void }) {
  const [text, setText] = useState(note ?? '')
  const [json, setJson] = useState(data ? JSON.stringify(data, null, 2) : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [packages, setPackages] = useState(false)
  const [before, setBefore] = useState('')
  const [after, setAfter] = useState('')
  const shared = { busy, setBusy, setError }
  return <form onSubmit={e => {
    e.preventDefault()
    try { extract(text); open(packages ? fromPackages(before, after) : parseBundle(json), text) }
    catch (err) { setError((err as Error).message) }
  }}>
    <p>Use sanitized inputs. Comparing replaces this tab’s current review.</p>
    <label htmlFor="note">Handoff <small>One claim per line</small></label>
    <textarea id="note" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder={sampleNote} spellCheck={false}/>
    <div className="switch modes" role="group" aria-label="Input format">
      <button type="button" aria-pressed={!packages} onClick={() => {setPackages(false); setError('')}}>Evidence bundle</button>
      <button type="button" aria-pressed={packages} onClick={() => {setPackages(true); setError('')}}>Two package files</button>
    </div>
    {packages ? <>
      <p>Compare scripts in two versions of the same package. Branch and run results stay unverified.</p>
      <JsonInput {...shared} label="A · Earlier package.json" rows={3} change={setBefore} value={before}
        placeholder='{"name":"demo","scripts":{"serve":"vite"}}'/>
      <JsonInput {...shared} label="B · Current package.json" rows={3} change={setAfter} value={after}
        placeholder='{"name":"demo","scripts":{"dev":"vite"}}'/>
    </> : <JsonInput {...shared} label="Evidence JSON" rows={7} change={setJson} value={json}
      placeholder="Paste version 1 JSON or select a file up to 256 KB."/>}
    {error && <p role="alert">{error}</p>}
    <div className="dialog-actions">{packages ? <small>Up to 256 KB each</small> : <button type="button" className="plain" onClick={downloadExample}><Download/>Example JSON</button>}
      <button className="btn primary" disabled={busy}>Compare <ArrowRight/></button></div>
  </form>
}

export function Export({ data, side, rows, accepted }: { data: Bundle; side: Revision; rows: Result[]; accepted: number[] }) {
  const initial = markdown(data, side, rows, accepted)
  const [draft, setDraft] = useState(initial)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState(false)
  const edited = draft !== initial
  const output = edited ? '> Manually edited. Recheck all changes before use.\n\n' + draft : draft
  const blocked = /(?:[a-z]:[\\/]|\/(?:home|users)\/|-----BEGIN .*PRIVATE KEY|(?:sk-|ghp_|github_pat_)[a-z0-9_-]{10,}|(?:password|token|api_key)\s*[:=]\s*\S+)/i.test(output)
  const disabled = blocked || !draft.trim()
  return <>
    <p>Review the Markdown for private details and pending permissions. Edits apply to this export only.</p>
    <textarea aria-label="Markdown preview" rows={15} value={draft} spellCheck={false} onChange={e => {
      setDraft(e.target.value); setCopied(false); setError(false)
    }}/>
    {edited && <p role="status">This handoff will be marked as manually edited.</p>}
    {blocked && <p role="alert">Remove possible credentials or private paths before sharing.</p>}
    {error && <p role="alert">Clipboard unavailable. Download the Markdown instead.</p>}
    <div className="dialog-actions"><button className="btn" disabled={disabled} onClick={async () => {
      try { await navigator.clipboard.writeText(output); setCopied(true); setError(false) }
      catch { setError(true) }
    }}>{copied ? <><Check/>Copied</> : <><Copy/>Copy</>}</button>
      <button className="btn primary" disabled={disabled} onClick={() => download(output, 'handoff.md', 'text/markdown')}>
        <Download/>Download .md
      </button></div>
  </>
}

const steps = [
  ['Save before switching', 'handoffdiff save', 'Capture Git and npm evidence. Add --note "Next task and pending approvals" for human context.'],
  ['Resume in the next assistant', 'handoffdiff resume', 'Check the current project and read the handoff. Saved notes are unverified.'],
  ['Review the differences', 'handoffdiff open', 'Open a private snapshot in this dashboard, or use handoffdiff check in the terminal.'],
]

export function Commands() {
  const [copied, setCopied] = useState('')
  const [error, setError] = useState(false)
  return <div className="commands">
    <p>Use Codex, Claude Code or Cursor in the same local checkout. Run these commands in a terminal or ask your assistant to run them.</p>
    {steps.map(([title, command, info], i) => <section key={command}>
      <h3>{i + 1}. {title}</h3>
      <div className="command-code"><code>{command}</code>
        <button className="plain" aria-label={'Copy ' + command} onClick={async () => {
          try { await navigator.clipboard.writeText(command); setCopied(command); setError(false) }
          catch { setError(true) }
        }}>{copied === command ? <><Check/>Copied</> : <><Copy/>Copy</>}</button>
      </div>
      <p>{info}</p>
    </section>)}
    {error && <p role="alert">Select the command and copy it manually.</p>}
    <details><summary>One-time local setup</summary>
      <p>From the HandoffDiff source directory with Git and Node.js 24 installed, run</p>
      <pre>{'npm ci\nnpm run build\nnpm install --global . --offline --ignore-scripts'}</pre>
      <p>In your project, run <code>handoffdiff init</code> or start with save. Handoffs stay on this machine in <code>~/.handoffdiff</code>. No chat history is read.</p>
    </details>
  </div>
}
