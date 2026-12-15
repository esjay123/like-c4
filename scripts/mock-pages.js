import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { branchesFrom, validateModel } from '../src/branches.js'

const manifest = readFileSync('public/branches.json', 'utf8')
const versions = branchesFrom(JSON.parse(manifest))
const directory = resolve('.mock-pages')
const workspace = mkdtempSync(join(tmpdir(), 'likec4-mock-'))

// Export each revision in isolation. No MR source is visible to the main model.
try {
  for (const file of ['likec4.config.json', 'specification.c4', 'views.c4']) {
    cpSync(file, join(workspace, file))
  }
  rmSync(directory, { recursive: true, force: true })
  for (const { id, path, mr, label } of versions) {
    cpSync(mr ? 'mock/' + id + '.c4' : 'model.c4', join(workspace, 'model.c4'))
    const out = join(directory, path)
    mkdirSync(dirname(out), { recursive: true })
    const cli = (...args) => execFileSync(process.execPath, ['node_modules/likec4/bin/likec4.mjs', ...args],
      { stdio: ['ignore', 'pipe', 'inherit'] })
    cli('validate', workspace, '--max-warnings', '0')
    cli('export', 'json', workspace, '--skip-layout', '-o', out)
    const model = validateModel(JSON.parse(readFileSync(out, 'utf8')))
    console.log(label, '→ /' + path, Object.keys(model.views).join(', '))
    if (mr) {
      // Opening a mock preview directly selects that revision in the root viewer.
      writeFileSync(join(dirname(out), 'index.html'),
        '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=../#/view/index/?to=' + id + '">')
    }
  }
  writeFileSync(join(directory, 'branches.json'), manifest)
  cpSync('public/layers.svg', join(directory, 'layers.svg'))
} finally {
  rmSync(workspace, { recursive: true, force: true })
}
