import { grid } from './files'
export async function readDocument(file: File) {
  if (file.size > 5 * 1024 * 1024) throw Error('Use a file smaller than 5 MB.')
  if (/\.pdf$/i.test(file.name)) return (await import('./pdf')).readPdf(file)
  if (/\.xlsx$/i.test(file.name))
    return grid(file.name, await (await import('read-excel-file')).default(file))
  throw Error('Choose a CSV, TSV, XLSX or text PDF.')
}
