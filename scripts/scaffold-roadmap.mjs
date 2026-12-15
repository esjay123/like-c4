// Run from any directory. Copy only known inputs, never the reference checkout wholesale.
import { constants, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { branchesFrom } from '../src/branches.js'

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
  'index.html', 'vite.config.js', 'public/branches.json', 'public/layers.svg',
  'src/app.jsx', 'src/viewer.jsx', 'src/styles.css', 'src/branches.js', 'src/compare.js',
  'scripts/check-snapshots.mjs',
]
const generated = new Map()
if (fresh) {
  files.push(
    '.gitignore', 'README.md', 'docs/workflow.svg', 'gitlab-pages.example.yml',
    'package.json', 'package-lock.json', 'likec4.config.json', 'model.c4', 'specification.c4', 'views.c4',
    'scripts/mock-pages.js', 'scripts/scaffold-roadmap.mjs', 'test/roadmap.test.js',
  )
  for (const { id } of branchesFrom(read('public/branches.json')).slice(1)) files.push('mock/' + id + '.c4')
  for (const skill of ['likec4-roadmap-new', 'likec4-roadmap-integrate']) {
    files.push('skills/' + skill + '/SKILL.md', 'skills/' + skill + '/agents/openai.yaml')
  }
} else {
  // The host repository owns model generation. Keep the viewer's npm package independent.
  const pkg = read('package.json')
  const lock = read('package-lock.json')
  pkg.name = lock.name = lock.packages[''].name = 'likec4-roadmap-viewer'
  pkg.scripts = {
    start: 'vite --host 127.0.0.1',
    test: 'node scripts/check-snapshots.mjs .mock-pages',
    build: 'vite build --mode pages',
    preview: 'vite preview --host 127.0.0.1',
  }
  generated.set('package.json', JSON.stringify(pkg, null, 2) + '\n')
  generated.set('package-lock.json', JSON.stringify(lock, null, 2) + '\n')
  generated.set('.gitignore', 'node_modules/\ndist/\n.mock-pages/\n')
}

for (const file of files) {
  if (!lstatSync(join(root, file)).isFile()) throw new Error('Expected reference file ' + file)
}
for (const file of files) {
  const path = join(output, file)
  mkdirSync(dirname(path), { recursive: true })
  copyFileSync(join(root, file), path, constants.COPYFILE_EXCL)
}
for (const [file, content] of generated) writeFileSync(join(output, file), content, { flag: 'wx' })
console.log('Created ' + (fresh ? 'a new roadmap' : 'an isolated viewer') + ' in ' + output)
