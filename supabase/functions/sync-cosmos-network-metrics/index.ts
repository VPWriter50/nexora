import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.startsWith("Bearer ")?a.slice(7).trim():a.trim();const parts=t.split(".");if(parts.length!==3)return false;try{const b=parts[1].replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(parts[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
function safeInt(v:unknown):number|null{const n=Number(v);return Number.isSafeInteger(n)&&n>=0?n:null}
async function getJson(url:string){const r=await fetch(url,{headers:{accept:"application/json"},signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error("RPC returned HTTP "+r.status);return await r.json()}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return Response.json({error:"Server configuration missing"},{status:500,headers});
 const db=createClient(url,key);let runId:string|null=null;
 try{
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","cosmos_directory_rpc").single();
  if(pe||!provider)throw new Error("Cosmos RPC provider registry entry missing");
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"cosmos_network_metrics_sync",status:"running",started_at:new Date().toISOString(),metadata:{network:"Cosmos Hub mainnet",chain_id:"cosmoshub-4",scope:"internal hourly telemetry",public_display:false}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const base="https://rpc.cosmos.directory/cosmoshub";
  const [statusResult,netResult]=await Promise.allSettled([getJson(base+"/status"),getJson(base+"/net_info")]);
  if(statusResult.status!=="fulfilled")throw new Error("Cosmos status endpoint failed: "+String(statusResult.reason));
  const status=statusResult.value?.result;
  if(!status?.sync_info||!status?.node_info)throw new Error("Cosmos status response missing required node/sync fields");
  const chainId=String(status.node_info.network??"");
  if(chainId!=="cosmoshub-4")throw new Error("Unexpected Cosmos chain ID returned by endpoint");
  const sync=status.sync_info;
  const latestBlockTime=sync.latest_block_time?new Date(sync.latest_block_time):null;
  const validBlockTime=latestBlockTime&&!Number.isNaN(latestBlockTime.getTime())?latestBlockTime.toISOString():null;
  const catchingUp=typeof sync.catching_up==="boolean"?sync.catching_up:null;
  const peerCount=netResult.status==="fulfilled"?safeInt(netResult.value?.result?.n_peers):null;
  const nodeHealth=catchingUp===false?"synced":catchingUp===true?"syncing":"unknown";
  const observedAt=new Date().toISOString();
  const row={provider_id:provider.id,chain_id:chainId,network_name:"Cosmos Hub",node_moniker:status.node_info.moniker??null,node_version:status.node_info.version??null,latest_block_height:safeInt(sync.latest_block_height),latest_block_time:validBlockTime,catching_up:catchingUp,peer_count:peerCount,node_health:nodeHealth,observed_at:observedAt};
  const {error:ie}=await db.from("cosmos_network_metric_snapshots").insert(row);
  if(ie)throw new Error("Cosmos telemetry insert failed: "+ie.message);
  const warning=netResult.status==="rejected";
  const completedAt=new Date().toISOString();
  const {error:ue}=await db.from("ingestion_runs").update({status:warning?"completed_with_warnings":"completed",completed_at:completedAt,records_discovered:1,records_processed:1,records_failed:0,error_details:warning?String(netResult.reason).slice(0,1000):null,metadata:{network:"Cosmos Hub mainnet",chain_id:chainId,node_version:row.node_version,block_height:row.latest_block_height,catching_up:row.catching_up,peer_count:row.peer_count,public_display:false}}).eq("id",runId);
  if(ue)throw new Error("Ingestion completion failed: "+ue.message);
  return Response.json({success:true,status:warning?"completed_with_warnings":"completed",network:row.network_name,block_height:row.latest_block_height,catching_up:row.catching_up,peer_count:row.peer_count,ingestion_run_id:runId,synchronized_at:completedAt},{headers});
 }catch(e){const message=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_discovered:1,records_processed:0,records_failed:1,error_details:message.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:message,ingestion_run_id:runId},{status:500,headers})}
});