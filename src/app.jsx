import React, { Component, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { snapshotsFrom, parseRoute, validateModel } from './roadmap.js'
import { compareView } from './compare.js'
import { Viewer } from './viewer.jsx'
import './styles.css'

const icons = {
  view: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  branch: 'M6 3v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm3 3c8 0 9-5 9-9m0 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  down: 'm6 9 6 6 6-6',
  swap: 'M3 8h17l-5-5M21 16H4l5 5',
  link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
  external: 'M14 4h6v6m0-6L10 14m0-9H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5',
  node: 'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5m-9 5v10',
  edge: 'M6 3H2v4h4zM22 17h-4v4h4zM6 5h5a2 2 0 0 1 2 2v10a2 2 0 0 0 2 2h3',
  check: 'm4 12 5 5L20 6',
  added: 'M12 4v16M4 12h16',
  modified: 'm4 16 12-12 4 4L8 20H4Zm10-10 4 4',
  removed: 'M4 12h16',
  unchanged: 'M4 9h16M4 15h16',
}

function Icon({ name, size = 17 }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>
}

async function fetchJSON(path) {
  const response = await fetch(path, { cache: 'no-cache' })
  if (!response.ok) throw new Error(path + ' returned HTTP ' + response.status + '.')
  try { return await response.json() }
  catch { throw new Error(path + ' did not return JSON. Check the Pages preview and its access settings.') }
}

// Keep a revision consistent across view switches. Reloading the page revalidates it.
const models = new Map()
function loadModel(snapshot) {
  if (!models.has(snapshot.id)) {
    const request = fetchJSON(snapshot.path).then(validateModel).catch(error => {
      models.delete(snapshot.id)
      throw error
    })
    models.set(snapshot.id, request)
  }
  return models.get(snapshot.id)
}

function getRoute(versions) {
  return parseRoute(versions, location.hash, import.meta.env.MODE)
}

function navigate({ view, to, from, changes }) {
  const query = new URLSearchParams({ to: to.id })
  if (from) query.set('from', from.id)
  if (!changes) query.set('mode', 'target')
  location.hash = '/view/' + encodeURIComponent(view) + '/?' + query
}

function Selector({ label, icon, value, options, change, className }) {
  const current = options.find(o => o.id === value)
  const disabled = options.length === 0 || (options.length === 1 && !!current)
  return <label className={'selector ' + className} data-disabled={disabled}>
    <Icon name={icon} />
    <span className="option-name">{current?.label ?? value}</span>
    {!disabled && <Icon name="down" size={15} />}
    <select value={value} aria-label={label} disabled={disabled}
      onChange={e => change(options.find(o => o.id === e.target.value))}>
      {!current && <option disabled value={value}>{value} (unavailable)</option>}
      {options.map(o => <option key={o.id} value={o.id}>
        {o.label}
      </option>)}
    </select>
  </label>
}

function CopyLink() {
  const [message, setMessage] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href)
      setMessage('Copied')
    } catch {
      window.prompt('Copy this view link', location.href)
    }
    setTimeout(() => setMessage(''), 1800)
  }
  return <button className="copy" onClick={copy} aria-label="Copy link">
    <Icon name={message ? 'check' : 'link'} /><span>{message || 'Copy link'}</span>
  </button>
}

const statuses = ['added','modified','removed']
const showValue = value => {
  if (value == null || value === '') return 'None'
  if (typeof value === 'object') return value.txt ?? value.md ?? JSON.stringify(value)
  return String(value)
}

function Details({ row }) {
  if (!row.differences.length) {
    return <div className="detail">{showValue(row.item.description ?? row.item.technology ?? row.item.kind ?? row.item.label)}</div>
  }
  const differences = row.differences.flatMap(field => {
    if (field.key.replace('model.', '') !== 'metadata') return [field]
    const from = field.from ?? {}, to = field.to ?? {}
    return [...new Set([...Object.keys(from), ...Object.keys(to)])]
      .filter(key => JSON.stringify(from[key]) !== JSON.stringify(to[key]))
      .map(key => ({ key: key.replace(/([A-Z])/g, ' $1'), from: from[key], to: to[key] }))
  })
  return <div className="detail">{differences.map(({key,from,to}) =>
    <div key={key}>
      <strong>{key.replace('model.', '')}</strong>
      <div className="before"><span>−</span>{showValue(from)}</div>
      <div className="after"><span>+</span>{showValue(to)}</div>
    </div>)}</div>
}

function ChangeRow({ row, selected, select }) {
  const open = selected === row
  return <div className="change-row">
    <button onClick={() => select(open ? null : row)} aria-expanded={open}>
      <span aria-label={row.status} className={'status ' + row.status}><Icon name={row.status} size={15}/></span>
      <span className="item-name">{row.name}
        {row.type === 'edge' && <small>{row.item.label}</small>}
      </span>
      <Icon name="down" size={15} />
    </button>
    {open && <Details row={row}/>}
  </div>
}

function Initiatives({ route }) {
  const items = route.steps.flatMap(step => step.initiatives.map(item => ({ ...item, quarter: step.label })))
  if (!items.length) return null
  return <details className="initiatives">
    <summary>{items.length} {items.length === 1 ? 'initiative' : 'initiatives'} in this period</summary>
    {items.map(item => <p key={item.id}><b>{item.quarter}</b> {item.title}</p>)}
  </details>
}

function Panel({ comparison, selected, select, route }) {
  const changes = comparison.changes
  const main = route.to === route.from
  return <aside>
    <div className="summary">
      <h2>{main ? 'Current architecture' : 'Change summary'}</h2>
      <p>{main ? 'Baseline model' : route.from.label + ' → ' + route.to.label + (route.reverse ? ' · Reverse' : '')}</p>
      {!main && <div className="counts">{statuses.map(status =>
        <div className={status} key={status}>
          <b>{changes.filter(r => r.status === status).length}</b>
          <span>{status}</span>
        </div>)}</div>}
    </div>
    <div className="entries" key={selected?.status === 'unchanged' ? selected.item.id : 'changes'}>
      <Initiatives route={route}/>
      {!main && selected?.status === 'unchanged' && <section>
        <h3>Unchanged</h3><ChangeRow row={selected} selected={selected} select={select}/>
      </section>}
      {!main && !changes.length && <p className="empty">No changes in this view.</p>}
      {['node', 'edge'].map(type => {
        const rows = (main ? [...comparison.nodes,...comparison.edges] : changes).filter(r => r.type === type)
        return rows.length > 0 && <section key={type}>
          <h3><Icon name={type} size={16} />{type === 'node' ? 'Components' : 'Connections'} <span>{rows.length}</span></h3>
          {rows.map(row => <ChangeRow key={row.status + row.item.id} row={row} selected={selected} select={select}/>)}
        </section>
      })}
    </div>
    <a className="source" href={route.to.path} target="_blank" rel="noreferrer">
      <span>{'{ }'}</span>/{route.to.path}<Icon name="external" size={15} />
    </a>
  </aside>
}

function Comparison({ base, target, route }) {
  const [selected, select] = useState(null)
  const comparison = useMemo(() => compareView(base, target, route.view), [base, target, route.view])
  return <main>
    <div className="canvas">
      <Viewer base={base} target={target} comparison={comparison} changes={route.changes}
        view={route.view} onSelect={select} onNavigate={view => navigate({ ...route, view })} />
    </div>
    <Panel comparison={comparison} route={route} selected={selected} select={select}/>
  </main>
}

function ErrorMessage({ error }) {
  return <div className="message" role="alert">
    <h2>Unable to load this comparison</h2><p>{error.message}</p>
    <button onClick={() => location.reload()}>Retry</button>
  </div>
}

class Boundary extends Component {
  state = {}
  static getDerivedStateFromError(error) { return { error } }
  render() { return this.state.error ? <ErrorMessage error={this.state.error}/> : this.props.children }
}

function App({ versions }) {
  const [route, setRoute] = useState(() => getRoute(versions))
  const { from, to, choices, view, changes } = route
  const baselines = to === versions[0] ? [{ ...to, label: 'No comparison' }, ...choices] : choices
  const [data, setData] = useState({})
  useEffect(() => {
    const update = () => setRoute(getRoute(versions))
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [versions])
  useEffect(() => {
    let active = true
    Promise.all([loadModel(from), loadModel(to)]).then(
      ([base, target]) => active && setData({ from, to, base, target }),
      error => active && setData({ from, to, error })
    )
    return () => { active = false }
  }, [from, to])
  const { base, target, error } = (from === data.from && to === data.to) ? data : {}
  const views = Object.values(target?.views ?? {}).filter(v => v._type === 'element' && base.views[v.id]?._type === 'element')
    .sort((a,b) => (a.order ?? Infinity) - (b.order ?? Infinity))
    .map(v => ({ id: v.id, label: v.title || v.id }))
  const key = [from.id, to.id, view, changes].join('/')
  return <>
    <header>
      <div className="identity"><img src="./layers.svg" width="31" height="31" alt=""/>LikeC4</div>
      <span className="divider">/</span><h1>{target?.project?.title ?? 'Architecture'}</h1>
      <div className="header-actions">
        <span className="roadmap">Quarterly roadmap</span>
        <CopyLink/>
      </div>
    </header>
    <nav aria-label="Comparison controls">
      <Selector className="view" label="View" icon="view" value={view} options={views}
        change={v => navigate({ ...route, view: v.id })}/>
      <div className="versions">
        {versions.length > 1 && <>
          <Selector className="from" label="Compare from" icon="branch" value={from.id} options={baselines}
            change={from => navigate({ ...route, from })}/>
          <button className="swap" aria-label="Swap snapshots" title="Swap snapshots" disabled={from === to}
            onClick={() => navigate({ ...route, from: to, to: from })}><Icon name="swap" size={18}/></button>
        </>}
        <Selector className="to" label="Target version" icon="branch" value={to.id} options={versions}
          change={to => navigate({ ...route, to, from: null })}/>
      </div>
      {from !== to && <div className="modes" role="group" aria-label="Diagram mode">
        <button aria-pressed={changes} onClick={() => navigate({...route, changes:true})}>Changes</button>
        <button aria-pressed={!changes} onClick={() => navigate({...route, changes:false})}>Target</button>
      </div>}
    </nav>
    {error ? <ErrorMessage error={error}/> : !target ? <div className="message" role="status">Loading models…</div> :
      <Boundary key={key}><Comparison base={base} target={target} route={route}/></Boundary>}
  </>
}

const root = createRoot(document.getElementById('root'))
fetchJSON('roadmap.json').then(snapshotsFrom).then(versions =>
  root.render(<Boundary><App versions={versions}/></Boundary>)
).catch(error => root.render(<ErrorMessage error={error}/>))
