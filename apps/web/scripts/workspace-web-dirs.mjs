// apps/web/scripts/workspace-web-dirs.mjs
import fs from 'node:fs'
import path from 'node:path'

/** Discover actual Vocaflow worktrees, including the grouped main, without following entry aliases. */
export function discoverWebDirs(root) {
  const boundary = fs.realpathSync.native(root)
  const contained = candidate => {
    const relative = path.relative(boundary, candidate)
    return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))
  }
  const found = new Set()
  for (const parent of [root, path.join(root, 'projects', 'vocaflow'), path.join(root, 'projects', 'vocaflow', 'worktrees')]) {
    if (!fs.existsSync(parent) || !contained(fs.realpathSync.native(parent))) continue
    for (const entry of fs.readdirSync(parent, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.isSymbolicLink()) continue
      const worktree = path.join(parent, entry.name)
      const web = path.join(worktree, 'apps', 'web')
      if (!fs.existsSync(web)) continue
      const realWorktree = fs.realpathSync.native(worktree)
      const realWeb = fs.realpathSync.native(web)
      const relative = path.relative(realWorktree, realWeb)
      if (!contained(realWeb) || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) continue
      if (fs.statSync(realWeb).isDirectory()) found.add(realWeb)
    }
  }
  return [...found]
}
