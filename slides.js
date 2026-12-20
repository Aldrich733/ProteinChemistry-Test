'use strict';
// Page numbers are always one-based, exactly as in the original PDF.
const decks=window.LECTURES;
const slideCount=id=>decks[id].pages.length;
const slideTotal=Object.values(decks).reduce((n,d)=>n+d.pages.length,0);
const slideInfo=(id,n)=>decks[id].pages[n-1];
const validSlide=(id,n)=>Object.hasOwn(decks,id)&&Number.isInteger(+n)&&+n>=1&&+n<=slideCount(id);
const slidePath=(id,n)=>'slides/'+id+'/'+n;
const slideImage=(id,n)=>'slides/'+id+'-'+String(n).padStart(3,'0')+'.jpg?v='+decks[id].rev;
const slidePDF=(id,n)=>'slides/'+id+'.pdf?v='+decks[id].rev+'#page='+n;
const slideEntry=id=>state.slides.books[id]||{page:1,seen:[],clicks:0};
const slideTotals=(s=state.slides)=>Object.values(s.books).reduce((a,b)=>({views:a.views+b.seen.length,clicks:a.clicks+b.clicks}),{views:0,clicks:0});
function cleanSlides(data){
 const out={last:'',books:{}};
 for(const id of Object.keys(decks)){
  const r=data?.books?.[id];
  if(!r)continue;
  const seen=Array.isArray(r.seen)?r.seen.filter(n=>Number.isInteger(n)&&validSlide(id,n)):[];
  out.books[id]={page:validSlide(id,r.page)?+r.page:1,seen:[...new Set(seen)],clicks:Number.isSafeInteger(r.clicks)&&r.clicks>=0?r.clicks:0};
  if(data.last===id)out.last=id
 }
 return out
}
function recordSlide(id,n,click=false,seen=false){
 if(!validSlide(id,n))return;
 const s=state.slides, r=s.books[id]??=slideEntry(id);
 s.last=id;r.page=n;
 if(click)r.clicks++;
 if(seen&&!r.seen.includes(n))r.seen.push(n);
 save()
}
function sourcePages(l){
 return l.source.split('、').flatMap(part=>{
  const [a,b=a]=part.split('-').map(Number);
  return Array.from({length:b-a+1},(_,i)=>a+i)
 })
}
const figPage=key=>Number(key?.match(/^\d\d-(\d+)/)?.[1]||0);
function questionPage(q){
 return decks[q.book].anchors[q.id]
}
function sourceLink(id,n,label,origin='',cls='sub-link'){
 return localLink(slidePath(id,n)+(origin?'/'+origin:''),icon('slides',18)+label,cls+' slide-link')
}
function questionSource(q,origin){
 const n=questionPage(q);
 return sourceLink(q.book,n,'课件第 '+n+' 页',origin)
}
function figureSource(k,key){
 const n=figPage(k),id=k.slice(0,2);
 if(!validSlide(id,n))return '';
 const [p,a,b]=parseRoute();
 let origin=p==='read'&&L.has(a)?'read/'+a+(b==='quiz'?'/quiz':''):p==='book'?'book/mind':p;
 if((p==='wrong'||p==='result')&&Q.has(key))origin+='/'+key;
 return sourceLink(id,n,'查看课件第 '+n+' 页',origin)
}
function slideBack(id){
 const [,,,from,key,extra]=parseRoute();
 if(from==='quiz'&&state.session)return ['quiz','返回答题'];
 if(from==='read'&&L.has(key))return ['read/'+key+(extra==='quiz'?'/quiz':''),'返回讲义'];
 if(from==='wrong'||from==='result'&&state.result)return [from+(Q.has(key)?'/'+key:''),from==='wrong'?'错题本':'本轮回顾'];
 if(from==='book')return key==='mind'?['book/'+id+'/mind','思维导图']:['book/'+id,'讲义目录'];
 return ['slides','课件']
}
function slideStats(){
 const {views,clicks}=slideTotals();
 return `<a class="slide-stat" href="#/slides"><span>原始课件 <b>${views} / ${slideTotal} 页</b></span><span>${clicks} 次点击${chevron()}</span></a>${chart(views,slideTotal)}`
}
function slideShelf(){
 const {views,clicks}=slideTotals(),last=state.slides.last;
 const resume=last&&slideEntry(last).page;
 return `<div class="narrow page slide-shelf">
 <div class="head-row"><h1>课件阅读</h1>${button('sIndex:ask','课堂原题'+chevron(),'sub-link')}</div>
 <section class="slide-intro">
 <div class="slide-status"><b>已浏览 ${views} / ${slideTotal} 页</b>${button('sStats',clicks+' 次点击'+chevron(),'sub-link')}</div>${chart(views,slideTotal)}
 ${last?localLink(slidePath(last,resume),`<img src="${slideImage(last,resume)}" alt=""><div><small>继续阅读 · 课件 ${last} 第 ${resume} 页</small><b>${esc(slideInfo(last,resume).title)}</b></div>${icon('arrow',22)}`,'slide-continue') :''}
 </section>
 <div class="panel slide-list">${books.map(b=>{
 const id=b.id, r=slideEntry(id);
 return `<div class="slide-row">
 ${localLink(slidePath(id,r.page),`<span class="slide-cover theme-${id}"><img alt="" src="${art(b)}"><b>${id}</b></span>
 <div><h2>${b.short}</h2><small>${r.seen.length?'已看 '+r.seen.length+' / ':''}${slideCount(id)} 页${state.slides.books[id]?' · 上次第 '+r.page+' 页':''}</small>
 ${r.seen.length?chart(r.seen.length,slideCount(id)):''}</div>`,'slide-title')}
 ${button('sIndex:toc:'+id,icon('list',20)+'目录','sub-link',`aria-label="课件 ${id} 目录"`)}
 </div>`
 }).join('')}</div>
 <div class="slide-shortcuts">${button('sIndex:chart',icon('grid',18)+'图表与公式','sub-link')+localLink('practice/mix',icon('shuffle',19)+'混合刷题','sub-link')}</div></div>`
}
function showSlideStats(){
 modal('课件浏览记录',`<div class="slide-log">${books.map(b=>{
 const s=slideEntry(b.id);
 return `<div><b>${b.short}</b><span>${s.seen.length} 页 · ${s.clicks} 次点击</span></div>`
 }).join('')}</div><p class="hint">每页显示满半秒计入浏览，重复阅读只算一页。进入课件、翻页、拖动滑块、跳页、放大和打开 PDF 各计一次点击。记录仅保存在当前浏览器。</p>`)
}
const askedPages=Object.entries(decks).flatMap(([id,d])=>d.pages.flatMap((p,i)=>(p.ask||[]).map(q=>[id,i+1,q])));
let activeSlides=null;
function indexSlides(mode,id){
 const current=activeSlides;
 const scoped=id||current?.id;
 const options=[...(scoped?[['toc','目录']]:[]),['chart','图表与公式'],['ask','课堂原题']];
 const heading=scoped&&mode!=='ask'?'课件 '+scoped+' · '+B.get(scoped).short:'全部课件';
 const tabs=options.map(([key,title])=>button('sIndex:'+key+':'+(scoped||''),title,key===mode?'on':'',`aria-pressed="${key===mode}"`)).join('');
 modal(heading,`<div class="segment slide-modes">${tabs}</div>
 <label class="searchbox">${icon('search',19)}<input type="search" autocomplete="off" placeholder="输入页码或关键词" aria-label="搜索课件页" id="slide-search"></label>
 <div class="slide-results"></div>`,'slide-directory');
 const rows=$('.slide-results'),field=$('#slide-search');
 function update(){
  const term=field.value.trim().toLowerCase(),num=/^\d+$/.test(term)?Number(term):0;
  let items=[];
  if(mode==='ask')items=askedPages.map(([k,n,q])=>[k,n,plain(Q.get(q).prompt),q]);
  else for(const k of scoped?[scoped]:Object.keys(decks)){
   const d=decks[k];
   if(!term&&mode==='toc')items.push(...d.sections.map(([n,t])=>[k,n,t]));
   else for(const [i,pg] of d.pages.entries())if(mode!=='chart'||pg.chart)items.push([k,i+1,pg.title])
  }
  rows.innerHTML=items.filter(([k,n,t])=>num?n===num:(t+' '+slideInfo(k,n).title).toLowerCase().includes(term)).map(([k,n,t,q])=>{
   const here=current?.id===k&&current.n===n;
   const label=`<span>${!scoped||mode==='ask'?'课件 '+k+' · ':''}第 ${n} 页</span><b>${esc(t)}</b>`;
   return `<div class="${here?'here':''}">${button('sJump:'+k+':'+n,label,'slide-match')}\n${q?button('sAsk:'+q,'练这题','sub-link'):chevron()}</div>`
  }).join('')||'<p class="hint">没有匹配的课件页</p>';
  dialog.scrollTop=0
 }
 field.addEventListener('input',update);
 field.addEventListener('keydown',e=>{if(e.key==='Enter'&&rows.querySelectorAll('.slide-match').length===1)rows.querySelector('.slide-match').click()});
 update()
}
function slideReader(id,start){
 const n=validSlide(id,start)?+start:slideEntry(id).page, total=slideCount(id);
 const [url,label]=slideBack(id);
 const pages=decks[id].pages.map((p,i)=>`<section class="leaf" data-n="${i+1}">
 <button class="sheet" data-act="sZoom:${i+1}" aria-label="放大第 ${i+1} 页"><img width="1440" height="1080" alt="${esc(p.title)}" decoding="async"></button>
 <div class="leaf-caption"><span>${i+1}</span><b>${esc(p.title)}</b>
 ${button('sLinks:'+(i+1),icon('layers',16)+'相关','sub-link',`aria-label="第 ${i+1} 页相关内容"`)}</div>
 </section>`).join('');
 return `<div class="slide-reader" data-book="${id}" data-start="${n}">
 <header class="slide-head"><div>${back(url,label)}<h1>${B.get(id).short}</h1>
 ${button('sIndex:toc',icon('list',20)+'目录','sub-link')}</div></header>
 <div class="slide-flow" tabindex="0" aria-label="课件 ${id} 连续阅读"><div class="slide-stack">${pages}</div>
 <div class="slide-end">已到最后一页${localLink('slides','全部课件'+chevron(),'sub-link')}</div></div>
 <footer class="slide-dock"><div class="scrub">
 ${tool('sStep:-1','上一页','left')}<input type="range" id="slide-range" aria-label="拖动翻页" min="1" max="${total}" step="1" value="${n}">
 ${tool('sStep:1','下一页','right')}${button('sNumber',`<strong id="slide-no">${n}</strong> / ${total}`,'s-number','aria-label="输入页码跳转"')}
 </div><div class="slide-commands">
 ${button('sLearn',icon('book',19)+'讲义','text-btn')}
 ${button('sPractice',icon('pen',19)+'<span>刷题</span>','text-btn')}
 ${button('sWrong',icon('wrong',19)+'错题本','text-btn')}
 ${button('sIndex:chart',icon('grid',18)+'图表','text-btn')}
 <a href="${slidePDF(id,n)}" target="_blank" rel="noopener" class="text-btn original-pdf">${icon('pdf',18)}PDF</a>
 </div></footer></div>`
}
// Keep only a small window of decoded pages on mobile. The unloaded pages
// reserve identical space so that a fast scrub never shifts the scrollbar.
function mountSlides(){
 const root=$('.slide-reader'),flow=$('.slide-flow'),range=$('#slide-range');
 const id=root.dataset.book, cells=$$('.leaf'),total=cells.length;
 const c=activeSlides={id,n:+root.dataset.start};
 const suffix=parseRoute().slice(3).join('/');
 const loaded=new Set();
 let stride=0,frame=0,dwell,settle,preview,slider=false,flowHeight=0;
 function syncUrl(){
  if(activeSlides!==c||parseRoute()[0]!=='slides')return;
  const url=href(slidePath(id,c.n)+(suffix?'/'+suffix:''));
  if(location.hash!==url)history.replaceState(null,'',url)
 }
 function viewed(){
  clearTimeout(dwell);
  const n=c.n, img=cells[n-1].querySelector('img');
  if(slider||document.hidden||!img.naturalWidth||slideEntry(id).seen.includes(n))return;
  dwell=setTimeout(()=>{
   if(activeSlides===c&&c.n===n&&!document.hidden&&!slider)recordSlide(id,n,false,true)
  },500)
 }
 function load(i){
  const el=cells[i-1],img=el.querySelector('img');
  el.classList.remove('failed');
  img.onload=()=>{el.classList.add('shown');if(i===c.n)viewed()};
  img.onerror=()=>{if(loaded.has(i))el.classList.add('failed')};
  loaded.add(i);
  img.src=slideImage(id,i)
 }
 function show(n,force=false){
  if(!force&&n===c.n)return;
  cells[c.n-1].classList.remove('current');
  c.n=n;cells[n-1].classList.add('current');
  range.value=n;range.setAttribute('aria-valuetext',`第 ${n} 页，共 ${total} 页`);
  $('#slide-no').textContent=n;
  $('[data-act="sStep:-1"]').disabled=n===1;
  $('[data-act="sStep:1"]').disabled=n===total;
  $('.original-pdf').href=slidePDF(id,n);
  $('[data-act="sPractice"] span').textContent=slideInfo(id,n).ask?'原题':'刷题';
  for(const i of loaded)if(i<n-5||i>n+7){
   const el=cells[i-1], img=el.querySelector('img');
   loaded.delete(i);img.onload=img.onerror=null;img.removeAttribute('src');
   el.classList.remove('shown','failed')
  }
  // The scrubber may traverse 166 pages in one drag. Fetch only when the
  // thumb pauses or is released, not one network window per input event.
  clearTimeout(preview);
  function fill(offsets){
   for(const offset of offsets){
    const i=n+offset;
    if(i>0&&i<=total&&!loaded.has(i))load(i)
   }
  }
  if(slider)preview=setTimeout(()=>fill([0,1]),100);
  else fill([0,1,2,3,-1,4,-2]);
  clearTimeout(settle);
  settle=setTimeout(()=>{if(!slider){recordSlide(id,c.n);syncUrl()}},160);
  viewed()
 }
 function position(){
  if(activeSlides!==c)return;
  const next=cells[1].getBoundingClientRect().top-cells[0].getBoundingClientRect().top;
  if(next<=0)return;
  const changed=Math.abs(next-stride)>.01||flowHeight!==flow.clientHeight&&c.n===total;
  flowHeight=flow.clientHeight;
  stride=next;
  flow.style.setProperty('--last-space',Math.max(0,flow.clientHeight-stride-12)+'px');
  if(changed)flow.scrollTop=(c.n-1)*stride
 }
 function tracking(){
  frame=0;
  // WebKit may emit scroll after clamping scrollTop but before ResizeObserver.
  // Measure the new geometry first, keeping the same page on rotation.
  if(Math.abs(cells[0].getBoundingClientRect().height-stride)>.01||flowHeight!==flow.clientHeight)position();
  if(!slider&&stride>0)show(Math.min(total,Math.max(1,Math.round(flow.scrollTop/stride)+1)))
 }
 function jump(n,click=true){
  if(!validSlide(id,n))return;
  flow.scrollTop=(n-1)*stride;
  show(n,click);
  if(click){recordSlide(id,n,true);syncUrl()}
 }
 c.jump=jump;
 c.retry=load;
 c.flush=()=>{recordSlide(id,c.n);syncUrl()};
 function slideKeys(e){
  if(dialog.open||e.target===range||e.altKey||e.metaKey||e.ctrlKey)return;
  const move={ArrowLeft:c.n-1,ArrowRight:c.n+1,PageDown:c.n+1,PageUp:c.n-1,Home:1,End:total}[e.key];
  if(Number.isInteger(move)){e.preventDefault();jump(move)}
 }
 function visibility(){
  if(document.hidden)c.flush();
  viewed()
 }
 const resize=new ResizeObserver(position);
 c.destroy=()=>{
  resize.disconnect();clearTimeout(dwell);clearTimeout(settle);clearTimeout(preview);cancelAnimationFrame(frame);
  document.removeEventListener('keydown',slideKeys);
  document.removeEventListener('visibilitychange',visibility);
  recordSlide(id,c.n);activeSlides=null
 };
 flow.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(tracking)},{passive:true});
 range.addEventListener('input',()=>{slider=true;jump(+range.value,false)});
 range.addEventListener('change',()=>{slider=false;jump(+range.value);viewed()});
 range.addEventListener('pointercancel',()=>{slider=false;show(c.n,true)});
 document.addEventListener('visibilitychange',visibility);
 document.addEventListener('keydown',slideKeys);
 resize.observe(flow);
 position();show(c.n,true);recordSlide(id,c.n);syncUrl()
}
function jumpToSlide(id,n){
 if(dialog.open)dismiss();
 if(activeSlides?.id===id)activeSlides.jump(n);
 else{recordSlide(id,n,true);go(slidePath(id,n))}
}
function numberPrompt({id,n}){
 modal('跳到指定页',`<form class="slide-jump"><label>第 <input aria-label="页码" required type="number" inputmode="numeric" min="1" max="${slideCount(id)}" value="${n}"> / ${slideCount(id)} 页</label><button type="submit" class="primary">前往</button></form>`);
 const field=$('.slide-jump input');
 field.focus();field.select();
 field.form.onsubmit=e=>{e.preventDefault();jumpToSlide(id,+field.value)}
}
function zoomSlide(c,n,e){
 const img=$('.leaf[data-n="'+n+'"] img');
 if(!img.naturalWidth){c.retry(n);return}
 const box=img.getBoundingClientRect();
 const x=e.detail?(e.clientX-box.left)/box.width:.5,y=e.detail?(e.clientY-box.top)/box.height:.5;
 c.jump(n);
 modal('课件 '+c.id+' · 第 '+n+' 页',`<div class="zoom-box">${button('enlarge',`<img alt="${esc(slideInfo(c.id,n).title)}" src="${slideImage(c.id,n)}">`,'large','aria-label="切换图片大小"')}</div>`,'viewer slide-viewer');
 const wrap=$('.zoom-box'),pic=wrap.querySelector('img');
 function focus(){
  wrap.scrollLeft=pic.clientWidth*x-wrap.clientWidth/2;
  wrap.scrollTop=pic.clientHeight*y-wrap.clientHeight/2
 }
 if(pic.complete)focus();else pic.onload=focus
}
function slideMatches(id,n){
 const b=B.get(id), page=slideInfo(id,n), asked=page.ask||[];
 const lessonsHere=b.lessons.filter(l=>sourcePages(l).includes(n)||asked.some(k=>Q.get(k).lesson===l.id));
 const found=new Set(lessonsHere.map(l=>l.id));
 const qs=b.questions.filter(q=>questionPage(q)===n||q.fig.some(key=>figPage(key)===n)||
  (found.has(q.lesson)&&q.origin!=='课件提问'));
 return {b,page,lessonsHere,qs,asked}
}
function relatedSlides(c,mode){
 const {id,n}=c,{b,page,lessonsHere,qs,asked}=slideMatches(id,n);
 const from=slidePath(id,n);
 const link=l=>localLink('read/'+l.id+'/'+from,icon('book',18)+'<span>'+l.title+'</span>'+chevron());
 if(mode==='sLearn'&&lessonsHere.length===1){go('read/'+lessonsHere[0].id+'/'+from);return}
 const wrong=mistakes().filter(q=>q.book===id);
 const here=wrong.filter(q=>qs.includes(q));
 const act=(cmd,ic,label)=>button(cmd,icon(ic,18)+'<span>'+label+'</span>'+chevron());
 const route=(path,ic,label)=>localLink(path,icon(ic,18)+'<span>'+label+'</span>'+chevron());
 const heads=`<p class="hint">课件 ${id} · 第 ${n} 页</p>`;
 let body='';
 if(['sLearn','sLinks'].includes(mode)){
  body+=lessonsHere.length?lessonsHere.map(link).join(''):route('book/'+id,'book','本册讲义目录')
 }
 if(['sPractice','sLinks'].includes(mode)){
  for(const key of asked)body+=act('sAsk:'+key,'pen','课堂原题 · '+esc(plain(Q.get(key).prompt)));
  if(qs.length&&qs.some(q=>!asked.includes(q.id)))body+=act('sDraw:here','pen','练本页相关题 · '+qs.length+' 题');
  body+=act('sDraw:book','shuffle','本册随机抽 5 题');
  if(mode==='sPractice')body+=route('practice/single/'+id,'layers','按课件刷题')+route('practice/mix','shuffle','混合刷题')
 }
 if(['sWrong','sLinks'].includes(mode)){
  if(here.length)body+=act('sDraw:wrong','review','重练本页错题 · '+here.length+' 题');
  if(mode==='sWrong'&&wrong.length)body+=act('sDraw:wrongBook','review','重练本册错题 · '+wrong.length+' 题');
  body+=route('wrong/book/'+id,'wrong','本册错题 · '+wrong.length+' 题');
  if(mode==='sWrong')body+=route('wrong','wrong','全部错题本')
 }
 if(mode==='sLinks'){
  const related=lessonsHere[0]||L.get(qs[0]?.lesson);
  body+=related?filmLink(related,from,'相关视频讲解'):route(filmPath(id)+'/resume/'+from,'video','本册视频讲解');
  body+=route('slides','slides','全部课件');
  body+=route('book/'+id+'/mind','layers','本册思维导图');
  for(const ref of page.related||[]){
   const [k,p]=ref.split('/');
   body+=act('sJump:'+k+':'+Number(p),'slides','课件 '+k+' 第 '+Number(p)+' 页 · '+esc(slideInfo(k,+p).title))
  }
 }
 const name={sLearn:'相关讲义',sPractice:'刷题',sWrong:'错题本',sLinks:page.title}[mode];
 modal(esc(name),heads+'<div class="slide-related">'+body+'</div>','slide-popup')
}
function slideAction(act,x,y,e){
 const c=activeSlides;
 if(act==='sIndex'){indexSlides(x,y);return}
 if(act==='sStats'){showSlideStats();return}
 if(act==='sJump'){jumpToSlide(x,+y);return}
 if(act==='sAsk'){
  const q=Q.get(x);
  dismiss();
  start([x],'课堂原题',false,c?slidePath(c.id,c.n):slidePath(q.book,questionPage(q)));
  return
 }
 if(!c)return;
 const {id,n}=c;
 switch(act){
  case 'sStep':c.jump(n+Number(x));break;
  case 'sNumber':numberPrompt(c);break;
  case 'sZoom':zoomSlide(c,+x,e);break;
  case 'sLinks':if(+x!==n)c.jump(+x);relatedSlides(c,act);break;
  case 'sLearn':case 'sPractice':case 'sWrong':relatedSlides(c,act);break;
  case 'sDraw':{
   const {b,qs}=slideMatches(id,n);
   const wrong=mistakes().filter(q=>q.book===id);
   const pool={here:qs,book:b.questions,wrong:wrong.filter(q=>qs.includes(q)),wrongBook:wrong}[x];
   dismiss();
   start(draw(pool,x==='book'?5:pool.length),x.startsWith('wrong')?'错题重练':'课件 '+id,false,slidePath(id,n));
   break
  }
 }
}
function slideClick(link){
 if(link.classList.contains('original-pdf')&&activeSlides){
  recordSlide(activeSlides.id,activeSlides.n,true);return
 }
 const m=link.hash.match(/^#\/slides\/(0[1-5])\/(\d+)(?:\/|$)/);
 if(m)recordSlide(m[1],+m[2],true)
}
function returnSlide(round){
 const [prefix,id,n]=(round?.from||'').split('/');
 return prefix==='slides'&&validSlide(id,n)?slidePath(id,+n):''
}
function guideBack(){
 const [,,,id,n]=parseRoute();
 return validSlide(id,n)?slidePath(id,+n):''
}
function restoreDetails(p,id){
 if(!['wrong','result'].includes(p)||!Q.has(id))return;
 const el=document.getElementById('review-'+id);
 if(el){el.open=true;el.scrollIntoView({block:'center'})}
}
