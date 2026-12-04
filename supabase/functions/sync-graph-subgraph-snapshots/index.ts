import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const providerSlug = "the_graph_gateway";
const targets = [
 {name:"Uniswap v3 Ethereum",protocol:"Uniswap v3",network:"Ethereum",id:"5zvR82QoaXYFyDEKLZ9t6v9adgnptxYpKpSbxtgVENFV",query:"{ _meta { block { number } hasIndexingErrors deployment } factories(first:1) { id poolCount txCount totalVolumeUSD } uniswapDayDatas(first:3, orderBy:date, orderDirection:desc) { date volumeUSD tvlUSD txCount } }"},
 {name:"Lido Arbitrum One",protocol:"Lido",network:"Arbitrum One",id:"Sxx812XgeKyzQPaBpR5YZWmGV5fZuBaPdh7DFhzSwiQ",query:"{ _meta { block { number } hasIndexingErrors deployment } lidoConfigs(first:1) { id insuranceFund oracle treasury } lidoTransfers(first:3, orderBy:block, orderDirection:desc) { id from to value } }"},
 {name:"ENS",protocol:"ENS",network:"Ethereum",id:"5XqPmWe6gjyrJtFn9cLy237i4cWw2j9HcUJEXsP5qGtH",query:"{ _meta { block { number } hasIndexingErrors deployment } domains(first:3, orderBy:createdAt, orderDirection:desc) { id name labelName labelhash } transfers(first:3, orderBy:blockNumber, orderDirection:desc) { id blockNumber transactionID } }"}
];
Deno.serve(async (req:Request)=>{
 if(req.method!=="POST") return Response.json({error:"POST required"},{status:405});
 const auth=req.headers.get("Authorization")??"";
 if(!auth.startsWith("Bearer ")) return Response.json({error:"Unauthorized"},{status:401});
 try {
  const p=auth.slice(7).split("."); if(p.length!==3) throw new Error();
  const b=p[1].replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(p[1].length/4)*4,"=");
  if(JSON.parse(atob(b)).role!=="service_role") return Response.json({error:"Forbidden"},{status:403});
 } catch { return Response.json({error:"Forbidden"},{status:403}); }
 const graphKey=Deno.env.get("GRAPH_API_KEY")?.trim();
 const supabaseUrl=Deno.env.get("SUPABASE_URL");
 const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!graphKey||!supabaseUrl||!serviceKey) return Response.json({error:"Required server secrets unavailable"},{status:500});
 const headers={apikey:serviceKey,Authorization:"Bearer "+serviceKey,"Content-Type":"application/json"};
 const providerRes=await fetch(supabaseUrl+"/rest/v1/data_providers?slug=eq."+providerSlug+"&select=id,is_active",{headers});
 if(!providerRes.ok) return Response.json({error:"Provider lookup failed"},{status:502});
 const providers=await providerRes.json(); const provider=providers[0];
 if(!provider?.id||provider.is_active!==false) return Response.json({error:"Provider must remain inactive until separately approved"},{status:409});
 const results=[];
 for(const target of targets){
  try{
   const response=await fetch("https://gateway.thegraph.com/api/subgraphs/id/"+target.id,{method:"POST",headers:{"Authorization":"Bearer "+graphKey,"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({query:target.query}),signal:AbortSignal.timeout(20000)});
   const body=await response.json().catch(()=>null);
   const errors=Array.isArray(body?.errors)?body.errors.map((e:any)=>String(e?.message??"GraphQL error").slice(0,180)):[];
   const meta=body?.data?._meta;
   if(!response.ok||errors.length||!meta?.block?.number||meta.hasIndexingErrors===true){results.push({name:target.name,ok:false,status:response.status,errors,has_indexing_errors:meta?.hasIndexingErrors??null});continue;}
   const sourceUrl="https://thegraph.com/explorer/subgraphs/"+target.id;
   const observedAt=new Date().toISOString();
   const payload=body.data;
   const row={provider_id:provider.id,subgraph_name:target.name,subgraph_id:target.id,deployment_id:meta.deployment??null,indexed_block:meta.block.number,has_indexing_errors:false,payload,source_url:sourceUrl,observed_at:observedAt};
   const saved=await fetch(supabaseUrl+"/rest/v1/the_graph_subgraph_snapshots?on_conflict=subgraph_id,deployment_id,indexed_block",{method:"POST",headers:{...headers,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify(row)});
   if(!saved.ok){results.push({name:target.name,ok:false,error:"snapshot_write_failed",status:saved.status});continue;}
   const savedRows=await saved.json().catch(()=>[]);
   let metricsSaved=0;
   if(target.name==="Uniswap v3 Ethereum"){
    const factory=payload?.factories?.[0];
    if(factory?.id&&factory.poolCount!=null&&factory.txCount!=null&&factory.totalVolumeUSD!=null){
     const metricRows=[
      {metric_name:"pool_count",metric_value:String(factory.poolCount),metric_unit:"pools"},
      {metric_name:"transaction_count",metric_value:String(factory.txCount),metric_unit:"transactions"},
      {metric_name:"cumulative_volume_usd",metric_value:String(factory.totalVolumeUSD),metric_unit:"USD"}
     ].map(m=>({provider_id:provider.id,subgraph_id:target.id,deployment_id:meta.deployment,protocol_name:target.protocol,network_name:target.network,...m,metric_date:"0001-01-01",indexed_block:meta.block.number,observed_at:observedAt,source_url:sourceUrl,metadata:{factory_address:factory.id,metric_extraction_version:2}}));
     for(const day of (payload?.uniswapDayDatas??[])){
      const metricDate=new Date(Number(day.date)*1000).toISOString().slice(0,10);
      const partial=metricDate===observedAt.slice(0,10);
      for(const m of [
       {metric_name:"daily_volume_usd",metric_value:day.volumeUSD,metric_unit:"USD"},
       {metric_name:"daily_tvl_usd",metric_value:day.tvlUSD,metric_unit:"USD"},
       {metric_name:"cumulative_transaction_count_by_day",metric_value:day.txCount,metric_unit:"transactions"}
      ]){
       if(m.metric_value==null)continue;
       metricRows.push({provider_id:provider.id,subgraph_id:target.id,deployment_id:meta.deployment,protocol_name:target.protocol,network_name:target.network,...m,metric_date:metricDate,indexed_block:meta.block.number,observed_at:observedAt,source_url:sourceUrl,metadata:{factory_address:factory.id,metric_extraction_version:2,period:"UTC day",partial_period:partial}});
      }
     }
     const metricRes=await fetch(supabaseUrl+"/rest/v1/protocol_metric_snapshots?on_conflict=subgraph_id,deployment_id,indexed_block,metric_name,metric_date",{method:"POST",headers:{...headers,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify(metricRows)});
     if(!metricRes.ok){results.push({name:target.name,ok:false,error:"metric_write_failed",status:metricRes.status,detail:(await metricRes.text()).slice(0,1000),snapshot_saved:true});continue;}
     const metricData=await metricRes.json().catch(()=>[]);
     metricsSaved=Array.isArray(metricData)?metricData.length:0;
    }
   }
   let entitiesSaved=0;
   const entityRows:any[]=[];
   if(target.name==="Lido Arbitrum One"){
    for(const entity of (payload?.lidoTransfers??[])){if(entity?.id)entityRows.push({provider_id:provider.id,subgraph_id:target.id,deployment_id:meta.deployment,protocol_name:"Lido",network_name:"Arbitrum One",entity_type:"lido_transfer",entity_id:String(entity.id),entity_payload:entity,indexed_block:meta.block.number,observed_at:observedAt,source_url:sourceUrl,sample_limit:3});}
   }
   if(target.name==="ENS"){
    for(const entity of (payload?.domains??[])){if(entity?.id&&entity.name)entityRows.push({provider_id:provider.id,subgraph_id:target.id,deployment_id:meta.deployment,protocol_name:"ENS",network_name:"Ethereum",entity_type:"ens_domain",entity_id:String(entity.id),entity_payload:entity,indexed_block:meta.block.number,observed_at:observedAt,source_url:sourceUrl,sample_limit:3});}
    for(const entity of (payload?.transfers??[])){if(entity?.id)entityRows.push({provider_id:provider.id,subgraph_id:target.id,deployment_id:meta.deployment,protocol_name:"ENS",network_name:"Ethereum",entity_type:"ens_transfer",entity_id:String(entity.id),entity_payload:entity,indexed_block:meta.block.number,observed_at:observedAt,source_url:sourceUrl,sample_limit:3});}
   }
   if(entityRows.length){
    const entityRes=await fetch(supabaseUrl+"/rest/v1/protocol_entity_samples?on_conflict=subgraph_id,deployment_id,entity_type,entity_id",{method:"POST",headers:{...headers,Prefer:"resolution=ignore-duplicates,return=representation"},body:JSON.stringify(entityRows)});
    if(!entityRes.ok){results.push({name:target.name,ok:false,error:"entity_sample_write_failed",status:entityRes.status,snapshot_saved:true});continue;}
    const entityData=await entityRes.json().catch(()=>[]);entitiesSaved=Array.isArray(entityData)?entityData.length:0;
   }
   results.push({name:target.name,ok:true,indexed_block:meta.block.number,snapshot_saved:Array.isArray(savedRows)&&savedRows.length>0,metrics_saved:metricsSaved,entities_saved:entitiesSaved});
  }catch(e){results.push({name:target.name,ok:false,error:e instanceof Error?e.name:"request_error"});}
 }
 return Response.json({provider:"The Graph Foundation Gateway",mode:"manual_bounded_ingestion",scheduled:false,results,completed_at:new Date().toISOString()});
});