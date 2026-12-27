import { createRequire } from 'node:module'
import { resolve, relative, isAbsolute, extname, sep } from 'node:path'
import { realpathSync, statSync, readFileSync, existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { observe } from './observe.mjs'
import { inspect } from './inspect.mjs'
import { visualReview } from './visual.mjs'
import { measureCSS } from './proof.mjs'

export function localFile(path) {
  const root = realpathSync('.')
  const filename = realpathSync(resolve(path))
  const name = relative(root, filename)
  if (!name || isAbsolute(name) || name.split(sep).some((part) => part.startsWith('.'))) {
    throw Error('Choose a non-hidden file inside the current project.')
  }
  return filename
}

export function sourceFiles(files) {
  const inputs = {}
  if (files.length > 12) throw Error('Mark up to 12 component files at a time.')
  for (const name of files) {
    const path = localFile(name)
    if (!/^\.(css|scss|less|sass|js|jsx|ts|tsx|html?|vue|svelte|astro|mdx)$/i.test(extname(path))) {
      throw Error('Choose UI source files such as .css, .tsx or .vue.')
    }
    if (!statSync(path).isFile() || statSync(path).size > 350000)
      throw Error('Choose a component file under 350 KB.')
    inputs[relative(process.cwd(), path)] = readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
  }
  return inputs
}

function playwright() {
  for (const local of [createRequire(resolve('package.json')), createRequire(import.meta.url)]) {
    for (const pkg of ['playwright', '@playwright/test', 'playwright-core']) {
      try {
        return local(pkg).chromium
      } catch (e) {
        if (e.code !== 'MODULE_NOT_FOUND') throw e
      }
    }
  }
  throw Error(
    'Browser capture needs Playwright in this project. Install with npm install -D playwright, or mark source files only.'
  )
}

export async function launch() {
  const chromium = playwright()
  const executablePath = process.env.FRONTEND_BROWSER
  const options = executablePath
    ? [{ executablePath }]
    : [
        ...(existsSync(chromium.executablePath()) ? [{}] : []),
        { channel: 'chrome' },
        { channel: 'msedge' },
        {}
      ]
  for (const opt of options) {
    try {
      return await chromium.launch({ ...opt, headless: true })
    } catch (e) {
      if (opt === options.at(-1))
        throw Error(
          'Cannot launch Chromium. Try npx playwright install chromium or set FRONTEND_BROWSER. ' +
            e.message.split('\n')[0]
        )
    }
  }
}

export function address(input) {
  if (!/^[a-z]+:\/\//i.test(input)) {
    const page = localFile(input)
    if (!/\.html?$/i.test(page)) throw Error('Use a local HTML page or a loopback address.')
    return pathToFileURL(page)
  }
  const url = new URL(input)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password
  )
    throw Error('Use a local HTML page or a loopback address without credentials.')
  return url
}

export async function capture({
  url,
  selector = 'body',
  theme = 'light',
  probes = [],
  exclude,
  related,
  widths = [1280, 390],
  review = false,
  screenshots = true
}) {
  const target = address(url)
  const views = {}
  const issues = []
  const evidence = []
  if (!['light', 'dark', 'both'].includes(theme)) throw Error('Use --theme light, dark or both.')
  const frames = {}
  const images = {}
  const browser = await launch()
  try {
    for (const color of theme === 'both' ? ['light', 'dark'] : [theme]) {
      for (const width of widths) {
        const key = width + '/' + color
        const context = await browser.newContext({
          colorScheme: color,
          viewport: { width, height: 900 },
          reducedMotion: 'reduce',
          serviceWorkers: 'block'
        })
        try {
          await context.route('**/*', (route) => {
            const request = new URL(route.request().url())
            if (target.protocol === 'file:') {
              try {
                if (request.protocol === 'file:' && localFile(fileURLToPath(request))) return route.continue()
              } catch {}
            } else if (request.origin === target.origin) return route.continue()
            return route.abort()
          })
          if (context.routeWebSocket) await context.routeWebSocket('**/*', (ws) => ws.close())
          const page = await context.newPage()
          page.setDefaultTimeout(10000)
          const response = await page.goto(target.href, { waitUntil: 'load' })
          if (response && !response.ok()) throw Error('Page returned HTTP ' + response.status())
          await page.addStyleTag({
            content:
              '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
          })
          const root = page.locator(selector)
          await root.waitFor({ state: 'visible' })
          await page.evaluate(() => document.fonts.ready)
          const box = await root.boundingBox()
          if (!box || box.width * box.height > 8e6)
            throw Error('Choose a smaller visible region with --selector.')
          frames[key] = await root.evaluate(observe)
          issues.push(...(await root.evaluate(inspect)).map((item) => ({ ...item, frame: key })))
          if (review) {
            const result = await root.evaluate(visualReview)
            views[key] = result.summary
            issues.push(...result.issues.map((item) => ({ ...item, frame: key })))
          }
          if (probes.length)
            evidence.push(
              ...(await root.evaluate(measureCSS, { probes, exclude, related })).map((item) => ({
                ...item,
                frame: key
              }))
            )
          if (!review && !frames[key].length)
            throw Error('No supported visible elements in ' + selector + ' at ' + key)
          if (screenshots)
            images[key] = (await root.screenshot({ animations: 'disabled', type: 'png' })).toString('base64')
          const repeat = await root.evaluate(observe)
          if (JSON.stringify(repeat) !== JSON.stringify(frames[key])) {
            throw Error('The page changed during capture. Use a stable fixture and a specific --selector.')
          }
        } finally {
          await context.close()
        }
      }
    }
  } finally {
    await browser.close()
  }
  return { frames, images, issues, evidence, views }
}
