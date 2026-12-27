export const PRIVATE_PREFIX='github-private:media/';
const fields=(value,keys)=>Object.fromEntries(keys.filter(k=>value[k]!==undefined).map(k=>[k,value[k]]));
export function validate(doc){
 if(doc?.version!==1||!['courses','journals','faqs'].every(k=>Array.isArray(doc[k])&&doc[k].length<=500))throw Error('內容格式不正確。');
 const ids=new Set();
 for(const item of [...doc.courses,...doc.journals,...doc.faqs]){
  if(typeof item.id!=='string'||!item.id||ids.has(item.id)||typeof item.title!=='string'||!item.title.trim()||typeof item.visible!=='boolean'||!Number.isFinite(item.sortOrder))throw Error('名稱、識別碼、順序或顯示設定不正確。');ids.add(item.id);
 }
 for(const c of doc.courses){if(!Array.isArray(c.images)||c.images.length>10||!c.category?.trim()||!c.description?.trim())throw Error('請填寫課程分類、介紹與正確圖片。');}
 for(const j of doc.journals){if(j.visible&&(!j.consent||!j.beforeDate||!j.afterDate||!j.beforeImage||!j.afterImage))throw Error('公開日誌需照片、日期與當事人同意。');}
 for(const f of doc.faqs){if(typeof f.answer!=='string'||(f.visible&&!f.answer.trim()))throw Error('請填寫常見問題回答。');}
 for(const src of imageValues(doc)){if(typeof src!=='string'||(!src.startsWith(PRIVATE_PREFIX)&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)&&!/^https:\/\//.test(src)))throw Error('圖片網址或格式不正確。');}
 return doc;
}
export function imageValues(doc){return [...doc.courses.flatMap(c=>c.images||[]),...doc.journals.flatMap(j=>[j.beforeImage,j.afterImage])].filter(Boolean);}
export function mapImages(doc,fn){const next=structuredClone(doc);for(const c of next.courses)c.images=c.images.map(fn);for(const j of next.journals)for(const key of ['beforeImage','afterImage'])if(j[key])j[key]=fn(j[key]);return next;}
export function publicDocument(doc){
 return {version:1,updatedAt:doc.updatedAt,pageVisibility:{courses:doc.pageVisibility?.courses!==false,diary:doc.pageVisibility?.diary!==false},
 courses:doc.courses.filter(x=>x.visible===true).map(x=>fields(x,['id','title','visible','sortOrder','serviceType','category','summary','feeling','description','images'])),
 journals:doc.journals.filter(x=>x.visible===true&&x.consent===true&&doc.pageVisibility?.diary!==false).map(x=>fields(x,['id','title','visible','sortOrder','tags','duration','beforeDate','afterDate','beforeImage','afterImage','beforeLabel','afterLabel','description','consent'])),
 faqs:doc.faqs.filter(x=>x.visible===true&&x.answer?.trim()).map(x=>fields(x,['id','title','visible','sortOrder','answer']))};
}
