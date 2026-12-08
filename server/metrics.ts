import { conversions, type Currency } from '../src/market.ts';
type Observation = { created:number; status:string; amount:number; offer:{ currency:string; asset:string; method:string }; messages:{text:string;time:number}[] };
export function metrics(trades:Observation[], days:number, now=Date.now()) {
  const day=86400000, today=Math.floor(now/day)*day, start=today-(days-1)*day;
  const buckets=Array.from({length:days},(_,i)=>({ day:new Date(start+i*day).toISOString().slice(0,10),count:0,usd:0 }));
  const methods:Record<string,number>={}, outcomes:Record<string,number>={};
  const durations:number[]=[];
  let count=0, completed=0, volume=0;
  for(const t of trades) {
    if(t.created<start || t.created>now) continue;
    const bucket=buckets[Math.floor((t.created-start)/day)];
    count++;bucket.count++;outcomes[t.status]=(outcomes[t.status]??0)+1;
    if(t.status!=='Completed') continue;
    completed++;
    const usd=t.amount/conversions[t.offer.currency as Currency];
    volume+=usd;bucket.usd+=usd;methods[t.offer.method]=(methods[t.offer.method]??0)+usd;
    const event=t.messages.find(m=>m.text==='Demo trade status: Completed');
    if(event && event.time>=t.created) durations.push((event.time-t.created)/60000);
  }
  durations.sort((a,b)=>a-b);
  const mid=Math.floor(durations.length/2);
  return {days,count,completed,volume,rate:count?completed/count:null,median:durations.length?(durations.length%2?durations[mid]:(durations[mid-1]+durations[mid])/2):null,buckets,methods,outcomes};
}
