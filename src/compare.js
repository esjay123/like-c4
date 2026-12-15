// Compare semantic data, never the generated positions, edge IDs or view hashes.
const nodeFields = ['title', 'kind', 'parent', 'modelRef', 'description', 'technology',
  'tags', 'metadata', 'links', 'shape', 'icon', 'color', 'style', 'notes', 'navigateTo', 'notation']
const edgeFields = ['label', 'description', 'technology', 'kind', 'tags', 'color',
  'line', 'head', 'tail', 'dir', 'notes', 'navigateTo', 'notation']
const colors = { added: 'green', modified: 'amber', removed: 'red', unchanged: 'muted' }

// Use an explicit review palette even if the branch has its own colors.
function swatch(fill, stroke, hiContrast, loContrast) {
  return {
    elements: { fill, stroke, hiContrast, loContrast },
    relationships: { line: stroke, label: hiContrast, labelBg: fill },
  }
}
const palette = {
  green: swatch('#d8f6e5', '#1e995c', '#095c37', '#226445'),
  amber: swatch('#ffedc8', '#d68a20', '#784000', '#885418'),
  red: swatch('#ffe2e6', '#cf4353', '#93243a', '#9d3f4c'),
  muted: swatch('#edf1f8', '#8e9ab2', '#273852', '#566681'),
  gray: swatch('#eef1f7', '#7887a0', '#42516b', '#566681'),
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (!value || typeof value !== 'object') return value
  return Object.fromEntries(Object.keys(value).sort().map(key =>
    [key, (key === 'tags' || key === 'model.tags') && Array.isArray(value[key]) ? [...value[key]].sort() : canonical(value[key])]))
}

function properties(item, model, edge) {
  const fields = edge ? edgeFields : nodeFields
  const data = Object.fromEntries(fields.map(k => [k, item[k]]))
  if (edge) {
    // One displayed edge can summarize multiple relationships. Ignore the
    // position-dependent relation IDs, including when their order changes.
    data.relationships = item.relations.map(id => {
      const { id: ignored, ...relation } = model.relations[id] || {}
      return canonical(relation)
    }).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
  } else {
    const element = model.elements[item.modelRef]
    if (element) {
      // Include model properties even when the view overrides a displayed field.
      for (const [key, value] of Object.entries(element)) {
        if (!['id','children','parent'].includes(key)) data['model.' + key] = value
      }
    }
  }
  return canonical(data)
}

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function row(type, before, after) {
  const item = (after ?? before).item
  const left = before?.properties
  const right = after?.properties
  const status = !before ? 'added' : !after ? 'removed' : equal(left, right) ? 'unchanged' : 'modified'
  const fields = status === 'modified'
    ? [...new Set([...Object.keys(left), ...Object.keys(right)])].filter(k => !equal(left[k], right[k]))
    : []
  // Show a single entry for fields repeated in the model and view.
  const differences = fields.filter(k => {
    if (k.startsWith('model.') && fields.includes(k.slice(6))) return false
    if (k === 'relationships' && fields.includes('label') && left[k].length === 1 && right[k].length === 1) {
      const [{ title: a, ...old }] = left[k], [{ title: b, ...next }] = right[k]
      return !equal(old, next)
    }
    return true
  }).map(key => ({ key, from: left[key], to: right[key] }))
  return { type, item, status, differences }
}

function compareItems(type, oldItems, newItems, base, target) {
  const isEdge = type === 'edge'
  const entries = (items, model) => items.map(item => ({
    key: isEdge ? JSON.stringify([item.source, item.target]) : item.id,
    item, properties: properties(item, model, isEdge)
  }))
  const previous = new Map()
  for (const entry of entries(oldItems, base)) {
    if (!previous.has(entry.key)) previous.set(entry.key, [])
    previous.get(entry.key).push(entry)
  }
  const pairs = entries(newItems, target).map(next => ({ next, pool: previous.get(next.key) || [] }))
  // Match unchanged parallel edges first, then prefer a matching kind and label.
  for (const match of [
    (a,b) => equal(a.properties,b.properties),
    (a,b) => a.item.kind === b.item.kind && a.item.label === b.item.label,
    (a,b) => a.item.kind === b.item.kind,
    () => true
  ]) {
    for (const pair of pairs) {
      if (pair.old) continue
      const i = pair.pool.findIndex(old => match(old, pair.next))
      if (i >= 0) pair.old = pair.pool.splice(i, 1)[0]
    }
  }
  const result = pairs.map(({ old, next }) => row(type, old, next))
  for (const remaining of previous.values()) {
    for (const old of remaining) result.push(row(type, old, null))
  }
  return result
}

export function compareView(base, target, id) {
  if (base.projectId !== target.projectId) throw new Error('The exports have different LikeC4 project IDs.')
  const before = base.views[id], after = target.views[id]
  if (!before || !after) throw new Error('This view is missing from one of the selected versions.')
  if (before._type !== 'element' || after._type !== 'element') {
    throw new Error('Only LikeC4 element views are supported.')
  }
  const nodes = compareItems('node', before.nodes, after.nodes, base, target)
  const edges = compareItems('edge', before.edges, after.edges, base, target)
  const names = new Map(nodes.map(({ item }) => [item.id, item.title]))
  for (const r of [...nodes, ...edges]) {
    r.name = r.type === 'node' ? r.item.title : names.get(r.item.source) + ' → ' + names.get(r.item.target)
  }
  return { nodes, edges, changes: [...nodes, ...edges].filter(r => r.status !== 'unchanged') }
}

// Rebuild the visible graph so deleted items can share a real LikeC4 layout
// with the new ones. Target mode omits deletions and keeps the node highlights.
export function diagramData(base, target, id, comparison, showChanges) {
  const visible = r => showChanges || r.status !== 'removed'
  const nodes = comparison.nodes.filter(visible).map(({ item, status }) => ({
    ...item, children: [], inEdges: [], outEdges: [], color: colors[status],
  }))
  const byId = new Map(nodes.map(n => [n.id,n]))
  for (const n of nodes) if (n.parent) byId.get(n.parent).children.push(n.id)
  const relations = { ...target.relations }
  const edges = comparison.edges.filter(visible).map(({ item, status }, index) => {
    const edge = { ...item, id: 'edge' + index, color: status === 'unchanged' ? 'gray' : colors[status] }
    if (status === 'removed') {
      edge.relations = item.relations.map(id => {
        const key = 'removed-' + id
        relations[key] = { ...base.relations[id], id: key }
        return key
      })
    }
    if (status !== 'unchanged') edge.line = status === 'removed' ? 'dashed' : 'solid'
    byId.get(edge.source).outEdges.push(edge.id)
    byId.get(edge.target).inEdges.push(edge.id)
    return edge
  })
  const source = target.views[id]
  const view = {
    ...source, _stage: 'computed', nodes, edges, hasManualLayout: false,
    autoLayout: { rankSep: 52, nodeSep: 75, ...source.autoLayout },
  }
  const theme = target.project.styles?.theme
  return {
    ...target, _stage: 'computed', manualLayouts: {}, relations,
    project: { ...target.project, styles: { theme: {
      sizes: { md: { width: 266, height: 114 }, ...theme?.sizes },
      colors: { ...theme?.colors, ...palette },
    } } },
    specification: {
      ...target.specification,
      elements: { ...base.specification.elements, ...target.specification.elements },
      relationships: { ...base.specification.relationships, ...target.specification.relationships },
      tags: { ...base.specification.tags, ...target.specification.tags },
    },
    elements: { ...base.elements, ...target.elements },
    views: { [id]: view },
  }
}
