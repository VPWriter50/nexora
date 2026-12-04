import "jsr:@supabase/functions-js/edge-runtime.d.ts";
function isServiceRole(req: Request): boolean {
 const h=req.headers.get("Authorization")??""; const t=h.startsWith("Bearer ")?h.slice(7).trim():h.trim(); const p=t.split(".");
 if(p.length!==3)return false; try { const b=p[1].replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(p[1].length/4)*4,"="); return JSON.parse(atob(b)).role==="service_role"; } catch{return false;}
}
const targets=[
 {name:"Uniswap v3 Ethereum",id:"5zvR82QoaXYFyDEKLZ9t6v9adgnptxYpKpSbxtgVENFV",query:"{ _meta { block { number } hasIndexingErrors deployment } factories(first:1) { id poolCount txCount totalVolumeUSD } uniswapDayDatas(first:3, orderBy:date, orderDirection:desc) { date volumeUSD tvlUSD txCount } }"},
 {name:"Lido Arbitrum One",id:"Sxx812XgeKyzQPaBpR5YZWmGV5fZuBaPdh7DFhzSwiQ",query:"{ _meta { block { number } hasIndexingErrors deployment } lidoConfigs(first:1) { id insuranceFund oracle treasury } lidoTransfers(first:1) { id from to value } }"},
 {name:"ENS",id:"5XqPmWe6gjyrJtFn9cLy237i4cWw2j9HcUJEXsP5qGtH",query:"{ _meta { block { number } hasIndexingErrors deployment } domains(first:1) { id name labelName labelhash } transfers(first:1) { id blockNumber transactionID } }"},
 {name:"Uniswap v4 Ethereum",id:"DiYPVdygkfjDWhbxGSqAQxwBKmfKnkWQojqeM2rkLb3G",query:"{ _meta { block { number } hasIndexingErrors deployment } }"}
];
Deno.serve(async(req:Request)=>{
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405});
 if(!isServiceRole(req))return Response.json({error:"Forbidden"},{status:403});
 const key=Deno.env.get("GRAPH_API_KEY")?.trim(); if(!key)return Response.json({error:"GRAPH_API_KEY missing"},{status:500});
 const results=[];
 for(const t of targets){try{
  const r=await fetch("https://gateway.thegraph.com/api/subgraphs/id/"+t.id,{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:t.query}),signal:AbortSignal.timeout(18000)});
  let b:any=null;try{b=await r.json()}catch{}
  const errors=Array.isArray(b?.errors)?b.errors.map((e:any)=>String(e?.message??"GraphQL error").slice(0,240)):[];
  results.push({name:t.name,subgraph_id:t.id,http_status:r.status,ok:r.ok&&errors.length===0&&!!b?.data?._meta,errors,meta:b?.data?._meta??null,sample:b?.data??null});
 }catch(e){results.push({name:t.name,subgraph_id:t.id,ok:false,error:e instanceof Error?e.name:"request_error"})}}
 return Response.json({tested_at:new Date().toISOString(),results});
});