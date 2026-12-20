'use strict';
const {books,panels}=window.SYLLABUS;
const lessons=books.flatMap(b=>b.lessons), questions=books.flatMap(b=>b.questions);
const mapById=items=>new Map(items.map(o=>[o.id,o]));
const B=mapById(books), L=mapById(lessons), Q=mapById(questions);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const main=$('#main'),header=$('#header'),tabs=$('#tabs'),dialog=$('#dialog');
const esc=x=>String(x).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[v]);
const plain=s=>s.replace(/<[^>]*>/g,'').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>');
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')};
const KEY='pc-study.1';
const fresh=()=>({last:'',perBook:{},slides:cleanSlides(),videos:cleanVideos(),read:{},stars:[],stats:{},days:{},font:18,view:'',session:null,result:null});
let state=fresh(), storageOK=true, inline=null, term='', setup=null, lastRoute='', wrongBook='', timer;
const parseRoute=()=>location.hash.replace(/^#\/?/,'').split('/');
const href=r=>'#/'+r;
const go=r=>{if(location.hash===href(r)) render();else location.hash=href(r)};
const announce=s=>{let t=$('#toast');t.textContent=s;t.classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('visible'),2300)};
function save(){
 try{localStorage.setItem(KEY,JSON.stringify(state))}catch{storageOK=false;announce('当前浏览器无法保存进度，请保持此页打开')}
}
function validRound(s){
 return s && Array.isArray(s.ids) && s.ids.length && s.ids.every(k=>Q.has(k)) && s.answers && s.pos>=0 && s.pos<s.ids.length;
}
try{
 Object.assign(state,JSON.parse(localStorage.getItem(KEY)||'{}'));
 state.slides=cleanSlides(state.slides);
 state.videos=cleanVideos(state.videos);
 if(!validRound(state.session))state.session=null;
 if(!validRound(state.result))state.result=null;
}catch{storageOK=false}
function activity(){
 return state.days[today()]??={read:[],attempts:0,hits:0};
}
function setRead(id,read=true){
 const day=activity();
 if(read){state.read[id]=true;if(!day.read.includes(id))day.read.push(id)}
 else{delete state.read[id];day.read=day.read.filter(x=>x!==id)}
 save()
}
function grade(id,right){
 const v=state.stats[id]??={attempts:0,hits:0};
 v.attempts++;v.hits+=+right;v.wrong=!right;v.time=Date.now();
 let d=activity();d.attempts++;d.hits+=+right;
 save()
}
const mistakes=()=>questions.filter(q=>state.stats[q.id]?.wrong).sort((a,b)=>state.stats[b.id].time-state.stats[a.id].time);
const readCount=(ls=lessons)=>ls.filter(l=>state.read[l.id]).length;
const pct=(n,d)=>d?Math.round(n/d*100):0;
// Keep the figures available while this tab remains open, including offline.
const localArt=new Map();
const asset=path=>localArt.get(path)||path;
const art=b=>asset('art/'+['one.png','two.png','three.svg','four.png','five.png'][+b.id-1]);
const resources=[...new Set([
 'art/mark.svg','art/hero.png',...books.map(art),
 ...[...books,...lessons,...questions].flatMap(x=>x.fig).filter(k=>!k.startsWith(':')).map(k=>'fig/'+k+'.png')
])];
let loading=false;
const packReady=()=>localArt.size===resources.length;
const packText=()=>packReady()?'本页已预载全部插图':loading?'正在预载 '+localArt.size+' / '+resources.length:'离线复习';
function updatePack(){
 for(const el of $$('[data-act="pack"] span,#packStatus'))el.textContent=packText()
}
function packDialog(failed=false){
 const ready=packReady();
 let msg=ready?'已载好 142 张课件原图。断网后也能在当前页面看讲义和刷题。':'预载插图约需 51 MB 流量。预载完成后，断网也能看图和刷题。';
 if(failed)msg='部分插图未能载入。请检查网络连接，再继续预载。';
 modal(ready?'可以离线复习了':'离线复习',`<p>${msg}</p>
 <p class="hint">请保留当前页面。刷新、关闭或系统回收页面后，需要重新联网。视频、课件阅读和 PDF 需要网络连接。</p>
 <div class="actions">${ready?button('dismiss','知道了','primary'):loading?'<span id="packStatus">'+packText()+'</span>':button('preload',failed?'继续预载':'预载全部插图','primary')}</div>`,'pack-modal')
}
async function preload(){
 if(loading)return;
 loading=true;packDialog();updatePack();
 const pending=resources.filter(k=>!localArt.has(k));
 async function worker(){
  while(pending.length){
   const k=pending.shift();
   try{
    const r=await fetch(k);
    if(!r.ok||!r.headers.get('Content-Type')?.startsWith('image/'))throw Error();
    // In WebKit a blob: navigation can still fail after the network goes away.
    const file=await r.blob();
    const data=await new Promise((resolve,reject)=>{
     const reader=new FileReader();
     reader.onload=()=>resolve(reader.result);
     reader.onerror=()=>reject(reader.error);
     reader.readAsDataURL(file);
    });
    localArt.set(k,data);
    updatePack()
   }catch{return}
  }
 }
 await Promise.all(Array.from({length:4},worker));loading=false;updatePack();
 if(dialog.open&&dialog.classList.contains('pack-modal'))packDialog(!packReady());
 else announce(packReady()?'全部插图已预载，请保留当前页面':'部分图片未载入，请检查网络后重试')
}
const chevron=()=>icon('right',17);
const tabData=[['home','home','首页'],['library','book','讲义'],['practice','pen','刷题'],['wrong','wrong','错题本'],['slides','slides','课件阅读'],['videos','video','视频讲解']];
const localLink=(path,label,cls='')=>`<a href="${href(path)}" class="${cls}">${label}</a>`;
const button=(act,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-act="${act}" ${attrs}>${label}</button>`;
const tool=(act,label,ic,active=false)=>button(act,icon(ic,22,active),'tool'+(active?' picked':''),`aria-label="${label}" title="${label}"`);
const back=(path,txt)=>localLink(path,icon('left',19)+txt,'back');
const pdfLink=(b,p=1)=>`<a class="pdf-link" href="pdf/${b.id}.pdf#page=${p}" target="_blank" rel="noopener">${icon('pdf',18)}打开 PDF</a>`;
const chart=(n,d)=>`<div class="meter" role="progressbar" aria-label="完成进度" aria-valuemin="0" aria-valuemax="${d}" aria-valuenow="${n}"><i style="width:${pct(n,d)}%"></i></div>`;
const chapterName=b=>`课件 ${b.id}`;
const subTitle=(s,extra='')=>`<div class="section-head"><h2>${s}</h2>${extra}</div>`;
const starButton=l=>tool('star:'+l.id,state.stars.includes(l.id)?'取消收藏':'收藏本节','mark',state.stars.includes(l.id));
function shell(page){
 let current=({book:'library',saved:'library',result:'practice',stats:'home',search:'home'})[page]||page;
 const nav=tabData.map(([id,ic,label])=>`<a href="#/${id}" ${current===id?'aria-current="page"':''}>${icon(ic,22)}<span>${label}</span></a>`).join('');
 const focus=['read','quiz'].includes(page)||page==='slides'&&B.has(parseRoute()[1]);
 document.body.classList.toggle('focus',focus);
 tabs.innerHTML=focus?'':nav;
 header.innerHTML=focus?'':`<div class="wrap bar">
 <a class="brand" href="#/home"><img src="${asset('art/mark.svg')}" width="35" height="35" alt="">蛋白质化学</a>
 <nav aria-label="主导航">${nav}</nav>
 <div class="tools"><a href="#/search" class="tool" aria-label="搜索讲义" title="搜索讲义">${icon('search')}</a>
 <a href="#/stats" class="tool progress-link" aria-label="学习记录" title="学习记录">${icon('stats',19)}</a></div></div>`;
}
function quick(route,ic,t,c,desc){
 return localLink(route,`<span class="app-ic ${c}">${icon(ic,27)}</span><span class="quick-text"><b>${t}</b><small>${desc}</small></span>${chevron()}`,'quick lift')
}
function resumeBanner(){
 let s=state.session;
 if(!s)return '';
 return localLink('quiz',`${icon('clock',19)}<b>继续上次练习</b><span>${s.label} · ${Object.keys(s.answers).length}/${s.ids.length} 题</span>${chevron()}`,'resume')
}
function home(){
 const l=L.get(state.last)||lessons[0], b=B.get(l.book), count=mistakes().length;
 const started=!!state.last;
 return `<div class="wrap landing">
 <section class="hero" aria-label="学习入口">
 <div class="halo" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
 <img class="protein" src="${asset('art/hero.png')}" fetchpriority="high" alt="">
 <div class="hero-copy"><div class="kicker">${icon('book',18)}<span>${chapterName(b)}</span><i></i>${started?'继续学习':'学习讲义'}</div>
 <h1>${b.short}</h1><p><span class="section-index">第 ${l.page-2} 节<span>·</span></span><span class="section-title">${l.title}</span></p>
 ${localLink('read/'+l.id,(started?'继续阅读':'开始阅读')+icon('arrow',19),'primary pill')}</div>
 </section>
 ${resumeBanner()}
 ${continueVideo()}
 <div class="quick-row">
 ${quick('practice/single','layers','按课件刷题','blue','选择课件，逐章练习')}
 ${quick('practice/mix','shuffle','混合刷题','violet','跨课件随机抽题')}
 ${quick('wrong','review','错题回顾','orange',count?count+' 道错题待复习':'暂无待复习错题')}
 </div>
 ${shelf()}</div>`
}
function shelf(){
 const view=state.view||(matchMedia('(max-width: 680px)').matches?'list':'grid');
 let toggle=`<div class="switch" role="group" aria-label="讲义布局">${['grid','list'].map((type,i)=>button('layout:'+type,icon(type,18),'',`aria-label="${i?'列表':'网格'}视图" aria-pressed="${type===view}"`)).join('')}</div>`;
 return `<section id="shelf" class="shelf">${subTitle('课程讲义',toggle)}
 <div class="books ${view}">${books.map(b=>{
 const n=readCount(b.lessons),start=state.perBook[b.id];
 return localLink('book/'+b.id,`<div class="cover theme-${b.id}"><span>${b.id}</span><img alt="" src="${art(b)}"></div>
 <div class="book-copy"><b>${b.short}</b>
 <div class="meta"><span>${b.lessons.length} 节</span><i></i><span>${b.questions.length} 道题</span></div>
 ${n||start?chart(n,b.lessons.length):''}</div>${chevron()}`,'book-card lift')
 }).join('')}</div></section>`
}
function library(){
 return `<div class="wrap page">
 <div class="head-row"><h1>讲义</h1>${localLink('saved',icon('mark',18)+'我的收藏','sub-link')}</div>
 <a class="searchbox" href="#/search">${icon('search',20)}搜索知识点、公式或题目</a>
 ${state.last?localLink('read/'+state.last,icon('book',19)+'继续阅读 · '+L.get(state.last).title+chevron(),'resume'):''}
 ${shelf()}</div>`
}
function saved(){
 return `<div class="narrow page">${back('library','讲义')}<h1>我的收藏</h1>${state.stars.length?lessonList(state.stars.map(k=>L.get(k)).filter(Boolean),true):empty('mark','还没有收藏','阅读时轻点书签，就能把这一节保存在这里。','library','去看讲义')}</div>`
}
function empty(ic,title,subtitle,path,label){
 return `<div class="empty panel"><span class="app-ic violet">${icon(ic,31)}</span><h2>${title}</h2><p>${subtitle}</p>${localLink(path,label,'primary')}</div>`
}
function lessonList(ls,withBook=false,current=''){
 return `<div class="lesson-list panel">${ls.map(l=>localLink('read/'+l.id,`<span class="seq">${state.read[l.id]?icon('done',20):pad(l.page-2)}</span>
 <span>${withBook?'<small>'+B.get(l.book).short+'</small>':''}${l.title}</span>
 ${state.stars.includes(l.id)?icon('mark',16,true):''}<small>第 ${l.page} 页</small>${chevron()}`,l.id===current?'on':'')).join('')}</div>`
}
const segment=(items)=>`<div class="segment">${items.map(([url,title,on])=>localLink(url,title,on?'on':'')).join('')}</div>`;
function toc(b,mode='toc'){
 const l=L.get(state.perBook[b.id])||b.lessons[0],n=readCount(b.lessons);
 let content='';
 if(mode==='mind'){
   content=`<section class="panel map"><h2>${b.title}</h2>${b.mind.map(([x,a,c])=>`<div><b>${x}</b><span>${a}<br>${c}</span></div>`).join('')}${figure(b.fig,b.title)}</section>`
 }else if(mode==='guide'||mode==='cards'){
   content=`<div class="guides">${b.guide.map(([pages,title,body])=>`<div class="panel"><h3>${title}</h3><p>${sentences(body)}</p>${localLink('read/'+b.lessons[+pages.split('-')[0]-3].id,'第 '+pages.replace('-','–')+' 页'+chevron(),'sub-link')}</div>`).join('')}</div>`
 }else content=lessonList(b.lessons,false,l.id);
 return `<div class="narrow page">${back('library','全部讲义')}
 <section class="chapter theme-${b.id}"><div><small>${chapterName(b)} · 已读 ${n}/${b.lessons.length} 节</small>
 <h1>${b.id==='01'?'<span>蛋白质化学基础</span><span>与分离纯化</span>':b.title}</h1><div class="actions">${localLink('read/'+l.id,state.perBook[b.id]?'继续阅读':'开始阅读','primary')}${localLink('practice/single/'+b.id,'刷本册题','secondary')}</div></div>
 <img src="${art(b)}" alt=""></section>
 <div class="original-access">${sourceLink(b.id,slideEntry(b.id).page,'阅读原始课件','book')}${localLink(filmPath(b.id)+'/resume/book/'+b.id,icon('video',18)+'视频讲解','sub-link')}</div>
 ${segment([['toc','讲义目录'],['guide','复习提纲'],['mind','思维导图']].map(([type,t])=>['book/'+b.id+'/'+type,t,type===mode]))}
 ${content}<div class="end-row">${pdfLink(b)}<span>${b.pages} 页，含练习与解析</span></div></div>`
}
function sentences(t){return t.split(/(?<=。)/).map(s=>'<span class="sentence">'+s+'</span>').join('')}
function figure(keys,title='课件原图'){
 if(!keys.length)return '';
 const aa=keys.some(k=>/^01-9[A-Z]/.test(k));
 const files=keys.filter(k=>!k.startsWith(':'));
 const cls=aa?' amino a'+files.length:files.length>1?(keys[0]==='01-16'?' stack':' dual'):'';
 return `<div class="figures${cls}">${keys.map((k,i)=>{
 if(k.startsWith(':'))return '<div class="diagram">'+panels[k.slice(1)]+'</div>';
 const cap=aa&&k.startsWith('01-9')?k.slice(4):'';
 return button('zoom:'+k,`<img src="${asset('fig/'+k+'.png')}" alt="${esc(cap||title+' · 图 '+(i+1))}">${cap?'<b>'+cap+'</b>':''}${!aa?icon('zoom',16):''}`,'fig','aria-label="放大'+esc(cap||'原图 '+(i+1))+'"')
 }).join('')}</div>`
}
function reader(l,origin){
 const b=B.get(l.book),inTest=origin==='quiz'&&state.session,from=origin==='slides'&&guideBack(),film=origin==='videos'&&parseRoute()[3]===b.id,ret=inTest?'quiz':film?filmPath(b.id):from||'book/'+l.book;
 if(!inTest){state.perBook[b.id]=l.id;state.last=l.id;save()}
 const i=l.page-3,prev=b.lessons[i-1],next=b.lessons[i+1];
 const id=l.id;
 if(inline?.id!==id)inline={id,order:permutation(Q.get(id))};
 const linkToEnd=next?'下一节':'完成本册';
 return `<div class="reader" data-large="${state.font>20}" style="--reading:${state.font}px">
 <div class="reading-top"><div class="rt-inner">${back(ret,inTest?'返回答题':film?'返回视频':from?'返回课件':chapterName(b))}<span>${i+1} / ${b.lessons.length}</span>
 <div class="tools">${tool('font','调整字号','font')}${starButton(l)}</div></div>${chart(i+1,b.lessons.length)}</div>
 <article class="paper">
 <h1>${l.title}</h1>
 <div class="v-sources">${sourceLink(l.book,sourcePages(l)[0],'原课件第 '+l.source.replaceAll('-','–')+' 页','read/'+l.id+(inTest?'/quiz':''),'sub-link guide-source')}${filmLink(l,'read/'+l.id+(inTest?'/quiz':''))}</div>
 ${figure(l.fig,l.title)}
 <section class="part"><h2><i>1</i>概念</h2><p>${l.lead}</p></section>
 <section class="part"><h2><i>2</i>复习要点</h2>
 ${l.points.map(([t,s])=>`<p class="point"><b>${t}</b>${s}</p>`).join('')}</section>
 <section class="part aside"><h2>${icon('bulb',22)}${l.label}</h2><p>${l.note}</p></section>
 <div id="inline">${inTest?'':inlineExercise()}</div>
 <div class="end-row"><span>讲义第 ${l.page} 页</span>${pdfLink(b,l.page)}</div>
 ${inTest?'':button('read:'+id,icon('done',19)+(state.read[id]?'已读':'标为已读'),'read-toggle'+(state.read[id]?' done':''))}
 </article>
 <div class="bottom-tools"><div>${inTest?localLink('quiz',icon('left',19)+'返回答题','primary grow'):`${prev?localLink('read/'+prev.id,icon('left',18)+'上一节','text-btn'):button('prev',icon('left',18)+'上一节','text-btn','disabled')}
 ${button('contents:'+id,icon('list',20)+'目录','text-btn')}
 ${button('ahead:'+id,linkToEnd+icon(next?'right':'check',18),'primary')}`}</div></div></div>`
}
function inlineExercise(){
 const q=Q.get(inline.id);
 return `<section class="exercise"><div class="q-type">${icon('pen',18)}随页练习 · ${q.kind}</div>
 <h3>${q.prompt}</h3>${answerArea(q,inline,'inline',false)}</section>`
}
function searchPage(){
 return `<div class="narrow page"><div class="head-row"><h1>搜索讲义</h1>${localLink('home','取消','sub-link')}</div>
 <label class="searchbox panel">${icon('search',20)}<input id="find" type="search" autocomplete="off" placeholder="搜索知识点、公式或题目" value="${esc(term)}"></label>
 <div id="matches">${matches()}</div></div>`
}
function matches(){
 const norm=s=>plain(s).normalize('NFKC').toLowerCase().replace(/[\s-]/g,'');
 const key=norm(term);
 if(!key)return subTitle('常用知识点')+'<div class="tags">'+['肽键','α-螺旋','盐析','等电点','氨基酸','FRET','吸光度','圆二色谱'].map(t=>button('term:'+t,t,'secondary')).join('')+'</div>';
 const hits=lessons.filter(l=>norm([l.title,l.lead,l.points.flat().join(''),l.note,...B.get(l.book).questions.filter(q=>q.lesson===l.id).map(q=>q.prompt+q.answer)].join('')).includes(key)).sort((a,b)=>Number(norm(b.title).includes(key))-Number(norm(a.title).includes(key)));
 return subTitle(hits.length+' 条结果')+(hits.length?lessonList(hits,true):'<p>未找到匹配的小节，试试缩短关键词。</p>')
}

function shuffle(a){
 const out=a.slice();
 for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
 return out
}
const permutation=q=>shuffle(q.options.map((_,i)=>i));
function pool(){
 const {ids,kind,unseen}=setup;
 return questions.filter(q=>ids.includes(q.book)&&(!unseen||!state.stats[q.id])&&
  (kind==='all'||kind==='auto'&&q.options.length||kind==='self'&&!q.options.length))
}
// One item per selected chapter each turn, skipping exhausted pools.
function draw(items,total){
 const by=shuffle(books).map(b=>shuffle(items.filter(q=>q.book===b.id)));
 const drawn=[];
 while(drawn.length<Math.min(items.length,total)){
  for(const group of by)if(group.length&&drawn.length<total)drawn.push(group.pop().id)
 }
 return drawn
}
function practice(mode,book){
 if(!setup){
  const mix=mode==='mix';
  setup={mode:mix?'mix':'single',ids:mix?books.map(b=>b.id):[B.has(book)?book:L.get(state.last)?.book||'01'],count:10,kind:'all',unseen:false};
 }
 const {ids,kind,count,unseen}=setup,mix=setup.mode==='mix';
 const qs=pool(),total=Math.min(qs.length,count);
 const multi=new Set(qs.map(q=>q.book)).size;
 const choice=(a,label,on)=>button(a,label,'select',`aria-pressed="${on}"`);
 const possible=total>0&&(!mix||multi>=2);
 return `<div class="narrow page setup"><div class="head-row"><h1>刷题</h1>${localLink('wrong','错题本'+chevron(),'sub-link')}</div>
 ${resumeBanner()}
 ${segment([['practice/single',icon('layers',19)+'按课件刷题',!mix],['practice/mix',icon('shuffle',19)+'混合刷题',mix]])}
 <section>${subTitle(mix?'选择课件':'选择一份课件',mix?button('allbooks',ids.length===books.length?'取消全选':'全选','sub-link'):localLink(filmPath(ids[0]),icon('video',18)+'本册视频','sub-link'))}
 <div class="panel pick-books">${books.map(b=>{
 const done=b.questions.filter(q=>state.stats[q.id]).length;
 const checked=ids.includes(b.id);
 return button('pick:'+b.id,`<img class="theme-${b.id}" src="${art(b)}" alt=""><b>${b.short}</b><span>${done?done+' / ':''}${b.questions.length} 题</span>
 <i class="checkmark ${mix?'box':''}">${checked?icon('check',15):''}</i>`,'pick',`aria-pressed="${checked}"`)
 }).join('')}</div></section>
 <section>${subTitle('练习设置')}
 <div class="panel options">
 <div class="optrow"><b>题型</b><div class="options-line">${[['all','全部'],['auto','自动判分'],['self','简答自评']].map(([k,t])=>choice('kind:'+k,t,k===kind)).join('')}</div></div>
 <div class="optrow"><b>题量</b><div class="options-line">${[5,10,20,999].map(c=>choice('count:'+c,c===999?'全部':c+' 题',c===count)).join('')}</div></div>
 <div class="optrow"><b>只练未做过的题</b>${button('unseen','<i></i>','toggle',`role="switch" aria-label="只练未做过的题" aria-checked="${unseen}"`)}</div>
 </div></section>
 <p class="hint">题目来自课件提问和讲义自测。选择题的备选项为补充练习。</p>
 <div class="startbar">${button('start',possible?`开始练习 · ${total} 题${icon('arrow',20)}`:!qs.length?'当前范围没有可练习的题目':'请至少选两份有可练题目的课件','primary',possible?'':'disabled')}</div>
 </div>`
}
function start(ids,label,replace=false,from=''){
 if(!ids.length)return;
 if(!replace&&state.session){
  pending={ids,label,from};
  modal('开始新练习？',`<p>将结束上次未做完的练习，已答题目和错题记录都会保留。</p>
  <div class="actions">${button('resume','继续上次','secondary')+button('replace','开始新练习','primary')}</div>`);
  return
 }
 state.session={ids,label,from,pos:0,answers:{},order:Object.fromEntries(ids.map(k=>[k,permutation(Q.get(k))]))};
 save();go('quiz')
}
function answerArea(q,a,scope,withLink=true){
 const assessed=typeof a.right==='boolean',shown=assessed||a.revealed,auto=q.options.length;
 let opts='';
 if(auto){
  opts=`<div class="choices">${a.order.map((k,i)=>{
   let selected=a.pick===k;
   let result=assessed&&(k===0?'correct':selected?'incorrect':'');
   return button('choose:'+scope+':'+k,`<i>${'ABCD'[i]}</i><span>${q.options[k]}</span>${result?icon(k===0?'check':'close',20):''}`,
     'choice '+(result||''),assessed?'disabled':'')
  }).join('')}</div>`
 }else if(!shown){
  opts=`<p class="hint">先在心里作答，也可以写下思路。</p>
  <textarea id="draft" data-scope="${scope}" aria-label="我的答案" rows="2" placeholder="写下答案（选填）">${esc(a.text||'')}</textarea>
  ${button('reveal:'+scope,'查看参考答案','secondary wide')}`
 }else if(a.text)opts=`<p class="myanswer">我的答案<br>${esc(a.text)}</p>`;
 if(!shown)return opts;
 let l=L.get(q.lesson);
 return opts+`<div class="feedback ${assessed?(a.right?'yes':'no'):''}" aria-live="polite"><b>${assessed?(a.right?icon('done',19)+'回答正确':icon('review',19)+'已加入错题本'):'参考答案'}</b>
 <p>${q.answer}</p>
 ${withLink&&assessed?localLink('read/'+q.lesson+'/quiz',icon('book',17)+l.title+chevron(),'sub-link'):''}</div>
 ${!assessed?`<div class="rating">${button('rate:'+scope+':0',icon('review',18)+'没答对','retry')+button('rate:'+scope+':1',icon('check',18)+'答对了','pass')}</div>`:''}`
}
function quiz(){
 const s=state.session;
 if(!s)return state.result?results():practice();
 const id=s.ids[s.pos],q=Q.get(id),a=s.answers[id]||{...s.work,order:s.order[id]};
 const end=s.pos===s.ids.length-1,n=Object.keys(s.answers).length;
 return `<div class="play">
 <div class="reading-top"><div class="rt-inner">${button('exit',icon('close',22)+'退出','text-btn')}<b>${s.label}</b><span>${s.pos+1} / ${s.ids.length}</span></div>${chart(n,s.ids.length)}</div>
 <div class="question panel"><div class="q-type">课件 ${q.book}<i></i>${q.kind}<i></i>${q.options.length?'单选':'自评'}<span>${q.origin}</span></div>
 <h1>${q.prompt}</h1>${figure(q.fig,'题图')}
 <div id="quiz-answer">${answerArea(q,a,'quiz')}</div>
 ${questionSource(q,'quiz')}${filmLink(L.get(q.lesson),'quiz')}</div>
 <div class="bottom-tools"><div>${button('prevq',icon('left',18)+'上一题','text-btn',s.pos?'':'disabled')}
 ${button('nextq',(end?'查看结果':'下一题')+icon(end?'check':'right',18),'primary',s.answers[id]?'':'disabled')}</div></div></div>`
}
function questionAct(scope,k,action){
 const onPage=scope==='inline',s=state.session;
 const id=onPage?inline.id:s.ids[s.pos];
 const a=onPage?inline:(s.work??={id,order:s.order[id]});
 if(!onPage&&s.answers[id]||typeof a.right==='boolean')return;
 if(action==='choose')a.pick=+k;
 if(action==='reveal')a.revealed=true;
 else{
  a.right=action==='choose'?+k===0:k==='1';
  if(!onPage){s.answers[id]=a;delete s.work}
  grade(id,a.right)
 }
 if(onPage)$('#inline').innerHTML=inlineExercise();
 else{
  save();
  $('#quiz-answer').innerHTML=answerArea(Q.get(id),a,scope);
  $('[data-act="nextq"]').disabled=!s.answers[id];
  $('.play .meter i').style.width=pct(Object.keys(s.answers).length,s.ids.length)+'%';
  $('.play .meter').setAttribute('aria-valuenow',Object.keys(s.answers).length)
 }
 requestAnimationFrame(()=>{
  const elem=$('.rating')||$('.feedback');
  if(elem&&elem.getBoundingClientRect().bottom>innerHeight-96)elem.scrollIntoView({block:'nearest',behavior:motion()})
 })
}
function shiftQuestion(dir){
 const s=state.session;
 if(!s||dir>0&&!s.answers[s.ids[s.pos]]||dir<0&&!s.pos)return;
 if(s.work){s.drafts??={};s.drafts[s.work.id]=s.work;delete s.work}
 if(s.pos+dir===s.ids.length){
  state.result=s;state.session=null;save();go('result')
 }else{
  s.pos+=dir;
  if(s.drafts?.[s.ids[s.pos]]&&!s.answers[s.ids[s.pos]])s.work=s.drafts[s.ids[s.pos]];
  save();render()
 }
}
function results(){
 const s=state.result;if(!s)return practice();
 const missed=s.ids.filter(id=>!s.answers[id]?.right),n=s.ids.length-missed.length;
 return `<div class="narrow page">${back('home','首页')}
 <div class="summary panel"><span class="app-ic blue">${icon('done',29)}</span><h1>本轮练习完成</h1>
 <p>答对 <b>${n} / ${s.ids.length}</b> 题，正确率 <b>${pct(n,s.ids.length)}%</b></p>
 <div class="actions">${videoRoute(s)?localLink(videoRoute(s),'返回视频','secondary'):''}${returnSlide(s)?localLink(returnSlide(s),'返回课件','secondary'):''}${missed.length?button('retry','重练错题 · '+missed.length+' 题','primary'):''}${localLink('practice/mix','再练一组',missed.length?'secondary':'primary')}</div></div>
 ${subTitle('本轮回顾')+reviewList(s.ids.map(k=>Q.get(k)),s)}</div>`
}
function reviewList(qs,s){
 return `<div class="revisit">${qs.map((q,i)=>{
 const a=s?.answers[q.id],l=L.get(q.lesson);
 return `<details class="panel" id="review-${q.id}"><summary><span class="q-type">${a?(a.right?'答对':'答错'):'错题 '+(i+1)} · 课件 ${q.book} · ${q.kind}${icon('down',18)}</span>${q.prompt}</summary>
 ${figure(q.fig,'题图')}${a&&!a.right&&a.pick!=null?'<p>你的选择　'+q.options[a.pick]+'</p>':''}
 <p>${q.answer}</p><div class="end-row">${localLink('read/'+q.lesson,icon('book',17)+l.title,'sub-link')}
 ${questionSource(q,(s?'result/':'wrong/')+q.id)}
 ${filmLink(l,(s?'result/':'wrong/')+q.id)}
 ${s?'':button('remove:'+q.id,'移出错题本','sub-link')}</div></details>`
 }).join('')}</div>`
}
function wrong(){
 const all=mistakes(),qs=wrongBook?all.filter(q=>q.book===wrongBook):all;
 return `<div class="narrow page"><div class="head-row"><h1>错题本</h1>${state.result?localLink('result','上次练习'+chevron(),'sub-link'):''}</div>
 ${all.length?`<div class="filters">${[['','全部'],...books.map(b=>[b.id,'课件 '+b.id])].map(([id,t])=>button('filter:'+id,t,'select',`aria-pressed="${wrongBook===id}"`)).join('')}</div>
 ${qs.length?`<div class="end-row"><span>再次答对后自动移出</span>${button('redo','重练 '+qs.length+' 题','primary')}</div>${reviewList(qs)}`:'<p>这份课件暂无错题。</p>'}`:empty('done','暂无待复习的错题','做错的选择题和自评没答对的题会出现在这里。','practice','去刷题')}</div>`
}
function stats(){
 const d=activity(),n=questions.filter(q=>state.stats[q.id]).length;
 return `<div class="narrow page">${back('home','首页')}<h1>学习记录</h1>
 <div class="panel stats"><h2>今天</h2><div class="stat-numbers"><span><b>${d.read.length}</b>已读小节</span><span><b>${d.attempts}</b>答题次数</span><span><b>${d.attempts?pct(d.hits,d.attempts)+'%':'—'}</b>正确率</span></div>
 <div class="actions">${localLink('read/'+(state.last||lessons[0].id),'看讲义','secondary')}${button('short','混合练 5 题','primary')}</div></div>
 ${subTitle('复习进度')}<div class="panel stats">
 <div>讲义 <b>${readCount()} / ${lessons.length} 节</b></div>${chart(readCount(),lessons.length)}
 <div>做过的题 <b>${n} / ${questions.length} 题</b></div>${chart(n,questions.length)}
 ${slideStats()}${watchStats()}
 </div>
 <div class="panel records">${localLink('saved',icon('mark',19)+'我的收藏'+chevron())}
 ${localLink('wrong',icon('wrong',19)+'错题本'+chevron())}
 ${state.result?localLink('result',icon('clock',19)+'上次练习'+chevron()):''}
 ${location.protocol!=='file:'?button('pack',icon('download',19)+'<span>'+packText()+'</span>'+chevron()):''}
 ${button('transfer',icon('review',19)+'备份与恢复'+chevron())}</div>
 <p class="hint">${storageOK?'进度保存在当前设备的浏览器里。换设备或清除浏览记录前，可先导出备份。':'浏览器未能保存进度，请在离开前导出备份。'}</p></div>`
}

let pending=null,previous;
function modal(title,body,cls=''){
 dialog.className=cls;
 dialog.innerHTML=`<div class="modal-head"><h2>${title}</h2>${tool('dismiss','关闭','close')}</div><div class="modal-body">${body}</div>`;
 if(!dialog.open)dialog.showModal();
 document.body.classList.add('modal-open')
}
function dismiss(){dialog.close();document.body.classList.remove('modal-open')}
dialog.addEventListener('close',()=>document.body.classList.remove('modal-open'));
dialog.addEventListener('click',e=>{
 if(e.target===dialog&&(e.clientX<dialog.getBoundingClientRect().left||e.clientX>dialog.getBoundingClientRect().right||e.clientY>dialog.getBoundingClientRect().bottom||e.clientY<dialog.getBoundingClientRect().top))dismiss()
});
function zoom(k,key){
 modal('课件原图',`${figureSource(k,key)}<div class="zoom-box">${button('enlarge','<img alt="课件原图" src="'+asset('fig/'+k+'.png')+'">','','aria-label="切换图片大小"')}</div>`,'viewer')
}
function changeFont(n){
 state.font=Math.max(16,Math.min(24,state.font+n));save();
 $('.reader').style.setProperty('--reading',state.font+'px');
 $('.reader').dataset.large=String(state.font>20);
 modal('正文字号',`<div class="font-line">${button('smaller',icon('minus'),'secondary','aria-label="减小字号"')}<b style="font-size:${state.font}px">肽键 · ${state.font}</b>${button('bigger',icon('plus'),'secondary','aria-label="增大字号"')}</div>`)
}
function backup(){
 const out={version:1,videos:state.videos,slides:state.slides,read:lessons.filter(l=>state.read[l.id]).map(l=>l.id),stars:state.stars,stats:state.stats,last:state.last,days:state.days};
 const url=URL.createObjectURL(new Blob([JSON.stringify(out)],{type:'application/json'}));
 const a=document.createElement('a');a.download='蛋白质化学-'+today()+'.json';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function importData(raw){
 const data=JSON.parse(raw);
 if(data.version!==1||!Array.isArray(data.read)||!Array.isArray(data.stars)||typeof data.stats!=='object')throw Error();
 const out=fresh(),count=x=>Number.isSafeInteger(x)&&x>=0?x:0;
 out.slides=cleanSlides(data.slides);
 out.videos=cleanVideos(data.videos);
 out.stars=Array.from(new Set(data.stars.filter(id=>L.has(id))));
 for(let id of data.read)if(L.has(id))out.read[id]=true;
 if(L.has(data.last)){out.last=data.last;out.perBook[L.get(data.last).book]=data.last}
 for(let q of questions){
   const s=data.stats[q.id];if(!s||!count(s.attempts))continue;
   out.stats[q.id]={attempts:count(s.attempts),hits:Math.min(s.attempts,count(s.hits)),time:count(s.time),wrong:!!s.wrong}
 }
 for(let [date,d] of Object.entries(data.days||{})){
   if(/^\d{4}-\d\d-\d\d$/.test(date)&&Array.isArray(d.read))out.days[date]={read:d.read.filter(id=>L.has(id)),attempts:count(d.attempts),hits:Math.min(count(d.attempts),count(d.hits))}
 }
 previous=out;
 modal('恢复学习记录？',`<p>备份含 ${readCountFrom(out)} 节已读、${slideTotals(out.slides).views} 页课件、视频观看时长 ${filmTime(Math.round(totalSeen(out.videos)))}、${Object.keys(out.stats).length} 道已答题。恢复会覆盖此设备当前的学习记录，并结束当前练习。</p><div class="actions">${button('dismiss','取消','secondary')+button('restore','确认恢复','primary')}</div>`)
}
const readCountFrom=s=>Object.keys(s.read).length;
function render(keep=false){
 const [p,a,b]=parseRoute(),name=p||'home';
 activeSlides?.destroy();
 activeVideo?.destroy();
 const scroll=window.scrollY;
 if(dialog.open)dismiss();
 if(!keep){
  setup=null;
  if(!['slides','read','videos'].includes(name))inline=null;
  if(name!=='wrong')wrongBook='';
  else if(a==='book'&&B.has(b))wrongBook=b;
  else if(Q.has(a))wrongBook=Q.get(a).book
 }
 const screens={home,library,videos:()=>videoScreen(a,b),slides:()=>B.has(a)?slideReader(a,b):slideShelf(),stats,saved,search:searchPage,book:()=>B.has(a)?toc(B.get(a),b):library(),
 read:()=>L.has(a)?reader(L.get(a),b):library(),practice:()=>practice(a,b),wrong,quiz,result:results};
 let view=Object.hasOwn(screens,name)?name:'home';
 if(view==='read'&&!L.has(a))view='library';
 if(view==='quiz'&&!state.session)view=state.result?'result':'practice';
 if(view==='result'&&!state.result)view='practice';
 shell(view);
 main.innerHTML=screens[view]();
 document.title=(main.querySelector('h1')?.textContent||'复习')+' · 蛋白质化学';
 if(!keep){window.scrollTo(0,0);if(view==='search')$('#find').focus({preventScroll:true})}
 else window.scrollTo(0,scroll);
 if(view==='slides'&&B.has(a))mountSlides();
 if(view==='videos')mountVideo();
 restoreDetails(view,a);
 lastRoute=view
}
function motion(){return matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}
window.addEventListener('hashchange',()=>render());
window.addEventListener('pagehide',()=>{activeVideo?.flush();activeSlides?.flush();save()});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='find'){term=el.value;$('#matches').innerHTML=matches()}
 if(el.id==='draft'){
  if(el.dataset.scope==='inline')inline.text=el.value;
  else{const s=state.session,id=s.ids[s.pos];s.work??={id,order:s.order[id]};s.work.text=el.value;save()}
 }
});
document.addEventListener('change',async e=>{
 if(e.target.id!=='import'||!e.target.files.length)return;
 try{let f=e.target.files[0];if(f.size>2e6)throw Error();importData(await f.text())}
 catch{announce('无法读取，请选择本站导出的备份文件')}
});
document.addEventListener('click',e=>{
 const link=e.target.closest('a');
 if(link)slideClick(link);
 if(link&&dialog.open)dismiss();
 if(link&&link.hash&&link.href===location.href){e.preventDefault();window.scrollTo(0,0);return}
 const btn=e.target.closest('button[data-act]');if(!btn||btn.disabled)return;
 const [act,x,y]=btn.dataset.act.split(':');
 if(/^v[A-Z]/.test(act)){activeVideo?.action(act,x);return}
 if(/^s[A-Z]/.test(act)){slideAction(act,x,y,e);return}
 switch(act){
  case 'layout':state.view=x;save();render(true);break;
  case 'term':term=x;$('#find').value=term;$('#matches').innerHTML=matches();break;
  case 'dismiss':dismiss();break;
  case 'zoom':zoom(x,btn.closest('details')?.id.slice(7));break;
  case 'enlarge':btn.classList.toggle('large');break;
  case 'read':setRead(x,!state.read[x]);render(true);break;
  case 'star':
   if(state.stars.includes(x))state.stars=state.stars.filter(k=>k!==x);else state.stars.unshift(x);
   save();btn.outerHTML=starButton(L.get(x));announce(state.stars.includes(x)?'已加入我的收藏':'已取消收藏');break;
  case 'contents':modal(B.get(L.get(x).book).short,lessonList(B.get(L.get(x).book).lessons,false,x),'directory');$('.directory .on')?.scrollIntoView({block:'center'});break;
  case 'ahead':{
   const l=L.get(x),b=B.get(l.book),next=b.lessons[l.page-2];setRead(x);
   if(next)go('read/'+next.id);
   else{const first=b.lessons.find(v=>!state.read[v.id]);state.last=first?.id||books[+b.id]?.lessons[0]?.id||x;save();go('book/'+l.book);announce(first?'本节已读，本册还有未读小节':'已读完本册讲义')}
   break
  }
  case 'font':changeFont(0);break;
  case 'smaller':changeFont(-1);break;
  case 'bigger':changeFont(1);break;
  case 'pick':setup.ids=setup.mode==='single'?[x]:setup.ids.includes(x)?setup.ids.filter(k=>k!==x):setup.ids.concat(x);render(true);break;
  case 'allbooks':setup.ids=setup.ids.length===books.length?[]:books.map(b=>b.id);render(true);break;
  case 'count':setup.count=+x;render(true);break;
  case 'kind':setup.kind=x;render(true);break;
  case 'unseen':setup.unseen=!setup.unseen;render(true);break;
  case 'start':start(draw(pool(),setup.count),setup.mode==='mix'?'混合刷题':'课件 '+setup.ids[0]);break;
  case 'short':start(draw(questions,5),'混合刷题');break;
  case 'resume':dismiss();go('quiz');break;
  case 'replace':dismiss();start(pending.ids,pending.label,true,pending.from);break;
  case 'exit':go(videoRoute(state.session)||returnSlide(state.session)||'home');announce('练习进度已保存');break;
  case 'choose':case 'rate':case 'reveal':questionAct(x,y,act);break;
  case 'prevq':shiftQuestion(-1);break;
  case 'nextq':shiftQuestion(1);break;
  case 'retry':start(shuffle(state.result.ids.filter(k=>!state.result.answers[k].right)),'错题重练');break;
  case 'filter':wrongBook=x;history.replaceState(null,'',href('wrong'+(x?'/book/'+x:'')));render(true);break;
  case 'redo':start(shuffle(mistakes().filter(q=>!wrongBook||q.book===wrongBook).map(q=>q.id)),'错题重练');break;
  case 'remove':state.stats[x].wrong=false;save();render(true);announce('已移出错题本');break;
  case 'pack':packDialog();break;
  case 'preload':preload();break;
  case 'transfer':modal('备份与恢复',`<p>可迁移视频观看进度、课件浏览记录、已读小节、收藏、答题和错题记录。正在做的题组和草稿只留在此设备。</p><div class="actions">${button('export','导出备份','primary')}<label class="secondary">导入备份<input id="import" type="file" accept=".json,application/json" hidden></label></div>`);break;
  case 'export':backup();break;
  case 'restore':state=previous;previous=null;save();render();announce('已恢复学习记录');break;
 }
});
render();
if(!storageOK)announce('当前浏览器无法保存学习进度');
