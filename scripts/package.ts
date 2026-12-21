import { readFileSync, writeFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'fflate'
const text = (p: string) => readFileSync(p, 'utf8')
const licenses = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  '@fontsource-variable/geist',
  'read-excel-file',
  'fflate',
  'papaparse',
  'pdfjs-dist',
].map((name) => {
  const root = 'node_modules/' + name
  const version = JSON.parse(text(root + '/package.json')).version
  const title = name + ' ' + version
  return [
    title,
    '='.repeat(title.length),
    name === 'pdfjs-dist' ? 'PDF.js, Copyright Mozilla Foundation. Bundled for browser use.' : '',
    text(root + '/LICENSE'),
  ].join('\n')
})
const notices = licenses.join('\n\n')
const html = text('dist/index.html')
const preface =
  'Reconcile AI\n\nExtract this ZIP, then open index.html in a recent desktop browser. No server, account or API key is required. Select Try AI vs rules to compare two review orders and correct a simulated payment, or import the two files in examples. Export before closing the tab. Save stores a separate snapshot in this browser if available. Use only synthetic data on shared devices.\n\nSource and documentation: https://github.com/jayLrei/reconcile-ai\n'
writeFileSync('dist/THIRD_PARTY_NOTICES.txt', notices)
writeFileSync('dist/LICENSE.txt', text('LICENSE'))
writeFileSync('dist/.nojekyll', '')
writeFileSync(
  'dist/reconcile-ai.zip',
  zipSync(
    {
      'index.html': strToU8(html),
      'README.txt': strToU8(preface),
      'THIRD_PARTY_NOTICES.txt': strToU8(notices),
      'LICENSE.txt': strToU8(text('LICENSE')),
      'examples/sample-invoices.csv': readFileSync('examples/sample-invoices.csv'),
      'examples/sample-invoices.xlsx': readFileSync('examples/sample-invoices.xlsx'),
      'examples/sample-payments.csv': readFileSync('examples/sample-payments.csv'),
    },
    { mtime: new Date(2020, 0, 1) },
  ),
)
