import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateSnapshots } from '../scripts/generate-snapshots.mjs'

test('a partial build cascades a baseline edit, preserves sources and survives a broken later change', t => {
  const directory = mkdtempSync(join(tmpdir(), 'roadmap-test-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const path = file => join(directory, file)
  const read = file => readFileSync(path(file), 'utf8')
  mkdirSync(path('public'))
  cpSync('public/layers.svg', path('public/layers.svg'))
  cpSync('architecture', path('architecture'), { recursive: true })
  const source = 'architecture/current/model.c4'
  const model = read(source).replace('Authorizes card payments', 'Validates bank transactions')
  writeFileSync(path(source), model)
  const q1File = 'architecture/q1/10-payments.c4'
  const original = read(q1File)
  writeFileSync(path('architecture/q2/10-payment-events.c4'), "diff broken { add { missing -> bank 'Invalid' } }")
  generateSnapshots({ directory, through: 'q1' })
  const published = read('.snapshots/roadmap.json')
  assert.deepEqual(JSON.parse(published).map(v => v.id), ['current', 'q1'])
  for (const id of ['current', 'q1']) {
    assert.equal(JSON.parse(read('.snapshots/' + id + '/model.json')).elements.bank.description.txt,
      'Validates bank transactions')
  }
  assert.ok(!existsSync(path('.snapshots/q2')))
  assert.throws(() => generateSnapshots({ directory }), /q2\/10-payment-events.c4/)
  assert.equal(read('.snapshots/roadmap.json'), published)
  assert.equal(read(q1File), original)
  assert.equal(read(source), model)
  assert.throws(() => generateSnapshots({ directory, through: 'unknown' }), /Unknown snapshot/)
})
