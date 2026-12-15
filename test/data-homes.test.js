import { describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { dataHomes, ensureInstalledMarker } from "../src/data-homes.js"

function layout() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "gestaworks-homes-"))
  const connectionFile = path.join(home, "connection.json")
  return { home, connectionFile }
}

function link(from, to) {
  fs.symlinkSync(to, from)
}

describe("data homes", () => {
  test("accepts only ~/.hong, only ~/.keel, or both", () => {
    const onlyHong = layout()
    fs.mkdirSync(path.join(onlyHong.home, ".hong"))
    expect(dataHomes(onlyHong.home)).toEqual([fs.realpathSync(path.join(onlyHong.home, ".hong"))])

    const onlyKeel = layout()
    fs.mkdirSync(path.join(onlyKeel.home, ".keel"))
    expect(dataHomes(onlyKeel.home)).toEqual([fs.realpathSync(path.join(onlyKeel.home, ".keel"))])

    const both = layout()
    fs.mkdirSync(path.join(both.home, ".hong"))
    fs.mkdirSync(path.join(both.home, ".keel"))
    expect(dataHomes(both.home)).toEqual([
      fs.realpathSync(path.join(both.home, ".hong")),
      fs.realpathSync(path.join(both.home, ".keel")),
    ])
  })

  test("follows a symlink in either direction once", () => {
    const hongToKeel = layout()
    const keel = path.join(hongToKeel.home, ".keel")
    fs.mkdirSync(keel)
    link(path.join(hongToKeel.home, ".hong"), keel)
    expect(dataHomes(hongToKeel.home)).toEqual([fs.realpathSync(keel)])

    const keelToHong = layout()
    const hong = path.join(keelToHong.home, ".hong")
    fs.mkdirSync(hong)
    link(path.join(keelToHong.home, ".keel"), hong)
    expect(dataHomes(keelToHong.home)).toEqual([fs.realpathSync(hong)])
  })

  test("ignores a missing path, a broken symlink, and a regular file", () => {
    const home = layout().home
    expect(dataHomes(home)).toEqual([])
    fs.writeFileSync(path.join(home, ".hong"), "not a directory")
    fs.symlinkSync(path.join(home, "missing"), path.join(home, ".keel"))
    expect(dataHomes(home)).toEqual([])
  })
})

describe("installed marker", () => {
  test("writes a disconnected connection file only when ~/.hong is absent and ~/.keel exists", () => {
    const onlyKeel = layout()
    fs.mkdirSync(path.join(onlyKeel.home, ".keel"))
    expect(ensureInstalledMarker(onlyKeel)).toBe(true)
    expect(fs.readFileSync(onlyKeel.connectionFile, "utf8")).toBe("{\"enabled\":false}\n")
    fs.writeFileSync(onlyKeel.connectionFile, "{\"enabled\":true}\n")
    expect(ensureInstalledMarker(onlyKeel)).toBe(false)
    expect(fs.readFileSync(onlyKeel.connectionFile, "utf8")).toBe("{\"enabled\":true}\n")

    const onlyHong = layout()
    fs.mkdirSync(path.join(onlyHong.home, ".hong"))
    expect(ensureInstalledMarker(onlyHong)).toBe(false)
    expect(fs.existsSync(onlyHong.connectionFile)).toBe(false)

    const linked = layout()
    const keel = path.join(linked.home, ".keel")
    fs.mkdirSync(keel)
    link(path.join(linked.home, ".hong"), keel)
    expect(ensureInstalledMarker(linked)).toBe(false)

    const neither = layout()
    expect(ensureInstalledMarker(neither)).toBe(false)
    expect(fs.existsSync(neither.connectionFile)).toBe(false)
  })
})
