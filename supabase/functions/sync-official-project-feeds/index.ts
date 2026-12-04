import { createClient } from "npm:@supabase/supabase-js@2";
const headers={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
function trusted(req:Request){const a=req.headers.get("Authorization")??"";const t=a.startsWith("Bearer ")?a.slice(7).trim():a.trim();const p=t.split(".");if(p.length!==3)return false;try{const b=p[1].replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(p[1].length/4)*4,"=");return JSON.parse(atob(b)).role==="service_role"}catch{return false}}
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
function decodeXml(s:string){return s.split("<![CDATA[").join("").split("]]>").join("").split("&amp;").join("&").split("&lt;").join("<").split("&gt;").join(">").split("&quot;").join('"').split("&apos;").join("'")}
function getTag(block:string,tag:string){const lower=block.toLowerCase(),needle="<"+tag.toLowerCase();const start=lower.indexOf(needle);if(start<0)return "";const openEnd=block.indexOf(">",start);if(openEnd<0)return "";const close="</"+tag.toLowerCase()+">";const end=lower.indexOf(close,openEnd+1);if(end<0)return "";return block.slice(openEnd+1,end)}
function plain(s:string){let out="",inside=false;for(const ch of decodeXml(s)){if(ch==="<"){inside=true;out+=" ";}else if(ch===">"){inside=false;}else if(!inside)out+=ch;}return out.split("\n").join(" ").split("\r").join(" ").split("\t").join(" ").trim().slice(0,1200)}
function value(block:string,tag:string){return plain(getTag(block,tag))}
function attr(s:string,name:string){const lower=s.toLowerCase(),needle=name.toLowerCase()+"=";const i=lower.indexOf(needle);if(i<0)return "";let v=s.slice(i+needle.length).trimStart();const q=v[0];if(q!=="'"&&q!=='"')return "";v=v.slice(1);const end=v.indexOf(q);return end<0?"":v.slice(0,end)}
function dateOrNull(s:string){if(!s)return null;const d=new Date(s);return Number.isNaN(d.getTime())?null:d.toISOString()}
function blocks(xml:string,tag:string){const out:string[]=[];const lower=xml.toLowerCase(),open="<"+tag.toLowerCase(),close="</"+tag.toLowerCase()+">";let cursor=0;while(out.length<40){const start=lower.indexOf(open,cursor);if(start<0)break;const end=lower.indexOf(close,start);if(end<0)break;out.push(xml.slice(start,end+close.length));cursor=end+close.length;}return out}
function parseFeed(xml:string,format:string,category:string){
 const entries=blocks(xml,format==="atom"?"entry":"item");
 return entries.map(block=>{
  const title=value(block,"title")||"Untitled update";
  let link="";
  if(format==="atom"){const low=block.toLowerCase(),i=low.indexOf("<link");if(i>=0){const end=block.indexOf(">",i);if(end>i)link=attr(block.slice(i,end+1),"href");}}
  else link=value(block,"link");
  const external=value(block,format==="atom"?"id":"guid")||link||title;
  const published=dateOrNull(value(block,"published")||value(block,"pubDate")||value(block,"updated"));
  const updated=dateOrNull(value(block,"updated"));
  const summary=plain(getTag(block,"summary")||getTag(block,"description")||getTag(block,"content:encoded")||getTag(block,"content"));
  if(!link.startsWith("https://"))return null;
  return {external_id:external.slice(0,1000),title:title.slice(0,1000),item_url:link.slice(0,2000),published_at:published,source_updated_at:updated,summary,content_category:category,raw_metadata:{feed_format:format}};
 }).filter(Boolean);
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers});
 if(req.method!=="POST")return Response.json({error:"POST required"},{status:405,headers});
 if(!trusted(req))return Response.json({error:"Forbidden"},{status:403,headers});
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return Response.json({error:"Server configuration missing"},{status:500,headers});
 const db=createClient(url,key);let runId:string|null=null;
 try{
  const {data:provider,error:pe}=await db.from("data_providers").select("id").eq("slug","official_project_feeds").single();
  if(pe||!provider)throw new Error("Official feed provider registry entry missing");
  const {data:run,error:re}=await db.from("ingestion_runs").insert({provider_id:provider.id,run_type:"official_project_feeds_sync",status:"running",started_at:new Date().toISOString(),metadata:{feeds:"curated official RSS/Atom",automatic_project_matching:false,public_display:false}}).select("id").single();
  if(re||!run)throw new Error("Could not create ingestion run: "+re?.message);runId=run.id;
  const {data:feeds,error:fe}=await db.from("official_project_feed_registry").select("id,feed_name,publisher,feed_url,feed_format,content_category").eq("is_active",true).order("feed_name");
  if(fe)throw new Error("Could not load feed registry: "+fe.message);
  let discovered=0,processed=0;const failures:string[]=[];const perFeed:any[]=[];
  for(let i=0;i<(feeds??[]).length;i++){
   const feed=feeds![i];
   try{
    const response=await fetch(feed.feed_url,{headers:{accept:"application/atom+xml, application/rss+xml, application/xml, text/xml;q=0.9"},signal:AbortSignal.timeout(20000)});
    if(!response.ok)throw new Error("HTTP "+response.status);
    const xml=await response.text();if(xml.length>5000000)throw new Error("Feed exceeds 5 MB safety limit");
    const rows=parseFeed(xml,feed.feed_format,feed.content_category);
    discovered+=rows.length;
    for(let j=0;j<rows.length;j+=100){
     const batch=rows.slice(j,j+100).map((x:any)=>({...x,feed_id:feed.id,retrieved_at:new Date().toISOString()}));
     const {error}=await db.from("official_project_feed_items").upsert(batch,{onConflict:"feed_id,external_id",ignoreDuplicates:false});
     if(error)throw new Error("Feed item upsert failed: "+error.message);
     processed+=batch.length;
    }
    await db.from("official_project_feed_registry").update({last_fetched_at:new Date().toISOString(),last_http_status:response.status,last_error:null,updated_at:new Date().toISOString()}).eq("id",feed.id);
    perFeed.push({feed:feed.feed_name,items:rows.length,status:"ok"});
   }catch(e){
    const message=e instanceof Error?e.message:"Unknown error";failures.push(feed.feed_name+": "+message);
    await db.from("official_project_feed_registry").update({last_fetched_at:new Date().toISOString(),last_http_status:null,last_error:message.slice(0,1000),updated_at:new Date().toISOString()}).eq("id",feed.id);
    perFeed.push({feed:feed.feed_name,status:"warning",error:message});
   }
   if(i<(feeds??[]).length-1)await wait(1000);
  }
  const completed=new Date().toISOString();const status=failures.length?"completed_with_warnings":"completed";
  const {error:ue}=await db.from("ingestion_runs").update({status,completed_at:completed,records_discovered:discovered,records_processed:processed,records_failed:failures.length,error_details:failures.length?failures.join("; ").slice(0,4000):null,metadata:{feeds_requested:(feeds??[]).length,feeds_succeeded:perFeed.filter(x=>x.status==="ok").length,items_discovered:discovered,items_upserted:processed,failures,automatic_project_matching:false,public_display:false}}).eq("id",runId);
  if(ue)throw new Error("Could not complete ingestion log: "+ue.message);
  return Response.json({success:failures.length===0,status,feeds:perFeed,items_discovered:discovered,items_upserted:processed,failures,ingestion_run_id:runId,synchronized_at:completed},{headers});
 }catch(e){const msg=e instanceof Error?e.message:"Unknown error";if(runId)await db.from("ingestion_runs").update({status:"failed",completed_at:new Date().toISOString(),records_failed:1,error_details:msg.slice(0,4000)}).eq("id",runId);return Response.json({success:false,error:msg,ingestion_run_id:runId},{status:500,headers});}
});