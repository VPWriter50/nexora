import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.replace(/^Bearer\s+/i,"").trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
function dateFromEpoch(v:unknown):string|null{const n=Number(v);return Number.isFinite(n)&&n>0?new Date(n*1000).toISOString():null}
function numeric(v:unknown):number|null{if(v===null||v===undefined||v==="")return null;const n=Number(v);return Number.isFinite(n)?n:null}
async function graph(query:string){
 const r=await fetch("https://hub.snapshot.org/graphql",{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({query}),signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw new Error("Snapshot GraphQL HTTP "+r.status);
 const j=await r.json();if(j.errors?.length)throw new Error("Snapshot GraphQL: "+j.errors.map((e:any)=>e.message).join("; ").slice(0,2000));
 if(!j.data)throw new Error("Snapshot GraphQL response missing data");return j.data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers:corsHeaders});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers:corsHeaders});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return Response.json({error:"Server configuration missing"},{status:500,headers:corsHeaders});
 const db=createClient(url,key);let runId:string|null=null;
 try{
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","snapshot_governance").single();
  if(pe||!provider)throw new Error("Snapshot provider registry entry missing");
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"snapshot_governance_sync",status:"running",started_at:new Date().toISOString(),metadata:{provider:"Snapshot Hub GraphQL",endpoint:"https://hub.snapshot.org/graphql",request_budget:20,spaces_limit:19,proposals_limit_per_space:10,curated_space_ids:["aavedao.eth","arbitrumfoundation.eth","moonwell-governance.eth","cakevote.eth","venus-xvs.eth","opcollective.eth","morpho.eth","sparkfi.eth","cow.eth","ethenagovernance.eth","etherfi-dao.eth","uniswapgovernance.eth","acrossprotocol.eth","comp-vote.eth","gmx.eth","balancer.eth","stgdao.eth","lido-snapshot.eth","curve.eth"],scope:"off-chain governance metadata and proposal results"}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const curatedSpaceIds=["aavedao.eth","arbitrumfoundation.eth","moonwell-governance.eth","cakevote.eth","venus-xvs.eth","opcollective.eth","morpho.eth","sparkfi.eth","cow.eth","ethenagovernance.eth","etherfi-dao.eth","uniswapgovernance.eth","acrossprotocol.eth","comp-vote.eth","gmx.eth","balancer.eth","stgdao.eth","lido-snapshot.eth","curve.eth"];
  const spacesQuery='query { spaces(first:100, where:{id_in:["aavedao.eth","arbitrumfoundation.eth","moonwell-governance.eth","cakevote.eth","venus-xvs.eth","opcollective.eth","morpho.eth","sparkfi.eth","cow.eth","ethenagovernance.eth","etherfi-dao.eth","uniswapgovernance.eth","acrossprotocol.eth","comp-vote.eth","gmx.eth","balancer.eth","stgdao.eth","lido-snapshot.eth","curve.eth"]}) { id name about network symbol } }';
  const spacesData=await graph(spacesQuery);
  const spaces=Array.isArray(spacesData.spaces)?spacesData.spaces.filter((s:any)=>s&&typeof s.id==="string"):[];
  if(!spaces.length)throw new Error("Snapshot returned no valid governance spaces");
  const observed=new Date().toISOString();
  const spaceRows=spaces.map((s:any)=>({space_id:s.id,space_name:typeof s.name==="string"?s.name:null,about:typeof s.about==="string"?s.about:null,network:typeof s.network==="string"?s.network:null,symbol:typeof s.symbol==="string"?s.symbol:null,raw_payload:s,source_url:"https://hub.snapshot.org/graphql",observed_at:observed}));
  const {error:se}=await db.from("snapshot_governance_space_snapshots").insert(spaceRows);if(se)throw new Error("Space snapshot insert: "+se.message);
  const proposals:any[]=[];
  for(let i=0;i<spaces.length;i++){
   const spaceId=spaces[i].id;
   const proposalQuery='query { proposals(first:10, skip:0, where:{space:'+JSON.stringify(spaceId)+'}, orderBy:"created", orderDirection:desc) { id title body choices start end snapshot state scores scores_by_strategy scores_total scores_updated author created network votes strategies { name network params } space { id name } } }';
   const proposalData=await graph(proposalQuery);
   if(Array.isArray(proposalData.proposals))proposals.push(...proposalData.proposals.filter((x:any)=>x&&typeof x.id==="string"&&x.space&&typeof x.space.id==="string"));
   if(i<spaces.length-1)await new Promise(r=>setTimeout(r,1000));
  }
  const proposalRows=proposals.map((x:any)=>({proposal_id:x.id,space_id:x.space.id,space_name:typeof x.space.name==="string"?x.space.name:null,title:typeof x.title==="string"?x.title:null,body:typeof x.body==="string"?x.body:null,choices:Array.isArray(x.choices)?x.choices:[],start_at:dateFromEpoch(x.start),end_at:dateFromEpoch(x.end),snapshot_block:x.snapshot===null||x.snapshot===undefined?null:String(x.snapshot),proposal_state:typeof x.state==="string"?x.state:null,author:typeof x.author==="string"?x.author:null,source_created_at:dateFromEpoch(x.created),scores:Array.isArray(x.scores)?x.scores:null,scores_by_strategy:Array.isArray(x.scores_by_strategy)?x.scores_by_strategy:null,scores_total:numeric(x.scores_total),scores_updated_at:dateFromEpoch(x.scores_updated),vote_count:numeric(x.votes),network:typeof x.network==="string"?x.network:null,strategies:Array.isArray(x.strategies)?x.strategies:[],raw_payload:x,source_url:"https://hub.snapshot.org/graphql",observed_at:observed}));
  if(proposalRows.length){const {error:pe2}=await db.from("snapshot_governance_proposal_snapshots").insert(proposalRows);if(pe2)throw new Error("Proposal snapshot insert: "+pe2.message);}
  const completed=new Date().toISOString();
  const {error:ue}=await db.from("ingestion_runs").update({status:"completed",completed_at:completed,records_discovered:spaces.length+proposals.length,records_processed:spaceRows.length+proposalRows.length,records_failed:0,error_details:null,metadata:{provider:"Snapshot Hub GraphQL",spaces_discovered:spaces.length,spaces_saved:spaceRows.length,proposals_discovered:proposals.length,proposals_saved:proposalRows.length,proposal_query_scope:"latest 10 proposals per curated major DAO governance space",vote_level_details:"not ingested in this first phase",requests:1+spaces.length,proposals_per_space:10}}).eq("id",runId);
  if(ue)throw new Error("Could not complete ingestion log: "+ue.message);
  return Response.json({success:true,status:"completed",spaces_saved:spaceRows.length,proposals_saved:proposalRows.length,requests:1+spaces.length,ingestion_run_id:runId,synchronized_at:completed},{headers:corsHeaders});
 }catch(e){const msg=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:msg.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:msg,ingestion_run_id:runId},{status:500,headers:corsHeaders})}
});