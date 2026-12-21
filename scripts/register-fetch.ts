import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { archive, base, earlier, later } from './registers'
const fields =
  'check,check_date,check_status,vendor_code,vendor_name,invoice_date,invoice_number,invoice_amount,amount_paid'
mkdirSync(base, { recursive: true })
// Keep the public extracts local, including vendor names. Publish only aggregates.
for (const id of [...archive, ...earlier, ...later]) {
  const path = join(base, id + '.csv')
  if (existsSync(path)) continue
  const cols = earlier.slice(0, 2).includes(id)
    ? 'check,date,status,vendor_code,vendor_name,inv_date,inv_no,inv_amt,amount_paid'
    : id === earlier[2]
      ? fields.replace('amount_paid', 'amt_paid')
      : fields
  const res = await fetch(
    'https://data.weho.org/resource/' + id + '.csv?$limit=50000&$select=' + cols,
    { signal: AbortSignal.timeout(60000) },
  )
  if (!res.ok) throw Error(id + ' returned HTTP ' + res.status)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > 30000000 || !buf.toString('utf8', 0, 500).includes('vendor_code'))
    throw Error('Unexpected data for ' + id)
  writeFileSync(path, buf, { flag: 'wx' })
  console.log(id, buf.length)
}
