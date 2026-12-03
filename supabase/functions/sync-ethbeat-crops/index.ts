import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.replace(/^Bearer\s+/i,"").trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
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
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"ethbeat_crops_sync",status:"running",started_at:new Date().toISOString(),metadata:{provider:"ETHBEAT CROPS",endpoint:"https://crops.ethbeat.org/v1/crops.json",rate_limit:"static CDN file; no API rate limit",meaning:"four review dimensions, not an audit or certification"}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const source="https://crops.ethbeat.org/v1/crops.json";
  const response=await fetch(source,{headers:{accept:"application/json"},signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw new Error("CROPS catalogue HTTP "+response.status);
  const payload=await response.json();
  if(!payload||!Array.isArray(payload.projects))throw new Error("Unexpected CROPS catalogue: projects array missing");
  const observed=new Date().toISOString(),attestations=payload.attestations??{},generated=Number(payload.generatedAt);
  const rows=payload.projects.filter((x:any)=>x&&typeof(x.id??x.slug)==="string").map((x:any)=>({
   project_id:String(x.id??x.slug),project_slug:typeof x.slug==="string"?x.slug:null,
   project_name:typeof x.name==="string"?x.name:null,
   in_garden:typeof x.inGarden==="boolean"?x.inGarden:null,
   crops:x.crops&&typeof x.crops==="object"?x.crops:{},
   attestation:x.attestation&&typeof x.attestation==="object"?x.attestation:{},
   attestation_metadata:attestations,
   source_generated_at:Number.isFinite(generated)?Math.trunc(generated):null,
   source_commit:typeof payload.commit==="string"?payload.commit:null,
   source_url:source,raw_payload:x,observed_at:observed
  }));
  if(!rows.length)throw new Error("CROPS catalogue contained no valid project records");
  const {error:ie}=await db.from("ethbeat_crops_project_snapshots").insert(rows);
  if(ie)throw new Error("CROPS snapshot insert failed: "+ie.message);
  const completed=new Date().toISOString();
  const {error:ue}=await db.from("ingestion_runs").update({status:"completed",completed_at:completed,records_discovered:payload.projects.length,records_processed:rows.length,records_failed:payload.projects.length-rows.length,error_details:null,metadata:{provider:"ETHBEAT CROPS",endpoint:source,projects_saved:rows.length,source_generated_at:generated,source_commit:payload.commit??null,attestation_revision:attestations.current?.revision??null,attestation_uid:attestations.current?.uid??null,notice:"Attestation identifies the reviewed set, not the mutable ratings. CROPS is not a certification or audit."}}).eq("id",runId);
  if(ue)throw new Error("Could not complete ingestion log: "+ue.message);
  return Response.json({success:true,status:"completed",projects_discovered:payload.projects.length,projects_saved:rows.length,attestation_revision:attestations.current?.revision??null,attestation_uid:attestations.current?.uid??null,source_generated_at:generated??null,synchronized_at:completed},{headers:corsHeaders});
 }catch(e){const message=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:message.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:message,ingestion_run_id:runId},{status:500,headers:corsHeaders})}
});