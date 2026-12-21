// Exploratory reuse of v4 files. The family and file sizes differ from the training simulator.
import { ledgers } from '../evaluation/ledgers'
import { evaluateQueue, summary } from './review-metrics'
const records = ledgers('test').map((c) => evaluateQueue(c.data, c.truth))
console.log(JSON.stringify(summary(records), null, 2))
