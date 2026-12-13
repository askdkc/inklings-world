import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { sounds } from './src/sounds.mjs'

const types = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.webmanifest': 'application/manifest+json',
}
const staticFiles = [
  'manifest.webmanifest',
  'assets/orbit.svg',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-512.png',
]
const audio = sounds()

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
      const path = req.url.slice(1).split('?')[0]
      if (path !== '' && path !== 'index.html') {
        const data = audio.get(path) ?? (staticFiles.includes(path) ? await readFile('src/' + path) : null)
        if (!data) return res.writeHead(404).end()
        res.setHeader('Content-Type', types[extname(path)])
        res.setHeader('Accept-Ranges', 'bytes')
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
        if (range) {
          const from = Number(range[1]),
            to = range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1
          if (from > to) return res.writeHead(416).end()
          res.writeHead(206, {
            'Content-Range': `bytes ${from}-${to}/${data.length}`,
            'Content-Length': to - from + 1,
          })
          return res.end(data.subarray(from, to + 1))
        }
        res.setHeader('Content-Length', data.length)
        return res.end(data)
      }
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
  for (const dir of ['audio', 'assets']) await mkdir('dist/' + dir, { recursive: true })
  const files = new Map(audio)
  for (const name of staticFiles) files.set(name, await readFile('src/' + name))
  files.set('index.html', html)
  const hash = createHash('sha256')
  for (const [name, data] of files) {
    hash.update(name).update(data)
    const temp = `dist/.${process.pid}.tmp`
    try {
      await writeFile(temp, data)
      await rename(temp, 'dist/' + name)
    } finally {
      await rm(temp, { force: true })
    }
  }
  console.log(`dist/  ${title}  ${files.size} files  SHA-256 ${hash.digest('hex').slice(0, 12)}…`)
}
