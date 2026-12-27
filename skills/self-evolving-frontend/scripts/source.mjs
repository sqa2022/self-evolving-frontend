import { cssFrames } from './css.mjs'
import { utilityItems } from './utilities.mjs'
export { flatCSS } from './css.mjs'

export function sourceFrames(files, warnings = []) {
  const frames = cssFrames(files)
  frames.source.push(...utilityItems(files, warnings))
  for (const file of Object.keys(files)) {
    if (
      !Object.values(frames).some((items) =>
        items.some((item) => Object.values(item.locations ?? {}).some((loc) => loc.file === file))
      )
    )
      warnings.push('No comparable styles in ' + file + '. Try a rendered comparison.')
  }
  return frames
}
