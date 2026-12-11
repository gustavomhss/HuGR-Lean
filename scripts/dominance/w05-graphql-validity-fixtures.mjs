// Locally authored introspection-shape mutations. No external GraphQL
// endpoint or executable operation is used. The oracle decides validity.
export const auditSchema=[
 '"Closed-grammar semantic challenge." schema { query: AuditRoot }',
 'scalar LocalDecimal @specifiedBy(url: "https://example.invalid/decimal")',
 'enum Level { LOW HIGH OLD @deprecated(reason: "Old level") }',
 'interface Entity { id: ID! }',
 'interface Labelled implements Entity { id: ID! label(locale: String = "en"): String! }',
 'type Box implements Labelled & Entity { id: ID! label(locale: String = "en"): String! count: Int! }',
 'type Note implements Entity { id: ID! text: String }',
 'union Match = Box | Note',
 'input Selector @oneOf { id: ID label: String }',
 'input Settings { level: Level = HIGH limit: Int = 3 nested: Settings weights: [Float!] = [1.25, 2.5] }',
 'directive @tag(name: String = "alpha") repeatable on FIELD_DEFINITION | OBJECT',
 'type AuditRoot { match(selector: Selector!, settings: Settings = {level: LOW, limit: 7}): Match count(limit: Int = 5): Int! custom(value: LocalDecimal = 1.25): LocalDecimal }'
].join("\n");
const type=(s,n)=>{const t=s.types.find(t=>t.name===n);if(!t)throw Error("fixture type missing "+n);return t;};
const field=(s,t,n)=>{const f=type(s,t).fields.find(f=>f.name===n);if(!f)throw Error("fixture field missing "+t+"."+n);return f;};
const arg=(s,t,f,n)=>{const a=field(s,t,f).args.find(a=>a.name===n);if(!a)throw Error("fixture arg missing "+n);return a;};
const input=(s,t,n)=>{const f=type(s,t).inputFields.find(f=>f.name===n);if(!f)throw Error("fixture input missing "+n);return f;};
const dir=(s,n)=>{const d=s.directives.find(d=>d.name===n);if(!d)throw Error("fixture directive missing "+n);return d;};
const ref=(kind,name)=>({kind,name,ofType:null});
const nn=r=>({kind:"NON_NULL",name:null,ofType:r});
const clone=structuredClone;
export const mutations=[
 // Semantic failures; the original envelope and all required shape keys remain.
 ["output-input-object","type-position",s=>field(s,"AuditRoot","count").type=ref("INPUT_OBJECT","Settings")],
 ["argument-output-object","type-position",s=>arg(s,"AuditRoot","count","limit").type=ref("OBJECT","Note")],
 ["input-output-object","type-position",s=>input(s,"Settings","nested").type=ref("OBJECT","Box")],
 ["directive-output-object","type-position",s=>dir(s,"tag").args[0].type=ref("OBJECT","Note")],
 ["missing-interface-field","interface",s=>type(s,"Box").fields=type(s,"Box").fields.filter(f=>f.name!=="label")],
 ["incompatible-interface-return","interface",s=>field(s,"Box","id").type=nn(ref("SCALAR","Int"))],
 ["incompatible-interface-arg","interface",s=>arg(s,"Box","label","locale").type=ref("SCALAR","Int")],
 ["additional-required-interface-arg","interface",s=>field(s,"Box","label").args.push({...clone(arg(s,"Box","label","locale")),name:"must",type:nn(ref("SCALAR","String")),defaultValue:null})],
 ["missing-transitive-interface","interface",s=>{type(s,"Box").interfaces=type(s,"Box").interfaces.filter(r=>r.name!=="Entity");type(s,"Entity").possibleTypes=type(s,"Entity").possibleTypes.filter(r=>r.name!=="Box");}],
 ["oneof-required-field","input-contract",s=>input(s,"Selector","id").type=nn(ref("SCALAR","ID"))],
 ["oneof-default-field","input-contract",s=>input(s,"Selector","label").defaultValue='"abc"'],
 ["required-input-self-cycle","input-contract",s=>input(s,"Settings","nested").type=nn(ref("INPUT_OBJECT","Settings"))],
 ["required-deprecated-argument","deprecation",s=>Object.assign(arg(s,"AuditRoot","match","selector"),{isDeprecated:true,deprecationReason:"Old"})],
 ["required-deprecated-input","deprecation",s=>Object.assign(input(s,"Settings","nested"),{type:nn(ref("SCALAR","String")),isDeprecated:true,deprecationReason:"Old"})],
 ["reserved-field","reserved-name",s=>field(s,"Note","text").name="__hidden"],
 ["reserved-argument","reserved-name",s=>arg(s,"AuditRoot","count","limit").name="__limit"],
 ["reserved-input-field","reserved-name",s=>input(s,"Selector","label").name="__label"],
 ["reserved-enum-value","reserved-name",s=>type(s,"Level").enumValues[0].name="__LOW"],
 ["boolean-enum-value","reserved-name",s=>type(s,"Level").enumValues[2].name="true"],
 ["int-string-default","default",s=>arg(s,"AuditRoot","count","limit").defaultValue='"five"'],
 ["int-overflow-default","default",s=>arg(s,"AuditRoot","count","limit").defaultValue="2147483648"],
 ["unknown-enum-default","default",s=>input(s,"Settings","level").defaultValue="UNKNOWN"],
 ["unknown-input-key-default","default",s=>arg(s,"AuditRoot","match","settings").defaultValue="{extra: 1}"],
 ["nonnull-list-null-default","default",s=>input(s,"Settings","weights").defaultValue="[null]"],
 ["oneof-multiple-default","default",s=>arg(s,"AuditRoot","match","selector").defaultValue='{id: "a", label: "b"}'],
 ["nonnull-null-default","default",s=>arg(s,"AuditRoot","match","selector").defaultValue="null"],
 // GraphQL.js may substitute its own built-ins even if the source claims
 // different standard facts; require complete source equality as well.
 ["standard-field-description","standard-contract",s=>type(s,"__Schema").fields[0].description="Different standard field."],
 ["standard-field-type","standard-contract",s=>field(s,"__Schema","description").type=ref("SCALAR","Int")],
 ["standard-directive-location","standard-contract",s=>dir(s,"include").locations=["FIELD"]],
 ["standard-directive-repeatability","standard-contract",s=>dir(s,"skip").isRepeatable=true],
 ["missing-standard-directive","standard-contract",s=>s.directives=s.directives.filter(d=>d.name!=="oneOf")],
 ["standard-scalar-description","standard-contract",s=>type(s,"Int").description="Different Int contract."],
 // Positive witnesses: semantic equality must not reject a valid changed schema
 // just because a field, type, description or constant differs from the corpus.
 ["valid-description","positive",s=>field(s,"Note","text").description="NFC café / 東京"],
 ["valid-scalar-default","positive",s=>arg(s,"AuditRoot","count","limit").defaultValue="42"],
 ["valid-new-union-member","positive",s=>{const box=clone(type(s,"Note"));box.name="Memo";box.interfaces=[];s.types.push(box);type(s,"Match").possibleTypes.push(ref("OBJECT","Memo"));}],
 ["valid-nullable-input-cycle","positive",s=>input(s,"Settings","nested").description="Optional recursive settings."],
 // Malformed source controls are distinct from semantic cases.
 ["missing-field-key","shape",s=>delete field(s,"Note","text").type],
 ["duplicate-field","shape",s=>type(s,"Note").fields.push(clone(field(s,"Note","text")))],
 ["invalid-kind","shape",s=>field(s,"Note","text").type.kind="UNKNOWN"],
 ["injected-default","shape",s=>arg(s,"AuditRoot","count","limit").defaultValue="5 } type LocalExtra { field: Int }"],
 ["unresolved-reference","shape",s=>field(s,"Note","text").type.name="MissingLocalType"],
 ["unknown-schema-key","shape",s=>s.unknown=true]
];
