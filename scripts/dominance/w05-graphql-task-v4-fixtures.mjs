// New synthetic application tasks for the current installed display. References,
// resolver worlds and variable examples are offline grading material only.
const transit={
 sdl:[
  '"Passenger information for a fictional transit network." schema { query: TransitRead }',
  'enum ServiceState { ON_TIME DELAYED CANCELLED }',
  'type Operator { code: ID! name: String! }',
  'type BusDeparture { service: ID! destination: String! minutes: Int! status: ServiceState! bay: String! operator: Operator! }',
  'type TramDeparture { service: ID! destination: String! minutes: Int! status: ServiceState! platform: String! stepFree: Boolean! }',
  'type FerryDeparture { service: ID! destination: String! minutes: Int! status: ServiceState! pier: String! bicycleSpaces: Int }',
  'union Departure = BusDeparture | TramDeparture | FerryDeparture',
  'type Alert { id: ID! message: String! endsAt: String }',
  'type Stop { code: ID! name: String! zone: String! alerts: [Alert!]! }',
  'type TransitRead { board(stop: ID!, first: Int = 3): [Departure!]! stop(code: ID!): Stop }'
 ].join("\n"),
 root(world){
  return {board:({stop,first})=>stop==="closed"?[]:[
   {__typename:"BusDeparture",service:stop+"-b",destination:"Centre "+world,minutes:4+world,status:"ON_TIME",bay:"B"+(world+1),operator:{code:"op-b",name:"City Bus "+world}},
   {__typename:"TramDeparture",service:stop+"-t",destination:"University "+world,minutes:8+world,status:world===1?"DELAYED":"ON_TIME",platform:"T"+(world+2),stepFree:world!==1},
   {__typename:"FerryDeparture",service:stop+"-f",destination:"Island "+world,minutes:12+world,status:"ON_TIME",pier:"P"+(world+1),bicycleSpaces:world===1?null:6}
  ].slice(0,first),stop:({code})=>code==="missing"?null:{code,name:"Stop "+code,zone:"Z"+(world+1),alerts:world===1?[]:[{id:"alert-"+code,message:"Use the east entrance",endsAt:null}]}};
 },
 tasks:[
  {id:"transit-departures",layout:"compact",variableNames:["stop","first"],omit:"pier",
   context:"You are wiring the departure-board screen of a passenger app. Its caller passes variables stop and first, and reads data.departures. A row chooses its icon from the runtime type; buses, trams and ferries all need usable rows. The query name is your choice.",
   intent:"Return one read-only GraphQL query using the caller's variables. Each departure needs runtime type, service identifier, destination, minutes and service status. Bus rows also need bay and operator name; tram rows need platform and step-free access; ferry rows need pier and available bicycle spaces. Expose the board under departures for the existing caller.",
   document:"query Board($stop:ID!,$first:Int!){departures:board(stop:$stop,first:$first){__typename ... on BusDeparture{service destination minutes status bay operator{name}} ... on TramDeparture{service destination minutes status platform stepFree} ... on FerryDeparture{service destination minutes status pier bicycleSpaces}}}",
   variables:[{stop:"river",first:3},{stop:"hill",first:3},{stop:"closed",first:3}]},
  {id:"transit-stop",layout:"pretty",variableNames:["code"],omit:"endsAt",
   context:"The same app has a stop-information screen. Its caller supplies code and reads data.stop; an unknown stop is a normal null result. Alerts may be empty and their end time may be unknown.",
   intent:"Write the read-only query for this screen. Return stop code, name and fare zone, plus each alert's identifier, message and end time. Use the caller's code variable and retain the nullable end-time field so the UI can show an ongoing alert.",
   document:"query StopDetails($code:ID!){stop(code:$code){code name zone alerts{id message endsAt}}}",
   variables:[{code:"quay"},{code:"campus"},{code:"missing"}]}
 ]
};
const coursework={
 sdl:[
  '"Coursework review and learner profiles for a fictional school." schema { query: CourseRead }',
  'enum ReviewState { SUBMITTED RETURNED APPROVED }',
  'type Mentor { name: String! office: String }',
  'type Score { criterion: String! points: Int! }',
  'type Learner { id: ID! name: String! portfolio: [[Score!]!]! mentor: Mentor note: String }',
  'interface Work { id: ID! title: String! state: ReviewState! author: Learner! }',
  'type Essay implements Work { id: ID! title: String! state: ReviewState! author: Learner! wordCount: Int! citations: [String!]! }',
  'type Check { name: String! passed: Boolean! }',
  'type CodeSubmission implements Work { id: ID! title: String! state: ReviewState! author: Learner! language: String! checks: [Check!]! }',
  'type Evidence { label: String! url: String! }',
  'type LabSubmission implements Work { id: ID! title: String! state: ReviewState! author: Learner! evidence: [Evidence!]! }',
  'input ReviewFilter { course: ID! states: [ReviewState!] = [SUBMITTED] }',
  'input LearnerSelector @oneOf { id: ID email: String }',
  'type CourseRead { reviewQueue(filter: ReviewFilter!): [Work!]! learner(selector: LearnerSelector!): Learner }'
 ].join("\n"),
 root(world){
  const learner=k=>({id:"learner-"+k,name:"Learner "+k,portfolio:world===0?[[{criterion:"analysis",points:7}],[],[{criterion:"presentation",points:8}]]:[[{criterion:"revision",points:6+world}]],
   mentor:world===1?null:{name:"Mentor "+world,office:null},note:world===0?null:"Review progress "+world});
  return {reviewQueue:({filter})=>!filter.states?.length?[]:[
   {__typename:"Essay",id:filter.course+"-essay",title:"Essay "+world,state:filter.states[0],author:learner("e"+world),wordCount:900+world,citations:["source-"+world]},
   {__typename:"CodeSubmission",id:filter.course+"-code",title:"Program "+world,state:filter.states[0],author:learner("c"+world),language:"TypeScript",checks:[{name:"examples",passed:world!==1}]},
   {__typename:"LabSubmission",id:filter.course+"-lab",title:"Experiment "+world,state:filter.states[0],author:learner("l"+world),evidence:[{label:"Notebook",url:"https://example.invalid/notebook/"+world}]}
  ],learner:({selector})=>{const k=selector.id??selector.email;return k==="missing"?null:learner(k);}};
 },
 tasks:[
  {id:"coursework-queue",layout:"pretty",variableNames:["filter"],omit:"citations",
   context:"A teacher's review inbox renders data.submissions. The caller passes filter, sometimes with an explicit state list and sometimes relying on the server default. The inbox has a different detail panel for essays, code and laboratory work.",
   intent:"Provide one query using filter. Every submission needs runtime type, identifier, title, review state and author name. Essays additionally need word count and citations; code needs language and each check's name/pass result; laboratory work needs evidence labels and URLs. Expose the review queue as submissions without inserting client-side filter defaults.",
   document:"query ReviewInbox($filter:ReviewFilter!){submissions:reviewQueue(filter:$filter){__typename id title state author{name} ... on Essay{wordCount citations} ... on CodeSubmission{language checks{name passed}} ... on LabSubmission{evidence{label url}}}}",
   variables:[{filter:{course:"writing"}},{filter:{course:"systems",states:["RETURNED"]}},{filter:{course:"empty",states:[]}}]},
  {id:"coursework-learner",layout:"compact",variableNames:["selector"],omit:"note",
   context:"An advisor opens a learner profile by either its identifier or email. The caller already creates the one-of selector variable and reads data.learner. The portfolio is a matrix of assessment groups; group boundaries matter to the screen.",
   intent:"Return a read-only query using selector. Fetch learner identifier and name, the complete nested portfolio with criterion and points for each score, mentor name and office, and the profile note. Preserve the shape of nullable mentor/profile data and the nested score groups.",
   document:"query LearnerProfile($selector:LearnerSelector!){learner(selector:$selector){id name portfolio{criterion points} mentor{name office} note}}",
   variables:[{selector:{id:"a17"}},{selector:{email:"learner@example.invalid"}},{selector:{id:"missing"}}]}
 ]
};
const energy={
 sdl:[
  '"Building electricity dashboards with inherited numeric sampling presets." schema { query: EnergyRead }',
  'scalar Decimal @specifiedBy(url: "https://example.invalid/decimal-kilowatts")',
  'enum Phase { IMPORT EXPORT }',
  'input PowerBand { min: Decimal max: Decimal }',
  'input TrendOptions { samples: Int = 3 phases: [Phase!] = [IMPORT] bands: [PowerBand!] = [{min: 0.25, max: 125.5}] }',
  'type AppliedBand { min: Decimal max: Decimal }',
  'type TrendPoint { at: String! kw: Decimal! phase: Phase! }',
  'type Trend { site: ID! appliedSamples: Int! appliedBands: [AppliedBand!]! points: [TrendPoint!]! }',
  'type Reading { at: String! kw: Decimal! quality: String! }',
  'type Meter { id: ID! label: String! calibration: [[Decimal!]!]! latest: Reading notes: String }',
  'type EnergyRead { trend(site: ID!, options: TrendOptions = {samples: 2}): Trend! meter(id: ID!): Meter }'
 ].join("\n"),
 root(world){
  return {trend:({site,options})=>({site,appliedSamples:options.samples,appliedBands:options.bands,
   points:Array.from({length:options.samples},(_,i)=>({at:"t"+world+"-"+i,kw:(options.bands[0]?.min??0)+world+i/4,phase:options.phases[0]??"IMPORT"}))}),
   meter:({id})=>id==="missing"?null:{id,label:"Meter "+id,calibration:world===0?[[0.25,1.5],[],[2.75]]:[[3.125],[4.5,5.75]],
    latest:world===1?null:{at:"reading-"+world,kw:12.25+world,quality:"VERIFIED"},notes:world===0?null:"Scheduled inspection"}};
 },
 tasks:[
  {id:"energy-trend",layout:"compact",variableNames:["site","options"],omit:"appliedBands",
   context:"A facilities dashboard reads data.chart. Its caller always passes site and may omit options, send an empty options object, or send a custom numeric band. Omitted options and an empty object intentionally have different server defaults. The client must not replace those defaults.",
   intent:"Return one read-only query using site and optional options. Fetch the site's trend under chart, with site identifier, the applied sample count, the minimum/maximum of every applied band, and each point's timestamp, power and phase. Leave default handling to the server; do not add query-variable defaults or substitute an options literal.",
   document:"query EnergyChart($site:ID!,$options:TrendOptions){chart:trend(site:$site,options:$options){site appliedSamples appliedBands{min max} points{at kw phase}}}",
   variables:[{site:"north"},{site:"south",options:{}},{site:"annex",options:{samples:1,phases:["EXPORT"],bands:[{min:1.25,max:4.75}]}}]},
  {id:"energy-meter",layout:"pretty",variableNames:["id"],omit:"quality",
   context:"A maintenance drawer reads data.meter for the caller's id. Calibration rows are separate instrument channels, and an instrument can exist without a latest reading. The drawer distinguishes that from an unknown meter.",
   intent:"Write the read-only query for meter identifier, label, the full nested calibration matrix, latest timestamp/power/quality and notes. Use the caller's id variable. Keep nullable readings and notes available to the UI.",
   document:"query MeterDrawer($id:ID!){meter(id:$id){id label calibration latest{at kw quality} notes}}",
   variables:[{id:"m-1"},{id:"m-2"},{id:"missing"}]}
 ]
};
const observatory={
 sdl:[
  '"Research observation archive for a fictional telescope." schema { query: ArchiveRead }',
  'enum Band { OPTICAL INFRARED RADIO }',
  'type Coordinates { ra: Float! dec: Float! }',
  'type Guide { name: String! magnitude: Float }',
  'type Target { id: ID! name: String! coordinates: Coordinates! visibility: [[Int!]!]! nearestGuide: Guide }',
  'type ImageFrame { id: ID! at: String! target: Target! band: Band! dimensions: [Int!]! preview: String }',
  'type SpectrumFrame { id: ID! at: String! target: Target! wavelengthNm: [Float!]! flux: [Float!]! }',
  'type CalibrationFrame { id: ID! at: String! target: Target! source: String! gain: Float! }',
  'union ArchiveRecord = ImageFrame | SpectrumFrame | CalibrationFrame',
  'input ArchiveFilter { night: String! bands: [Band!] = [OPTICAL] first: Int = 4 }',
  'type ArchiveRead { records(filter: ArchiveFilter!): [ArchiveRecord!]! target(id: ID!): Target }'
 ].join("\n"),
 root(world){
  const target=id=>({id,name:"Target "+id,coordinates:{ra:10.5+world,dec:-22.25+world},visibility:world===0?[[1,2],[],[4]]:[[6],[8,9]],
   nearestGuide:world===1?null:{name:"Guide "+world,magnitude:world===2?null:4.5}});
  return {records:({filter})=>[
   {__typename:"ImageFrame",id:filter.night+"-i",at:"image-"+world,target:target("image-"+world),band:filter.bands[0]??"OPTICAL",dimensions:[1024+world,768],preview:world===1?null:"https://example.invalid/preview/"+world},
   {__typename:"SpectrumFrame",id:filter.night+"-s",at:"spectrum-"+world,target:target("spectrum-"+world),wavelengthNm:[450,500+world],flux:[0.25+world,1.5]},
   {__typename:"CalibrationFrame",id:filter.night+"-c",at:"calibration-"+world,target:target("calibration-"+world),source:"Lamp "+world,gain:1.25+world}
  ].slice(0,filter.first),target:({id})=>id==="missing"?null:target(id)};
 },
 tasks:[
  {id:"observatory-batches",layout:"pretty",variableNames:["filter"],omit:"gain",
   context:"An observation-review page reads data.exposures. Its caller passes filter with the observing night and optional band/limit settings. Images, spectra and calibration frames share the list; a calibration record must not disappear merely because it has no image or spectrum data.",
   intent:"Return one query using filter and expose archive records as exposures. Every item needs runtime type, identifier, observation time and target name. Images also need band, dimensions and preview; spectra need wavelength and flux arrays; calibration frames need source and gain. Let server defaults apply to filter fields the caller omits.",
   document:"query ReviewExposures($filter:ArchiveFilter!){exposures:records(filter:$filter){__typename ... on ImageFrame{id at target{name} band dimensions preview} ... on SpectrumFrame{id at target{name} wavelengthNm flux} ... on CalibrationFrame{id at target{name} source gain}}}",
   variables:[{filter:{night:"n1"}},{filter:{night:"n2",bands:["INFRARED"],first:3}},{filter:{night:"n3",first:0}}]},
  {id:"observatory-target",layout:"compact",variableNames:["id"],omit:"magnitude",
   context:"A pointing-planner panel reads data.target from the caller's id. Visibility is a nested list of separate observing windows. A target can lack a nearby guide, and a known guide can lack a magnitude.",
   intent:"Write the query for target identifier/name, right ascension and declination, all nested visibility windows, and nearest guide name and magnitude. Use id. Keep the nullable guide information and window grouping so the existing panel can render its empty states.",
   document:"query PointingTarget($id:ID!){target(id:$id){id name coordinates{ra dec} visibility nearestGuide{name magnitude}}}",
   variables:[{id:"obj-a"},{id:"obj-b"},{id:"obj-c"}]}
 ]
};
export const domains={transit,coursework,energy,observatory};

// This helper is pure apart from the supplied local GraphQL.js implementation.
// Returned schema/fixture/task objects are not provider-packet fields.
export function createTaskV4Fixtures(g){
 if(g.version!=="16.11.0")throw Error("V4 fixture oracle must be GraphQL.js 16.11.0");
 const query=g.getIntrospectionQuery({descriptions:true,schemaDescription:true,directiveIsRepeatable:true,specifiedByUrl:true,inputValueDeprecation:true,oneOf:true});
 const cases=[];
 for(const [name,fixture]of Object.entries(domains)){
  const schema=g.buildSchema(fixture.sdl),errors=g.validateSchema(schema);
  if(errors.length)throw Error("invalid V4 fixture schema: "+name);
  const result=g.graphqlSync({schema,source:query});
  if(result.errors?.length||!result.data)throw Error("V4 fixture introspection failed: "+name);
  const original=JSON.parse(JSON.stringify(result));
  for(const task of fixture.tasks){
   const source=JSON.stringify(original,null,task.layout==="pretty"?2:0)+"\n";
   cases.push({index:cases.length,id:task.id,domain:name,layout:task.layout,source,schema,fixture,task});
  }
 }
 return {query,cases};
}
