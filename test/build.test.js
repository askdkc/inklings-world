import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('rebuilding replaces the standalone HTML with the latest title, styles and game code', async (t) => {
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
  assert.deepEqual(await readdir(join(cwd, 'dist')), ['index.html'])
})
