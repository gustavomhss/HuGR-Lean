  it.live("stale second hunk is a normal rejection before any write", () =>
    Effect.acquireUseRelease(
      Effect.promise(() => tmpdir()),
      (tmp) => {
        reset()
        return withTool(tmp.path, (registry) => Effect.gen(function* () {
          const first = path.join(tmp.path, "alpha.txt")
          const second = path.join(tmp.path, "beta.txt")
          yield* Effect.promise(() => fs.writeFile(first, "start\n"))
          yield* Effect.promise(() => fs.writeFile(second, "observed\n"))
          const patch = ["*** Begin Patch", "*** Update File: alpha.txt", "@@", "-start", "+changed",
            "*** Update File: beta.txt", "@@", "-missing", "+replacement", "*** End Patch"].join("\n")
          const result = yield* executeTool(registry, call(patch, "visible-stale"))
          expect(result.type).toBe("error")
          expect(JSON.stringify(result)).toContain("beta.txt")
          expect(yield* Effect.promise(() => fs.readFile(first, "utf8"))).toBe("start\n")
          expect(yield* Effect.promise(() => fs.readFile(second, "utf8"))).toBe("observed\n")
        }))
      },
      (tmp) => Effect.promise(() => tmp[Symbol.asyncDispose]()),
    ),
  )
