// Copy a standalone starter or a viewer package that consumes an existing model.
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { snapshotsFrom } from '../src/roadmap.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'))
const [mode, destination, ...rest] = process.argv.slice(2)
if (!['new', 'existing'].includes(mode) || !destination || rest.length) {
  console.error('Usage: node scripts/scaffold-roadmap.mjs new <empty-repo> | existing <empty-viewer-directory>')
  process.exit(2)
}

const output = resolve(destination)
const fresh = mode === 'new'
if (existsSync(output)) {
  if (!lstatSync(output).isDirectory() || readdirSync(output).some(name => !fresh || name !== '.git')) {
    console.error('Refusing to overwrite ' + output + '. Choose an empty destination.')
    process.exit(1)
  }
}

const files = [
  '.gitignore', 'index.html', 'vite.config.js', 'architecture/roadmap.json', 'public/layers.svg',
  'src/app.jsx', 'src/viewer.jsx', 'src/styles.css', 'src/roadmap.js', 'src/compare.js',
  'scripts/check-snapshots.mjs', 'scripts/generate-snapshots.mjs', 'package-lock.json',
]
const steps = snapshotsFrom(read('architecture/roadmap.json')).slice(1)
const generated = new Map()
if (fresh) {
  files.push(
    'README.md', 'docs/workflow.svg', '.gitlab-ci.yml', 'package.json',
    'scripts/scaffold-roadmap.mjs', 'test/roadmap.test.js', 'test/generation.test.js',
  )
  for (const file of ['likec4.config.json', 'model.c4', 'specification.c4', 'views.c4']) {
    files.push('architecture/current/' + file)
  }
  for (const { id } of steps) {
    for (const name of readdirSync(join(root, 'architecture', id))) {
      if (name.endsWith('.c4') || name === '.gitkeep') files.push('architecture/' + id + '/' + name)
    }
  }
  for (const skill of ['likec4-quarterly-new', 'likec4-quarterly-integrate']) {
    files.push('skills/' + skill + '/SKILL.md', 'skills/' + skill + '/agents/openai.yaml')
  }
} else {
  // The host provides its own current model via LIKEC4_CURRENT.
  const pkg = read('package.json')
  pkg.scripts.test = 'npm run validate'
  generated.set('package.json', JSON.stringify(pkg, null, 2) + '\n')
  for (const { id } of steps) generated.set('architecture/' + id + '/.gitkeep', '')
}

for (const file of files) {
  if (!lstatSync(join(root, file)).isFile()) throw new Error('Expected reference file ' + file)
}
for (const file of [...files, ...generated.keys()]) {
  const path = join(output, file)
  mkdirSync(dirname(path), { recursive: true })
  if (generated.has(file)) writeFileSync(path, generated.get(file), { flag: 'wx' })
  else copyFileSync(join(root, file), path, constants.COPYFILE_EXCL)
}
console.log('Created ' + (fresh ? 'a new roadmap' : 'an isolated quarterly viewer') + ' in ' + output)
