import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLedgers } from '../scripts/field-input'
import { measure } from '../scripts/metrics'
import fixture from '../evaluation/format-example.json'
test('local labels join on identifiers, including an explicit no-match', () => {
  const [{ data, truth }] = parseLedgers(fixture)
  assert.deepEqual(truth, ['P1', null])
  const wrong = measure(data, [null, 'P1'], 'weighted')
  assert.deepEqual([wrong.fp, wrong.fn, wrong.badAuto], [1, 1, 1])
})
test('unknown, missing, repeated and double-spent labels are invalid', () => {
  for (const labels of [
    [['I1', 'P1']],
    [
      ['I1', 'P1'],
      ['I2', 'P1'],
    ],
    [
      ['I1', null],
      ['I1', 'P1'],
    ],
    [
      ['I1', null],
      ['I3', 'P1'],
    ],
    [
      ['I1', 'P9'],
      ['I2', null],
    ],
  ])
    assert.throws(() => parseLedgers([{ ...fixture[0], labels }]))
})
test('one wrong proposal counts as a false positive and a miss', () => {
  const [{ data }] = parseLedgers(fixture)
  data.payments.push({ ...data.payments[0], id: 'P2', ref: 'unrelated', party: 'Other' })
  const r = measure(data, ['P2', null], 'weighted')
  assert.deepEqual([r.tp, r.fp, r.fn, r.tn], [0, 1, 1, 1])
})
