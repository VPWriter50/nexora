import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.replace(/^Bearer\s+/i,"").trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
async function queryTally(apiKey:string,query:string,variables:Record<string,unknown>){
 const r=await fetch("https://api.tally.xyz/query",{method:"POST",headers:{"content-type":"application/json","Api-Key":apiKey},body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw new Error("Tally API HTTP "+r.status);
 const j=await r.json();if(j.errors?.length)throw new Error("Tally GraphQL: "+j.errors.map((e:any)=>e.message).join("; ").slice(0,2000));
 if(!j.data)throw new Error("Tally API response missing data");return j.data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers:corsHeaders});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers:corsHeaders});
 const apiKey=Deno.env.get("TALLY_API_KEY");
 if(!apiKey)return Response.json({success:false,status:"skipped_missing_secret",required_secret:"TALLY_API_KEY",instructions:"Create a Tally API key and add it under Supabase Project Settings > Edge Functions > Secrets. No key was logged or exposed."},{status:202,headers:corsHeaders});
 const url=Deno.env.get("SUPABASE_URL"),serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!serviceKey)return Response.json({error:"Server configuration missing"},{status:500,headers:corsHeaders});
 const db=createClient(url,serviceKey);let runId:string|null=null;
 try{
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","tally_governance").single();
  if(pe||!provider)throw new Error("Tally provider registry entry missing");
  await db.from("data_providers").update({is_active:true,access_type:"api_key_required",notes:"Tally API key configured in Supabase Edge Function secret TALLY_API_KEY; authenticated governance sync enabled."}).eq("id",provider.id);
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"tally_governance_sync",status:"running",started_at:new Date().toISOString(),metadata:{provider:"Tally GraphQL",endpoint:"https://api.tally.xyz/query",chain_scope:["eip155:1"],requests:2}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const chainId="eip155:1",observed=new Date().toISOString();
  const governorQuery='query Governors($chainIds: [ChainID!], $pagination: Pagination) { governors(chainIds:$chainIds,pagination:$pagination) { id name tokens { stats { voters } } proposalStats { total active } } }';
  const proposalQuery='query Proposals($chainId: ChainID!, $pagination: Pagination) { proposals(chainId:$chainId,pagination:$pagination) { id title eta governor { name } voteStats { support weight votes percent } } }';
  const [governorData,proposalData]=await Promise.all([
   queryTally(apiKey,governorQuery,{chainIds:[chainId],pagination:{limit:100,offset:0}}),
   queryTally(apiKey,proposalQuery,{chainId,pagination:{limit:100,offset:0}})
  ]);
  const governors=Array.isArray(governorData.governors)?governorData.governors:[];
  const proposals=Array.isArray(proposalData.proposals)?proposalData.proposals:[];
  const governorRows=governors.filter((g:any)=>g&&typeof g.id==="string").map((g:any)=>({governor_id:g.id,governor_name:typeof g.name==="string"?g.name:null,chain_id:chainId,token_stats:g.tokens?.stats??null,proposal_stats:g.proposalStats??null,raw_payload:g,source_url:"https://api.tally.xyz/query",observed_at:observed}));
  const proposalRows=proposals.filter((x:any)=>x&&typeof x.id==="string").map((x:any)=>({proposal_id:x.id,chain_id:chainId,proposal_title:typeof x.title==="string"?x.title:null,eta:x.eta===null||x.eta===undefined?null:String(x.eta),governor_name:typeof x.governor?.name==="string"?x.governor.name:null,vote_stats:Array.isArray(x.voteStats)?x.voteStats:[],source_url:"https://api.tally.xyz/query",raw_payload:x,observed_at:observed}));
  if(governorRows.length){const {error}=await db.from("tally_governor_snapshots").insert(governorRows);if(error)throw new Error("Governor snapshot insert: "+error.message);}
  if(proposalRows.length){const {error}=await db.from("tally_proposal_snapshots").insert(proposalRows);if(error)throw new Error("Proposal snapshot insert: "+error.message);}
  const completed=new Date().toISOString();
  const {error:ue}=await db.from("ingestion_runs").update({status:"completed",completed_at:completed,records_discovered:governors.length+proposals.length,records_processed:governorRows.length+proposalRows.length,records_failed:0,error_details:null,metadata:{provider:"Tally GraphQL",chain_id:chainId,governors_saved:governorRows.length,proposals_saved:proposalRows.length,requests:2,scope:"first 100 governors and proposals for Ethereum mainnet"}}).eq("id",runId);
  if(ue)throw new Error("Could not complete ingestion log: "+ue.message);
  return Response.json({success:true,status:"completed",chain_id:chainId,governors_saved:governorRows.length,proposals_saved:proposalRows.length,requests:2,ingestion_run_id:runId,synchronized_at:completed},{headers:corsHeaders});
 }catch(e){const msg=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:msg.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:msg,ingestion_run_id:runId},{status:500,headers:corsHeaders})}
});