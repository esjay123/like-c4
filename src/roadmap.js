// The order in the manifest drives both generation and the default baseline.
export function snapshotsFrom(rows) {
  if (!Array.isArray(rows) || rows[0]?.id !== 'current') {
    throw new Error('roadmap.json must start with the current snapshot.')
  }
  const seen = new Set()
  return rows.map((row, i) => {
    const { id, label, initiatives = [] } = row ?? {}
    if (typeof id !== 'string' || !/^[a-z][a-z0-9-]*$/.test(id) || seen.has(id) ||
        typeof label !== 'string' || !label.trim() || !Array.isArray(initiatives)) {
      throw new Error('Expected a unique snapshot ID and a label in roadmap.json at row ' + (i + 1))
    }
    seen.add(id)
    return { id, label, initiatives, path: id + '/model.json' }
  })
}

export function validateModel(data) {
  if (!['computed', 'layouted'].includes(data?._stage) || !data.projectId || !data.views || !data.elements) {
    throw new Error('Expected one LikeC4 model. Export the project using likec4 export json --skip-layout.')
  }
  return data
}

export function parseRoute(versions, hash, defaultId = 'current') {
  const [path, query] = hash.slice(1).split('?')
  const params = new URLSearchParams(query)
  const requested = params.get('to') ?? defaultId
  const to = versions.find(v => v.id === requested) ?? versions[0]
  const end = versions.indexOf(to)
  const choices = versions.filter(v => v !== to)
  const from = choices.find(v => v.id === params.get('from')) ?? versions[end - 1] ?? to
  const start = versions.indexOf(from)
  const steps = versions.slice(Math.min(start, end) + 1, Math.max(start, end) + 1)
  const segment = path.match(/^\/view\/([^/]+)/)?.[1] ?? 'index'
  let view
  try { view = decodeURIComponent(segment) } catch { view = 'index' }
  return { to, from, choices, steps, reverse: start > end, view, changes: params.get('mode') !== 'target' }
}
