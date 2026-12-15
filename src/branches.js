// The manifest order is the roadmap. Only these paths are requested.
export function branchesFrom(rows) {
  if (!Array.isArray(rows) || !rows.length || rows[0]?.mr !== null) {
    throw new Error('branches.json must start with the current version (mr: null).')
  }
  const seen = new Set()
  return rows.map(({ label, mr }, i) => {
    if (!label?.trim() || seen.has(mr) || (i && !(Number.isSafeInteger(mr) && mr > 0))) {
      throw new Error('Check the label and unique MR number in branches.json at row ' + (i + 1))
    }
    seen.add(mr)
    const id = mr === null ? 'main' : 'mr-' + mr
    return { id, label, mr, path: mr === null ? 'model.json' : id + '/model.json' }
  })
}

export function validateModel(data) {
  if (!['computed', 'layouted'].includes(data?._stage) || !data.projectId || !data.views || !data.elements) {
    throw new Error('Expected one LikeC4 model. Export the project using likec4 export json --skip-layout.')
  }
  return data
}

// Some development servers return the root SPA for both /mr-103 and /mr-103/.
// Resolve the alias before fetching relative URLs so they always start at the site root.
export function previewAlias({ pathname, hash }) {
  const match = pathname.match(/^(.*\/)(mr-\d+)\/?$/)
  if (!match) return null
  const [path, query] = hash.split('?')
  const params = new URLSearchParams(query)
  if (!params.has('to')) params.set('to', match[2])
  return match[1] + (path || '#/view/index/') + '?' + params
}

export function parseRoute(versions, hash, demo = false) {
  const [path, query] = hash.slice(1).split('?')
  const params = new URLSearchParams(query)
  const requested = params.get('to') ?? (demo ? versions[1]?.id : undefined)
  const to = versions.find(v => v.id === requested) ?? versions[0]
  const earlier = versions.slice(0, versions.indexOf(to))
  const from = earlier.find(v => v.id === params.get('from')) ?? earlier.at(-1) ?? to
  const segment = path.match(/^\/view\/([^/]+)/)?.[1] ?? 'index'
  let view
  try { view = decodeURIComponent(segment) } catch { view = 'index' }
  return { to, from, earlier, view, changes: params.get('mode') !== 'target' }
}
