const BUGS_URL="https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs.json";
const VERSION_URL="https://raw.githubusercontent.com/argotorg/solidity/develop/docs/bugs_by_version.json";
const BUGS_PAGE="https://docs.soliditylang.org/en/latest/bugs.html";
const ALLOWED_SEVERITIES=new Set(["very low","very low/low","low","low/medium","medium","medium/high","high"]);
const BUG_ID=/^SOL-\d{4}-\d+$/;
const VERSION=/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
function text(value,max=3000){return typeof value==="string"?value.trim().slice(0,max):"";}
function safeLink(value){
 try{const url=new URL(value);return url.protocol==="https:"&&["blog.soliditylang.org","docs.soliditylang.org"].includes(url.hostname)&&!url.username&&!url.password&&!url.port?url.toString():null;}catch{return null;}
}
export function parseSolidityKnownBugs(data){
 if(!Array.isArray(data)||data.length===0||data.length>500)throw new Error("Solidity known-bugs catalogue has an invalid shape or size");
 const seen=new Set();
 return data.flatMap(bug=>{
  if(!bug||typeof bug!=="object"||Array.isArray(bug))return[];
  const uid=text(bug.uid,80),name=text(bug.name,240),summary=text(bug.summary,3000),severity=text(bug.severity,40).toLowerCase();
  if(!BUG_ID.test(uid)||!name||!summary||!ALLOWED_SEVERITIES.has(severity))return[];
  const introduced=text(bug.introduced,80)||null,fixed=text(bug.fixed,80)||null;
  const identity=[uid,name,introduced||"",fixed||""].join(":");
  if(seen.has(identity))return[];seen.add(identity);
  const conditions={};
  if(bug.conditions&&typeof bug.conditions==="object"&&!Array.isArray(bug.conditions)){
   for(const key of ["optimizer","yulOptimizer","ABIEncoderV2","viaIR"])if(typeof bug.conditions[key]==="boolean")conditions[key]=bug.conditions[key];
   if(typeof bug.conditions.evmVersion==="string")conditions.evmVersion=bug.conditions.evmVersion.slice(0,100);
  }
  const link=safeLink(bug.link);
  return[{uid,name,summary,introduced,fixed,severity,conditions,link,description:text(bug.description),publish:text(bug.publish,100)||null}];
 });
}
export function parseSolidityVersionBugIndex(data){
 if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).length===0||Object.keys(data).length>250)throw new Error("Solidity version index has an invalid shape or size");
 const result={};
 for(const [version,entry] of Object.entries(data)){
  if(!VERSION.test(version)||!entry||typeof entry!=="object"||Array.isArray(entry)||!Array.isArray(entry.bugs)||entry.bugs.length>250)continue;
  const bugs=[...new Set(entry.bugs.filter(name=>typeof name==="string"&&/^[A-Za-z][A-Za-z0-9_.-]{0,119}$/.test(name)))];
  if(bugs.length)result[version]={bugs};
 }
 return result;
}
