import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const providerSlug="the_graph_gateway";
const targets=[
{name:"Uniswap v3 Ethereum",protocol:"Uniswap v3",network:"Ethereum",id:"5zvR82QoaXYFyDEKLZ9t6v9adgnptxYpKpSbxtgVENFV",query:"{ _meta { block { number } hasIndexingErrors deployment } factories(first:1) { id poolCount txCount totalVolumeUSD } }"},
{name:"Lido Arbitrum One",protocol:"Lido",network:"Arbitrum One",id:"Sxx812XgeKyzQPaBpR5YZWmGV5fZuBaPdh7DFhzSwiQ",query:"{ _meta { block { number } hasIndexingErrors deployment } lidoConfigs(first:1) { id insuranceFund oracle treasury } lidoTransfers(first:3, orderBy:block, orderDirection:desc) { id from to value } }"},
{name:"ENS",protocol:"ENS",network:"Ethereum",id:"5XqPmWe6gjyrJtFn9cLy237i4cWw2j9HcUJEXsP5qGtH",query:"{ _meta { block { number } hasIndexingErrors deployment } domains(first:3, orderBy:createdAt, orderDirection:desc) { id name labelName labelhash } transfers(first:3, orderBy:blockNumber, orderDirection:desc) { id blockNumber transactionID } }"}
];
Deno.serve(async(req:Request)=>{
if(req.method!=="POST")return Response.json({error:"POST required"},{status:405});
const auth=req.headers.get("Authorization")??"";
if(!auth.startsWith("Bearer "))return Response.json({error:"Unauthorized"},{status:401});
try{const p=auth.slice(7).split(".");if(p.length!==3)throw new Error();const b=p[1].replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(p[1].length/4)*4,"=");if(JSON.parse(atob(b)).role!=="service_role")return Response.json({error:"Forbidden"},{status:403});}catch{return Response.json({error:"Forbidden"},{status:403});}
const graphKey=Deno.env.get("GRAPH_API_KEY")?.trim(),supabaseUrl=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if(!graphKey||!supabaseUrl||!serviceKey)return Response.json({error:"Required server secrets unavailable"},{status:500});
const headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"};
const pr=await fetch(supabaseUrl+"/rest/v1/data_providers?slug=eq."+providerSlug+"&select=id,is_active",{headers});
if(!pr.ok)return Response.json({error:"Provider lookup failed"},{status:502});
const providers=await pr.json(),provider=providers[0];
if(!provider?.id||provider.is_active!==false)return Response.json({error:"Provider must remain inactive until separately approved"},{status:409});
const results=[];
for(const target of targets){try{
const response=await fetch("https://gateway.thegraph.com/api/subgraphs/id/"+target.id,{method:"POST",headers:{"Authorization":"Bearer "+graphKey,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:target.query}),signal:AbortSignal.timeout(20000)});
const body=await response.json().catch(()=>null),errors=Array.isArray(body?.errors)?body.errors.map((e:any)=>String(e?.message??"GraphQL error").slice(0,180)):[],meta=body?.data?._meta;
if(!response.ok||errors.length||!meta?.block?.number||meta.hasIndexingErrors===true){results.push({name:target.name,ok:false,status:response.status,errors,has_indexing_errors:meta?.hasIndexingErrors??null});continue;}
const sourceUrl="https://thegraph.com/explorer/subgraphs/"+target.id,observedAt=new Date().toISOString(),payload=body.data;
const row={provider_id:provider.id,subgraph_name:target.name,subgraph_id:target.id,deployment_id:meta.deployment??null,indexed_block:meta.block.number,has_indexing_errors:false,payload,source_url:sourceUrl,observed_at:observedAt};
const saved=await fetch(supabaseUrl+"/rest/v1/the_graph_subgraph_snapshots?on_conflict=subgraph_id,deployment_id,indexed_block",{method:"POST",headers:{...headers,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify(row)});
if(!saved.ok){results.push({name:target.name,ok:false,error:"snapshot_write_failed",status:saved.status});continue;}
const savedRows=await saved.json().catch(()=>[]);let metricsSaved=0;
if(target.name==="Uniswap v3 Ethereum"){const f=payload?.factories?.[0];if(f?.id&&f.poolCount!=null&&f.txCount!=null&&f.totalVolumeUSD!=null){
const metricRows=[{metric_name:"pool_count",metric_value:String(f.poolCount),metric_unit:"pools"},{metric_name:"transaction_count",metric_value:String(f.txCount),metric_unit:"transactions"},{metric_name:"cumulative_volume_usd",metric_value:String(f.totalVolumeUSD),metric_unit:"USD"}].map(m=>({provider_id:provider.id,subgraph_id:target.id,deployment_id:meta.deployment,protocol_name:target.protocol,network_name:target.network,...m,indexed_block:meta.block.number,observed_at:observedAt,source_url:sourceUrl,metadata:{factory_address:f.id,metric_extraction_version:1}}));
const mr=await fetch(supabaseUrl+"/rest/v1/protocol_metric_snapshots?on_conflict=subgraph_id,deployment_id,indexed_block,metric_name",{method:"POST",headers:{...headers,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify(metricRows)});
if(!mr.ok){results.push({name:target.name,ok:false,error:"metric_write_failed",status:mr.status,snapshot_saved:true});continue;}const md=await mr.json().catch(()=>[]);metricsSaved=Array.isArray(md)?md.length:0;}}
results.push({name:target.name,ok:true,indexed_block:meta.block.number,snapshot_saved:Array.isArray(savedRows)&&savedRows.length>0,metrics_saved:metricsSaved});
}catch(e){results.push({name:target.name,ok:false,error:e instanceof Error?e.name:"request_error"});}}
return Response.json({provider:"The Graph Foundation Gateway",mode:"manual_bounded_ingestion",scheduled:false,results,completed_at:new Date().toISOString()});
});