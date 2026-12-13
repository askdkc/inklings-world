import { build } from 'esbuild'
import { readFile, writeFile, mkdir, watch } from 'node:fs/promises'
import { createServer } from 'node:http'

async function bundle() {
  const { outputFiles } = await build({
    entryPoints: ['src/main.js', 'src/style.css'],
    bundle: true,
    minify: true,
    loader: { '.woff2': 'dataurl' },
    outdir: 'dist',
    write: false,
    target: 'es2020',
  })
  let html = await readFile('src/index.html', 'utf8')
  for (const file of outputFiles) {
    const tag = file.path.endsWith('.css') ? 'style' : 'script'
    html = html.replace('<!--' + tag + '-->', () => '<' + tag + '>' + file.text + '</' + tag + '>')
  }
  for (const [library, path] of [
    ['inklings-world', 'LICENSE'],
    ['three', 'node_modules/three/LICENSE'],
    ['@fontsource-variable/inter', 'node_modules/@fontsource-variable/inter/LICENSE'],
  ]) {
    const license = await readFile(path, 'utf8')
    html = html.replace(
      '</body>',
      () => '<script type="text/plain" data-license="' + library + '">' + license + '</script></body>',
    )
  }
  await mkdir('dist', { recursive: true })
  await writeFile('dist/index.html', html)
}
await bundle()
if (process.argv.includes('--serve')) {
  createServer(async (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(await readFile('dist/index.html'))
  }).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173'))
  for await (const event of watch('src')) {
    try {
      await bundle()
    } catch (error) {
      console.error(error)
    }
  }
}
