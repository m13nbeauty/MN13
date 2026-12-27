export class GitHubError extends Error {constructor(status,message){super(message);this.status=status;}}
export class GitHub {
 constructor(token,request=fetch){this.token=token;this.request=request;}
 async api(path,options={}){const r=await this.request('https://api.github.com'+path,{...options,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+this.token,'User-Agent':'MN13-Content-Admin',...options.headers},signal:AbortSignal.timeout(25000)});if(!r.ok)throw new GitHubError(r.status,r.status===401?'GitHub 登入已過期。':r.status===403?'GitHub 權限不足或操作次數受限。':r.status===404?'找不到儲存庫或尚未授權。':'GitHub 暫時無法完成操作（'+r.status+'）。');return r.status===204?null:r.json();}
 async file(repo,path,ref='main'){const f=await this.api('/repos/'+repo+'/contents/'+path+'?ref='+encodeURIComponent(ref));if(f.encoding==='none'||!f.content){const b=await this.api('/repos/'+repo+'/git/blobs/'+f.sha);return {...f,content:b.content,encoding:b.encoding};}return f;}
 async json(repo,path,ref='main'){const f=await this.file(repo,path,ref);return {data:JSON.parse(Buffer.from(f.content,'base64').toString()),sha:f.sha};}
 async head(repo){return (await this.api('/repos/'+repo+'/git/ref/heads/main')).object.sha;}
 async commit(repo,parent,entries,message){const base=await this.api('/repos/'+repo+'/git/commits/'+parent);const tree=await this.api('/repos/'+repo+'/git/trees',{method:'POST',body:JSON.stringify({base_tree:base.tree.sha,tree:entries})});const commit=await this.api('/repos/'+repo+'/git/commits',{method:'POST',body:JSON.stringify({message,tree:tree.sha,parents:[parent]})});await this.api('/repos/'+repo+'/git/refs/heads/main',{method:'PATCH',body:JSON.stringify({sha:commit.sha,force:false})});return commit.sha;}
 async blob(repo,buffer){return (await this.api('/repos/'+repo+'/git/blobs',{method:'POST',body:JSON.stringify({content:buffer.toString('base64'),encoding:'base64'})})).sha;}
}
