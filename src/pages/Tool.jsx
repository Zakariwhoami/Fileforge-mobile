import { useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, CheckCircle2, Plus, X } from 'lucide-react'
import { tools } from '../tools'
import { runTool } from '../lib/run'
import { saveFiles, shareFiles } from '../lib/save'

const MB = 1024 * 1024
const MAX_TOTAL = 200 * MB

const size = (n) => (n < MB ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / MB).toFixed(1)} MB`)
const total = (list) => list.reduce((sum, x) => sum + (x.blob ?? x).size, 0)

const primary = 'w-full rounded-xl bg-accent px-5 py-3.5 font-semibold text-white active:opacity-80 disabled:opacity-40'
const secondary = 'w-full rounded-xl border border-line bg-surface px-5 py-3.5 font-medium active:bg-page disabled:opacity-40'
const box = 'space-y-4 rounded-2xl border border-line bg-surface p-4'

function Field({ label, value, onChange, ...props }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        {...props}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoCapitalize="none"
        autoCorrect="off"
        className="mt-1 w-full rounded-lg border border-line bg-page px-3 py-3 text-base"
      />
    </label>
  )
}

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex gap-2">
        {options.map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={`flex-1 rounded-lg border py-3 font-medium ${value === id ? 'border-accent bg-accent text-white' : 'border-line'}`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function Options({ id, options, set }) {
  const field = (key) => ({ value: options[key], onChange: (v) => set(key, v) })

  if (id === 'compress-image') {
    return (
      <div className={box}>
        <label className="block text-sm font-medium">
          Quality: {options.quality}
          <input type="range" min="10" max="100" value={options.quality} onChange={(e) => set('quality', Number(e.target.value))} className="mt-2 w-full accent-blue-600" />
        </label>
        <p className="text-sm text-muted">Lower quality makes a smaller file.</p>
      </div>
    )
  }
  if (id === 'convert-image') {
    return (
      <div className={box}>
        <Choice label="Convert to" options={[['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]} {...field('target')} />
      </div>
    )
  }
  if (id === 'resize-image') {
    return (
      <div className={box}>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Width" inputMode="numeric" {...field('width')} />
          <Field label="Height" inputMode="numeric" {...field('height')} />
        </div>
        <Field label="Or percent of original" inputMode="numeric" placeholder="50" {...field('percent')} />
      </div>
    )
  }
  if (id === 'split-pdf') {
    return (
      <div className={box}>
        <Field label="Page ranges" placeholder="1-3, 5" {...field('ranges')} />
        <p className="text-sm text-muted">Each range becomes its own file. Leave empty for one file per page.</p>
      </div>
    )
  }
  if (id === 'edit-pdf') {
    return (
      <div className={box}>
        <Field label="Pages to delete" placeholder="2, 4-5" {...field('remove')} />
        <Field label="Pages to rotate" placeholder="1, 3 or all" {...field('rotate')} />
        <Choice label="Rotate clockwise by" options={[[90, '90°'], [180, '180°'], [270, '270°']]} {...field('angle')} />
      </div>
    )
  }
  if (id === 'protect-pdf') {
    return (
      <div className={box}>
        <Field label="Password" type="password" {...field('password')} />
        <Field label="Type it again" type="password" {...field('confirm')} />
        <p className="text-sm text-muted">A forgotten password cannot be recovered.</p>
      </div>
    )
  }
  return null
}

const START = { quality: 75, target: '', width: '', height: '', percent: '', ranges: '', remove: '', rotate: '', angle: 90, password: '', confirm: '' }

function Workspace({ tool }) {
  const input = useRef(null)
  const [files, setFiles] = useState([])
  const [options, setOptions] = useState(START)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const set = (key, value) => setOptions((o) => ({ ...o, [key]: value }))

  function choose(event) {
    const incoming = Array.from(event.target.files || [])
    event.target.value = '' // lets the same file be picked again
    if (!incoming.length) return
    setError('')

    const bad = incoming.find((f) => !tool.exts.includes(f.name.split('.').pop().toLowerCase()))
    if (bad) return setError(`"${bad.name}" is not supported here. Choose ${tool.exts.join(', ').toUpperCase()} files.`)

    const next = tool.many ? [...files, ...incoming] : incoming.slice(0, 1)
    if (next.length > 30) return setError('You can add up to 30 files at once.')
    if (total(next) > MAX_TOTAL) return setError(`The files add up to more than ${size(MAX_TOTAL)}.`)
    setFiles(next)
  }

  function move(i, delta) {
    const copy = [...files]
    ;[copy[i], copy[i + delta]] = [copy[i + delta], copy[i]]
    setFiles(copy)
  }

  async function run() {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      // Lets the busy label appear before heavy work starts.
      await new Promise((resolve) => setTimeout(resolve, 50))
      setResult(await runTool(tool.id, files, options))
    } catch (err) {
      setError(err.message || 'Something went wrong. Try a smaller file.')
    } finally {
      setBusy(false)
    }
  }

  async function send(action, done) {
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action(result.outputs)
      setMessage(done)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  function reset() {
    setResult(null)
    setFiles([])
    setOptions(START)
    setError('')
    setMessage('')
  }

  const ready =
    files.length >= (tool.min || 1) &&
    (tool.id !== 'convert-image' || options.target) &&
    (tool.id !== 'resize-image' || [options.width, options.height, options.percent].some((v) => Number(v) > 0)) &&
    (tool.id !== 'edit-pdf' || options.remove.trim() || options.rotate.trim()) &&
    (tool.id !== 'protect-pdf' || (options.password && options.password === options.confirm))

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tool.title}</h1>
        <p className="mt-1 text-muted">{tool.description}</p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-line bg-surface p-4 text-sm text-danger">{error}</p>}

      {result ? (
        <>
          <div className={box}>
            <p className="flex items-center gap-2 font-semibold text-success">
              <CheckCircle2 size={20} /> Done
            </p>
            <ul className="space-y-2">
              {result.outputs.map((o) => (
                <li key={o.name} className="flex justify-between gap-3 text-sm">
                  <span className="min-w-0 break-all">{o.name}</span>
                  <span className="shrink-0 text-muted">{size(o.blob.size)}</span>
                </li>
              ))}
            </ul>
            {tool.id === 'compress-image' && total(files) > total(result.outputs) && (
              <p className="text-sm">{size(total(files))} to {size(total(result.outputs))}</p>
            )}
            {result.notes.map((n) => <p key={n} className="text-sm text-muted">{n}</p>)}
          </div>
          <button className={primary} disabled={busy} onClick={() => send(saveFiles, 'Saved to your FileForge folder.')}>Save to phone</button>
          <button className={secondary} disabled={busy} onClick={() => send(shareFiles, '')}>Share</button>
          <button className={secondary} disabled={busy} onClick={reset}>Start again</button>
          {message && <p role="status" className="text-center text-sm text-success">{message}</p>}
        </>
      ) : (
        <>
          <input ref={input} type="file" hidden multiple={tool.many} accept={tool.exts.map((e) => `.${e}`).join(',')} onChange={choose} />

          {files.length > 0 && (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-1 py-2 pl-4 pr-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{f.name}</span>
                    <span className="text-xs text-muted">{size(f.size)}</span>
                  </span>
                  {files.length > 1 && (
                    <>
                      <button aria-label={`Move ${f.name} up`} disabled={busy || i === 0} onClick={() => move(i, -1)} className="p-3 disabled:opacity-30"><ArrowUp size={18} /></button>
                      <button aria-label={`Move ${f.name} down`} disabled={busy || i === files.length - 1} onClick={() => move(i, 1)} className="p-3 disabled:opacity-30"><ArrowDown size={18} /></button>
                    </>
                  )}
                  <button aria-label={`Remove ${f.name}`} disabled={busy} onClick={() => setFiles(files.filter((_, x) => x !== i))} className="p-3"><X size={18} /></button>
                </li>
              ))}
            </ul>
          )}

          <button onClick={() => input.current.click()} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface px-4 py-6 font-medium text-link">
            <Plus size={20} />
            {!files.length ? (tool.many ? 'Choose files' : 'Choose a file') : tool.many ? 'Add more files' : 'Choose another file'}
          </button>

          <Options id={tool.id} options={options} set={set} />

          <button className={primary} disabled={!ready || busy} onClick={run}>
            {busy ? 'Working…' : tool.action}
          </button>
        </>
      )}
    </div>
  )
}

export default function Tool() {
  const { toolId } = useParams()
  const tool = tools.find((t) => t.id === toolId)
  // The key gives each tool a fresh screen.
  return tool ? <Workspace key={tool.id} tool={tool} /> : <Navigate to="/" replace />
}
