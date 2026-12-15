import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LikeC4Model } from 'likec4/core/model'
import { layoutLikeC4Model } from 'likec4/layouts'
import { branchesFrom, parseRoute, previewAlias, validateModel } from '../src/branches.js'
import { compareView, diagramData } from '../src/compare.js'

const json = path => JSON.parse(readFileSync('.mock-pages/' + path, 'utf8'))
const versions = branchesFrom(json('branches.json'))
const models = versions.map(({ path }) => validateModel(json(path)))
const [main, q1, q2, q3, q4] = models

test('the manifest defines the only selectable paths and the default comparison order', () => {
  assert.equal(versions[0].path, 'model.json')
  assert.equal(versions[1].path, 'mr-' + versions[1].mr + '/model.json')
  assert.equal(parseRoute(versions, '').to, versions[0])
  assert.equal(parseRoute(versions, '', true).to, versions[1])
  for (const pathname of ['/mr-105', '/mr-105/']) {
    assert.equal(previewAlias({ pathname, hash: '' }), '/#/view/index/?to=mr-105')
    assert.equal(previewAlias({ pathname, hash: '#/view/charges/?to=main' }), '/#/view/charges/?to=main')
  }
  assert.equal(parseRoute(versions, '#/view/index/?to=mr-999', true).to, versions[0])
  const q3Route = '#/view/charges/?to=' + versions[3].id
  assert.equal(parseRoute(versions, q3Route).from, versions[2])
  const cumulative = parseRoute(versions, q3Route + '&from=main&mode=target')
  assert.equal(cumulative.view, 'charges')
  assert.equal(cumulative.from, versions[0])
  assert.equal(cumulative.changes, false)
  assert.throws(() => branchesFrom([{ label: 'Current', mr: 103 }]))
  assert.throws(() => branchesFrom([...versions, versions[1]]))
  assert.throws(() => branchesFrom([...versions, { label: 'Invalid', mr: '../other' }]))
})

test('Q1 highlights Payments, Checkout and the replacement of the bank connection', () => {
  const result = compareView(main, q1, 'index')
  assert.equal(result.changes.length, 5)
  const { nodes, edges } = diagramData(main, q1, 'index', result, true).views.index
  assert.equal(nodes.find(n => n.id === 'payments').color, 'green')
  assert.equal(nodes.find(n => n.id === 'checkout').color, 'amber')
  assert.equal(nodes.find(n => n.id === 'bank').color, 'muted')
  assert.equal(edges.filter(e => e.color === 'green').length, 2)
  const bank = edges.find(e => e.source === 'checkout' && e.target === 'bank')
  assert.equal(bank.color, 'red')
  assert.equal(bank.line, 'dashed')
  assert.equal(diagramData(main, q1, 'index', result, false).views.index.edges.length, edges.length - 1)
})

test('each quarter highlights its own work and respects the selected view and baseline', () => {
  const incremental = compareView(q1, q2, 'index')
  assert.equal(incremental.nodes.find(r => r.item.id === 'payments').status, 'modified')
  assert.equal(incremental.nodes.find(r => r.item.id === 'checkout').status, 'unchanged')
  assert.equal(incremental.nodes.find(r => r.item.id === 'events').status, 'added')
  assert.equal(compareView(main, q2, 'index').nodes.find(r => r.item.id === 'payments').status, 'added')
  assert.equal(compareView(q2, q3, 'charges').changes.length, 0)
  assert.equal(compareView(q2, q3, 'delivery').changes.length, 2)
  const last = compareView(q3, q4, 'index')
  const connection = last.edges.find(r => r.status === 'modified')
  assert.deepEqual(connection.differences, [{ key: 'label', from: 'Delivers for review', to: 'Triggers delivery' }])
  assert.equal(last.changes.filter(r => r.status === 'removed').length, 3)
  const overlay = diagramData(q3, q4, 'index', last, true).views.index
  assert.equal(overlay.nodes.find(n => n.id === 'mailer').color, 'red')
  assert.equal(overlay.edges.find(e => e.source === 'events').color, 'amber')
  const target = diagramData(q3, q4, 'index', last, false).views.index
  assert.ok(!target.nodes.some(n => n.id === 'mailer'))
  assert.ok(!target.edges.some(e => e.source === 'mailer' || e.target === 'mailer'))
})

test('ordering, layout and generated IDs do not cause false changes', () => {
  const copy = structuredClone(main)
  const view = copy.views.index
  view.nodes.reverse()
  view.nodes[0].x = 500
  copy.elements.checkout.tags.reverse()
  const edge = view.edges[0]
  const [old] = edge.relations
  edge.id = 'new-edge'
  edge.relations = ['new-relation']
  copy.relations['new-relation'] = { ...copy.relations[old], id: 'new-relation' }
  delete copy.relations[old]
  assert.deepEqual(compareView(main, copy, 'index').changes, [])
  view.edges.unshift({ ...edge, id: 'parallel', label: 'Other purpose' })
  const { changes } = compareView(main, copy, 'index')
  assert.equal(changes.length, 1)
  assert.equal(changes[0].status, 'added')
  assert.equal(changes[0].item.label, 'Other purpose')
})

test('incompatible exports fail explicitly', () => {
  assert.throws(() => validateModel({}), /Expected one LikeC4 model/)
  assert.throws(() => compareView(main, { ...q1, projectId: 'other' }, 'index'), /project IDs/)
  assert.throws(() => compareView(main, q1, 'absent'), /missing/)
})

test('LikeC4 lays out every view and baseline in both modes without mutating the exports', async () => {
  const original = JSON.stringify(models)
  for (const [index, target] of models.entries()) {
    for (const base of models.slice(0, index || 1)) {
      for (const id of Object.keys(target.views)) {
        const comparison = compareView(base, target, id)
        for (const showChanges of [true, false]) {
          const graph = diagramData(base, target, id, comparison, showChanges)
          const model = await layoutLikeC4Model(LikeC4Model.create(graph))
          const view = model.view(id).$view
          assert.ok(view.bounds.width > 0 && view.bounds.height > 0)
          assert.equal(view.nodes.length, showChanges ? comparison.nodes.length : target.views[id].nodes.length)
          assert.equal(view.edges.length, showChanges ? comparison.edges.length : target.views[id].edges.length)
        }
      }
    }
  }
  assert.equal(JSON.stringify(models), original)
})
