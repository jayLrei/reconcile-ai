import { readFileSync } from 'node:fs'
import { strategies } from '../src/core/ranking'
import { stats, measure } from './metrics'
import { parseLedgers } from './field-input'

// Never print a source value, an input path or a parser exception.
try {
  const batches = parseLedgers(JSON.parse(readFileSync(process.argv[2], 'utf8')))
  const summary = strategies.map((method) => ({
    method,
    ...stats(batches.map(({ data, truth }) => measure(data, truth, method))),
  }))
  console.log(JSON.stringify({ batches: batches.length, summary }, null, 2))
} catch {
  console.error(
    'No report. Check the file, schema, one-to-one labels and payment order stability. See docs/MODEL.md.',
  )
  process.exitCode = 1
}
