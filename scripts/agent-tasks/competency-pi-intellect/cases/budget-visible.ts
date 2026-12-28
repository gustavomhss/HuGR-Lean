test("preferred broad tie follows role priority without selecting a missing tool", () => {
  const plan = {...ContextBudget.plan([user("msg_bench", "inspect")], 2), estimate: () => 1, tools: 1}
  const names = new Set(["inspect_alpha", "inspect_zulu"])
  const hints = { recent: [], preferred: [], priority: ["inspect_zulu"] }
  expect([...ContextBudget.select(plan, names, [], hints, schema)]).toEqual(["inspect_zulu"])
  expect([...ContextBudget.select({...plan,terms:new Set(["inspect","inspect_alpha"])},names,[],hints,schema)])
    .toEqual(["inspect_alpha"])
})
