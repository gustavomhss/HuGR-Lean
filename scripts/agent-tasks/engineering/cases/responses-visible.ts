  it.effect("explicit written cache is disjoint from noncached input", () =>
    Effect.gen(function* () {
      const body = sseEvents({ type: "response.completed", response: { usage: {
        input_tokens: 31, output_tokens: 7, total_tokens: 38,
        input_tokens_details: { cached_tokens: 5, cache_write_tokens: 4 },
        output_tokens_details: { reasoning_tokens: 2 },
      } } })
      const { usage } = yield* LLMClient.generate(request).pipe(Effect.provide(fixedResponse(body)))
      expect(usage).toMatchObject({ nonCachedInputTokens: 22, cacheReadInputTokens: 5,
        cacheWriteInputTokens: 4, totalTokens: 38, reasoningTokens: 2 })
    }),
  )
