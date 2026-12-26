  it.live("a multi-hunk anchor rejection does not write an earlier requested addition", () =>
    Effect.acquireUseRelease(
      Effect.promise(() => tmpdir()),
      (tmp) => {
        reset()
        return withTool(tmp.path, (registry) => Effect.gen(function* () {
          const target = path.join(tmp.path, "diagnostics.txt")
          yield* Effect.promise(() => fs.writeFile(target, "north\nsouth\n"))
          const bad = ["*** Begin Patch","*** Add File: proposed.txt","+payload","*** Update File: diagnostics.txt",
            "@@ absent-label","+new-line","*** End Patch"].join("\n")
          const rejected = yield* executeTool(registry, call(bad, "novel-stale"))
          expect(rejected.type).toBe("error")
          expect(JSON.stringify(rejected)).toContain("absent-label")
          expect(yield* exists(path.join(tmp.path, "proposed.txt"))).toBe(false)
          expect(yield* Effect.promise(() => fs.readFile(target, "utf8"))).toBe("north\nsouth\n")
        }))
      },
      (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
    ),
  )
