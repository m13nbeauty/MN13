(function(){
'use strict';
function el(tag,cls,value){const node=document.createElement(tag);if(cls)node.className=cls;if(value!==undefined)node.textContent=value;return node}
function safeImage(src){try{const u=new URL(src,location.href);return u.protocol==='https:'||(u.origin===location.origin&&u.protocol==='http:')}catch{return false}}
const gradedPhotoNames=new Set(["course-exosome-youth-20261004-v3.webp","course-firming-20261004-v3.webp","course-eye-20261004-v3.webp","course-crystal-20261004-v3.webp","course-extraction-20261004-v3.webp","course-back-massage-20261004-v2.webp","studio-care-detail-20261226-v1.webp","course-aqua-20261004-v3.webp","course-body-acid-20261004-v2.webp","course-ear-candle-20261004-v2.webp","course-ocean-aroma-20261004-v2.webp","course-navel-candle-20261004-v2.webp"]);
function gradedPhotoSource(src){if(typeof src!=='string')return src;try{const u=new URL(src,location.href);if(u.origin==='https://m13nbeauty.github.io'&&u.pathname.startsWith('/MN13/MN13/media/')&&gradedPhotoNames.has(u.pathname.split('/').pop())){u.searchParams.set('v','20261229-softlight-final');return u.href}}catch{}return src}
function image(src,alt,cls){src=gradedPhotoSource(src);if(!safeImage(src))return null;const im=el('img',cls);im.src=src;im.alt=alt;im.loading='lazy';im.draggable=false;im.addEventListener('error',()=>im.remove(),{once:true});return im}
function order(items){return [...items].filter(x=>x.visible===true).sort((a,b)=>a.sortOrder-b.sortOrder)}
let pageVisibility={courses:false,diary:false};
const originalShowPage=showPage;
showPage=function(id,...args){if((id==='courses'||id==='diary')&&pageVisibility[id]===false)id='about';return originalShowPage(id,...args)};
function applyPageVisibility(settings){pageVisibility={courses:true,diary:true,...settings};for(const key of ['courses','diary']){const hidden=pageVisibility[key]===false;document.querySelectorAll('a[href="#'+key+'"],a[data-page="'+key+'"],#'+key).forEach(n=>n.hidden=hidden);if(key==='courses')document.querySelectorAll('#about .services-section').forEach(n=>n.hidden=hidden)}if(pageVisibility[location.hash.slice(1)]===false)showPage('about',false)}
function render(data){if(data.version!==1||!Array.isArray(data.courses)||!Array.isArray(data.journals))throw Error('資料格式不符');
 applyPageVisibility(data.pageVisibility);
 const faqSection=document.querySelector('#courses .course-faq'),faqList=document.querySelector('#courses .course-faq-list');
 if(faqList){faqList.replaceChildren();for(const faq of order(Array.isArray(data.faqs)?data.faqs:[])){if(typeof faq.title!=='string'||typeof faq.answer!=='string'||!faq.answer.trim())continue;const detail=el('details'),question=el('summary',null,faq.title),answer=el('p');answer.style.whiteSpace='pre-line';const lines=faq.answer.split(/\n+/);for(const [i,line] of lines.entries()){if(i)answer.append(document.createElement('br'));const sentences=line.match(/[^。！？]+[。！？]?/g)||[];if(line.length>=70&&sentences.length>1){for(const sentence of sentences)answer.append(el('span','reading-sentence',sentence))}else answer.append(document.createTextNode(line))}detail.append(question,answer);faqList.append(detail)}faqSection.hidden=!faqList.children.length;}

 const grid=document.querySelector('#courses .services-grid'),filters=document.querySelector('#courses .filters');grid.replaceChildren();filters.replaceChildren();Object.keys(courses).forEach(k=>delete courses[k]);
 const visible=order(data.courses),typeTabs=el('div','course-type-tabs');typeTabs.setAttribute('aria-label','課程類型');filters.before(typeTabs);
 function courseType(c){return c.serviceType==='body'||(!c.serviceType&&/^美體/.test(c.category||''))?'body':'beauty'}
 const bodyGuide=el('aside','body-course-guide body-photo-guide');bodyGuide.hidden=true;
 const heroPhoto=el('div','body-guide-photo');const studioPhoto=image('media/studio-care-detail-20261226-v1.webp','保養床、毛巾與用品的細節','body-guide-photo-image');if(studioPhoto)heroPhoto.append(studioPhoto);
 const heroCopy=el('div','body-guide-copy');heroCopy.append(el('span','body-guide-eyebrow','MOON SPA'),el('h3',null,'讓身體，\n回到舒服的節奏。'));
 const firstVisit=el('div','body-first-consultation');firstVisit.append(el('span','body-guide-eyebrow','YOUR FIRST VISIT'),el('h4',null,'初次全身舒壓'),el('p',null,'不確定怎麼選，從一次全身按摩開始。'),el('p',null,'了解你在意的部位、生活習慣與力道偏好，再一起討論適合的保養安排。'));
 if(visible.some(c=>c.id==='body-consultation')){const firstButton=el('button','body-guide-link','了解初次體驗 ↗');firstButton.type='button';firstButton.onclick=()=>openCourse('body-consultation');firstVisit.append(firstButton)}
 bodyGuide.append(heroPhoto,heroCopy,firstVisit);grid.before(bodyGuide);
 const additions=el('section','body-additions');additions.hidden=true;const additionHead=el('header','body-additions-heading');additionHead.append(el('span','body-guide-eyebrow','A LITTLE EXTRA CARE'),el('h3',null,'日常加選護理'),el('p',null,'可搭配臉部或身體保養，為自己多留一段細緻照顧的時光。'));const additionGrid=el('div','body-additions-grid');additions.append(additionHead,additionGrid);grid.after(additions);
 const bodyLabels={'ocean-aroma':'溫和舒展','back-massage':'扎實放鬆','body-acid':'進階力道','ear-candle':'頭部・肩頸按摩','navel-candle':'腹部按摩'};
 function appendCourse(c,target,type){
 const b=el('button','service-card');b.type='button';b.dataset.category=c.category;b.onclick=()=>openCourse(c.id);
 const cover=image(c.images?.[0],c.title,'course-cover');if(cover)b.append(cover);else b.append(el('span','course-cover course-cover-empty',type==='body'?'MOON SPA':'MN13'));
 if(type==='body'){

 const copy=el('span','body-card-copy');copy.append(el('span','service-name',c.title),el('span','service-hint',c.summary),el('span','service-link','查看課程 ↗'));b.append(copy);
 }else b.append(el('span','service-category',c.category),el('span','service-name',c.title),el('span','service-hint',c.summary),el('span','service-link','查看課程 ↗'));
 target.append(b)}
 let selectedType='beauty';
 function renderGroup(type){const isBody=type==='body';bodyGuide.hidden=!isBody;grid.classList.toggle('body-main-grid',isBody);selectedType=type;grid.replaceChildren();filters.replaceChildren();additionGrid.replaceChildren();typeTabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.serviceType===type)));const group=visible.filter(c=>courseType(c)===type),categories=isBody?[]:['all',...new Set(group.map(c=>c.category))];
 categories.forEach((category,i)=>{const b=el('button','filter'+(i===0?' active':''),category==='all'?'全部美容':category);b.type='button';b.dataset.filter=category;b.setAttribute('aria-pressed',String(i===0));b.onclick=()=>filterCourses(b);filters.append(b)});filters.hidden=isBody||!group.length;
 group.forEach(c=>{if(isBody&&c.id==='body-consultation')return;const extra=isBody&&['ear-candle','navel-candle'].includes(c.id);appendCourse(c,extra?additionGrid:grid,type)});
 additions.hidden=!isBody||!additionGrid.children.length;
 if(!group.length)grid.append(el('p','course-empty',(isBody?'美體':'美容')+'課程整理中，歡迎聯繫我們。'));}
 visible.forEach(c=>{courses[c.id]={tag:c.category,title:c.title,hint:c.summary,desc:c.description,feeling:c.feeling,audience:c.audience,imgs:(c.images||[]).filter(safeImage).map(gradedPhotoSource)}});
 for(const [type,label] of [['beauty','美容'],['body','美體']]){const b=el('button','course-type-button',label);b.type='button';b.dataset.serviceType=type;b.onclick=()=>renderGroup(type);typeTabs.append(b)}renderGroup(selectedType);
 const originalSetCategory=setCategory;setCategory=function(category){if(selectedType!=='beauty')renderGroup('beauty');return originalSetCategory(category)};
 const diary=document.querySelector('#diary .diary-grid');if(!diary)return;diary.replaceChildren();
 order(data.journals).filter(j=>j.consent===true).forEach(j=>{const card=el('article','case-card'),head=el('div','case-card-header'),tags=el('div','case-tag-group');for(const tag of j.tags||[])tags.append(el('span','case-chip type',tag));if(j.duration)tags.append(el('span','case-chip duration',j.duration));head.append(tags);const compare=el('div','case-compare');['before','after'].forEach((side,i)=>{if(i)compare.append(el('div','case-arrow-center','→'));const box=el('div','case-side'),holder=el('div','case-img-box'),im=image(j[side+'Image'],j.title+' '+(i?'護理後':'護理前'));if(im)holder.append(im);box.append(el('div','case-date',(i?'紀錄後 ':'紀錄前 ')+j[side+'Date']),holder,el('div','case-label',j[side+'Label']));compare.append(box)});card.append(head,compare,el('div','case-desc',j.description));diary.append(card)});
 if(!diary.children.length)diary.append(el('p','','肌膚日誌整理中。'));
 if(typeof mn13RecordSection==='function')mn13RecordSection(mn13ActivePage());
}
const config=window.MN13_BACKEND;
for(const selector of ['#courses .services-grid','#diary .diary-grid']){const box=document.querySelector(selector);if(box)box.replaceChildren(el('p','','資料載入中…'))}
const faqSection=document.querySelector('#courses .course-faq');if(faqSection)faqSection.hidden=true;
if(!config)return;
fetch(config.url+'/rest/v1/mn13_public_content?id=eq.main&select=document',{cache:'no-store',headers:{apikey:config.key}}).then(r=>{if(!r.ok)throw Error('讀取失敗');return r.json()}).then(rows=>{if(!rows[0]?.document)throw Error('資料尚未建立');render(rows[0].document)}).catch(()=>{applyPageVisibility({courses:false,diary:false});for(const selector of ['#courses .services-grid','#diary .diary-grid']){const box=document.querySelector(selector);if(box)box.replaceChildren(el('p','','資料暫時無法載入，請稍後重新整理。'))}});
})();


