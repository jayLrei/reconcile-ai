import { getDocument } from 'pdfjs-dist'
// Bundle the worker module locally so file:// needs no worker fetch.
import 'pdfjs-dist/build/pdf.worker.mjs'
import { grid, guess, columns, type Grid } from './files'
type Word = { text: string; x: number; y: number }
function lines(words: Word[]) {
  const out: Word[][] = []
  for (const w of words.sort((a, b) => b.y - a.y)) {
    const line = out.at(-1)
    if (!line || Math.abs(line[0].y - w.y) > 2.5) out.push([w])
    else line.push(w)
  }
  return out.map((line) => line.sort((a, b) => a.x - b.x))
}
function readPage(words: Word[], page: number) {
  const rows = lines(words)
  const msg =
    'Page ' +
    page +
    ': use a text PDF with one simple table or labeled invoice. Scanned pages need OCR first.'
  if (!rows.length) throw Error(msg)
  const heading = rows.findIndex((row) => {
    const m = guess(row.map((w) => w.text))
    return m.party >= 0 && m.amount >= 0
  })
  if (heading >= 0) {
    const heads = rows[heading]
    const table = [heads.map((h) => h.text)]
    for (const row of rows.slice(heading + 1)) {
      const values = heads.map(() => '')
      for (const word of row) {
        let k = 0
        for (let n = 1; n < heads.length; n++) if (word.x >= heads[n].x - 3) k = n
        values[k] = (values[k] + ' ' + word.text).trim()
      }
      table.push(values)
    }
    if (table.length < 2) throw Error(msg)
    return table
  }
  const fields: Partial<Record<(typeof columns)[number], string>> = {}
  for (const row of rows) {
    const line = row.map((w) => w.text).join(' ')
    const m = line.match(/^(.{1,32}?)\s*[:：]\s*(.+)$/)
    if (!m) continue
    const normalized = guess([m[1]])
    const key = columns.find((k) => normalized[k] === 0)
    if (key) {
      if (fields[key])
        throw Error('Repeated ' + key + ' on page ' + page + '. Export this document to CSV first.')
      fields[key] = m[2]
    }
  }
  if (!fields.party || !fields.amount) throw Error(msg)
  return [
    ['Customer', 'Reference', 'Date', 'Amount'],
    [fields.party, fields.ref || '', fields.date || '', fields.amount],
  ]
}
export async function readPdf(file: File): Promise<Grid> {
  const task = getDocument({
    data: await file.arrayBuffer(),
    useWorkerFetch: false,
    disableFontFace: true,
    stopAtErrors: true,
  })
  try {
    const pdf = await task.promise
    if (pdf.numPages > 25) throw Error('Use a PDF with at most 25 pages.')
    const contents: string[][] = []
    for (let i = 1; i <= pdf.numPages; i++) {
      const pg = await pdf.getPage(i)
      const text = await pg.getTextContent()
      const words: Word[] = []
      for (const item of text.items) {
        if ('str' in item && item.str.trim())
          words.push({ text: item.str.trim(), x: item.transform[4], y: item.transform[5] })
      }
      const [head, ...values] = readPage(words, i)
      if (i === 1) contents.push(head)
      else if (JSON.stringify(head) !== JSON.stringify(contents[0]))
        throw Error('Use the same table headers on each page.')
      contents.push(...values)
    }
    return grid(file.name, contents)
  } finally {
    await task.destroy()
  }
}
