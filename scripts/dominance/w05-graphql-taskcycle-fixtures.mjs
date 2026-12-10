// Independent synthetic read-only tasks. No credentials, external service,
// target discovery, executable command or production data.
const gallery={
 sdl:[
  '"Synthetic museum catalog." schema { query: GalleryRead }',
  'enum Medium { OIL WATERCOLOR PRINT }',
  'interface Display { id: ID! title: String! }',
  'type Artist { id: ID! name: String! }',
  'type Painting implements Display { id: ID! title: String! medium: Medium! artist: Artist! }',
  'type Sculpture implements Display { id: ID! title: String! material: String! weightKg: Float! }',
  'type Installation implements Display { id: ID! title: String! interactive: Boolean! }',
  'union Exhibit = Painting | Sculpture | Installation',
  'type Room { id: ID! name: String! curator: Artist featured(first: Int = 2): [Display!]! note: String }',
  'type GalleryRead { exhibits(room: ID!, active: Boolean = true): [Exhibit!]! room(id: ID!): Room }'
 ].join("\n"),
 root(world){
  const exhibits=(prefix)=>[
   {__typename:"Painting",id:prefix+"-p",title:"Canvas "+prefix,medium:world?"PRINT":"OIL",artist:{id:"artist-"+prefix,name:"Artist "+prefix}},
   {__typename:"Sculpture",id:prefix+"-s",title:"Stone "+prefix,material:world?"granite":"clay",weightKg:2.5+world},
   {__typename:"Installation",id:prefix+"-i",title:"Light "+prefix,interactive:world===0}
  ];
  return {exhibits:({room,active})=>room==="missing"?[]:exhibits(room+"-"+String(active)),
   room:({id})=>id==="missing"?null:{id,name:"Room "+id,curator:world===1?null:{id:"c-"+id,name:"Curator "+id},
    featured:({first})=>exhibits(id).slice(0,first),note:world===1?"Quiet":null}};
 },
 tasks:[
  {id:"gallery-exhibits",layout:"compact",name:"ReviewExhibits",
   intent:"Write a named query ReviewExhibits. Use variables room (required room identifier) and active (required boolean). Fetch matching exhibits. Every list item must include its runtime type, including installations. For paintings additionally return id, title, medium and artist name; for sculptures additionally return id, title and material. Installations have no other requested fields. Use the actual schema field and argument names.",
   document:"query ReviewExhibits($room:ID!,$active:Boolean!){exhibits(room:$room,active:$active){__typename ... on Painting{id title medium artist{name}} ... on Sculpture{id title material}}}",
   variables:[{room:"east",active:true},{room:"west",active:false},{room:"missing",active:true}],
   omit:"material",union:true},
  {id:"gallery-room",layout:"pretty",name:"ReviewRoom",
   intent:"Write a named query ReviewRoom with required variables id for the room identifier and first for the number of featured items. Return room id, name, curator id and name, featured items' runtime type, id and title, plus interactive for installations only, and the room note. Preserve nulls and list values.",
   document:"query ReviewRoom($id:ID!,$first:Int!){room(id:$id){id name curator{id name} featured(first:$first){__typename id title ... on Installation{interactive}} note}}",
   variables:[{id:"north",first:3},{id:"south",first:1},{id:"missing",first:2}],omit:"note"}
 ]
};
const orchard={
 sdl:[
  'enum Stage { GREEN RIPE STORED }',
  'input Window { from: Int! to: Int! }',
  'input HarvestFilter { window: Window! stages: [Stage!] = [RIPE] }',
  'input PlotSelector @oneOf { id: ID code: String }',
  'interface Crop { id: ID! name: String! stage: Stage! }',
  'type Apple implements Crop { id: ID! name: String! stage: Stage! variety: String! weightGrams: Int! }',
  'type Pear implements Crop { id: ID! name: String! stage: Stage! firmness: Float! }',
  'type Herb implements Crop { id: ID! name: String! stage: Stage! dried: Boolean! }',
  'type Inspection { day: Int! result: String! remarks: String }',
  'type Plot { id: ID! code: String! label: String! samples: [[Int!]!]! lastInspection: Inspection note: String }',
  'type Query { harvest(plot: ID!, filter: HarvestFilter!): [Crop!]! plot(selector: PlotSelector!): Plot }'
 ].join("\n"),
 root(world){
  return {harvest:({plot,filter})=>{
   const stage=filter.stages?.[0];if(plot==="missing"||!stage)return [];
   const prefix=plot+"-"+filter.window.from+"-"+filter.window.to;
   return [{__typename:"Apple",id:prefix+"-a",name:"Apple "+prefix,stage,variety:"Gala",weightGrams:120+world},
    {__typename:"Pear",id:prefix+"-p",name:"Pear "+prefix,stage,firmness:3.5+world},
    {__typename:"Herb",id:prefix+"-h",name:"Herb "+prefix,stage,dried:world!==0}];
  },plot:({selector})=>{
   const k=selector.id??selector.code;if(k==="missing")return null;
   return {id:"plot-"+k,code:"C-"+k,label:"Plot "+k,samples:world===0?[[1,2],[],[3]]:[[9],[5,6]],
    lastInspection:world===1?null:{day:4,result:"OK-"+k,remarks:null},note:world===1?"Review":null};
  }};
 },
 tasks:[
  {id:"orchard-harvest",layout:"compact",name:"ReadHarvest",
   intent:"Write a named query ReadHarvest with required variables plot for the plot identifier and filter for the complete harvest filter. Return runtime type, id, name and stage for every crop, variety and weight in grams for apples, firmness for pears, and no additional herb-specific fields.",
   document:"query ReadHarvest($plot:ID!,$filter:HarvestFilter!){harvest(plot:$plot,filter:$filter){__typename id name stage ... on Apple{variety weightGrams} ... on Pear{firmness}}}",
   variables:[{plot:"a",filter:{window:{from:1,to:4}}},{plot:"b",filter:{window:{from:8,to:9},stages:["GREEN"]}},{plot:"missing",filter:{window:{from:1,to:3},stages:[]}}],omit:"weightGrams"},
  {id:"orchard-plot",layout:"pretty",name:"InspectPlot",
   intent:"Write a named query InspectPlot with required variable selector for the schema's one-of plot selector. Return plot id, code, label, nested samples, last inspection day/result/remarks, and note. Do not flatten samples or omit nullable fields.",
   document:"query InspectPlot($selector:PlotSelector!){plot(selector:$selector){id code label samples lastInspection{day result remarks} note}}",
   variables:[{selector:{id:"a"}},{selector:{code:"west"}},{selector:{id:"missing"}}],omit:"remarks"}
 ]
};
const festival={
 sdl:[
  'schema { query: ProgramRead }',
  'enum SlotState { CONFIRMED CANCELLED WAITING }',
  'type Speaker { id: ID! name: String! }',
  'type Talk { title: String! speaker: Speaker! minutes: Int! state: SlotState! }',
  'type Concert { title: String! ensemble: String! durationMinutes: Int! state: SlotState! }',
  'type Break { label: String! state: SlotState! }',
  'union ProgramItem = Talk | Concert | Break',
  'input ScheduleWindow { day: Int! first: Int = 5 }',
  'type Venue { id: ID! name: String! events(first: Int = 3): [ProgramItem!]! }',
  'type Program { venue: Venue! items: [ProgramItem!]! }',
  'type ProgramRead { schedule(window: ScheduleWindow!): Program! venue(id: ID!): Venue }'
 ].join("\n"),
 root(world){
  const items=k=>[
   {__typename:"Talk",title:"Talk "+k,speaker:{id:"sp-"+k,name:"Speaker "+k},minutes:20+world,state:"CONFIRMED"},
   {__typename:"Concert",title:"Concert "+k,ensemble:"Ensemble "+k,durationMinutes:42+world,state:world?"CANCELLED":"CONFIRMED"},
   {__typename:"Break",label:"Break "+k,state:"WAITING"}
  ];
  const venue=k=>({id:"venue-"+k,name:"Hall "+k,events:({first})=>items(k).slice(0,first)});
  return {schedule:({window})=>({venue:venue(String(window.day)),items:items(String(window.day)).slice(0,window.first)}),
   venue:({id})=>id==="missing"?null:venue(id)};
 },
 tasks:[
  {id:"festival-program",layout:"pretty",name:"ListProgram",
   intent:"Write a named query ListProgram with required variable window for the schedule window input. Return venue id and name and program items. Every item, even a break, must carry its runtime type. Return talk title and speaker name, and concert title, ensemble and duration in minutes; breaks have no other requested fields.",
   document:"query ListProgram($window:ScheduleWindow!){schedule(window:$window){venue{id name} items{__typename ... on Talk{title speaker{name}} ... on Concert{title ensemble durationMinutes}}}}",
   variables:[{window:{day:1}},{window:{day:2,first:3}},{window:{day:3,first:0}}],omit:"ensemble",union:true},
  {id:"festival-venue",layout:"compact",name:"ReadVenue",
   intent:"Write a named query ReadVenue with required variables id for venue identifier and first for the event limit. Return venue id/name, and for every event its runtime type. For talks return title and state, for concerts title and state, and for breaks label and state. Return only those event fields.",
   document:"query ReadVenue($id:ID!,$first:Int!){venue(id:$id){id name events(first:$first){__typename ... on Talk{title state} ... on Concert{title state} ... on Break{label state}}}}",
   variables:[{id:"a",first:3},{id:"b",first:1},{id:"missing",first:2}],omit:"label"}
 ]
};
const workshop={
 sdl:[
  'scalar Decimal @specifiedBy(url: "https://example.invalid/fixed-decimal")',
  'enum JobState { QUEUED ACTIVE DONE }',
  'input RunFilter { batch: String! states: [JobState!] = [ACTIVE] first: Int = 10 }',
  'interface Job { id: ID! state: JobState! }',
  'type Cutting implements Job { id: ID! state: JobState! length: Decimal! }',
  'type Assembly implements Job { id: ID! state: JobState! parts: [String!]! }',
  'type QualityCheck implements Job { id: ID! state: JobState! measurement: Decimal! passed: Boolean! }',
  'type Machine { id: ID! name: String! calibration: [[Decimal!]!]! lastJob: Job note: String }',
  'directive @unit(symbol: String = "mm") repeatable on FIELD_DEFINITION',
  'type Query { jobs(filter: RunFilter!): [Job!]! machine(id: ID!): Machine }'
 ].join("\n"),
 root(world){
  const jobs=(k,state)=>[
   {__typename:"Cutting",id:k+"-c",state,length:10.125+world},
   {__typename:"Assembly",id:k+"-a",state,parts:["A-"+k,"B-"+k]},
   {__typename:"QualityCheck",id:k+"-q",state,measurement:0.125+world,passed:world===0}
  ];
  return {jobs:({filter})=>filter.states?.length?jobs(filter.batch,filter.states[0]).slice(0,filter.first):[],
   machine:({id})=>id==="missing"?null:{id,name:"Machine "+id,calibration:world===0?[[1.125,2.25],[]]:[[3.5]],
    lastJob:world===0?jobs(id,"DONE")[2]:null,note:world===0?null:"Offline"}};
 },
 tasks:[
  {id:"workshop-jobs",layout:"pretty",name:"ReadJobs",
   intent:"Write a named query ReadJobs with a required variable filter for the run filter. Return runtime type, id and state for every job; length for cutting, parts for assembly, measurement and passed for quality checks. Preserve list order and numeric values.",
   document:"query ReadJobs($filter:RunFilter!){jobs(filter:$filter){__typename id state ... on Cutting{length} ... on Assembly{parts} ... on QualityCheck{measurement passed}}}",
   variables:[{filter:{batch:"a"}},{filter:{batch:"b",states:["DONE"],first:3}},{filter:{batch:"empty",states:[],first:0}}],omit:"measurement"},
  {id:"workshop-machine",layout:"compact",name:"ReadMachine",
   intent:"Write a named query ReadMachine with required variable id for the machine identifier. Return id, name, nested calibration matrix, last job runtime type/id/state and measurement/passed for quality checks only, and note. Return nulls intact.",
   document:"query ReadMachine($id:ID!){machine(id:$id){id name calibration lastJob{__typename id state ... on QualityCheck{measurement passed}} note}}",
   variables:[{id:"a"},{id:"b"},{id:"missing"}],omit:"calibration"}
 ]
};
export const domains={gallery,orchard,festival,workshop};
