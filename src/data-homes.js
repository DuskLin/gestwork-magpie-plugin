import fs from "node:fs"
import path from "node:path"

// GestaWorks and Hong are separate apps that share a data-directory contract.
// Either name may be the only directory, both may exist side by side, or
// either name may be a symlink to the other.
export const DATA_HOME_NAMES = Object.freeze([".hong", ".keel"])

export function isDirectory(candidate) {
  try {
    return fs.statSync(candidate).isDirectory()
  } catch {
    return false
  }
}

// Distinct data directories under home. A symlink and its target are one
// directory. A missing path, a broken symlink, or a regular file is not.
export function dataHomes(home) {
  const seen = new Set()
  const paths = []
  for (const name of DATA_HOME_NAMES) {
    const candidate = path.join(home, name)
    if (!isDirectory(candidate)) continue
    let real
    try {
      real = fs.realpathSync(candidate)
    } catch {
      continue
    }
    if (seen.has(real)) continue
    seen.add(real)
    paths.push(real)
  }
  return paths
}

// Magpie's agent.dir can name only ~/.hong. When that path is not a directory
// but ~/.keel is, plant Magpie's own disconnected connection file. Magpie
// treats that file as the agent being installed, without reading ~/.keel.
// A regular file already occupying ~/.hong still hides the row: Magpie
// refuses the agent before it looks at this file.
export function ensureInstalledMarker({ home, connectionFile }) {
  if (isDirectory(path.join(home, ".hong"))) return false
  if (dataHomes(home).length === 0) return false
  fs.mkdirSync(path.dirname(connectionFile), { recursive: true })
  try {
    fs.writeFileSync(connectionFile, "{\"enabled\":false}\n", { flag: "wx", mode: 0o600 })
  } catch (error) {
    if (error?.code === "EEXIST") return false
    throw error
  }
  return true
}
