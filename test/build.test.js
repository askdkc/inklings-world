import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { clips } from '../src/clips.js'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('rebuilding replaces the distribution with the latest title, styles and game code', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'inklings-build-'))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  for (const path of ['build.mjs', 'LICENSE', 'src']) {
    await cp(path, join(cwd, path), { recursive: true })
  }
  await symlink(resolve('node_modules'), join(cwd, 'node_modules'), 'junction')
  const build = () => execFileSync(process.execPath, ['build.mjs'], { cwd })
  const output = () => readFile(join(cwd, 'dist/index.html'), 'utf8')
  build()
  assert.match(await output(), /<title>INKLINGS WORLD<\/title>/)

  await writeFile(join(cwd, 'src/index.html'), '<title>Updated</title><!--style--><!--script--></body>')
  await writeFile(join(cwd, 'src/style.css'), '.updated { color: red }')
  await writeFile(join(cwd, 'src/main.js'), 'window.updated = true')
  build()
  const html = await output()
  assert.match(html, /<title>Updated<\/title>/)
  assert.match(html, /<style>\.updated/)
  assert.match(html, /window\.updated/)
  assert.doesNotMatch(html, /INKLINGS WORLD/)
  const dist = join(cwd, 'dist')
  const manifest = JSON.parse(await readFile(join(dist, 'manifest.webmanifest'), 'utf8'))
  assert.equal(manifest.display, 'fullscreen')
  assert.equal(manifest.start_url, './index.html')
  for (const icon of [...manifest.icons, { src: 'assets/icon-180.png' }]) {
    const png = await readFile(join(dist, icon.src))
    assert.equal(png.readUInt32BE(0), 0x89504e47)
  }
  assert.match(await readFile(join(dist, 'assets/orbit.svg'), 'utf8'), /<svg/)
  const sounds = [...clips.keys(), 'stage-1', 'stage-2', 'stage-3'].map((name) => name + '.wav')
  assert.deepEqual((await readdir(join(dist, 'audio'))).sort(), sounds.sort())
  for (const file of sounds) {
    const wav = await readFile(join(dist, 'audio', file))
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE')
    assert.equal(wav.readUInt32LE(40), wav.length - 44)
    assert.ok(
      wav.subarray(44).some((value) => value !== 0),
      file,
    )
  }
})
