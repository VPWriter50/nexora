import { createClient } from "npm:@supabase/supabase-js@2";
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.startsWith("Bearer ")?a.slice(7).trim():a.trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return Response.json({error:"Server configuration missing"},{status:500,headers});
 const db=createClient(url,key);let runId:string|null=null;let lockToken:string|null=null;
 try{
  const candidate=crypto.randomUUID();
  const nowIso=new Date().toISOString();
  const {data:lock,error:lockError}=await db.from("evm_chain_registry_worker_lock")
   .update({lock_owner:candidate,locked_until:new Date(Date.now()+15*60*1000).toISOString(),updated_at:nowIso})
   .eq("id",1).or("locked_until.is.null,locked_until.lt."+nowIso).select("id").maybeSingle();
  if(lockError)throw new Error("Worker lock failed: "+lockError.message);
  if(!lock)return Response.json({success:true,skipped:"worker_already_running"},{status:202,headers});
  lockToken=candidate;
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","ethereum_chain_registry").single();
  if(pe||!provider)throw new Error("Provider registry entry missing");
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"evm_chain_registry_sync",status:"running",started_at:new Date().toISOString(),metadata:{catalogue:"MIT-licensed public EVM chain registry",public_display:false}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const listing=await fetch("https://api.github.com/repos/ethereum-lists/chains/git/trees/master?recursive=1",{headers:{accept:"application/vnd.github+json","user-agent":"NEXORA-Chain-Registry/1.0"},signal:AbortSignal.timeout(30000)});
  if(!listing.ok)throw new Error("Registry tree request failed: HTTP "+listing.status);
  const tree=await listing.json();if(!Array.isArray(tree.tree))throw new Error("Unexpected registry tree response");
  if(tree.truncated)throw new Error("Registry tree was truncated; refusing an incomplete catalogue");
  const jsonFiles=tree.tree.filter((f:any)=>f.type==="blob"&&/^_data\/chains\/eip155-\d+\.json$/.test(f.path)).map((f:any)=>({name:f.path.split("/").pop()}));
  const seeds=jsonFiles.map((f:any)=>({chain_file:f.name,chain_id:Number(f.name.match(/^eip155-(\d+)\.json$/)?.[1]),status:"queued"}));
  if(seeds.length){const {error}=await db.from("evm_chain_registry_sync_queue").upsert(seeds,{onConflict:"chain_file",ignoreDuplicates:true});if(error)throw new Error("Queue seed failed: "+error.message)}
  const {data:batch,error:be}=await db.from("evm_chain_registry_sync_queue").select("id,chain_file,chain_id,attempts").in("status",["queued","retry"]).order("chain_id",{ascending:true}).limit(200);
  if(be)throw new Error("Queue read failed: "+be.message);
  let processed=0,failed=0;const failures:string[]=[];
  for(const task of batch??[]){
   try{
    const response=await fetch("https://raw.githubusercontent.com/ethereum-lists/chains/master/_data/chains/"+task.chain_file,{signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error("HTTP "+response.status);
    const x=await response.json();const cid=Number(x.chainId);
    if(!Number.isSafeInteger(cid)||cid!==Number(task.chain_id)||typeof x.name!=="string")throw new Error("Invalid chain record: cid="+cid+", queued="+task.chain_id+", nameType="+typeof x.name+", file="+task.chain_file);
    const row={provider_id:provider.id,chain_id:cid,chain_name:x.name,short_name:x.shortName??null,chain_symbol:x.chain??null,native_currency_name:x.nativeCurrency?.name??null,native_currency_decimals:Number.isInteger(x.nativeCurrency?.decimals)?x.nativeCurrency.decimals:null,info_url:x.infoURL??null,website_url:x.infoURL??null,explorers:Array.isArray(x.explorers)?x.explorers:[],faucets:Array.isArray(x.faucets)?x.faucets:[],features:Array.isArray(x.features)?x.features:[],parent_chain:x.parent??null,chain_status:x.status??"active",red_flags:Array.isArray(x.redFlags)?x.redFlags:[],raw_payload:x,observed_at:new Date().toISOString()};
    const {error:ue}=await db.from("evm_chain_registry_snapshots").insert(row);if(ue)throw new Error("Snapshot insert failed: "+ue.message);
    await db.from("evm_chain_registry_sync_queue").update({status:"completed",attempts:task.attempts+1,last_error:null,last_synced_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",task.id);
    processed++;
   }catch(e){const msg=e instanceof Error?e.message:"Unknown error";failures.push(task.chain_file+": "+msg);failed++;await db.from("evm_chain_registry_sync_queue").update({status:task.attempts>=2?"skipped":"retry",attempts:task.attempts+1,last_error:msg.slice(0,1000),updated_at:new Date().toISOString()}).eq("id",task.id)}
  }
  const done=new Date().toISOString();const status=failed?"completed_with_warnings":"completed";
  await db.from("ingestion_runs").update({status,completed_at:done,records_discovered:jsonFiles.length,records_processed:processed,records_failed:failed,error_details:failures.length?failures.join("; ").slice(0,4000):null,metadata:{catalogue_files:jsonFiles.length,queued:seeds.length,processed,failed,remaining_estimate:Math.max(0,jsonFiles.length-processed),failures}}).eq("id",runId);
  return Response.json({success:failed===0,status,catalogue_files:jsonFiles.length,processed,failed,failures,ingestion_run_id:runId},{headers});
 }catch(e){const msg=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:msg.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:msg,ingestion_run_id:runId},{status:500,headers})}finally{if(lockToken)await db.from("evm_chain_registry_worker_lock").update({lock_owner:null,locked_until:null,updated_at:new Date().toISOString()}).eq("id",1).eq("lock_owner",lockToken)}
});