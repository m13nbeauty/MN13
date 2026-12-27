import http from 'node:http';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {GitHub,GitHubError} from './github.mjs';
import {PRIVATE_PREFIX,validate,mapImages,imageValues,publicDocument} from './content.mjs';
const root=new URL('../MN13/',import.meta.url),sessions=new Map(),pending=new Map(),locks=new Set();
const allowedIds=new Set(['246479644','274752144']),privateRepo='m13nbeauty/MN13-content',publicRepo='m13nbeauty/MN13';
const origin=process.env.ADMIN_ORIGIN?.replace(/\/$/,''),clientId=process.env.GITHUB_CLIENT_ID,secret=process.env.GITHUB_CLIENT_SECRET;
const cookieName='__Host-mn13_session',stateCookie='__Host-mn13_oauth';
const random=()=>randomBytes(32).toString('base64url');
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const cookie=(name,value,age)=>`${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const parseCookies=req=>Object.fromEntries((req.headers.cookie||'').split(';').map(s=>s.trim().split('=')));
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
const redirect=(res,url,cookies)=>{res.writeHead(302,{Location:url,...(cookies?{'Set-Cookie':cookies}:{})});res.end();};
const configured=()=>origin&&/^https:\/\//.test(origin)&&clientId&&secret;
async function body(req){let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>60*1024*1024)throw Object.assign(Error('本次圖片過多，請分批上傳。'),{status:413});chunks.push(c);}return JSON.parse(Buffer.concat(chunks).toString());}
async function oauth(params){const r=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify({client_id:clientId,client_secret:secret,...params}),signal:AbortSignal.timeout(25000)});const d=await r.json();if(!r.ok||d.error||!d.access_token)throw Object.assign(Error('GitHub 授權未完成，請重新登入。'),{status:401});return d;}
async function session(req){const s=sessions.get(parseCookies(req)[cookieName]);if(!s||s.expires<Date.now())throw Object.assign(Error('請使用 GitHub 登入。'),{status:401});if(s.tokenExpires<Date.now()+60000){if(!s.refresh)throw Object.assign(Error('GitHub 授權已過期，請重新登入。'),{status:401});s.refreshing??=oauth({grant_type:'refresh_token',refresh_token:s.refresh}).then(t=>{s.token=t.access_token;s.refresh=t.refresh_token;s.tokenExpires=Date.now()+(t.expires_in||28800)*1000;}).finally(()=>s.refreshing=null);await s.refreshing;}return s;}
function csrf(req,s){if(req.headers.origin!==origin||!eq(req.headers['x-mn13-csrf'],s.csrf))throw Object.assign(Error('請重新整理後台後重試。'),{status:403});}
function toClient(doc){return mapImages(doc,src=>src.startsWith(PRIVATE_PREFIX)?origin+'/api/media/'+src.slice(PRIVATE_PREFIX.length):src);}
function toStored(doc){return mapImages(doc,src=>src.startsWith(origin+'/api/media/')?PRIVATE_PREFIX+src.slice((origin+'/api/media/').length):src);}
async function requireAccess(g){const user=await g.api('/user');if(!allowedIds.has(String(user.id)))throw Object.assign(Error('此帳號沒有 MN13 管理權限。'),{status:403});const a=await g.api('/repos/'+privateRepo),b=await g.api('/repos/'+publicRepo);if(!a.private||!a.permissions?.push||!b.permissions?.push)throw Object.assign(Error('請確認 MN13-content 為私人儲存庫，並授權兩個 MN13 儲存庫的讀寫權限。'),{status:403});return user;}
async function publish(g,doc,sourceSha){let pub=publicDocument(doc),entries=[],mapping=new Map();
 for(const src of new Set(imageValues(pub))){if(!src.startsWith(PRIVATE_PREFIX))continue;const path=src.slice('github-private:'.length);if(!/^media\/[a-f0-9]{64}\.(png|jpg|webp)$/.test(path))throw Error('圖片路徑不正確。');const file=await g.file(privateRepo,path);const bytes=Buffer.from(file.content,'base64'),sha=await g.blob(publicRepo,bytes),dest='MN13/media/content/'+path.slice(6);entries.push({path:dest,mode:'100644',type:'blob',sha});mapping.set(src,'https://m13nbeauty.github.io/MN13/'+dest);}
 pub=mapImages(pub,src=>mapping.get(src)||src);
 entries.push({path:'MN13/public-content.json',mode:'100644',type:'blob',content:JSON.stringify(pub,null,2)+'\n'},{path:'MN13/public-content-meta.json',mode:'100644',type:'blob',content:JSON.stringify({sourceSha,updatedAt:new Date().toISOString()})+'\n'});
 return g.commit(publicRepo,await g.head(publicRepo),entries,'Update MN13 published content');
}
export const server=http.createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
 try{const url=new URL(req.url,'https://admin.invalid'),path=url.pathname;
 if(path==='/healthz')return json(res,200,{ok:true,configured:!!configured()});
 if(path==='/auth/github'&&req.method==='GET'){
  if(!configured())return json(res,503,{message:'GitHub 登入尚未設定完成。'});
  if(pending.size>1000)throw Object.assign(Error('請稍後再試。'),{status:429});
  const state=random(),verifier=random();pending.set(state,{verifier,expires:Date.now()+600000});const auth=new URL('https://github.com/login/oauth/authorize');for(const [k,v] of Object.entries({client_id:clientId,redirect_uri:origin+'/auth/callback',state,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',login:'m13nbeauty',allow_signup:'false'}))auth.searchParams.set(k,v);return redirect(res,auth.href,cookie(stateCookie,state,600));
 }
 if(path==='/auth/callback'&&req.method==='GET'){
  const state=url.searchParams.get('state'),p=pending.get(state);pending.delete(state);if(!p||p.expires<Date.now()||!eq(state,parseCookies(req)[stateCookie]))throw Object.assign(Error('登入驗證已過期，請重新登入。'),{status:401});
  const t=await oauth({code:url.searchParams.get('code'),redirect_uri:origin+'/auth/callback',code_verifier:p.verifier}),g=new GitHub(t.access_token);const user=await requireAccess(g);const sid=random();sessions.set(sid,{login:user.login,token:t.access_token,refresh:t.refresh_token,tokenExpires:Date.now()+(t.expires_in||28800)*1000,expires:Date.now()+30*86400000,csrf:random()});return redirect(res,'/',[cookie(cookieName,sid,30*86400),cookie(stateCookie,'',0)]);
 }
 if(path==='/api/session'){const s=await session(req);return json(res,200,{login:s.login,csrf:s.csrf});}
 if(path==='/api/logout'&&req.method==='POST'){const s=await session(req);csrf(req,s);sessions.delete(parseCookies(req)[cookieName]);res.setHeader('Set-Cookie',cookie(cookieName,'',0));return json(res,200,{ok:true});}
 if(path.startsWith('/api/')){
  const s=await session(req),g=new GitHub(s.token);
  if(req.method==='GET'&&path==='/api/content'){await requireAccess(g);const master=await g.json(privateRepo,'content.json');let published=false;try{published=(await g.json(publicRepo,'MN13/public-content-meta.json')).data.sourceSha===master.sha;}catch{}return json(res,200,{data:toClient(master.data),sha:master.sha,published});}
  if(req.method==='GET'&&/^\/api\/media\/[a-f0-9]{64}\.(png|jpg|webp)$/.test(path)){const f=await g.file(privateRepo,'media/'+path.split('/').pop());res.setHeader('Content-Type',path.endsWith('.png')?'image/png':path.endsWith('.jpg')?'image/jpeg':'image/webp');return res.end(Buffer.from(f.content,'base64'));}
  if(req.method==='POST'&&path==='/api/content'){
   csrf(req,s);if(locks.has(privateRepo))return json(res,409,{message:'正在處理另一筆儲存，請稍後重試。'});locks.add(privateRepo);
   try{await requireAccess(g);const input=await body(req),next=validate(toStored(input.data)),head=await g.head(privateRepo),master=await g.json(privateRepo,'content.json',head);if(input.expectedSha!==master.sha)return json(res,409,{message:'MN13_VERSION_CONFLICT'});
    const entries=[],mapping=new Map();for(const src of new Set(imageValues(next))){if(!src.startsWith('data:'))continue;const match=src.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/),bytes=Buffer.from(match[2],'base64');if(bytes.length>8*1024*1024)throw Error('單張圖片請小於 8 MB。');const ext=match[1]==='jpeg'?'jpg':match[1],hash=createHash('sha256').update(bytes).digest('hex'),path='media/'+hash+'.'+ext,sha=await g.blob(privateRepo,bytes);entries.push({path,mode:'100644',type:'blob',sha});mapping.set(src,'github-private:'+path);}
    const stored=mapImages(next,src=>mapping.get(src)||src);stored.updatedAt=new Date().toISOString();const text=JSON.stringify(stored,null,2)+'\n';entries.push({path:'content.json',mode:'100644',type:'blob',content:text});await g.commit(privateRepo,head,entries,'Save MN13 content');const sha=createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0'+text).digest('hex');
    try{await publish(g,stored,sha);return json(res,200,{data:toClient(stored),sha,published:true});}catch{return json(res,202,{data:toClient(stored),sha,published:false,message:'內容已存入 GitHub，官網同步尚未完成。請按「重試同步」。'});}
   }finally{locks.delete(privateRepo);}
  }
  if(req.method==='POST'&&path==='/api/publish'){csrf(req,s);if(locks.has(privateRepo))return json(res,409,{message:'正在儲存，請稍後重試。'});locks.add(privateRepo);try{await requireAccess(g);const master=await g.json(privateRepo,'content.json');await publish(g,master.data,master.sha);return json(res,200,{published:true});}finally{locks.delete(privateRepo);}}
  return json(res,404,{message:'找不到這個功能。'});
 }
 const assets={'/':['admin-github.html','text/html; charset=utf-8'],'/admin.css':['admin.css','text/css; charset=utf-8'],'/admin-github.js':['admin-github.js','text/javascript; charset=utf-8']};
 if(req.method!=='GET'||!assets[path])return json(res,404,{message:'找不到頁面。'});const [file,type]=assets[path];res.setHeader('Content-Type',type);res.end(await readFile(new URL(file,root)));
 }catch(e){const status=e.status||500;json(res,status,{message:status===500?'處理未完成，請保留草稿並稍後重試。':e.message});}
});
const cleanup=setInterval(()=>{for(const [id,s]of sessions)if(s.expires<Date.now())sessions.delete(id);for(const [id,s]of pending)if(s.expires<Date.now())pending.delete(id);},60000);cleanup.unref();
if(process.argv[1]===fileURLToPath(import.meta.url))server.listen(Number(process.env.PORT||10000),'0.0.0.0');
