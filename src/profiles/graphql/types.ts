/** Internal shapes of the closed grammar; runtime guards remain authoritative. */
export type Diagnostic = (message: string, detail?: readonly string[]) => void;
export interface TypeReference {
  kind: string;
  name: string | null;
  ofType?: TypeReference | null;
}
export interface Deprecation { isDeprecated: boolean; deprecationReason: string | null }
export interface InputValue extends Deprecation {
  name: string;
  description: string | null;
  type: TypeReference;
  defaultValue: string | null;
}
export interface Field extends Deprecation {
  name: string;
  description: string | null;
  args: InputValue[];
  type: TypeReference;
}
export interface EnumValue extends Deprecation { name: string; description: string | null }
export interface IntrospectionType {
  kind: string;
  name: string;
  description: string | null;
  specifiedByURL: string | null;
  isOneOf: boolean | null;
  fields: Field[] | null;
  inputFields: InputValue[] | null;
  interfaces: TypeReference[] | null;
  enumValues: EnumValue[] | null;
  possibleTypes: TypeReference[] | null;
}
export interface Directive {
  name: string;
  description: string | null;
  isRepeatable: boolean;
  locations: string[];
  args: InputValue[];
}
export interface SchemaRoot { name: string; kind: string }
export interface IntrospectionSchema {
  description: string | null;
  queryType: SchemaRoot;
  mutationType: SchemaRoot | null;
  subscriptionType: SchemaRoot | null;
  types: IntrospectionType[];
  directives: Directive[];
}
export interface IntrospectionEnvelope { data: { __schema: IntrospectionSchema } }
export interface StandardManifest {
  readonly types: Readonly<Record<string, string>>;
  readonly directives: Readonly<Record<string, string>>;
}
export interface StandardScalar extends IntrospectionType {
  kind: "SCALAR";
  specifiedByURL: null;
  isOneOf: null;
  fields: null;
  inputFields: null;
  interfaces: null;
  enumValues: null;
  possibleTypes: null;
}
export interface DirectMetadata { typeOrder: string[]; directiveOrder: string[]; standardScalars: StandardScalar[] }
export type TypeExpression = { kind: "NAMED"; name: string } | { kind: "LIST" | "NON_NULL"; inner: TypeExpression };
export interface ParsedInput extends Omit<InputValue, "type"> { type: TypeExpression }
export interface ParsedField extends Omit<Field, "type" | "args"> { type: TypeExpression; args: ParsedInput[] }
export interface ParsedType extends Omit<IntrospectionType, "fields" | "inputFields" | "interfaces" | "possibleTypes"> {
  fields: ParsedField[] | null;
  inputFields: ParsedInput[] | null;
  interfaces: string[] | null;
  possibleTypes: string[] | null;
}
export interface ParsedDirective extends Omit<Directive, "args"> { args: ParsedInput[] }
export interface ParsedRoot { description: string | null; entries: { name: string; type: string }[] }
export interface ParsedSection { root: ParsedRoot | null; types: ParsedType[]; directives: ParsedDirective[] }
