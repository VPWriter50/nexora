import { createClient } from "npm:@supabase/supabase-js@2";
const headers={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.replace(/^Bearer\\s+/i,"").trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function finite(v:unknown):number|null{const n=Number(v);return Number.isFinite(n)?n:null}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return Response.json({error:"Server configuration missing"},{status:500,headers});
 const db=createClient(url,key);let runId:string|null=null;
 try{
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","mempool_space").single();
  if(pe||!provider)throw new Error("Bitcoin telemetry provider registry entry missing");
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"bitcoin_network_metrics_sync",status:"running",started_at:new Date().toISOString(),metadata:{provider:"Mempool.space",endpoints:5,frequency:"every 30 minutes",access:"public no-key; conservative polling"}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const endpoints=[
   ["mempool","https://mempool.space/api/mempool"],
   ["fees","https://mempool.space/api/v1/fees/recommended"],
   ["tip","https://mempool.space/api/blocks/tip/height"],
   ["difficulty","https://mempool.space/api/v1/difficulty-adjustment"],
   ["hashrate","https://mempool.space/api/v1/mining/hashrate/1w"]
  ] as const;
  const payloads:Record<string,any>={};const failures:string[]=[];
  for(let i=0;i<endpoints.length;i++){
   const [name,endpoint]=endpoints[i];
   try{
    const response=await fetch(endpoint,{headers:{accept:"application/json"},signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error("HTTP "+response.status);
    const raw=await response.text();let data:any;
    if(name==="tip"){const n=Number(raw.trim());if(!Number.isFinite(n))throw new Error("Invalid block height");data=n;}
    else{data=JSON.parse(raw);if(!data||typeof data!=="object")throw new Error("Invalid JSON response");}
    payloads[name]=data;
   }catch(e){failures.push(name+": "+(e instanceof Error?e.message:"unknown error"));}
   if(i<endpoints.length-1)await wait(1000);
  }
  const observed=new Date().toISOString();const rows:any[]=[];
  const add=(metric_key:string,value:unknown,unit:string,payload:any,source:string)=>{
   const n=finite(value);if(n===null)return;
   rows.push({provider_id:provider.id,metric_key,metric_value:n,metric_unit:unit,raw_payload:payload,source_url:source,observed_at:observed});
  };
  if(payloads.mempool){const x=payloads.mempool,s="https://mempool.space/api/mempool";add("mempool_transaction_count",x.count,"transactions",x,s);add("mempool_virtual_size",x.vsize,"vbytes",x,s);add("mempool_total_fee",x.total_fee,"sats",x,s);}
  if(payloads.fees){const x=payloads.fees,s="https://mempool.space/api/v1/fees/recommended";add("fee_fastest",x.fastestFee,"sat/vB",x,s);add("fee_half_hour",x.halfHourFee,"sat/vB",x,s);add("fee_one_hour",x.hourFee,"sat/vB",x,s);add("fee_economy",x.economyFee,"sat/vB",x,s);add("fee_minimum",x.minimumFee,"sat/vB",x,s);}
  if(payloads.tip!==undefined)add("bitcoin_block_tip_height",payloads.tip,"blocks",payloads.tip,"https://mempool.space/api/blocks/tip/height");
  if(payloads.difficulty){const x=payloads.difficulty,s="https://mempool.space/api/v1/difficulty-adjustment";add("difficulty_adjustment_progress",x.progress,"ratio",x,s);add("difficulty_change_percent",x.difficultyChange,"percent",x,s);add("difficulty_blocks_remaining",x.remainingBlocks,"blocks",x,s);if(finite(x.remainingTime)!==null)add("difficulty_seconds_remaining",Number(x.remainingTime)/1000,"seconds",x,s);if(finite(x.estimatedRetargetDate)!==null)add("difficulty_estimated_retarget_unix_ms",x.estimatedRetargetDate,"milliseconds",x,s);}
  if(payloads.hashrate){const x=payloads.hashrate,s="https://mempool.space/api/v1/mining/hashrate/1w";add("bitcoin_network_hashrate",x.currentHashrate,"hashes/second",x,s);add("bitcoin_network_difficulty",x.currentDifficulty,"difficulty",x,s);}
  if(rows.length){const {error}=await db.from("bitcoin_network_metric_snapshots").insert(rows);if(error)throw new Error("Snapshot insert failed: "+error.message);}
  const completed=new Date().toISOString();const status=failures.length?"completed_with_warnings":"completed";
  const {error:ue}=await db.from("ingestion_runs").update({status,completed_at:completed,records_discovered:rows.length,records_processed:rows.length,records_failed:failures.length,error_details:failures.length?failures.join("; ").slice(0,4000):null,metadata:{endpoints_requested:endpoints.length,endpoints_succeeded:Object.keys(payloads).length,metrics_saved:rows.length,failures}}).eq("id",runId);
  if(ue)throw new Error("Could not complete ingestion log: "+ue.message);
  return Response.json({success:failures.length===0,status,endpoints_succeeded:Object.keys(payloads).length,metrics_saved:rows.length,failures,ingestion_run_id:runId,synchronized_at:completed},{headers});
 }catch(e){const msg=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:msg.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:msg,ingestion_run_id:runId},{status:500,headers});}
});