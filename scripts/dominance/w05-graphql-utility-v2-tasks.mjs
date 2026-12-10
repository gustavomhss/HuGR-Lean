// Prospective natural-language tasks, not verbatim operation syntax.
// The old V1 packet and its original expected operation documents are unchanged.
export const requests={
 library:[
  "Write a named query FindBooks, taking a required search term variable named term. Search the collection. Return the runtime type, then for books return the identifier, title, binding and each author's name; for audio return the identifier and duration. Do not include authors as a separate search-result branch. Infer the argument and variable types from the schema.",
  "Write a named mutation Borrow using a variable named input for the required borrowing input. Return the loan identifier, due date, and the borrowed resource's identifier and title."
 ],
 telemetry:[
  "Write a named query GetEvents using variables window and filter for the time window and optional event filter, respectively. For each event return its identifier, timestamp and severity, then log-specific message and label key/value pairs, then trace-specific trace identifier and span identifiers/elapsed milliseconds. Infer the variable types.",
  "Write a named subscription Watch using an optional filter variable named filter. Subscribe to new events; return identifier and severity, and the message for log events only."
 ],
 laboratory:[
  "Write a named query Inspect with variable selector for the required single-sample selector. Return the sample identifier, status, label, storage building and shelf, and each measurement's unit, value and note.",
  "Write a named mutation Record using variable input for the required recording input. Return the sample identifier and status and each measurement's unit, value and history."
 ],
 finance:[
  "Write a named query ReadLedger using variable filter for the required ledger filter. Return balance, currency, and entries with identifier, amount and date; for invoices include customer identifier and name, and for payments include reference.",
  "Write a named mutation Pay using variable input for the required payment input. Return payment identifier, amount, currency and associated invoice identifier."
 ]
};
export const factQuestions={
 library:{
  queryRoot:"Name of the query root type (string).",
  searchResultMembers:"All possible types of the search result union in schema order (array of strings).",
  oldCodeDeprecationReason:"Deprecation reason of the old branch lookup argument (string or null).",
  loanDaysDefault:"Default loan duration in days on the borrowing input (integer).",
  selectorOneOf:"Whether the member selector is one-of (boolean)."
 },
 telemetry:{
  subscriptionRoot:"Name of the subscription root type (string).",
  severityFilterDefault:"Default severities of the event filter, in order (array of strings).",
  pointType:"Complete GraphQL SDL type of the series points field, including list and nullability wrappers (string).",
  eventsFirstDefault:"Default number of events returned by the events query (integer).",
  instantSpecifiedBy:"Specification URL of the Instant scalar (string or null)."
 },
 laboratory:{
  queryRoot:"Name of the query root type (string).",
  sampleOptionsDefault:"Default object of the samples query's options argument; preserve keys, enum values as strings, and integer types (JSON object).",
  previousDeprecationReason:"Deprecation reason of the measurement previous-value field (string or null).",
  documentRepeatable:"Whether the document directive is repeatable (boolean).",
  documentTagDefault:"Default tag of the document directive (string)."
 },
 finance:{
  mutationRoot:"Name of the mutation root type (string).",
  entryPossibleTypes:"All possible types of Entry, in schema order (array of strings).",
  paymentCurrencyDefault:"Default currency of the payment input (string).",
  oldRefDeprecationReason:"Deprecation reason of the old payment reference input field (string or null).",
  ledgerCurrenciesDefault:"Default currencies of the ledger filter, in order (array of strings)."
 }
};
export function facts(schema,domain){
 const type=n=>schema.getType(n);
 const field=(n,f)=>type(n).getFields()[f];
 const arg=(n,f,a)=>field(n,f).args.find(x=>x.name===a);
 const possible=n=>schema.getPossibleTypes(type(n)).map(t=>t.name);
 switch(domain){
  case "library":return {queryRoot:schema.getQueryType().name,searchResultMembers:possible("SearchHit"),
    oldCodeDeprecationReason:arg("LibraryRoot","branch","oldCode").deprecationReason??null,
    loanDaysDefault:field("LoanInput","days").defaultValue,selectorOneOf:type("MemberSelector").isOneOf};
  case "telemetry":return {subscriptionRoot:schema.getSubscriptionType().name,
    severityFilterDefault:field("EventFilter","severities").defaultValue,
    pointType:String(field("Series","points").type),eventsFirstDefault:arg("Query","events","first").defaultValue,
    instantSpecifiedBy:type("Instant").specifiedByURL??null};
  case "laboratory":return {queryRoot:schema.getQueryType().name,
    sampleOptionsDefault:arg("Read","samples","options").defaultValue,
    previousDeprecationReason:field("Measurement","previous").deprecationReason??null,
    documentRepeatable:schema.getDirective("document").isRepeatable,
    documentTagDefault:schema.getDirective("document").args.find(x=>x.name==="tag").defaultValue};
  case "finance":return {mutationRoot:schema.getMutationType().name,entryPossibleTypes:possible("Entry"),
    paymentCurrencyDefault:field("PaymentInput","currency").defaultValue,
    oldRefDeprecationReason:field("PaymentInput","oldRef").deprecationReason??null,
    ledgerCurrenciesDefault:field("LedgerFilter","currencies").defaultValue};
  default:throw Error("unknown domain");
 }
}
