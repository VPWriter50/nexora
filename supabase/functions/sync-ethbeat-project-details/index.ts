import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.replace(/^Bearer\s+/i,"").trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
function num(v:unknown):number|null{if(v===null||v===undefined||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null}
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers:corsHeaders});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers:corsHeaders});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return Response.json({error:"Server configuration missing"},{status:500,headers:corsHeaders});
 const db=createClient(url,key);let runId:string|null=null;
 try{
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","l2beat").single();
  if(pe||!provider)throw new Error("ETHBEAT provider registry entry missing");
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"ethbeat_project_details_sync",status:"running",started_at:new Date().toISOString(),metadata:{provider:"ETHBEAT",batch_limit:40,rate_control:"one request per second",endpoints:["/v1/project/{projectId}/contracts","/v1/project/{projectId}/tokens"]}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const staleCutoff=new Date(Date.now()-60*60*1000).toISOString();
  const recoveryTime=new Date().toISOString();
  await db.from("ethbeat_project_detail_sync_queue").update({status:"retry",next_attempt_at:recoveryTime,last_error:"Recovered stale running task after an interrupted prior sync.",updated_at:recoveryTime}).eq("status","running").lt("last_attempt_at",staleCutoff);
  const {data:tasks,error:qe}=await db.from("ethbeat_project_detail_sync_queue").select("id,project_id,project_slug,project_name,detail_type,attempt_count").in("status",["queued","retry"]).lte("next_attempt_at",new Date().toISOString()).order("attempt_count",{ascending:true}).order("created_at",{ascending:true}).limit(40);
  if(qe)throw new Error("Queue read failed: "+qe.message);
  let discovered=0,processed=0,failed=0,notAvailable=0,rateLimited=false;const outcomes:any[]=[];
  for(let i=0;i<(tasks??[]).length;i++){
   const task=tasks![i];const attempted=new Date().toISOString();
   await db.from("ethbeat_project_detail_sync_queue").update({status:"running",attempt_count:task.attempt_count+1,last_attempt_at:attempted,updated_at:attempted}).eq("id",task.id);
   const suffix=task.detail_type==="contracts"?"contracts":"tokens";
   const source="https://api.ethbeat.org/v1/project/"+encodeURIComponent(task.project_id)+"/"+suffix;
   try{
    const response=await fetch(source,{headers:{accept:"application/json"},signal:AbortSignal.timeout(20000)});
    if(response.status===404){
     notAvailable++;await db.from("ethbeat_project_detail_sync_queue").update({status:"not_available",completed_at:new Date().toISOString(),records_discovered:0,records_processed:0,last_error:"ETHBEAT returned 404: no detail record available for this project endpoint.",updated_at:new Date().toISOString()}).eq("id",task.id);
     outcomes.push({project_id:task.project_id,detail_type:task.detail_type,status:"not_available"});
    }else if(response.status===429){
     failed++;rateLimited=true;const msg="ETHBEAT API rate limit (429); deferred for one hour before retry.";
     await db.from("ethbeat_project_detail_sync_queue").update({status:"retry",next_attempt_at:new Date(Date.now()+60*60*1000).toISOString(),last_error:msg,updated_at:new Date().toISOString()}).eq("id",task.id);
     outcomes.push({project_id:task.project_id,detail_type:task.detail_type,status:"rate_limited"});
     break;
    }else if(!response.ok){throw new Error("HTTP "+response.status)}
    else{
     const payload=await response.json();if(!Array.isArray(payload))throw new Error("Expected JSON array response");
     discovered+=payload.length;const observed=new Date().toISOString();let saved=0;
     if(task.detail_type==="contracts"){
      const rows=payload.filter((x:any)=>x&&typeof x.contractAddress==="string"&&x.contractAddress.length>0).map((x:any)=>({project_id:task.project_id,project_slug:task.project_slug,project_name:task.project_name,contract_name:typeof x.name==="string"?x.name:null,contract_address:x.contractAddress,chain:typeof x.chain==="string"?x.chain:null,source_url:source,raw_payload:x,observed_at:observed}));
      if(rows.length){const {error}=await db.from("ethbeat_project_contract_snapshots").insert(rows);if(error)throw new Error("Contract insert: "+error.message);saved=rows.length;}
     }else{
      const rows=payload.filter((x:any)=>x&&typeof x.tokenId==="string").map((x:any)=>({project_id:task.project_id,project_slug:task.project_slug,project_name:task.project_name,provider_token_id:x.tokenId,token_name:typeof x.name==="string"?x.name:null,token_symbol:typeof x.symbol==="string"?x.symbol:null,source_type:typeof x.source==="string"?x.source:null,category:typeof x.category==="string"?x.category:null,price_usd:num(x.priceUsd),value_usd:num(x.valueUsd),amount:num(x.amount),addresses:Array.isArray(x.addresses)?x.addresses:[],is_gas_token:typeof x.isGasToken==="boolean"?x.isGasToken:null,is_associated:typeof x.isAssociated==="boolean"?x.isAssociated:null,bridged_using:x.bridgedUsing??null,source_timestamp:Number.isFinite(Number(x.timestamp))?Number(x.timestamp):null,source_url:source,raw_payload:x,observed_at:observed}));
      if(rows.length){const {error}=await db.from("ethbeat_project_token_snapshots").insert(rows);if(error)throw new Error("Token insert: "+error.message);saved=rows.length;}
     }
     processed+=saved;
     await db.from("ethbeat_project_detail_sync_queue").update({status:"completed",completed_at:new Date().toISOString(),records_discovered:payload.length,records_processed:saved,last_error:null,updated_at:new Date().toISOString()}).eq("id",task.id);
     outcomes.push({project_id:task.project_id,detail_type:task.detail_type,discovered:payload.length,saved,status:"completed"});
    }
   }catch(e){
    failed++;const msg=e instanceof Error?e.message:"Unknown error";
    await db.from("ethbeat_project_detail_sync_queue").update({status:"retry",next_attempt_at:new Date(Date.now()+6*3600*1000).toISOString(),last_error:msg.slice(0,1000),updated_at:new Date().toISOString()}).eq("id",task.id);
    outcomes.push({project_id:task.project_id,detail_type:task.detail_type,status:"retry",error:msg});
   }
   if(i<tasks!.length-1)await wait(1000);
  }
  const completed=new Date().toISOString();const finalStatus=failed>0?"completed_with_warnings":"completed";
  const {error:ue}=await db.from("ingestion_runs").update({status:finalStatus,completed_at:completed,records_discovered:discovered,records_processed:processed,records_failed:failed,error_details:failed?outcomes.filter(x=>x.error||x.status==="rate_limited").map(x=>x.error??x.status).join("; ").slice(0,4000):null,metadata:{batch_size:tasks?.length??0,completed_tasks:outcomes.filter(x=>x.status==="completed").length,not_available_tasks:notAvailable,rate_limited:rateLimited,outcomes}}).eq("id",runId);
  if(ue)throw new Error("Could not complete ingestion log: "+ue.message);
  return Response.json({success:failed===0,status:finalStatus,batch_tasks:tasks?.length??0,records_discovered:discovered,records_saved:processed,not_available_tasks:notAvailable,failed_tasks:failed,rate_limited:rateLimited,remaining_queue_hint:"See v_ethbeat_project_detail_queue_summary",ingestion_run_id:runId,synchronized_at:completed},{headers:corsHeaders});
 }catch(e){const msg=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:msg.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:msg,ingestion_run_id:runId},{status:500,headers:corsHeaders})}
});