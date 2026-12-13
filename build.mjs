import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises'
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
  for (const [tag, suffix] of [
    ['style', '.css'],
    ['script', '.js'],
  ]) {
    const file = outputFiles.find((file) => file.path.endsWith(suffix))
    const marker = `<!--${tag}-->`
    if (!file || !html.includes(marker)) throw new Error(`Cannot inline ${tag} into src/index.html`)
    html = html.replace(marker, () => `<${tag}>${file.text}</${tag}>`)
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
  return html
}

if (process.argv.includes('--serve')) {
  // Development requests never overwrite the standalone release.
  createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.url === '/favicon.ico') return res.writeHead(204).end()
    try {
      const html = await bundle()
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
      res.end(html)
    } catch (error) {
      console.error(error)
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Build failed. Check the development server log.')
    }
  }).listen(5173, '127.0.0.1', () => console.log('http://127.0.0.1:5173'))
} else {
  const html = await bundle()
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1]
  if (!title) throw new Error('Missing title in src/index.html')
  await mkdir('dist', { recursive: true })
  const temp = `dist/.index-${process.pid}.tmp`
  try {
    await writeFile(temp, html)
    await rename(temp, 'dist/index.html')
  } finally {
    await rm(temp, { force: true })
  }
  const hash = createHash('sha256').update(html).digest('hex').slice(0, 12)
  console.log(`dist/index.html  ${title}  SHA-256 ${hash}…`)
}
