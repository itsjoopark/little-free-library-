import './style.css';
import { Library, drawCover, canvas } from './scene.js';
import { flatten, spineColor, findCover } from './cover.js';
import { Sound } from './sound.js';
import { store } from './store.js';

const $=i=>document.getElementById(i),el=(t,p,...k)=>{const e=Object.assign(document.createElement(t),p||{});e.append(...k.filter(q=>q!=null));return e};
const show=(i,v)=>{$(i).hidden=!v},day=t=>t?new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:new Date(t).getFullYear()===new Date().getFullYear()?undefined:'numeric'}):'',short=t=>{const d=new Date(t);return d.getMonth()+1+'/'+d.getDate()};
let books=[],mode='closed',view='shelf',cur=null,insideOpen=false,me=null,names={},libName='Our little library',loaded=false,lastErr='';
let toastT;const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),3600)};
const by=id=>books.find(b=>b.id===id),outLoan=b=>{const l=(b.loans||[])[(b.loans||[]).length-1];return l&&!l.back?l:null},who=id=>id&&id===me?'you':names[id]||'a friend',Who=id=>{const w=who(id);return w[0].toUpperCase()+w.slice(1)};
const from=b=>`Left by ${who(b.by)}, ${day(b.addedAt)}`;

/* covers */
const imgs=new Map(),thumbs=new Map();
function loadImg(src){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('image'));i.src=src})}
function coverImg(b){const k=b.cover;if(!imgs.has(k))imgs.set(k,(async()=>{const u=store.coverUrl(k),r=await fetch(u);if(!r.ok)throw 0;const o=URL.createObjectURL(await r.blob());try{return await loadImg(o)}finally{setTimeout(()=>URL.revokeObjectURL(o),1000)}})().catch(e=>{imgs.delete(k);throw e}));return imgs.get(k)}
function thumb(b){if(b.cover)return store.coverUrl(b.cover);const k=b.title+b.author+b.color;if(!thumbs.has(k))thumbs.set(k,drawCover(b).toDataURL('image/jpeg',.85));return thumbs.get(k)}

/* 3D */
let L=null;try{L=Library($('stage'),{sign:()=>rename(),sound:n=>Sound.play(n),cover:coverImg,out:outLoan,open:()=>gate?knock():go('open'),pick:id=>pick(id),back:()=>back(),flip:()=>look(),flick:d=>cur?turn(d):L.pages>1&&box(d),
  info:b=>({from:`Left by ${who(b.by)}`,note:b.note,loans:(b.loans||[]).slice(-9).map(l=>({name:Who(l.by),out:short(l.out),back:l.back?short(l.back):''}))})})}
catch(e){console.error(e);view='list'}
if(import.meta.env.DEV||store.demo)window.__lib=L;L?.setTheme(matchMedia('(prefers-color-scheme:dark)').matches&&document.documentElement.dataset.theme!=='light'||document.documentElement.dataset.theme==='dark');
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
const theme=()=>{L?.setTheme(isDark());if(cur){const c=cur;L?.setFocus(null);L?.setFocus(c)}};
new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});matchMedia('(prefers-color-scheme:dark)').addEventListener('change',theme);

/* views: the box shut, the box open, one book */
const seen=k=>{try{return localStorage.getItem('ll-'+k)}catch{}},saw=k=>{try{localStorage.setItem('ll-'+k,1)}catch{}};
const PX={sound:['...#...#.','..##.#..#','####..#.#','####..#.#','####..#.#','..##.#..#','...#...#.'],mute:['...#.....','..##.....','####.#.#.','####..#..','####.#.#.','..##.....','...#.....'],cam:['..###....','#########','###...###','##..#..##','##.###.##','##..#..##','###...###','#########'],bin:['...###...','#########','.........','.#######.','.#.#.#.#.','.#.#.#.#.','.#.#.#.#.','.#######.'],people:['.###..##.','.###..##.','.###..##.','.........','#####.###','#####.###','#####.###'],left:['...#','..##','.###','####','####','.###','..##','...#']};PX.right=PX.left.map(r=>[...r].reverse().join(''));
function icon(e,n){const r=PX[n],w=Math.max(...r.map(q=>q.length)),d=r.map((q,y)=>[...q].map((c,x)=>c==='#'?`M${x} ${y}h1v1h-1z`:'').join('')).join('');e.innerHTML=`<svg viewBox="0 0 ${w} ${r.length}" width="${w*2.5}" height="${r.length*2.5}" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}"/></svg>`}
for(const e of document.querySelectorAll('[data-i]'))icon(e,e.dataset.i);
/* the side panel or the bottom sheet; decided on width so an on-screen keyboard can't flip it */
let lastW=0;function layout(){if(innerWidth!==lastW){lastW=innerWidth;document.documentElement.classList.toggle('tall',innerWidth<=860&&innerWidth<innerHeight*1.15)}L?.setPad(innerHeight-$('deck').getBoundingClientRect().top+(L.pages>1?52:0));L?.resize()}
function rects(){const p=$('panel').getBoundingClientRect(),tall=document.documentElement.classList.contains('tall'),d=innerHeight-$('deck').getBoundingClientRect().top,r=tall?{x:0,y:10,w:innerWidth,h:p.top-10}:{x:0,y:20,w:p.left,h:innerHeight-20-d};L?.setRect({...r,h:Math.max(110,r.h-(seen('flip')?0:30)),area:tall?{w:innerWidth,h:p.top+2}:{w:p.left+2,h:innerHeight}});$('hint').style.top=cur?r.y+r.h-38+'px':'';$('hint').style.left=cur?r.w/2+'px':''}
function paint(){
  const f=!!cur&&view==='shelf',l=view==='list',o=mode==='open'&&!f&&!l;document.body.className=l?'list':f?'focus':mode;show('list',l);show('panel',f);
  $('go').textContent=gate==='out'?'come in':f?(L?'put it back':'back to the list'):o?'close door':'open door';if(gate==='error')$('go').textContent='try again';show('go',gate?gate==='error'||(gate==='out'&&invited):!l);show('add',!gate&&loaded);show('people',!gate&&loaded);show('pager',o&&L.pages>1);
  const h=gate?gateHint:lastErr||(!loaded?'Opening the library':!books.length&&!l?'Nothing inside yet. Add the first book.':f?(seen('flip')||!L?'':'Tap the book to look inside'):o&&!seen('pick')?'Tap a book':'');$('hint').textContent=h;show('hint',!!h);
  if(L){L.paused=l;$('pn').textContent=`${L.page+1}/${L.pages}`;L.setMode(!l&&(cur||mode==='open')?'open':mode);shelfList(o)}
  if(f)rects();else rectsOff()}
const rectsOff=()=>{$('hint').style.top=$('hint').style.left=''};
function go(m){mode=m;view=L?'shelf':'list';paint()}
/* the book lights up where it stands, then comes out */
let picking=0;function pick(id){if(picking||cur)return;L.light(id);saw('pick');show('hint',false);picking=setTimeout(()=>{picking=0;if(by(id)&&mode==='open')focus(id)},430)}
function focus(id){if(!by(id))return;cur=id;insideOpen=false;mode='open';view='shelf';panel();paint();L?.setFocus(id);}
function back(){if(!cur){go('closed');return}cur=null;L?.setFocus(null);if(!L){view='list';list()}paint()}
function look(){if(!cur)return;insideOpen=!insideOpen;saw('flip');L?.setInside(insideOpen);paint()}
function turn(d){const i=books.findIndex(b=>b.id===cur);if(books.length>1)focus(books[(i+d+books.length)%books.length].id)}
function box(d){L.setPage((L.page+d+L.pages)%L.pages);paint()}
/* the same shelf as plain buttons, for keyboards and screen readers */
let srKey='';function shelfList(on){show('sr',on);if(!on)return;const k=L.visible.map(b=>b.id+b.title).join();if(k===srKey)return;srKey=k;$('sr').replaceChildren(...L.visible.map(b=>el('button',{textContent:b.title+(b.author?' by '+b.author:''),onclick:()=>pick(b.id)})))}
function panel(){
  const b=by(cur),p=$('panel');if(!b)return;const o=outLoan(b),mine=o&&o.by===me,w=store.canEdit(b);
  p.replaceChildren(...[el('h2',{textContent:b.title}),el('p',{className:'by',textContent:[b.author,b.year].filter(Boolean).join(', ')}),
    o?el('p',{className:'tag',textContent:mine?'You have this one':`${Who(o.by)} has this one`}):null,
    b.note?el('q',{textContent:b.note}):b.blurb?el('p',{className:'blurb',textContent:b.blurb,title:'Show all',onclick:e=>{e.currentTarget.classList.toggle('all');rects()}}):null,
    el('p',{className:'fr',textContent:from(b)}),
    el('div',{className:'act'},el('button',{className:'line',id:'loan',textContent:o?(mine?'Return':'Mark returned'):'Borrow',onclick:()=>loan(b)}),w?el('button',{className:'quiet',textContent:'Edit',onclick:()=>openForm(b)}):'')].filter(Boolean))}
function rename(){if(store.lib?.role!=='owner')return;$('n-name').value=libName;$('ndlg').showModal()}
function listed(){const q=$('q').value.trim().toLowerCase(),s=$('sort').value,f=$('show').value,key=b=>String(s==='title'?b.title:(b.author||'').split(' ').pop()).toLowerCase();
  return books.filter(b=>(!q||[b.title,b.author,b.genre,b.note,b.blurb].join(' ').toLowerCase().includes(q))&&(!f||(f==='out')===!!outLoan(b))).sort((a,b)=>s==='new'?b.addedAt-a.addedAt:key(a).localeCompare(key(b)))}
function list(){const r=listed();$('found').textContent=!loaded?'Opening the library…':!books.length?'Nothing here yet. Add a book and it will show up in this list.':r.length?`${r.length} ${r.length===1?'book':'books'}`:'No books match. Try a shorter search.';
  $('rows').replaceChildren(...r.map(b=>{const o=outLoan(b),li=el('li',{},el('button',{onclick:()=>focus(b.id)},el('img',{src:thumb(b),alt:'',loading:'lazy'}),el('div',{},el('h2',{textContent:b.title}),el('p',{className:'by',textContent:b.author?'by '+b.author:''}),b.blurb?el('p',{className:'bl',textContent:b.blurb}):null,o?el('p',{className:'tag',textContent:o.by===me?'You have this one':'Borrowed by '+who(o.by)}):null,el('p',{className:'fr',textContent:from(b)}))));li.dataset.id=b.id;return li}))}
const refresh=()=>{if(cur&&!by(cur)){cur=null;L?.setFocus(null)}if(cur){panel();rects();L?.dress(cur)}if(view==='list')list();paint()};

/* saving */
const why=e=>/already borrowed/.test(e?.message)?'Someone just borrowed that one.':e?.code==='42501'?"That's someone else's book, so only they or the owner can change it.":!navigator.onLine?"You're offline. Try again once you're connected.":"That didn't save. Try again in a moment.";
async function loan(b){const btn=$('loan');btn.disabled=true;const o=outLoan(b);try{await(o?store.giveBack(b.id):store.borrow(b.id));toast(o?'Returned. Thanks!':"It's yours for now.")}catch(e){toast(why(e))}if($('loan'))$('loan').disabled=false}
async function remove(b,btn){if(btn.dataset.sure!=='1'){bin(true);setTimeout(()=>bin(false),4000);return}
  try{await store.remove(b.id);$('dlg').close();toast('Removed.')}catch(e){toast(why(e))}}
let arriving=null;
function onLibrary(lib){if(!lib){loaded=false;books=[];names={};L?.setBooks([]);if(cur){cur=null;L?.setFocus(null)}return}
  loaded=true;lastErr='';me=store.me;names=Object.fromEntries(lib.members.map(m=>[m.id,m.name]));books=lib.books;if(lib.name!==libName||!named){named=true;libName=lib.name;L?.setName(libName)}
  const n=arriving&&by(arriving)?arriving:null;if(n)arriving=null;L?.setBooks([...books],n);layout();refresh();if($('pdlg').open)people()}
let named=false;

/* the gate: you come in with an invite */
let gate=null,gateHint='',invited=false;
async function onState(s,x){gate=s==='in'?null:s;if(gate)mode='closed';invited=false;
  if(s==='out'){gateHint='';paint();let v;try{v=await store.previewInvite()}catch(e){return onState('error',e)}if(gate!=='out')return;invited=!!v;
    gateHint=v?v.role==='owner'?'Your library is ready':`${v.from||'A friend'} invited you to ${v.library}`:v===false?'That invite has run out. Ask for a new link.':'Friends come in with an invite link';if(v){libName=v.library;L?.setName(libName)}}
  if(s==='closed')gateHint='You need a new invite link to come in.';if(s==='error'){console.error(x);gateHint="Can't reach the library."}
  paint();if(s==='in'&&$('adlg').open)$('adlg').close()}
function knock(){if(gate==='error')return location.reload();if(!invited)return;$('aerr').textContent='';$('adlg').showModal()}
/* who shares the box */
function people(){const o=store.lib.role==='owner';show('invite',o);$('plist').replaceChildren(...store.lib.members.map(m=>el('li',{},el('b',{textContent:m.name[0]?.toUpperCase()||'?'}),el('span',{textContent:m.id===me?`${m.name} (you)`:m.name}),o&&m.role!=='owner'?el('button',{type:'button',className:'plain',textContent:'Remove',onclick:async e=>{const t=e.currentTarget;if(t.dataset.sure){try{await store.removeMember(m.id);people()}catch(x){toast(why(x))}}else{t.dataset.sure=1;t.textContent='Sure?'}}}):'')));if(document.activeElement!==$('p-name'))$('p-name').value=names[me]||''}
/* Safari only lets a copy through if it starts in the tap itself, so hand it the promise */
const copy=p=>window.ClipboardItem&&navigator.clipboard.write?navigator.clipboard.write([new ClipboardItem({'text/plain':p.then(t=>new Blob([t],{type:'text/plain'}))})]):p.then(t=>navigator.clipboard.writeText(t));
async function share(){const b=$('invite');b.disabled=true;try{if(navigator.share&&matchMedia('(hover:none)').matches)await navigator.share({title:libName,text:`Come and leave a book in ${libName}`,url:await store.inviteLink()}).catch(()=>{});else{await copy(store.inviteLink());b.textContent='link copied';setTimeout(()=>b.textContent='invite a friend',2500)}}catch(e){toast(why(e))}b.disabled=false}
async function another(){const b=$('another');try{await copy(store.privateLink());b.textContent='Link copied. Keep it to yourself.';setTimeout(()=>b.textContent='Use on another device',4000)}catch(e){toast("Couldn't copy the link. Try again.")}}

async function boot(){
  if(L)await Promise.race([Promise.all(['600 40px Newsreader','400 40px Newsreader','800 40px "Libre Franklin"','500 30px "Libre Franklin"','400 40px Gaegu','700 40px Gaegu'].map(f=>document.fonts.load(f))),new Promise(r=>setTimeout(r,1500))]).catch(()=>{});
  L?.setName(libName);try{await store.start(onLibrary,onState)}catch(e){if(loaded){console.error(e);toast("You're seeing the last saved shelf. Can't reach the library right now.")}else onState('error',e)}}

/* add and edit */
let editing=null,shot=null,quad=null,flat=null,touched=new Set(),quadTouched=false,run=0,coverDirty=false;
const F=['title','author','year','pages','color','genre','blurb','note'],fld=k=>$('b-'+k);
/* one thing at a time: get the photo, check the crop, name the book */
function stage(s){$('form').dataset.s=s;show('pick',s==='pick');show('crop',s==='crop');show('fields',s==='edit');show('foot',s!=='pick');show('del',s==='edit'&&!!editing);show('adj',!!shot);
  $('save').textContent=s==='crop'?'use this crop':editing?'save':'put it on the shelf';$('swap').textContent=shot?'Retake':editing?'New photo':'Add a photo';$('typeit').textContent=editing?'Keep this cover':'Type it in';if(s==='crop'&&shot)place();if(s==='edit')grow()}
/* text boxes as tall as their text, up to a point */
function grow(){for(const k of['title','author','note','blurb']){const e=fld(k);e.style.height='auto';if(e.scrollHeight)e.style.height=Math.min(e.scrollHeight,k==='title'?72:k==='author'?48:120)+'px'}}
function bin(sure){const d=$('del');d.dataset.sure=sure?'1':'';d.ariaLabel=sure?'Remove this book for good':'Remove this book';if(sure)d.textContent='remove for good?';else{d.replaceChildren(el('i'));icon(d.firstElementChild,'bin')}$('foot').classList.toggle('sure',!!sure)}
function openForm(b){
  editing=b?b.id:null;shot=quad=flat=null;coverDirty=quadTouched=false;touched=new Set(b?F:[]);run++;for(const k of F)fld(k).value=b?.[k]??(k==='color'?'#3c5a78':'');
  $('dt').textContent=b?'Edit book':'Add a book';$('err').textContent='';$('save').disabled=false;show('read',false);$('status').textContent='';bin(false);$('more').open=false;preview();$('dlg').showModal();$('dlg').focus();stage(b?'edit':'pick');$('body').scrollTop=0;
  if(b?.cover)coverImg(b).then(i=>{if(!shot&&editing===b.id)paintFlat(i)}).catch(()=>{})}
function paintFlat(src){const c=$('flat');c.width=240;c.height=Math.round(240*src.height/src.width);c.getContext('2d').drawImage(src,0,0,c.width,c.height)}
function preview(){if(flat)return paintFlat(flat);if(editing&&by(editing)?.cover)return;paintFlat(drawCover({title:fld('title').value||'Title',author:fld('author').value||'',color:fld('color').value}))}
async function take(file){if(!file)return;$('err').textContent='';let i,u=URL.createObjectURL(file);
  try{i=await loadImg(u)}catch{$('err').textContent="This browser can't read that picture. Try a JPEG or PNG.";return}finally{setTimeout(()=>URL.revokeObjectURL(u),2000)}
  const k=Math.min(1,1500/Math.max(i.naturalWidth,i.naturalHeight)),[c,x]=canvas(Math.round(i.naturalWidth*k),Math.round(i.naturalHeight*k));x.drawImage(i,0,0,c.width,c.height);setShot(c);read()}
function setShot(c,q){shot=c;coverDirty=true;quadTouched=!!q;show('read',false);const s=$('shot');s.width=c.width;s.height=c.height;s.getContext('2d').drawImage(c,0,0);
  const m=.06;quad=q||[[m,m],[1-m,m],[1-m,1-m],[m,1-m]].map(([u,v])=>[u*c.width,v*c.height]);if(q){stage('crop');reflat();return}
  $('crop').classList.add('busy');stage('crop');$('save').disabled=true;$('status').textContent='Finding the cover';place();
  /* let the photo paint first, then crop it */
  setTimeout(()=>{if(shot!==c||quadTouched)return;let f=null;try{f=findCover(c)}catch(e){console.error(e)}autoSure=!!f?.sure;if(f)quad=f.quad;settle(autoSure)},40)}
/* cropped: show the flat cover. Not found: show the photo with its corners. */
let autoSure=false;
function settle(ok){$('crop').classList.remove('busy');$('save').disabled=false;flat=flatten(shot,quad,360);if(flat&&!touched.has('color'))fld('color').value=spineColor(flat);preview();stage(ok?'edit':'crop');if(!ok)$('status').textContent='Drag the corners to the edges of the cover';else if($('status').textContent==='Finding the cover')$('status').textContent=''}
/* Claude knows which shape is the book; the edge finder knows exactly where its edges are */
function useHint(z){const k=Math.max(shot.width,shot.height),d=(p,r)=>p.reduce((s,v,i)=>s+Math.hypot(v[0]-r[i][0],v[1]-r[i][1]),0)/4/k;if(autoSure&&d(quad,z)<.1)return;
  const s=z.reduce((b,p,i)=>p[0]+p[1]<z[b][0]+z[b][1]?i:b,0),up=z.map((_,i)=>z[(i+s)%4]),f=findCover(shot,up);quad=f?f.quad.map((_,i)=>f.quad[(i-s+4)%4]):z;autoSure=true;settle(true)}
function place(){const s=shot;$('quad').setAttribute('viewBox',`0 0 ${s.width} ${s.height}`);$('quad').firstElementChild.setAttribute('points',quad.map(p=>p.join()).join(' '));$('quad').firstElementChild.style.strokeWidth=3*s.width/($('shot').clientWidth||s.width);hs.forEach((h,i)=>{h.style.left=quad[i][0]/s.width*100+'%';h.style.top=quad[i][1]/s.height*100+'%'})}
let flatT;function reflat(){clearTimeout(flatT);flatT=setTimeout(()=>{if(!shot)return;flat=flatten(shot,quad,360);if(flat){if(!touched.has('color'))fld('color').value=spineColor(flat);preview()}},40)}
const hs=['Top left','Top right','Bottom right','Bottom left'].map((n,i)=>{const h=el('button',{type:'button',className:'h',ariaLabel:n+' corner. Arrow keys move it.'});let on=false;
  const mv=(x,y)=>{quad[i]=[Math.min(shot.width,Math.max(0,x)),Math.min(shot.height,Math.max(0,y))];quadTouched=true;place();reflat()};
  h.onpointerdown=e=>{on=true;h.setPointerCapture(e.pointerId);e.preventDefault()};h.onpointermove=e=>{if(!on)return;const r=$('shot').getBoundingClientRect();mv((e.clientX-r.left)/r.width*shot.width,(e.clientY-r.top)/r.height*shot.height)};h.onpointerup=h.onpointercancel=()=>on=false;
  h.onkeydown=e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(d){e.preventDefault();const s=shot.width/(e.shiftKey?25:150);mv(quad[i][0]+d[0]*s,quad[i][1]+d[1]*s)}};$('stagebox').append(h);return h});
const jpeg=(c,q)=>new Promise(r=>c.toBlob(r,'image/jpeg',q));
async function read(){
  if(!shot)return;
  const id=++run,src=shot;$('read').disabled=true;show('read',false);if(!$('crop').classList.contains('busy'))$('status').textContent='Reading the cover';
  try{const k=Math.min(1,1000/Math.max(src.width,src.height)),[c,x]=canvas(Math.round(src.width*k),Math.round(src.height*k));x.drawImage(src,0,0,c.width,c.height);
    const r=await store.readCover(await jpeg(c,.82));
    if(id!==run||shot!==src)return;
    if(!r){if($('form').dataset.s!=='crop')$('status').textContent='';return}
    if(r.isBook===false){$('status').textContent="That doesn't look like a book cover. You can still fill it in yourself.";return}
    let got=false;for(const f of['title','author','year','pages','genre','blurb']){const v=r[f];if(v!=null&&v!==''&&!touched.has(f)&&typeof v!=='object'){fld(f).value=String(v).slice(0,fld(f).maxLength>0?fld(f).maxLength:600);if(f==='title')got=true}}
    const q=r.corners;if(!quadTouched&&Array.isArray(q)&&q.length===4&&q.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=-.05&&v<=1.05))){const z=q.map(([u,v])=>[Math.min(1,Math.max(0,u))*src.width,Math.min(1,Math.max(0,v))*src.height]);let a=0;z.forEach((p,i)=>{const n=z[(i+1)%4];a+=p[0]*n[1]-n[0]*p[1]});if(a/2>src.width*src.height*.04){useHint(z)}}
    $('status').textContent=got?($('form').dataset.s==='crop'?'Drag the corners to the edges of the cover':''):"Couldn't make out the title. Type it in below.";grow()}
  catch(e){if(id===run)$('status').textContent=e?.code===429?"That's all the cover readings for today. Type it in.":"Couldn't read the cover. Type it in, or try again.";show('read',true)}
  finally{if(id===run)$('read').disabled=false}}
async function save(e){
  e.preventDefault();if($('form').dataset.s==='crop'){quadTouched=true;$('status').textContent='';clearTimeout(flatT);flat=flatten(shot,quad,360)||flat;preview();stage('edit');return}
  const line=k=>fld(k).value.replace(/\s+/g,' ').trim(),t=line('title');if(!t){$('err').textContent='Give the book a title.';fld('title').focus();return}
  $('save').disabled=true;$('save').textContent='Saving…';const old=editing&&by(editing),b={title:t,author:line('author'),year:parseInt(fld('year').value)||null,pages:parseInt(fld('pages').value)||null,genre:fld('genre').value.trim(),blurb:fld('blurb').value.trim(),note:fld('note').value.trim(),color:fld('color').value};
  try{
    if(shot&&coverDirty){const f=flatten(shot,quad,960);if(f){const blob=await jpeg(f,.86);b.aspect=+(f.width/f.height).toFixed(3);
      b.cover=await store.uploadCover(blob);imgs.set(b.cover,loadImg(f.toDataURL('image/jpeg',.9)))}}
    if(old){await store.update(old.id,b);$('dlg').close();toast('Changes saved.')}
    else{const id=crypto.randomUUID();arriving=id;await store.add({...b,id}).catch(e=>{arriving=null;if(b.cover)store.discardCover(b.cover);throw e});cur=null;L?.setFocus(null);const wasList=!L;if(!wasList){mode='open';view='shelf'}$('dlg').close();paint();toast(`${t} is on the shelf.`);if(wasList)list()}
    shot=null}
  catch(x){console.error(x);$('err').textContent=why(x)}
  $('save').disabled=false;$('save').textContent=editing?'save':'put it on the shelf'}

/* events */
/* focus outlines are for keyboards only */
addEventListener('keydown',e=>{if(e.key==='Tab'||e.key.startsWith('Arrow'))document.documentElement.classList.add('kbd')},true);addEventListener('pointerdown',()=>document.documentElement.classList.remove('kbd'),true);
$('go').onclick=()=>gate?knock():cur?back():go(mode==='open'?'closed':'open');$('add').onclick=()=>openForm();$('pp').onclick=()=>box(-1);$('pg').onclick=()=>box(1);
const spk=()=>{$('snd').setAttribute('aria-pressed',Sound.on);$('snd').title=$('snd').ariaLabel=Sound.on?'Turn sounds off':'Turn sounds on';icon($('snd').firstElementChild,Sound.on?'sound':'mute')};spk();$('snd').onclick=()=>{Sound.toggle();spk()};
$('deck').addEventListener('pointerdown',e=>{if(e.target.closest('.k'))Sound.play('key')});
for(const i of['q','sort','show'])$(i).addEventListener('input',list);
$('typeit').onclick=()=>{$('status').textContent='';stage('edit');if(!editing)fld('title').focus()};const retake=()=>{shot=flat=null;coverDirty=false;run++;$('crop').classList.remove('busy');$('save').disabled=false;$('status').textContent='';stage('pick');preview();if(editing&&by(editing)?.cover)coverImg(by(editing)).then(i=>{if(!shot)paintFlat(i)}).catch(()=>{})};$('swap').onclick=$('again').onclick=retake;$('adj').onclick=()=>{$('status').textContent='Drag the corners to the edges of the cover';stage('crop')};$('del').onclick=e=>{const b=by(editing);if(b)remove(b,e.currentTarget)};
$('form').onsubmit=save;$('dx').onclick=()=>$('dlg').close();$('dlg').addEventListener('close',()=>{run++});
for(const i of['fcam','ffile'])$(i).onchange=e=>{take(e.target.files[0]);e.target.value=''};
$('read').onclick=read;
$('rotp').onclick=()=>{const s=shot,[c,x]=canvas(s.height,s.width);x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(s,0,0);const q=quad.map(([u,v])=>[s.height-v,u]);run++;$('read').disabled=false;setShot(c,[q[3],q[0],q[1],q[2]]);if(!fld('title').value)read()};
for(const k of['title','author'])fld(k).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();if(k==='title')fld('author').focus();else e.target.blur()}});$('more').addEventListener('toggle',grow);
for(const k of F)fld(k).addEventListener('input',()=>{touched.add(k);grow();if(['title','author','color'].includes(k))preview()});
$('dlg').ondragover=e=>{e.preventDefault();$('dlg').classList.add('over')};$('dlg').ondragleave=()=>$('dlg').classList.remove('over');$('dlg').ondrop=e=>{e.preventDefault();$('dlg').classList.remove('over');take(e.dataTransfer.files[0])};
addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));if(f&&$('dlg').open){e.preventDefault();take(f)}});
for(const d of document.querySelectorAll('dialog'))d.querySelector('.x')?.addEventListener('click',()=>d.close());
$('nform').onsubmit=async e=>{e.preventDefault();const n=$('n-name').value.trim();if(!n)return;try{await store.renameLibrary(n);$('ndlg').close()}catch(x){toast(why(x))}};
$('people').onclick=()=>{people();$('pdlg').showModal();$('pdlg').focus()};$('invite').onclick=share;$('another').onclick=another;
$('p-name').onchange=async e=>{const n=e.target.value.trim();if(n&&n!==names[me])try{await store.renameMe(n);people();toast('Saved.')}catch(x){toast(why(x))}};$('pform').onsubmit=e=>{e.preventDefault();$('p-name').blur()};
$('aform').onsubmit=async e=>{e.preventDefault();const n=$('a-name').value.trim(),b=$('a-go');if(!n)return $('a-name').focus();b.disabled=true;$('aerr').textContent='';
  try{await store.join(n)}catch(x){console.error(x);$('aerr').textContent=x?.message==='invite'?'That invite has run out. Ask for a new link.':"That didn't work. Try again in a moment."}b.disabled=false};
addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||view!=='shelf')return;if(e.key==='Escape'&&mode==='open')back();const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d&&cur){e.preventDefault();turn(d)}else if(d&&mode==='open'&&L.pages>1)box(d)});
let wheelT=0;$('stage').addEventListener('wheel',e=>{if(!cur||Math.abs(e.deltaY)<12)return;const n=performance.now();if(n-wheelT<650)return;wheelT=n;turn(e.deltaY>0?1:-1)},{passive:true});
addEventListener('resize',()=>{layout();paint();if(shot)place()});

{const v=window.visualViewport,f=()=>document.documentElement.style.setProperty('--kb',Math.max(0,innerHeight-v.height-v.offsetTop)+'px');v?.addEventListener('resize',f);v?.addEventListener('scroll',f)}

if(!L)view='list';layout();paint();boot();
