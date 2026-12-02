const BASE='https://api.nuvio.tv';
const KEY='sb_publishable_1Clq8rlTVACkdcZuqr6_AD__xUUC_EN';
const ORIGIN='https://library.3hpm.ca';
const CACHE_MS=300000;
const kinds=['movie','series'], ids=['library','recent','random'];
const encoder=new TextEncoder(), decoder=new TextDecoder();
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const token=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const digest=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s))));
const b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function key(env){
  const raw=un64(env.SESSION_KEY||'');
  if(raw.length!==32)throw new Error('Invalid session key');
  return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
}
async function seal(env,value,aad){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(aad)},await key(env),encoder.encode(JSON.stringify(value)));
  return {iv:b64(iv),ct:b64(new Uint8Array(ct))};
}
async function open(env,value,aad){
  return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(value.iv),additionalData:encoder.encode(aad)},await key(env),un64(value.ct))));
}
class ApiError extends Error{constructor(status){super('Upstream request failed');this.status=status;}}
async function api(path,body,access){
  const headers={'apikey':KEY,'Content-Type':'application/json'};
  if(access)headers.Authorization='Bearer '+access;
  const r=await fetch(BASE+path,{method:'POST',headers,body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new ApiError(r.status);
  return r.json();
}
function session(v){
  if(typeof v.access_token!=='string'||typeof v.refresh_token!=='string')throw new Error('Unsupported login response');
  return {access:v.access_token,refresh:v.refresh_token,expires:Date.now()+Math.max(0,Number(v.expires_in||3600)-90)*1000};
}
function json(data,status=200,origin='*'){
  return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,DELETE,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
}
function meta(r){
  const id=r.content_id,type=r.content_type;
  if(typeof id!=='string'||! /^(tt\d+|tmdb:\d+)$/.test(id)||!kinds.includes(type)||typeof r.name!=='string'||!r.name)return null;
  const out={id,type,name:r.name};
  const p=r.poster;
  if(typeof p==='string'&&(/^https:\/\/image\.tmdb\.org\/t\/p\/[a-zA-Z0-9_]+\/[a-zA-Z0-9_.-]+$/.test(p)||/^https:\/\/images\.metahub\.space\/poster\/(small|medium|large)\/tt\d+\/img$/.test(p)||/^https:\/\/m\.media-amazon\.com\/images\/M\/[a-zA-Z0-9_.@-]+$/.test(p)))out.poster=p;
  else if(id.startsWith('tt'))out.poster='https://images.metahub.space/poster/medium/'+id+'/img';
  if(r.release_info)out.releaseInfo=String(r.release_info);
  return out;
}
const catalogKey=(kind,id)=>kind+'/'+id;
function prefs(body){
  const profile=Number(body.profile||1),sort=body.sort||'title';
  if(!Number.isInteger(profile)||profile<1||profile>6||!['title','recent','oldest','release'].includes(sort))throw new Error('Invalid preferences');
  const valid=kinds.flatMap(k=>ids.map(i=>catalogKey(k,i)));
  const selected=body.catalogs;
  if(!Array.isArray(selected)||!selected.length||selected.some(x=>!valid.includes(x)))throw new Error('Invalid catalogs');
  return {profile,sort,selected:[...new Set(selected)]};
}
function manifest(p,instance){
  return {id:'ca.3hpm.nuvio.hosted.'+instance.slice(0,24),version:'0.3.0',name:'Nuvio Library by 3HPM (Hosted)',description:'Personal Nuvio library catalogs.',resources:['catalog'],types:kinds,catalogs:kinds.flatMap(type=>ids.filter(id=>p.selected.includes(catalogKey(type,id))).map(id=>({type,id,name:(id==='library'?'My':id==='recent'?'Recently Added':'Random')+' '+(type==='movie'?'Movies':'Series'),extra:[{name:'skip',isRequired:false}]})))};
}
function makeCatalogs(rows,p){
  const seen=new Set(),items=[];
  rows.sort((a,b)=>String(b.added_at??'').localeCompare(String(a.added_at??''),undefined,{numeric:true}));
  for(const row of rows){const m=meta(row);if(m&&!seen.has(m.type+'/'+m.id)){seen.add(m.type+'/'+m.id);items.push(m);}}
  const result={};
  for(const k of kinds){
    const recent=items.filter(x=>x.type===k),main=[...recent],random=[...recent];
    if(p.sort==='title')main.sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));
    if(p.sort==='oldest')main.reverse();
    if(p.sort==='release')main.sort((a,b)=>(b.releaseInfo||'').localeCompare(a.releaseInfo||''));
    for(let i=random.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[random[i],random[j]]=[random[j],random[i]];}
    result[k+'/library']=main;result[k+'/recent']=recent.slice(0,100);result[k+'/random']=random;
  }return result;
}
export class LibrarySession {
  constructor(ctx,env){this.ctx=ctx;this.env=env;this.chain=Promise.resolve();}
  fetch(req){const next=this.chain.then(()=>this.handle(req));this.chain=next.catch(()=>{});return next;}
  async handle(req){
    const u=new URL(req.url),action=u.pathname;
    const instance=this.ctx.id.toString();
    let stage='storage check';
    try{
      if(action==='/init'){
        if(await this.ctx.storage.get('state'))return json({error:'Already configured'},409);
        stage='configuration';
        const b=await req.json(),p=prefs(b);
        stage='encryption key validation';await key(this.env);
        stage='Nuvio authentication';
        const response=await api('/auth/v1/token?grant_type=password',{email:b.email,password:b.password});
        stage='session response validation';const s=session(response);
        stage='session encryption';const encrypted=await seal(this.env,s,instance);
        stage='session storage';
        await this.ctx.storage.setAlarm(Date.now()+30*86400000);
        await this.ctx.storage.put('state',{p,session:encrypted,manageHash:b.manageHash});
        return json({ok:true});
      }
      const state=await this.ctx.storage.get('state');
      if(!state)return json({error:'Unknown or expired installation'},404);
      if(action==='/delete'){
        if(await digest(req.headers.get('Authorization')||'')!==state.manageHash)return json({error:'Invalid management key'},403);
        this.memoryCache=null;await this.ctx.storage.deleteAlarm();await this.ctx.storage.deleteAll();return json({ok:true});
      }
      if(action==='/manifest')return json(manifest(state.p,instance));
      if(action!=='/catalog')return json({error:'Not found'},404);
      const k=u.searchParams.get('key'),skip=Number(u.searchParams.get('skip')||0);
      if(!state.p.selected.includes(k)||!Number.isSafeInteger(skip)||skip<0)return json({error:'Invalid catalog'},400);
      let cached=this.memoryCache||await this.ctx.storage.get('cache');
      if(!cached||Date.now()-cached.time>=CACHE_MS){
        let s=await open(this.env,state.session,instance);
        const refresh=async()=>{s=session(await api('/auth/v1/token?grant_type=refresh_token',{refresh_token:s.refresh}));state.session=await seal(this.env,s,instance);await this.ctx.storage.put('state',state);};
        if(Date.now()>=s.expires)await refresh();
        const rows=[];
        for(let offset=0;offset<10000;offset+=500){
          const body={p_profile_id:state.p.profile,p_limit:500,p_offset:offset};
          let batch;
          try{batch=await api('/rest/v1/rpc/sync_pull_library',body,s.access);}
          catch(e){if(e.status!==401)throw e;await refresh();batch=await api('/rest/v1/rpc/sync_pull_library',body,s.access);}
          if(!Array.isArray(batch))throw new Error('Invalid library response');
          rows.push(...batch);if(batch.length<500)break;
          if(offset===9500)throw new Error('Library exceeds beta limit');
        }
        const data=makeCatalogs(rows,state.p);
        cached={time:Date.now(),encrypted:await seal(this.env,data,instance)};
        // SQLite-backed Durable Object values have a size limit. Keep larger snapshots in memory only.
        this.memoryCache=cached;
        if(cached.encrypted.ct.length<120000)await this.ctx.storage.put('cache',cached);
        else await this.ctx.storage.delete('cache');
        await this.ctx.storage.setAlarm(Date.now()+30*86400000);
      }
      const data=await open(this.env,cached.encrypted,instance);
      return json({metas:data[k].slice(skip,skip+100)});
    }catch(e){
      if(action==='/init')return json({error:'Setup failed at '+stage+(e instanceof ApiError?' (Nuvio HTTP '+e.status+')':'')+'. '+(stage==='encryption key validation'?'Check that SESSION_KEY is a Base64-encoded 32-byte key.':stage==='Nuvio authentication'?'Check login or upstream connectivity.':'Contact the beta operator.')},e.status===400||e.status===401?401:502);
      return json({error:'Library unavailable. Reconfigure if your session has expired.'},502);
    }
  }
  async alarm(){this.memoryCache=null;await this.ctx.storage.deleteAll();}
}
export default {
 async fetch(req,env){
  const u=new URL(req.url),origin=req.headers.get('Origin');
  if(req.method==='OPTIONS')return json({},200,origin===ORIGIN?ORIGIN:'*');
  if(u.pathname==='/health'&&req.method==='GET')return json({ok:true,beta:env.HOSTED_ENABLED==='yes'});
  if(env.HOSTED_ENABLED!=='yes')return json({error:'Hosted beta not enabled'},503);
  if(u.pathname==='/configure'&&req.method==='POST'){
    if(origin!==ORIGIN)return json({error:'Forbidden origin'},403);
    // Require a private tester code until public abuse protection and authentication are validated.
    if(!env.BETA_CODE||!env.SESSION_KEY)return json({error:'Beta unavailable'},503,ORIGIN);
    if(!req.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'JSON required'},415,ORIGIN);
    let b;try{const raw=await req.text();if(raw.length>8192)return json({error:'Request too large'},413,ORIGIN);b=JSON.parse(raw);}catch{return json({error:'Invalid request'},400,ORIGIN);}
    if(typeof b.betaCode!=='string'||await digest(b.betaCode)!==await digest(env.BETA_CODE))return json({error:'Invalid beta invitation'},403,ORIGIN);
    if(typeof b.email!=='string'||typeof b.password!=='string'||!b.email||!b.password||b.email.length>320||b.password.length>1024||b.consent!==true)return json({error:'Complete required fields'},400,ORIGIN);
    try{prefs(b);}catch{return json({error:'Invalid preferences'},400,ORIGIN);}
    const install=token(),manage=token(),id=env.LIBRARIES.idFromName(await digest(install));
    const result=await env.LIBRARIES.get(id).fetch('https://session/init',{method:'POST',body:JSON.stringify({email:b.email,password:b.password,profile:b.profile,sort:b.sort,catalogs:b.catalogs,manageHash:await digest('Bearer '+manage)})});
    if(!result.ok)return json(await result.json(),result.status,ORIGIN);
    return json({manifest:'https://library-api.3hpm.ca/a/'+install+'/manifest.json',managementKey:manage},200,ORIGIN);
  }
  const m=u.pathname.match(/^\/a\/([a-f0-9]{64})\/(manifest\.json|delete|catalog\/(movie|series)\/(library|recent|random)(?:\/skip=(\d+))?\.json)$/);
  if(!m)return json({error:'Not found'},404);
  const stub=env.LIBRARIES.get(env.LIBRARIES.idFromName(await digest(m[1])));
  if(m[2]==='delete'&&req.method==='DELETE'&&origin===ORIGIN)return stub.fetch('https://session/delete',{method:'DELETE',headers:{Authorization:req.headers.get('Authorization')||''}});
  if(req.method!=='GET'||m[2]==='delete')return json({error:'Method not allowed'},405);
  return stub.fetch(m[2]==='manifest.json'?'https://session/manifest':'https://session/catalog?key='+m[3]+'/'+m[4]+'&skip='+(m[5]||0));
 }
};
