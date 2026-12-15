import { execFileSync } from 'node:child_process'
import {
  copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync,
  readdirSync, readFileSync, renameSync, rmSync, writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { snapshotsFrom, validateModel } from '../src/roadmap.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const cli = join(root, 'node_modules/likec4/bin/likec4.mjs')
const json = path => JSON.parse(readFileSync(path, 'utf8'))

function run(...args) {
  try {
    return execFileSync(process.execPath, [cli, ...args], {
      encoding: 'utf8', stdio: 'pipe', maxBuffer: 16 * 1024 * 1024,
    })
  } catch (error) {
    throw new Error([error.stdout, error.stderr].filter(Boolean).join('\n').trim() || error.message)
  }
}

// Stage one change at a time. Future diffs may depend on elements which do not yet exist.
function applyChange(work, source, seen) {
  const staged = join(work, '__roadmap_change.c4')
  if (existsSync(staged)) throw new Error('Reserved source name ' + staged)
  if (!lstatSync(source).isFile()) throw new Error('Expected a regular diff file.')
  copyFileSync(source, staged)
  run('validate', work, '--max-warnings', '0')
  const changes = JSON.parse(run('diff', 'list', work, '--json'))
  if (changes.length !== 1) throw new Error('Expected one named diff per file.')
  const [{ id, title }] = changes
  if (seen.has(id)) throw new Error('Duplicate diff name ' + id)
  seen.add(id)
  run('diff', 'apply', id, work)
  // A staged file must contain only the change. Reject extra model/view blocks.
  if (existsSync(staged)) {
    const leftover = readFileSync(staged, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '')
    if (leftover.trim()) throw new Error('Unexpected content after applying the diff. Keep only one diff in this file.')
  }
  rmSync(staged, { force: true })
  return { id, title: title || id }
}

export function generateSnapshots({ directory = root, through, current = 'architecture/current' } = {}) {
  const source = join(directory, 'architecture')
  const versions = snapshotsFrom(json(join(source, 'roadmap.json')))
  const last = through === undefined ? versions.length - 1 : versions.findIndex(v => v.id === through)
  if (last < 0) throw new Error('Unknown snapshot ' + through)
  const work = mkdtempSync(join(tmpdir(), 'likec4-build-'))
  const output = join(directory, '.snapshots')
  const staging = mkdtempSync(join(directory, '.snapshots-'))
  const manifest = []
  const seen = new Set()
  let context = 'current'
  try {
    // Never invoke diff apply in the source checkout.
    const baseline = resolve(directory, current)
    if (!lstatSync(baseline).isDirectory()) throw new Error('Expected a standalone LikeC4 project directory')
    cpSync(baseline, work, {
      recursive: true,
      filter: src => {
        if (['node_modules', '.git', '.snapshots'].includes(basename(src))) return false
        if (lstatSync(src).isSymbolicLink()) throw new Error('Model must be self-contained. Symlink at ' + src)
        return true
      },
    })
    if (JSON.parse(run('diff', 'list', work, '--json')).length) {
      throw new Error('Keep planned diffs outside the current model.')
    }
    for (const { id, label, path } of versions.slice(0, last + 1)) {
      const initiatives = []
      if (id !== 'current') {
        context = id
        const folder = join(source, id)
        const files = readdirSync(folder).filter(file => file.endsWith('.c4')).sort()
        for (const file of files) {
          context = id + '/' + file
          initiatives.push(applyChange(work, join(folder, file), seen))
        }
      }
      context = id + ' export'
      run('validate', work, '--max-warnings', '0')
      const out = join(staging, path)
      mkdirSync(dirname(out), { recursive: true })
      run('export', 'json', work, '--skip-layout', '-o', out)
      const model = validateModel(json(out))
      if (!Object.values(model.views).some(v => v._type === 'element')) {
        throw new Error('No element views found.')
      }
      manifest.push({ id, label, initiatives })
      console.log(label, '→', path, initiatives.map(c => c.id).join(', '))
    }
    writeFileSync(join(staging, 'roadmap.json'), JSON.stringify(manifest, null, 2) + '\n')
    copyFileSync(join(directory, 'public/layers.svg'), join(staging, 'layers.svg'))
    // Replace generated output only after every requested quarter succeeds.
    const previous = staging + '-previous'
    if (existsSync(output)) renameSync(output, previous)
    try {
      renameSync(staging, output)
    } catch (error) {
      if (existsSync(previous)) renameSync(previous, output)
      throw error
    }
    rmSync(previous, { recursive: true, force: true })
  } catch (error) {
    throw new Error(context + ': ' + error.message)
  } finally {
    rmSync(work, { recursive: true, force: true })
    rmSync(staging, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { through: { type: 'string' } } })
  try { generateSnapshots({ ...values, current: process.env.LIKEC4_CURRENT }) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
