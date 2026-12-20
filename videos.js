'use strict';
const films=window.FILMS;
const videoIDs=Object.keys(films);
const filmLength=videoIDs.reduce((n,id)=>n+films[id].duration,0);
const videoRates=[.75,1,1.25,1.5,2];
const filmPath=id=>'videos/'+id;
const videoSrc=(id,ext='mp4')=>'videos/'+id+'.'+ext+'?v='+films[id].rev;
const filmTime=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const videoEntry=id=>state.videos.books[id]||{position:0,ranges:[]};
const durationSeen=r=>r.ranges.reduce((s,[a,b])=>s+b-a,0);
const totalSeen=(data=state.videos)=>Object.values(data.books).reduce((n,r)=>n+durationSeen(r),0);
const watchPoint=(id,t)=>Math.min(films[id].duration,Math.max(0,Number.isFinite(t)?t:0));
const partAt=(id,t)=>Math.max(0,films[id].parts.filter(c=>c.at<=t+.005).length-1);
const resumeAt=id=>videoEntry(id).position>=films[id].duration-.25?0:videoEntry(id).position;
const videoPct=id=>Math.min(100,Math.round(durationSeen(videoEntry(id))/films[id].duration*100));
const videoRoute=round=>/^videos\/0[1-5]$/.test(round?.from)?round.from:'';
let activeVideo=null;
// Union of actual playback ranges. Seeking across an unseen interval never marks it watched.
function videoRanges(id,ranges){
 const result=[];
 const list=ranges.filter(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)).map(r=>r.map(n=>watchPoint(id,Math.round(n*1000)/1000))).sort((a,b)=>a[0]-b[0]);
 for(const [a,b] of list){
  if(a>=b)continue;
  const prev=result[result.length-1];
  if(prev&&a<=prev[1]+.05)prev[1]=Math.max(prev[1],b);
  else result.push([a,b])
 }
 return result
}
function cleanVideos(data){
 const out={last:'',books:{},rate:videoRates.includes(data?.rate)?data.rate:1};
 for(const id of videoIDs){
  const r=data?.books?.[id];
  if(!r||typeof r!=='object')continue;
  out.books[id]={position:watchPoint(id,r.position),ranges:videoRanges(id,Array.isArray(r.ranges)?r.ranges:[])};
  if(data.last===id)out.last=id
 }
 return out
}
function watchStats(){
 const n=totalSeen();
 return localLink('videos','<span>视频讲解 <b>'+filmTime(Math.round(n))+' / '+filmTime(Math.round(filmLength))+'</b></span>'+chevron(),'slide-stat')+chart(Math.round(n),Math.round(filmLength))
}
function continueVideo(){
 const id=state.videos.last;
 if(!id||!resumeAt(id))return '';
 return localLink(filmPath(id),icon('video',19)+'<b>继续观看</b><span>'+B.get(id).short+' · '+filmTime(resumeAt(id))+'</span>'+chevron(),'resume v-resume')
}
// Preserve the last second if already inside a related section, otherwise go to its start.
function filmLink(l,origin='',label='视频讲解'){
 const id=l.book,parts=films[id].parts;
 const i=partAt(id,resumeAt(id));
 const match=parts.findIndex(c=>c.ids[0]===l.id);
 const n=parts[i].ids.includes(l.id)?'resume':1+(match>=0?match:parts.findIndex(c=>c.ids.includes(l.id)));
 return localLink(filmPath(id)+'/'+n+(origin?'/'+origin:''),icon('video',18)+label,'sub-link film-link')
}
function filmBack(){
 const [,,,from,key,extra]=parseRoute();
 if(from==='read'&&L.has(key))return back('read/'+key+(extra==='quiz'&&state.session?'/quiz':''),'返回讲义');
 if(from==='quiz'&&state.session)return back('quiz','返回答题');
 if(from==='slides'&&validSlide(key,extra))return back(slidePath(key,+extra),'返回课件');
 if(from==='book'&&B.has(key))return back('book/'+key,'返回讲义目录');
 if(['result','wrong'].includes(from)&&Q.has(key))return back(from+'/'+key,from==='wrong'?'返回错题本':'返回本轮回顾');
 return ''
}
function videoScreen(id,marker){
 id=B.has(id)?id:state.videos.last||'01';
 const f=films[id],start=f.parts[Number(marker)-1]?.at??resumeAt(id);
 const n=partAt(id,start),rate=state.videos.rate;
 return `<div class="wrap page film-page" data-film="${id}" data-start="${start}">
 ${filmBack()}
 <div class="head-row"><h1>视频讲解</h1><span class="v-total">已看 <b id="film-total">${filmTime(Math.round(totalSeen()))}</b> / 30:00</span></div>
 <div class="film-grid">
 <section class="film-main">
 <div class="film-player panel">
 <div class="film-frame">
 <video id="film" controls playsinline webkit-playsinline preload="metadata" poster="${videoSrc(id,'jpg')}" src="${videoSrc(id)}" aria-label="${B.get(id).short}"></video>
 ${button('vPlay',icon('vplay',25)+'<span>'+(start?'从 '+filmTime(start)+' 播放':'开始播放')+'</span>','film-overlay','hidden')}
 </div>
 <div id="film-fail" hidden>视频暂时无法播放。${button('vReload','重试','sub-link')}<a href="${videoSrc(id)}" class="sub-link">打开原视频</a></div>
 <div class="film-controls" hidden>
 ${button('vPlay',icon('vplay',23),'v-control','aria-label="播放" id="film-toggle"')}
 ${button('vRewind',icon('vback',22),'v-control v-rewind','aria-label="后退 10 秒"')}
 <input type="range" aria-label="视频播放进度" id="film-seek" min="0" max="${f.duration}" step="0.01" value="${start}">
 <time id="film-time">${filmTime(start)}</time>
 <select id="film-rate" aria-label="播放速度">${videoRates.map(x=>`<option value="${x}" ${rate===x?'selected':''}>${x}×</option>`).join('')}</select>
 ${button('vFull',icon('vfull',21),'v-control','aria-label="全屏播放"')}
 </div></div>
 <div id="film-info">${filmInfo(id,n)}</div>
 </section>
 <aside class="film-aside">
 <div class="segment" role="group" aria-label="视频列表">${button('vList:all','全部五讲','on','aria-pressed="true"')}${button('vList:parts','本集目录','','aria-pressed="false"')}</div>
 <div class="panel film-list" id="film-all">${books.map(b=>filmRow(b,id)).join('')}</div>
 <div class="panel film-list" id="film-parts" hidden>${f.parts.map((c,k)=>button('vPart:'+k,'<time>'+filmTime(c.at)+'</time><span>'+esc(c.title)+'</span>','v-part','aria-current="'+(n===k)+'"')).join('')}</div>
 </aside>
 </div></div>`
}
function filmRow(b,selected){
 const id=b.id,p=videoPct(id);
 return button('vOpen:'+id,`<span class="v-art theme-${id}"><img src="${art(b)}" alt=""><i>${id}</i></span>
 <span class="v-copy"><b>${b.short}</b><small>06:00 <span id="vp-${id}">${watchNote(id)}</span></small>
 <span class="v-track"><i id="vm-${id}" style="width:${p}%"></i></span></span>
 ${icon(id===selected?'video':'vplay',21)}`,'v-row','aria-current="'+(id===selected)+'"')
}
function watchNote(id){
 const r=videoEntry(id),p=videoPct(id);
 return p===100?'已看完':r.position||durationSeen(r)?'已看 '+p+'%':''
}
function filmQuestions(id,n){
 const ids=films[id].parts[n].ids;
 return B.get(id).questions.filter(q=>ids.includes(q.lesson)).sort((a,b)=>ids.indexOf(a.lesson)-ids.indexOf(b.lesson))
}
function filmInfo(id,n){
 const part=films[id].parts[n],l=L.get(part.ids[0]),qs=filmQuestions(id,n);
 const label=part.ids.length>1?'相关讲义':'看讲义';
 return `<div class="v-title"><span>第 ${Number(id)} 讲 · ${B.get(id).short}</span><h2>${esc(part.title)}</h2></div>
 <div class="v-links">${part.ids.length===1?localLink('read/'+l.id+'/videos/'+id,icon('book',18)+label,'secondary'):button('vRead',icon('book',18)+label,'secondary')}
 ${button('vQuiz',icon('pen',18)+'练相关题 · '+qs.length,'primary')}</div>`
}
function filmChapterDialog(id,n){
 const part=films[id].parts[n];
 modal('相关讲义','<div class="lesson-list">'+part.ids.map(k=>{
  const l=L.get(k);
  return localLink('read/'+k+'/videos/'+id,'<span class="seq">'+pad(l.page-2)+'</span><span>'+l.title+'</span><small>第 '+l.page+' 页</small>'+chevron())
 }).join('')+'</div>','directory')
}

function mountVideo(){
 const root=$('.film-page'),id=root.dataset.film,v=$('#film'),f=films[id],slider=$('#film-seek');
 const overlay=$('.film-overlay'),toggle=$('#film-toggle'),time=$('#film-time'),speed=$('#film-rate');
 const initial=Number(root.dataset.start);
 let wait=initial,confirm=null,retrySeek=0,ready=false,closed=false,drag=false,started=false,saveTime=0,part=partAt(id,initial);
 const position=()=>watchPoint(id,wait??confirm??v.currentTime);
 function redraw(t){
  if(!drag)slider.value=t;
  slider.style.setProperty('--position',(Number(slider.value)/f.duration*100)+'%');
  time.textContent=filmTime(v.ended?Math.round(f.duration):Number(slider.value));
  slider.setAttribute('aria-valuetext',time.textContent+' / '+filmTime(Math.round(f.duration)));
  const next=partAt(id,t);
  if(next!==part){
   part=next;$('#film-info').innerHTML=filmInfo(id,part);
   for(const [k,el] of $$('.v-part').entries())el.setAttribute('aria-current',String(part===k))
  }
 }
 function flush(force=true){
  if(closed||!started||!force&&Date.now()-saveTime<1300)return;
  const ranges=videoEntry(id).ranges.slice();
  for(let i=0;i<v.played.length;i++)ranges.push([v.played.start(i),v.played.end(i)]);
  state.videos.books[id]={position:Math.round(position()*1000)/1000,ranges:videoRanges(id,ranges)};
  state.videos.last=id;
  saveTime=Date.now();save();
  $('#vp-'+id).textContent=watchNote(id);
  $('#vm-'+id).style.width=videoPct(id)+'%';
  $('#film-total').textContent=filmTime(Math.round(totalSeen()));
 }
 function seek(t){
  wait=watchPoint(id,t);
  redraw(wait);
  if(v.readyState>=1){
   try{v.currentTime=wait;wait=null}catch{}
  }
 }
 function onMeta(){
  if(closed||ready)return;
  ready=true;
  v.playbackRate=state.videos.rate;
  if(wait!==null&&wait>0){confirm=wait;seek(wait)}
  else wait=null;
  redraw(position())
 }
 function update(){
  if(closed||drag||v.seeking)return;
  redraw(position());flush(false)
 }
 function controls(){
  if(closed)return;
  const paused=v.paused||v.ended;
  toggle.innerHTML=icon(paused?'vplay':'vpause',23);
  toggle.setAttribute('aria-label',paused?'播放':'暂停');
  overlay.hidden=!paused||started&&!v.ended||!!v.error;
  if(v.ended)overlay.querySelector('span').textContent='重新播放';
 }
 function play(){
  if(v.ended||position()>=f.duration-.1)seek(0);
  v.play().catch(e=>{if(!closed&&e.name!=='AbortError'){controls();if(!v.error)announce('请轻点播放继续')}})
 }
 function jump(t){
  started=true;drag=false;clearTimeout(retrySeek);confirm=watchPoint(id,t);seek(t);controls();flush()
 }
 function pause(){v.pause();flush()}
 function videoError(){
  if(closed)return;
  $('#film-fail').hidden=false;overlay.hidden=true
 }
 function fullscreenChanged(){
  if(!closed)v.controls=document.fullscreenElement===v||!!v.webkitDisplayingFullscreen
 }
 async function full(){
  v.controls=true;
  try{
   if(v.requestFullscreen)await v.requestFullscreen();
   else v.webkitEnterFullscreen()
  }catch{
   try{v.webkitEnterFullscreen()}catch{v.controls=false;announce('当前浏览器不支持视频全屏')}
  }
 }
 function visibility(){if(document.hidden)flush()}
 function onSlider(){
  drag=true;
  slider.style.setProperty('--position',(Number(slider.value)/f.duration*100)+'%');
  time.textContent=filmTime(+slider.value)
 }
 function activate(){
  if(closed)return;
  started=true;
  controls();flush()
 }
 v.addEventListener('loadedmetadata',onMeta);
 v.addEventListener('canplay',()=>{if(!closed&&wait!==null)seek(wait)});
 v.addEventListener('play',activate);
 v.addEventListener('playing',controls);
 v.addEventListener('pause',()=>{controls();flush()});
 v.addEventListener('ended',()=>{controls();redraw(f.duration);flush()});
 v.addEventListener('seeked',()=>{
  if(closed||!ready||v.seeking)return;
  // WebKit can finish its first seek on the poster frame even with a valid seekable range.
  const target=confirm;
  if(target!==null&&Math.abs(v.currentTime-target)>.32){
   clearTimeout(retrySeek);
   retrySeek=setTimeout(()=>{
    if(closed||confirm!==target)return;
    confirm=null;
    if(Math.abs(v.currentTime-target)>.6)seek(target);
    update();flush()
   },v.paused?0:150);
   return
  }
  confirm=null;update();flush()
 });
 v.addEventListener('timeupdate',update);
 v.addEventListener('error',videoError);
 v.addEventListener('click',()=>{if(!v.controls)v.paused?play():pause()});
 v.addEventListener('webkitendfullscreen',()=>{v.controls=false;flush()});
 document.addEventListener('fullscreenchange',fullscreenChanged);
 document.addEventListener('visibilitychange',visibility);
 slider.addEventListener('input',onSlider);
 slider.addEventListener('change',()=>jump(+slider.value));
 slider.addEventListener('pointercancel',()=>{drag=false;redraw(position())});
 speed.addEventListener('change',()=>{v.playbackRate=state.videos.rate=Number(speed.value);save()});
 v.controls=false;
 $('.film-controls').hidden=false;
 $('[data-act="vFull"]').hidden=!(v.requestFullscreen||v.webkitEnterFullscreen);
 v.defaultPlaybackRate=state.videos.rate;
 redraw(initial);controls();
 if(v.readyState>=1)onMeta();
 if(v.error)videoError();
 function destroy(){
  pause();closed=true;clearTimeout(retrySeek);
  document.removeEventListener('visibilitychange',visibility);
  document.removeEventListener('fullscreenchange',fullscreenChanged);
  v.removeAttribute('src');v.load();activeVideo=null
 }
 activeVideo={id,flush,play,destroy,action(act,x){
  switch(act){
   case 'vPlay':v.paused?play():pause();break;
   case 'vRewind':jump(position()-10);break;
   case 'vFull':full();break;
   case 'vReload':wait=position();confirm=null;ready=false;$('#film-fail').hidden=true;v.load();play();break;
   case 'vOpen':
    if(x===id){window.scrollTo(0,0);v.paused?play():pause();break}
    history.replaceState(null,'',href(filmPath(x)));render();activeVideo.play();break;
   case 'vList':
    for(const el of $$('.film-aside .segment button')){
     const on=el.dataset.act==='vList:'+x;
     el.classList.toggle('on',on);el.setAttribute('aria-pressed',on)
    }
    $('#film-all').hidden=x!=='all';$('#film-parts').hidden=x!=='parts';
    if(x==='parts'){
     const selected=$('.v-part[aria-current=true]'),list=$('#film-parts');
     list.scrollTop+=selected.getBoundingClientRect().top-list.getBoundingClientRect().top-list.clientHeight/3
    }
    break;
   case 'vPart':jump(f.parts[+x].at);play();window.scrollTo(0,0);break;
   case 'vRead':pause();filmChapterDialog(id,part);break;
   case 'vQuiz':pause();start(filmQuestions(id,part).map(q=>q.id),'视频随堂练习',false,filmPath(id));break;
  }
 }};
 // Consume a one-off chapter jump so a reload resumes the saved second.
 const parts=parseRoute();
 if(f.parts[Number(parts[2])-1]){started=true;flush();started=false;parts[2]='resume';history.replaceState(null,'',href(parts.join('/')))}
}
