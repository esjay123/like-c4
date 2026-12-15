// Exercise real exports without relying on the demo's project, quarter names or element IDs.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LikeC4Model } from 'likec4/core/model'
import { layoutLikeC4Model } from 'likec4/layouts'
import { branchesFrom, validateModel } from '../src/branches.js'
import { compareView, diagramData } from '../src/compare.js'

const directory = process.argv[2] || '.mock-pages'
const read = path => JSON.parse(readFileSync(join(directory, path), 'utf8'))
const versions = branchesFrom(read('branches.json'))
const models = versions.map(v => validateModel(read(v.path)))
const shared = Object.keys(models[0].views).filter(id => models.every(m => m.views[id]?._type === 'element'))
if (!shared.length) throw new Error('No element view ID is shared by every revision.')
if (!shared.includes('index')) console.warn('Set the viewer’s default view to a shared ID such as ' + shared[0])

for (const [i, target] of models.entries()) {
  const base = models[Math.max(0, i - 1)]
  for (const id of shared) {
    const comparison = compareView(base, target, id)
    for (const overlay of [true, false]) {
      const graph = diagramData(base, target, id, comparison, overlay)
      const layout = await layoutLikeC4Model(LikeC4Model.create(graph))
      const { bounds } = layout.view(id).$view
      if (!(bounds.width > 0 && bounds.height > 0)) throw new Error('Empty layout for ' + id + ' in ' + versions[i].path)
    }
    console.log(versions[i].id, id, comparison.changes.length, 'changes')
  }
}
