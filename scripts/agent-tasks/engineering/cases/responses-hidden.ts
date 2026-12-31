  it.effect("bounded attribution preserves disjoint groups even for unfamiliar item IDs", () =>
    Effect.gen(function* () {
      const c = (input_tokens: number, output_tokens: number, cached_tokens=0, cache_write_tokens=0) =>
        ({ input_tokens, output_tokens, cached_tokens, cache_write_tokens })
      const body = sseEvents({ type: "response.completed", response: { usage: {
        input_tokens: 23, output_tokens: 6, total_tokens: 29,
        input_tokens_details: { cached_tokens: 3, cache_write_tokens: 2 },
        output_tokens_details: { reasoning_tokens: 1 },
        attribution: { items: { msg_novel: { ...c(9,1,3,0), content: [c(9,1,3,0)] },
          fco_novel: c(4,2,0,2), rs_new: c(0,1), misc: c(2,1) },
          request_fields: { instructions: c(5,0) } },
      } } })
      const { usage } = yield* LLMClient.generate(request).pipe(Effect.provide(fixedResponse(body)))
      expect(usage).toMatchObject({nonCachedInputTokens:18,cacheReadInputTokens:3,cacheWriteInputTokens:2,totalTokens:29})
      expect(usage?.attribution).toEqual([
        {component:"messages",input:9,output:1,cacheRead:3,cacheWrite:0},
        {component:"functionItems",input:4,output:2,cacheRead:0,cacheWrite:2},
        {component:"reasoning",input:0,output:1,cacheRead:0,cacheWrite:0},
        {component:"other",input:2,output:1,cacheRead:0,cacheWrite:0},
        {component:"instructions",input:5,output:0,cacheRead:0,cacheWrite:0},
        {component:"unattributed",input:3,output:1,cacheRead:0,cacheWrite:0},
      ])
      expect(JSON.stringify(usage?.providerMetadata)).not.toContain("msg_novel")
    }),
  )
