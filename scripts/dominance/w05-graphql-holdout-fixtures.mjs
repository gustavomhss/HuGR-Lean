// New synthetic schemas, queries and controls; all frozen before capture.
// Query documents are validated only; no resolver execution or external API.
export const domains={
 library:[
 '"""Synthetic lending schema, with interface inheritance and explicit root names."""',
 'schema { query: LibraryRoot mutation: LibraryWrite }',
 'scalar Date @specifiedBy(url: "https://example.invalid/date")',
 'directive @audience(groups: [String!]! = ["public"]) repeatable on FIELD_DEFINITION | OBJECT',
 'enum Binding { PAPERBACK HARDCOVER DIGITAL TAPE @deprecated(reason: "Retired") }',
 'interface Resource { id: ID! title: String! }',
 'interface Publication implements Resource { id: ID! title: String! published: Date }',
 'type Book implements Publication & Resource { id: ID! title: String! published: Date binding: Binding! authors: [Author!]! }',
 'type Audio implements Publication & Resource { id: ID! title: String! published: Date narrator: String duration: Int! }',
 'type Author { id: ID! name: String! publications: [Publication!]! }',
 'type Branch { id: ID! name: String! parent: Branch loans(first: Int = 10): [Loan!]! }',
 'type Loan { id: ID! resource: Resource! due: Date! renewals: Int! }',
 'type Member { id: ID! name: String! loans: [Loan!]! }',
 'union SearchHit = Book | Audio | Author',
 'input Availability { branch: ID! includeReserved: Boolean = false }',
 'input SearchFilter { bindings: [Binding!] = [PAPERBACK, DIGITAL] availability: Availability }',
 'input MemberSelector @oneOf { id: ID card: String }',
 'input LoanInput { member: ID! resource: ID! days: Int = 14 }',
 'type LibraryRoot { greeting: String enabled: Boolean! search(term: String!, filter: SearchFilter): [SearchHit!]! member(selector: MemberSelector!): Member branch(id: ID!, oldCode: String @deprecated(reason: "Use id")): Branch publication(id: ID!): Publication }',
 'type LibraryWrite { borrow(input: LoanInput!): Loan! renew(id: ID!, days: Int = 7): Loan }'
 ].join("\n"),
 telemetry:[
 'schema { query: Query subscription: Subscription }',
 'scalar Instant @specifiedBy(url: "https://example.invalid/instant")',
 'scalar MetricValue',
 'enum Severity { DEBUG INFO WARN ERROR }',
 'interface Event { id: ID! timestamp: Instant! severity: Severity! }',
 'type LogEvent implements Event { id: ID! timestamp: Instant! severity: Severity! message: String! labels: [Label!]! }',
 'type TraceEvent implements Event { id: ID! timestamp: Instant! severity: Severity! traceId: ID! spans: [Span!]! }',
 'type Span { id: ID! operation: String! parentId: ID elapsedMs: Float! children: [Span!]! }',
 'type Label { key: String! value: String! }',
 'type Series { name: String! points: [[MetricValue!]!]! }',
 'type Window { from: Instant! to: Instant! }',
 'input WindowInput { from: Instant! to: Instant! }',
 'input EventFilter { severities: [Severity!] = [WARN, ERROR] service: String tags: [LabelInput!] = [] }',
 'input LabelInput { key: String! value: String! }',
 'directive @sample(probability: Float = 0.25) on FIELD_DEFINITION',
 'union Signal = LogEvent | TraceEvent | Series',
 'type Query { events(window: WindowInput!, filter: EventFilter, first: Int = 100): [Event!]! series(name: String!, window: WindowInput!): Series signals(filter: EventFilter): [Signal!]! trace(id: ID!): TraceEvent }',
 'type Subscription { newEvents(filter: EventFilter): Event! }'
 ].join("\n"),
 laboratory:[
 '"""Sample tracking, with explicit nested defaults and nullable text."""',
 'schema { query: Read mutation: Write }',
 'scalar Decimal @specifiedBy(url: "https://example.invalid/decimal")',
 'enum Unit { CELSIUS KELVIN PH }',
 'enum Status { WAITING MEASURED REVIEWED }',
 'interface Item { id: ID! status: Status! }',
 'type Sample implements Item { id: ID! status: Status! label: String! measurements: [Measurement!]! location: Storage! }',
 'type Experiment implements Item { id: ID! status: Status! samples: [Sample!]! owner: Researcher! }',
 'type Researcher { id: ID! name: String! }',
 'type Storage { building: String! shelf: String! notes: String }',
 'type Measurement { unit: Unit! value: Decimal! note: String "A previous numeric reading." previous: Decimal @deprecated(reason: "Use history") history: [Decimal!]! }',
 'type Instrument { id: ID! name: String! readings: [[Decimal!]!]! }',
 'input Range { min: Decimal max: Decimal }',
 'input SampleSelector @oneOf { id: ID label: String }',
 'input MeasurementInput { unit: Unit! value: Decimal! note: String = "" }',
 'input SearchOptions { limit: Int = 10 statuses: [Status!] = [WAITING, MEASURED] ranges: [Range!] = [{min: 0, max: 100}] }',
 'input RecordInput { sample: ID! readings: [MeasurementInput!]! notify: Boolean = true }',
 'directive @document(tag: String = "São Paulo / 東京") repeatable on ARGUMENT_DEFINITION | INPUT_FIELD_DEFINITION | FIELD_DEFINITION',
 'type Read { sample(selector: SampleSelector!): Sample samples(options: SearchOptions = {limit: 25, statuses: [MEASURED]}): [Sample!]! item(id: ID!): Item instrument(id: ID!): Instrument }',
 'type Write { record(input: RecordInput!): Sample! review(id: ID!, note: String): Experiment }'
 ].join("\n"),
 finance:[
 'schema { query: AccountQuery mutation: AccountMutation }',
 'scalar Amount @specifiedBy(url: "https://example.invalid/minor-units")',
 'scalar Date',
 'enum Currency { BRL USD EUR }',
 'enum EntryKind { CREDIT DEBIT REVERSAL }',
 'interface Entry { id: ID! amount: Amount! currency: Currency! date: Date! }',
 'type Invoice implements Entry { id: ID! amount: Amount! currency: Currency! date: Date! customer: Customer! lines: [InvoiceLine!]! }',
 'type Payment implements Entry { id: ID! amount: Amount! currency: Currency! date: Date! invoice: Invoice reference: String! }',
 'type Customer { id: ID! name: String! invoices(first: Int = 20): [Invoice!]! }',
 'type InvoiceLine { description: String! quantity: Int! subtotal: Amount! }',
 'type Ledger { entries: [Entry!]! balance: Amount! currency: Currency! }',
 'type Summary { currency: Currency! credit: Amount! debit: Amount! }',
 'input DateRange { start: Date! end: Date! }',
 'input LedgerFilter { range: DateRange! currencies: [Currency!] = [BRL] kinds: [EntryKind!] = [CREDIT, DEBIT] }',
 'input PaymentInput { invoice: ID! amount: Amount! currency: Currency = BRL externalRef: String! oldRef: String @deprecated(reason: "Use externalRef") }',
 'directive @unit(currency: Currency = BRL) on FIELD_DEFINITION',
 'type AccountQuery { ledger(filter: LedgerFilter!): Ledger! entry(id: ID!): Entry summaries(range: DateRange!): [Summary!]! customer(id: ID!): Customer }',
 'type AccountMutation { pay(input: PaymentInput!): Payment! reverse(id: ID!, reason: String!): Payment }'
 ].join("\n"),
 // Full standard query has bounded ofType depth; unsupported response must refuse.
 deep:"type Query { nested: "+"[".repeat(12)+"String"+"]!".repeat(12)+" }"
};
export const cases=Object.keys(domains).filter(x=>x!=="deep").flatMap(domain=>["compact","pretty"].map(layout=>({id:domain+"-"+layout,domain,layout,mode:"full",eligible:true})))
 .concat(["partial","error","extensions","depth-limit"].flatMap(mode=>["compact","pretty"].map(layout=>({
  id:mode+"-"+layout,domain:mode==="depth-limit"?"deep":"library",layout,mode,eligible:false
 }))));
export const tasks={
 library:[
  {request:"Named query FindBooks($term: String!). Select search(term:$term), with __typename then an inline fragment on Book selecting id,title,binding,authors{name}, and an inline fragment on Audio selecting id,duration. Exactly this field order.",
   document:"query FindBooks($term:String!){search(term:$term){__typename ... on Book{id title binding authors{name}} ... on Audio{id duration}}}"},
  {request:"Named mutation Borrow($input: LoanInput!). Select borrow(input:$input){id due resource{id title}}. Exactly these selections.",
   document:"mutation Borrow($input:LoanInput!){borrow(input:$input){id due resource{id title}}}"}
 ],
 telemetry:[
  {request:"Named query GetEvents($window: WindowInput!, $filter: EventFilter). Select events(window:$window,filter:$filter){id timestamp severity ... on LogEvent{message labels{key value}} ... on TraceEvent{traceId spans{id elapsedMs}}}.",
   document:"query GetEvents($window:WindowInput!,$filter:EventFilter){events(window:$window,filter:$filter){id timestamp severity ... on LogEvent{message labels{key value}} ... on TraceEvent{traceId spans{id elapsedMs}}}}"},
  {request:"Named subscription Watch($filter: EventFilter). Select newEvents(filter:$filter){id severity ... on LogEvent{message}}.",
   document:"subscription Watch($filter:EventFilter){newEvents(filter:$filter){id severity ... on LogEvent{message}}}"}
 ],
 laboratory:[
  {request:"Named query Inspect($selector: SampleSelector!). Select sample(selector:$selector){id status label location{building shelf} measurements{unit value note}}.",
   document:"query Inspect($selector:SampleSelector!){sample(selector:$selector){id status label location{building shelf} measurements{unit value note}}}"},
  {request:"Named mutation Record($input: RecordInput!). Select record(input:$input){id status measurements{unit value history}}.",
   document:"mutation Record($input:RecordInput!){record(input:$input){id status measurements{unit value history}}}"}
 ],
 finance:[
  {request:"Named query ReadLedger($filter: LedgerFilter!). Select ledger(filter:$filter){balance currency entries{id amount date ... on Invoice{customer{id name}} ... on Payment{reference}}}.",
   document:"query ReadLedger($filter:LedgerFilter!){ledger(filter:$filter){balance currency entries{id amount date ... on Invoice{customer{id name}} ... on Payment{reference}}}}"},
  {request:"Named mutation Pay($input: PaymentInput!). Select pay(input:$input){id amount currency invoice{id}}.",
   document:"mutation Pay($input:PaymentInput!){pay(input:$input){id amount currency invoice{id}}}"}
 ]
};
export const invalid={
 library:["query { search { __typename } }","query { search(term:\"x\"){title} }","query { member(selector:{id:\"1\",card:\"2\"}){id} }"],
 telemetry:["query { events { id } }","query { trace(id:\"1\"){spans{absent}} }","subscription { newEvents {id} another:newEvents{id} }"],
 laboratory:["query { sample(selector:{id:\"1\",label:\"x\"}){id} }","query { instrument(id:\"1\"){readings{value}} }","mutation { record(input:{sample:\"a\",readings:[{unit:PH}]}){id} }"],
 finance:["query { ledger { balance } }","query { entry(id:\"1\"){reference} }","mutation { pay(input:{invoice:\"1\",amount:2,currency:JPY,externalRef:\"x\"}){id} }"]
};
