test("one observed prerequisite must not displace exact intent and meaningful admitted catalog tools", () => {
  const plan={...ContextBudget.plan([user("msg_archive","Load archive-procedure: depot audit, inventory_lookup, stock location")],3),estimate:()=>1}
  const names=["depot_bundle","depot_read","depot_review","mcp_inventory_exact","mcp_storage_semantic","skill"]
  const hints={recent:[],preferred:["depot_read"],anchor:"skill",priority:["depot_read"],
    catalog:(id:string)=>id==="mcp_inventory_exact"?{label:"inventory_lookup",description:""}:
      id==="mcp_storage_semantic"?{label:"rack_lookup",description:"stock location"}:{description:"depot audit"}}
  expect([...ContextBudget.select({...plan,tools:2},new Set(names),[],hints,schema)])
    .toEqual(["mcp_inventory_exact","mcp_storage_semantic"])
  expect([...ContextBudget.select({...plan,tools:3},new Set(names),[],hints,schema)])
    .toEqual(["mcp_inventory_exact","mcp_storage_semantic","skill"])
  const denied=ContextBudget.select({...plan,tools:3},new Set(names.filter(id=>id!=="skill")),["skill"],hints,schema)
  expect(denied.has("skill")).toBe(false)
})
