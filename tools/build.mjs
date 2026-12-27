import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

mkdirSync('dist', { recursive: true })
const js = await build({
  entryPoints: ['demo/main.jsx'],
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'inline',
  target: ['es2023'],
  define: { 'process.env.NODE_ENV': '"production"' }
})
const licenses = ['react', 'react-dom', 'scheduler']
  .map((pkg) => pkg + '\n' + readFileSync(join('node_modules', pkg, 'LICENSE'), 'utf8'))
  .join('\n')
const css = readFileSync('demo/style.css', 'utf8') + '\n' + readFileSync('demo/studio.css', 'utf8')
writeFileSync(
  'dist/index.html',
  `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Edit a festival site, see which choices carry over to the next two pages, and export your own SKILL.md.">
<title>Self-Evolving Frontend · Try the skill</title>
<style>${css}</style></head><body>
<div id="root"></div><noscript>Enable JavaScript to try the interactive examples.</noscript>
<script>${js.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>
<!--
${licenses.replaceAll('--', '- -')}
${readFileSync('LICENSE', 'utf8').replaceAll('--', '- -')}
-->
</body></html>`
)
console.log('Built dist/index.html. Open it directly in a browser.')
