import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.0';

let toolsData = [
{name:'Binance',kind:'Centralized exchange',category:'Exchange',icon:'🌐',description:'Centralized trading venue with spot and other crypto services; product access varies by region.',custody:'Custodial',network:'Regional availability',url:'https://www.binance.com/',tags:'spot trading markets exchange'},
{name:'Coinbase',kind:'Centralized exchange',category:'Exchange',icon:'🔵',description:'Crypto exchange and custody ecosystem with consumer and institutional products.',custody:'Custodial',network:'Regional availability',url:'https://www.coinbase.com/',tags:'exchange buy sell custody'},
{name:'Kraken',kind:'Centralized exchange',category:'Exchange',icon:'🐙',description:'Crypto exchange offering spot markets and additional trading products in supported locations.',custody:'Custodial',network:'Regional availability',url:'https://www.kraken.com/',tags:'exchange spot trading'},
{name:'OKX',kind:'Centralized exchange',category:'Exchange',icon:'⬡',description:'Exchange and Web3 ecosystem spanning trading and wallet products.',custody:'Custodial / separate wallet',network:'Regional availability',url:'https://www.okx.com/',tags:'exchange web3 trading'},
{name:'Bybit',kind:'Centralized exchange',category:'Exchange',icon:'◈',description:'Crypto trading platform with product access subject to local rules and eligibility.',custody:'Custodial',network:'Regional availability',url:'https://www.bybit.com/',tags:'exchange derivatives spot'},
{name:'Uniswap',kind:'Decentralized exchange',category:'DEX',icon:'🦄',description:'On-chain token swap protocol and interface across supported networks.',custody:'Non-custodial interface',network:'Network-dependent',url:'https://app.uniswap.org/',tags:'swap dex defi ethereum'},
{name:'Jupiter',kind:'Decentralized exchange aggregator',category:'DEX',icon:'🪐',description:'Solana ecosystem swap aggregation and DeFi routing tools.',custody:'Non-custodial interface',network:'Solana ecosystem',url:'https://jup.ag/',tags:'solana swap aggregator'},
{name:'MetaMask',kind:'Software wallet',category:'Wallet',icon:'🦊',description:'Self-custody wallet for interacting with Ethereum and supported EVM networks.',custody:'Self-custody',network:'Multi-network',url:'https://metamask.io/',tags:'wallet ethereum evm browser'},
{name:'Rabby Wallet',kind:'Software wallet',category:'Wallet',icon:'🐰',description:'EVM-focused self-custody wallet with transaction simulation and network context features.',custody:'Self-custody',network:'EVM networks',url:'https://rabby.io/',tags:'wallet evm security'},
{name:'Trust Wallet',kind:'Software wallet',category:'Wallet',icon:'🛡️',description:'Multichain self-custody wallet for managing supported crypto assets.',custody:'Self-custody',network:'Multi-network',url:'https://trustwallet.com/',tags:'wallet multichain mobile'},
{name:'Phantom',kind:'Software wallet',category:'Wallet',icon:'👻',description:'Self-custody wallet for Solana and other supported blockchain ecosystems.',custody:'Self-custody',network:'Multi-network',url:'https://phantom.com/',tags:'wallet solana multichain'},
{name:'Ledger',kind:'Hardware wallet',category:'Wallet',icon:'🔐',description:'Hardware wallet products designed to keep private keys isolated from internet-connected devices.',custody:'Self-custody',network:'Hardware product',url:'https://www.ledger.com/',tags:'hardware wallet cold storage'},
{name:'Trezor',kind:'Hardware wallet',category:'Wallet',icon:'🔒',description:'Hardware wallet ecosystem for offline key management and transaction signing.',custody:'Self-custody',network:'Hardware product',url:'https://trezor.io/',tags:'hardware wallet cold storage'},
{name:'CoinGecko',kind:'Market data',category:'Analytics',icon:'🦎',description:'Crypto asset discovery, market data, categories and historical market information.',custody:'Read-only data',network:'Market coverage varies',url:'https://www.coingecko.com/',tags:'prices market cap research'},
{name:'DefiLlama',kind:'DeFi analytics',category:'Analytics',icon:'🦙',description:'Open DeFi dashboards covering protocol TVL, chains, stablecoins and related metrics.',custody:'Read-only data',network:'Multi-chain',url:'https://defillama.com/',tags:'defi tvl yields chains'},
{name:'Dune',kind:'On-chain analytics',category:'Analytics',icon:'📊',description:'Community-built blockchain analytics and SQL-powered dashboards.',custody:'Read-only data',network:'Supported chains',url:'https://dune.com/',tags:'sql analytics dashboards'},
{name:'DeBank',kind:'Portfolio analytics',category:'Analytics',icon:'🧭',description:'On-chain portfolio and DeFi position discovery across supported networks.',custody:'Read-only data',network:'Supported chains',url:'https://debank.com/',tags:'portfolio defi wallet tracker'},
{name:'Etherscan',kind:'Block explorer',category:'Explorer',icon:'🔎',description:'Ethereum explorer for transactions, addresses, contracts, tokens and network activity.',custody:'Read-only data',network:'Ethereum',url:'https://etherscan.io/',tags:'explorer ethereum transactions'},
{name:'Solscan',kind:'Block explorer',category:'Explorer',icon:'☀️',description:'Solana explorer for accounts, transactions, tokens and program activity.',custody:'Read-only data',network:'Solana',url:'https://solscan.io/',tags:'explorer solana transactions'},
{name:'Blockscout',kind:'Block explorer',category:'Explorer',icon:'🧱',description:'Open-source explorer infrastructure used by multiple EVM networks.',custody:'Read-only data',network:'Multiple EVM networks',url:'https://www.blockscout.com/',tags:'explorer evm open source'},
{name:'Revoke.cash',kind:'Wallet security',category:'Security',icon:'🧯',description:'Review and revoke token approvals and permissions on supported networks.',custody:'Wallet-connected utility',network:'Supported networks',url:'https://revoke.cash/',tags:'token approvals revoke security'},
{name:'De.Fi Scanner',kind:'Smart contract security',category:'Security',icon:'🛡️',description:'Token and contract risk scanning tools; automated results need independent review.',custody:'Analysis tool',network:'Coverage varies',url:'https://de.fi/',tags:'security scanner token risk'},
{name:'Chainlist',kind:'Network directory',category:'Infrastructure',icon:'🧩',description:'Community-maintained directory for adding EVM networks to compatible wallets.',custody:'Read-only directory',network:'EVM networks',url:'https://chainlist.org/',tags:'rpc chain id network'},
{name:'L2BEAT',kind:'Layer 2 research',category:'Analytics',icon:'🌉',description:'Research and monitoring of Ethereum scaling systems and their risk assumptions.',custody:'Read-only research',network:'Ethereum L2',url:'https://l2beat.com/',tags:'layer2 rollups risk'},
{name:'Wormhole',kind:'Cross-chain infrastructure',category:'Bridge',icon:'🌀',description:'Cross-chain messaging and token transfer infrastructure across supported ecosystems.',custody:'Protocol interface',network:'Supported networks',url:'https://wormhole.com/',tags:'bridge cross chain'},
{name:'Across',kind:'Cross-chain bridge',category:'Bridge',icon:'↗️',description:'Cross-chain bridge protocol with routes and liquidity across supported networks.',custody:'Protocol interface',network:'Supported networks',url:'https://across.to/',tags:'bridge ethereum layer2'},
{name:'ChangeNOW',kind:'Crypto swap service',category:'Converter',icon:'🔄',description:'Third-party crypto swap service; exchange rates, limits and custody terms vary.',custody:'Third-party swap service',network:'Regional availability',url:'https://changenow.io/',tags:'crypto swap convert'},
{name:'CryptoCompare',kind:'Market data & converter',category:'Converter',icon:'💱',description:'Crypto market data resources and conversion tools.',custody:'Read-only data',network:'Market coverage varies',url:'https://www.cryptocompare.com/',tags:'converter prices data'},
{name:'Zerion',kind:'On-chain portfolio tracker',category:'Portfolio',icon:'🧭',description:'Track wallets, tokens and DeFi positions across supported blockchain networks.',custody:'Read-only portfolio view',network:'Supported networks',url:'https://zerion.io/',tags:'portfolio tracker wallet defi net worth'},
{name:'Zapper',kind:'Web3 portfolio dashboard',category:'Portfolio',icon:'🪄',description:'Explore wallet activity, token balances and DeFi positions across supported chains.',custody:'Read-only portfolio view',network:'Supported networks',url:'https://zapper.xyz/',tags:'portfolio dashboard defi wallet'},
{name:'Lido',kind:'Liquid staking protocol',category:'Staking',icon:'💧',description:'Liquid staking protocol for supported proof-of-stake assets; understand smart-contract and depeg risks.',custody:'Protocol staking',network:'Ethereum and supported networks',url:'https://lido.fi/',tags:'staking liquid staking ethereum'},
{name:'Rocket Pool',kind:'Decentralized staking protocol',category:'Staking',icon:'🚀',description:'Ethereum staking protocol with node-operator and liquid-staking participation paths.',custody:'Protocol staking',network:'Ethereum',url:'https://rocketpool.net/',tags:'staking ethereum node operator'},
{name:'Tenderly',kind:'Smart contract developer platform',category:'Developer',icon:'🧪',description:'Debug, simulate and monitor smart-contract transactions and development workflows.',custody:'Developer infrastructure',network:'Supported EVM networks',url:'https://tenderly.co/',tags:'developer debug simulation monitoring'},
{name:'Alchemy',kind:'Blockchain developer platform',category:'Developer',icon:'⚗️',description:'Blockchain APIs and developer infrastructure with plan limits and network coverage to verify.',custody:'Developer infrastructure',network:'Supported chains',url:'https://www.alchemy.com/',tags:'rpc api nodes developer'},
{name:'QuickNode',kind:'Blockchain RPC infrastructure',category:'Developer',icon:'⚡',description:'Node and RPC infrastructure for building applications on supported blockchain networks.',custody:'Developer infrastructure',network:'Supported chains',url:'https://www.quicknode.com/',tags:'rpc node api developer'},
{name:'Koinly',kind:'Crypto tax software',category:'Tax',icon:'🧾',description:'Crypto tax reporting and transaction aggregation; jurisdiction coverage and tax treatment vary.',custody:'Tax reporting software',network:'Supported exchanges and wallets',url:'https://koinly.io/',tags:'tax accounting capital gains reporting'},
{name:'CoinTracker',kind:'Crypto tax and portfolio software',category:'Tax',icon:'📑',description:'Crypto portfolio and tax reporting tools with supported integrations by region.',custody:'Tax reporting software',network:'Supported exchanges and wallets',url:'https://www.cointracker.io/',tags:'tax portfolio accounting'},
{name:'OpenSea',kind:'NFT marketplace',category:'NFT',icon:'🖼️',description:'Marketplace for discovering and trading supported digital collectibles and NFTs.',custody:'Marketplace interface',network:'Supported networks',url:'https://opensea.io/',tags:'nft marketplace collectibles'},
{name:'Magic Eden',kind:'Digital asset marketplace',category:'NFT',icon:'✨',description:'Marketplace ecosystem for NFTs and digital assets across supported chains.',custody:'Marketplace interface',network:'Supported networks',url:'https://magiceden.io/',tags:'nft marketplace solana'},
{name:'Snapshot',kind:'Off-chain governance platform',category:'Governance',icon:'🗳️',description:'Explore community proposals and token-holder governance voting for supported organizations.',custody:'Governance interface',network:'Multi-chain',url:'https://snapshot.org/',tags:'dao governance proposals voting'},
{name:'Tally',kind:'On-chain governance platform',category:'Governance',icon:'🏛️',description:'Explore governance proposals, delegates and on-chain voting for supported protocols.',custody:'Governance interface',network:'Supported networks',url:'https://www.tally.xyz/',tags:'dao governance delegate voting'},
{name:'Messari',kind:'Crypto research platform',category:'Research',icon:'📚',description:'Digital-asset research, project profiles and market intelligence; some features require a subscription.',custody:'Read-only research',network:'Multi-ecosystem',url:'https://messari.io/',tags:'research reports token projects'},
{name:'CoinMarketCap',kind:'Crypto market data',category:'Analytics',icon:'📈',description:'Market listings, asset profiles, rankings and crypto market reference data.',custody:'Read-only data',network:'Market coverage varies',url:'https://coinmarketcap.com/',tags:'market data prices rankings'},
{name:'CryptoQuant',kind:'On-chain market analytics',category:'Analytics',icon:'🔬',description:'On-chain and exchange-flow analytics with feature availability depending on plan.',custody:'Read-only analytics',network:'Supported assets and chains',url:'https://cryptoquant.com/',tags:'onchain analytics exchange flows research'}
];
// Catalogue metadata describes the directory record, not a fresh audit of each provider.
const CATALOGUE_REVIEW_DATE='2026-12-02';
for (const tool of toolsData) {
 tool.sourceUrl=tool.url;
 tool.sourceType='Provider homepage';
 tool.verificationStatus='Not independently verified';
 tool.catalogueReviewedAt=CATALOGUE_REVIEW_DATE;
 tool.regionalAvailability='Not assessed — check provider';
}
const curatedToolsData = toolsData.map(tool => ({...tool}));

const categories=['All','Exchange','DEX','Wallet','Analytics','Explorer','Security','Infrastructure','Bridge','Converter','Portfolio','Staking','Developer','Tax','NFT','Governance','Research'];
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
$('tool-count').textContent=toolsData.length;
let active='All';
const selectedForCompare=new Set();
function renderCompare(){
 const chosen=toolsData.filter(tool=>selectedForCompare.has(tool.name));
 const panel=$('compare-panel');
 if(!chosen.length){panel.hidden=true;return;}
 panel.hidden=false;
 panel.innerHTML='<div class="compare-head"><div><strong>Compare selected tools</strong><span>'+chosen.length+' of 3 selected</span></div><button type="button" id="clear-compare">Clear</button></div><div class="compare-grid">'+chosen.map(tool=>'<article class="compare-card"><strong>'+esc(tool.name)+'</strong><span>'+esc(tool.kind)+'</span><dl><dt>Category</dt><dd>'+esc(tool.category)+'</dd><dt>Custody / interaction</dt><dd>'+esc(tool.custody)+'</dd><dt>Networks</dt><dd>'+esc(tool.network)+'</dd><dt>Use case</dt><dd>'+esc(tool.description)+'</dd><dt>Listing verification</dt><dd>'+esc(tool.verificationStatus)+'</dd><dt>Regional availability</dt><dd>'+esc(tool.regionalAvailability)+'</dd><dt>Verification scope</dt><dd>'+esc(tool.verificationScopeCountry||'Not country-verified')+'</dd><dt>Catalogue review date</dt><dd>'+esc(tool.catalogueReviewedAt)+'</dd></dl><a href="'+esc(tool.url)+'" target="_blank" rel="noopener noreferrer">Official website ↗</a></article>').join('')+'</div>';
 $('clear-compare').addEventListener('click',()=>{selectedForCompare.clear();renderTools();});
}
function renderFilters(){
 $('filters').innerHTML=categories.map(category=>'<button type="button" class="'+(active===category?'active':'')+'" data-category="'+category+'">'+category+'</button>').join('');
 $('filters').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{active=button.dataset.category;renderFilters();renderTools();}));
}
function renderTools(){
 const query=$('search').value.trim().toLowerCase();
 const matches=toolsData.filter(tool=>(active==='All'||tool.category===active)&&[tool.name,tool.kind,tool.category,tool.description,tool.custody,tool.network,tool.tags,tool.verificationStatus,tool.regionalAvailability,tool.verificationScopeCountry||''].join(' ').toLowerCase().includes(query));
 $('tool-count').textContent=toolsData.length.toLocaleString();
 $('tool-grid').innerHTML=matches.length?matches.map(tool=>'<article class="tool"><div class="tool-top"><div class="logo" aria-hidden="true">'+tool.icon+'</div><div><div class="kind">'+esc(tool.kind)+'</div><h3>'+esc(tool.name)+'</h3></div></div><p>'+esc(tool.description)+'</p><div class="tags"><span class="tag">'+esc(tool.custody)+'</span><span class="tag">'+esc(tool.network)+'</span><span class="tag status-tag">'+esc(tool.verificationStatus)+'</span></div><div class="source-meta">Catalogue record reviewed: '+esc(tool.catalogueReviewedAt)+' · Regional access: '+esc(tool.regionalAvailability)+' · <a href="'+esc(tool.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Source: '+esc(tool.sourceType)+'</a></div><div class="tool-bottom"><span class="custody">'+esc(tool.category)+'</span><label class="compare-choice"><input type="checkbox" data-compare="'+esc(tool.name)+'" '+(selectedForCompare.has(tool.name)?'checked':'')+' '+(!selectedForCompare.has(tool.name)&&selectedForCompare.size>=3?'disabled':'')+'> Compare</label><a href="'+esc(tool.url)+'" target="_blank" rel="noopener noreferrer">Official site ↗</a></div></article>').join(''):'<div class="empty">No tools match this search. Try another name or category.</div>';
 $('tool-grid').querySelectorAll('[data-compare]').forEach(input=>input.addEventListener('change',()=>{if(input.checked){if(selectedForCompare.size>=3){input.checked=false;return;}selectedForCompare.add(input.dataset.compare);}else selectedForCompare.delete(input.dataset.compare);renderTools();}));
 renderCompare();
}
$('search').addEventListener('input',renderTools);
renderFilters();renderTools();

const SUPABASE_URL='https://vbsfwjrezueougnjbtfe.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_A7dZVmkNQKqXZXD35_vD6w_5_qUe5Xm';
const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
let assets=[],priceById=new Map();
const regionalLabel=value=>({available:'Available (reviewed scope)',restricted:'Restricted (reviewed scope)',unavailable:'Unavailable (reviewed scope)',varies:'Varies by product or location',not_assessed:'Not assessed'}[value]||'Not assessed');
function safeHttpsUrl(value){
 try{
  const url=new URL(String(value||''));
  return url.protocol==='https:'&&!url.username&&!url.password?url.href:null;
 }catch{return null;}
}
const verificationLabel=(status,country)=>status==='verified'?'Verified · '+(country||'country scope'):status==='in_review'?'In review':status==='disputed'?'Disputed':status==='stale'?'Review stale':'Not independently verified';
async function loadProviderDirectory(){
 const status=$('directory-status');
 try{
  const {data,error}=await db.from('provider_directory').select('slug,name,category,official_url,summary,custody_model,verification_status,verification_scope_country,regional_availability,last_reviewed_at,published').eq('published',true).order('name').limit(1000);
  if(error)throw error;
  const curatedBySlug=new Map(curatedToolsData.map(tool=>[tool.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),{...tool}]));
  let rejectedPublishedRecords=0;
  const publishedTools=(data||[]).map(row=>{
   const officialUrl=safeHttpsUrl(row.official_url);
   const reviewedAt=row.last_reviewed_at?Date.parse(row.last_reviewed_at):NaN;
   if(!officialUrl||!Number.isFinite(reviewedAt)||reviewedAt>Date.now()+5*60*1000){rejectedPublishedRecords++;return null;}
   const base=curatedBySlug.get(row.slug)||curatedBySlug.get(String(row.name||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''))||{};
   const reviewed=new Date(reviewedAt).toISOString().slice(0,10);
   return {...base,name:row.name,kind:base.kind||row.category+' provider',category:row.category,icon:base.icon||'🔹',description:row.summary||base.description||'Provider record published after a country-scoped evidence review.',custody:row.custody_model||'Unknown',network:base.network||'See provider documentation',url:officialUrl,sourceUrl:officialUrl,sourceType:'Provider homepage',verificationStatus:verificationLabel(row.verification_status,row.verification_scope_country),catalogueReviewedAt:reviewed,regionalAvailability:regionalLabel(row.regional_availability),verificationScopeCountry:row.verification_scope_country||'',tags:[base.tags,row.category,row.verification_status,row.verification_scope_country].filter(Boolean).join(' '),databasePublished:true};
  }).filter(Boolean);
  const overrides=new Map(publishedTools.map(tool=>[tool.name.toLowerCase(),tool]));
  const fallback=curatedToolsData.map(tool=>overrides.get(tool.name.toLowerCase())||tool);
  const names=new Set(fallback.map(tool=>tool.name.toLowerCase()));
  toolsData=[...fallback,...publishedTools.filter(tool=>!names.has(tool.name.toLowerCase()))];
  renderTools();
  status.textContent=publishedTools.length?publishedTools.length+' evidence-reviewed provider record(s) loaded from NEXORA. Other entries remain curated and not independently verified.': 'No eligible provider records are currently published. Showing the curated fallback catalogue.';if(rejectedPublishedRecords)status.textContent+=' Excluded '+rejectedPublishedRecords+' published row(s) with unsafe URLs or invalid/future review dates.';
 }catch(error){
  toolsData=curatedToolsData.map(tool=>({...tool}));
  renderTools();
  status.textContent='Live provider directory unavailable; showing curated fallback catalogue. '+(error.message||'');
 }
}

const money=value=>new Intl.NumberFormat(undefined,{style:'currency',currency:'USD',maximumFractionDigits:Math.abs(value)<1?8:2}).format(value);
const fmtTime=value=>value?new Date(value).toLocaleString():'time unavailable';
function populateAssetSelects(){
 const options=assets.map(asset=>'<option value="'+esc(asset.id)+'">'+esc(asset.symbol.toUpperCase()+' · '+asset.name)+'</option>').join('');
 $('from').innerHTML='<option value="USD">USD · US Dollar</option>'+options;
 $('to').innerHTML='<option value="USD">USD · US Dollar</option>'+options;
 const btc=assets.find(asset=>asset.symbol.toLowerCase()==='btc');
 if(btc)$('to').value=btc.id;
}
function calculate(){
 const amount=Number($('amount').value),from=$('from').value,to=$('to').value;
 const fromName=from==='USD'?'USD':(assets.find(asset=>asset.id===from)?.symbol.toUpperCase()||'asset');
 const toName=to==='USD'?'USD':(assets.find(asset=>asset.id===to)?.symbol.toUpperCase()||'asset');
 $('conversion-label').textContent=(Number.isFinite(amount)?amount:0)+' '+fromName+' in '+toName;
 if(!Number.isFinite(amount)||amount<0){$('conversion-value').textContent='Enter a valid amount';$('conversion-sub').textContent='Amount must be zero or greater';return;}
 const fromPrice=from==='USD'?1:priceById.get(from)?.price_usd;
 const toPrice=to==='USD'?1:priceById.get(to)?.price_usd;
 if(!(fromPrice>0)||!(toPrice>0)){$('conversion-value').textContent='Price unavailable';$('conversion-sub').textContent='A usable price snapshot is not available for this asset pair.';return;}
 const result=amount*fromPrice/toPrice;
 $('conversion-value').textContent=to==='USD'?money(result):result.toLocaleString(undefined,{maximumSignificantDigits:10})+' '+toName;
 const fromTime=from==='USD'?null:priceById.get(from)?.observed_at;
 const toTime=to==='USD'?null:priceById.get(to)?.observed_at;
 const stamps=[fromTime,toTime].filter(Boolean).map(value=>Date.parse(value)).filter(Number.isFinite);
 const future=stamps.some(value=>value>Date.now()+5*60*1000);
 const oldest=stamps.length?Math.min(...stamps):0;
 const stale=oldest>0&&Date.now()-oldest>48*60*60*1000;
 $('conversion-sub').textContent=future?'A price observation is future-dated; do not rely on this conversion.':stale?'One or more price observations are older than 48 hours.':'Indicative conversion using latest available snapshot(s).';
 $('convert-foot').textContent='Observed: '+(fromTime?fmtTime(fromTime):'USD reference')+' · '+(toTime?fmtTime(toTime):'USD reference')+' · '+(future?'INVALID FUTURE TIMESTAMP':stale?'STALE':'snapshot age within 48 hours')+'. Not an executable exchange quote.';
}
async function loadMarkets(){
 try{
  const [tokensResult,snapshotsResult]=await Promise.all([
   db.from('tokens').select('id,name,symbol,blockchain').limit(1000),
   db.from('token_market_snapshots').select('token_id,price_usd,observed_at').order('observed_at',{ascending:false}).limit(2000)
  ]);
  if(tokensResult.error)throw tokensResult.error;
  if(snapshotsResult.error)throw snapshotsResult.error;
  const latest=new Map();
  let invalidSnapshots=0,futureSnapshots=0;
  const now=Date.now();
  for(const row of snapshotsResult.data||[]){
   if(latest.has(row.token_id))continue;
   const price=Number(row.price_usd),observed=Date.parse(row.observed_at||'');
   if(!Number.isFinite(price)||price<=0||!Number.isFinite(observed)){invalidSnapshots++;continue;}
   if(observed>now+5*60*1000){futureSnapshots++;continue;}
   latest.set(row.token_id,row);
  }
  assets=(tokensResult.data||[]).filter(token=>token.id&&token.symbol&&latest.has(token.id)).map(token=>({...token,price:latest.get(token.id).price_usd,observed_at:latest.get(token.id).observed_at})).sort((a,b)=>a.symbol.localeCompare(b.symbol));
  priceById=new Map(assets.map(asset=>[asset.id,{price_usd:Number(asset.price),observed_at:asset.observed_at}]));
  populateAssetSelects();
  $('market-count').textContent=assets.length.toLocaleString();
  $('market-status').textContent=assets.length+' assets have usable price snapshots.'+(futureSnapshots?' Excluded '+futureSnapshots+' future-dated snapshot(s).':'')+(invalidSnapshots?' Ignored '+invalidSnapshots+' invalid snapshot row(s).':'')+' Latest observations may be delayed; check the timestamp before relying on a conversion.';
  ['amount','from','to'].forEach(id=>$(id).addEventListener(id==='amount'?'input':'change',calculate));
  calculate();
 }catch(error){
  $('market-status').textContent='Market data is unavailable right now: '+(error.message||'connection error');
  $('conversion-value').textContent='Market data unavailable';
  $('conversion-sub').textContent='The tools directory remains available.';
  $('market-count').textContent='—';
 }
}
$('swap').addEventListener('click',()=>{const current=$('from').value;$('from').value=$('to').value;$('to').value=current;calculate();});
loadProviderDirectory();
loadMarkets();
