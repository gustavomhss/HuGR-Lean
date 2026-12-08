// Research-only deterministic work admission. Units are conservative structural
// work proxies, not measured CPU cycles or a latency SLA. No shared state.
export class EncoderWorkLimit extends Error {
  constructor(){super("structural encoder work limit");}
}
export const MAX_WORK=64*1024*1024;
export function createWorkBudget(){
  let remaining=MAX_WORK;
  return {
    charge(units){
      if(!Number.isSafeInteger(units)||units<0||units>remaining)throw new EncoderWorkLimit();
      remaining-=units;
    },
    get used(){return MAX_WORK-remaining;}
  };
}
// Reject dense alternating numeric/text fragments before constructing candidate
// vectors/slots. The existing input, row, line and inverse bounds still apply.
export function boundFields(values,work){
  for(const v of values){
    work.charge(v.length+1);
    let runs=0,inDigits=false;
    for(let i=0;i<v.length;i++){
      const c=v.charCodeAt(i),digit=c>=48&&c<=57;
      if(digit&&!inDigits&&++runs>32)throw new EncoderWorkLimit();
      inDigits=digit;
    }
  }
}
// Linear common prefix, retaining the old UTF-16 semantics. Avoid repeatedly
// slicing and testing almost-identical prefixes on adversarial long fields.
export function commonPrefix(values){
  let p=values[0];
  for(const v of values){
    let i=0,n=Math.min(p.length,v.length);
    while(i<n&&p.charCodeAt(i)===v.charCodeAt(i))i++;
    p=p.slice(0,i);
  }
  return p;
}
