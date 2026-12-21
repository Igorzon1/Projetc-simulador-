import { build } from 'esbuild'
import { readFileSync as read, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
const files = {}
for (const f of readdirSync('assets'))
  files[f.split('.')[0]] = 'data:image/jpeg;base64,' + read('assets/' + f, 'base64')
const fonts = [
  ['Barlow', 'barlow', 600],
  ['Barlow', 'barlow', 700],
  ['Cond', 'barlow-condensed', 600],
  ['Cond', 'barlow-condensed', 700],
  ['Cond', 'barlow-condensed', 800],
  ['Cond', 'barlow-condensed', 800, 'italic'],
]
const faces = fonts
  .map(
    ([name, p, w, s = 'normal']) =>
      '@font-face{font-family:' +
      name +
      ';font-weight:' +
      w +
      ';font-style:' +
      s +
      ';src:url(data:font/woff2;base64,' +
      read(
        'node_modules/@fontsource/' + p + '/files/' + p + '-latin-' + w + '-' + s + '.woff2',
        'base64',
      ) +
      ') format("woff2")}',
  )
  .join('')
let code = (
  await build({
    entryPoints: ['src/main.js'],
    write: false,
    bundle: true,
    minify: true,
    target: 'es2020',
    legalComments: 'inline',
  })
).outputFiles[0].text
mkdirSync('dist', { recursive: true })
let licenses = [
  'three/LICENSE',
  'cannon-es/LICENSE',
  '@fontsource/barlow/LICENSE',
  '@fontsource/barlow-condensed/LICENSE',
]
  .map((id) => id + '\n' + read('node_modules/' + id, 'utf8'))
  .join('\n\n')
const html = read('src/index.html', 'utf8')
  .replace('/*styles*/', () => faces + read('src/style.css', 'utf8'))
  .replace(
    '/*code*/',
    () => 'const IMAGES=' + JSON.stringify(files) + ';\n' + code.replaceAll('</script>', '<\\/script>'),
  )
  .replace('</html>', () => '<!--\n' + licenses.replaceAll('--', '—') + '\n--></html>')
writeFileSync('dist/index.html', html)
