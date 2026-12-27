import * as THREE from 'three';
/* photos, sounds and textures live under a versioned folder, so they can be cached for good; bump it when any of them changes */
export const MEDIA = '/v1/';
/* The 3D library: box, door, shelves, books. app.js talks to it through the object Library() returns. */
export function hash(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rgb(hex){const n=parseInt(hex.slice(1),16);return[n>>16,n>>8&255,n&255]}
function lum(hex){const[r,g,b]=rgb(hex);return(.299*r+.587*g+.114*b)/255}
function hsl(hex){let[r,g,b]=rgb(hex).map(v=>v/255);const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,d=M-m;if(!d)return[0,0,l];
  const s=d/(1-Math.abs(2*l-1)),h=M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4;return[h*60,s,l]}
function inkOn(hex){return lum(hex)>.58?'#161616':'#fffdf6'}
function okColor(c){return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#3c5a78'}
const SERIF='"Newsreader",Georgia,serif',SANS='"Libre Franklin",Helvetica,Arial,sans-serif',HAND='"Gaegu","Comic Sans MS",cursive';

function wrapText(x,text,maxW){const out=[];let line='';for(const w of String(text).split(/\s+/)){const t=line?line+' '+w:w;if(line&&x.measureText(t).width>maxW){out.push(line);line=w}else line=t}if(line)out.push(line);return out}
function fitText(x,text,maxW,maxH,size,min,font,lh=1.05){for(;;size-=2){x.font=font(size);const L=wrapText(x,text,maxW);if(size<=min||(L.length*size*lh<=maxH&&L.every(l=>x.measureText(l).width<=maxW)))return{L,size}}}
export function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}

/* A drawn cover for books added without a photo */
export function drawCover(b){
  const W=480,H=720,[c,x]=canvas(W,H),col=okColor(b.color),ink=inkOn(col),k=hash(b.title)%4,[h,s,l]=hsl(col);
  const alt=`hsl(${(h+(k%2?28:180))%360} ${Math.round(Math.max(.35,s*.8)*100)}% ${l>.5?30:72}%)`;
  x.fillStyle=col;x.fillRect(0,0,W,H);x.fillStyle=alt;
  if(k===0){x.beginPath();x.arc(W*.5,H*.73,W*.36,0,7);x.fill();x.fillStyle=col;x.fillRect(0,H*.73,W,8);x.fillRect(0,H*.8,W,14);x.fillRect(0,H*.88,W,20)}
  if(k===1){for(let i=0;i<7;i++){x.beginPath();x.moveTo(0,H*(.58+i*.065));for(let u=0;u<=W;u+=12)x.lineTo(u,H*(.58+i*.065)+Math.sin(u/70+i*.8)*18);x.lineWidth=11;x.strokeStyle=alt;x.stroke()}}
  if(k===2){x.beginPath();x.moveTo(0,H);x.lineTo(0,H*.78);x.lineTo(W*.34,H*.56);x.lineTo(W*.6,H*.76);x.lineTo(W*.78,H*.64);x.lineTo(W,H*.82);x.lineTo(W,H);x.fill()}
  if(k===3){for(let i=0;i<4;i++)for(let j=0;j<3;j++){x.beginPath();const cx=W*(.14+i*.24),cy=H*(.62+j*.135);x.arc(cx,cy,44,(i+j)%2?0:Math.PI/2,(i+j)%2?Math.PI:Math.PI*1.5);x.fill()}}
  x.fillStyle=ink;x.textBaseline='top';
  const f=k%2?z=>`800 ${z}px ${SANS}`:z=>`600 ${z}px ${SERIF}`,t=fitText(x,b.title||'Untitled',W-84,H*.36,92,30,f);
  t.L.forEach((q,i)=>x.fillText(q,42,46+i*t.size*1.05));
  const a=fitText(x,b.author||'',W-84,60,30,18,z=>`500 ${z}px ${SANS}`);a.L.slice(0,2).forEach((q,i)=>x.fillText(q,42,62+t.L.length*t.size*1.05+i*34));
  return c}
function drawSpine(b,t,h){
  const H=900,W=Math.max(70,Math.round(H*t/h)),[c,x]=canvas(W,H),col=okColor(b.color),ink=inkOn(col);
  x.fillStyle=col;x.fillRect(0,0,W,H);const alt=lum(col)>.5?'rgba(0,0,0,.55)':'rgba(255,255,255,.6)';
  x.fillStyle=alt;x.fillRect(0,26,W,3);x.fillRect(0,H-32,W,3);
  x.translate(W/2,0);x.rotate(Math.PI/2);x.fillStyle=ink;x.textBaseline='middle';
  const sans=hash(b.title)%2,ff=z=>`${sans?800:600} ${z}px ${sans?SANS:SERIF}`;let z=Math.min(76,W*.56);x.font=ff(z);
  const parts=String(b.author||'').split(' '),last=parts[parts.length-1];
  const af=`500 ${Math.min(34,W*.3)}px ${SANS}`;x.font=af;const aw=Math.min(230,x.measureText(last).width),max=H-150-aw;
  x.font=ff(z);while(x.measureText(b.title).width>max&&z>22)x.font=ff(--z);
  let title=b.title||'';while(x.measureText(title).width>max&&title.length>4)title=title.slice(0,-2).trimEnd()+'…';
  x.fillText(title,54,2);x.font=af;x.textAlign='right';x.fillText(last,H-56,2,230);return c}
function drawBack(b){
  const W=480,H=720,[c,x]=canvas(W,H),col=okColor(b.color);x.fillStyle=col;x.fillRect(0,0,W,H);x.fillStyle=inkOn(col);x.textBaseline='top';
  if(b.blurb){const t=fitText(x,b.blurb,W-96,H*.6,32,18,z=>`400 ${z}px ${SERIF}`,1.35);t.L.forEach((q,i)=>x.fillText(q,48,64+i*t.size*1.35))}
  x.font=`600 20px ${SANS}`;x.fillText([b.genre,b.year].filter(Boolean).join(', '),48,H-80);return c}
/* Checkout card on the first page; note on the inside of the cover */
function drawCard(b,info){
  const W=560,H=840,[c,x]=canvas(W,H);x.fillStyle='#f7f3e6';x.fillRect(0,0,W,H);
  x.fillStyle='#fffdf5';x.strokeStyle='#b9b29b';x.lineWidth=2;x.fillRect(52,70,W-104,H-140);x.strokeRect(52,70,W-104,H-140);
  x.fillStyle='#1b1b1b';x.textBaseline='top';const t=fitText(x,b.title,W-160,90,38,20,z=>`600 ${z}px ${SERIF}`);
  t.L.slice(0,2).forEach((q,i)=>x.fillText(q,80,96+i*t.size*1.05));let y=104+Math.min(2,t.L.length)*t.size*1.05;
  x.font=`400 22px ${SANS}`;x.fillText(b.author||'',80,y+4,W-160);y+=52;
  x.strokeStyle='#b8402e';x.beginPath();x.moveTo(52,y);x.lineTo(W-52,y);x.stroke();
  x.font=`600 17px ${SANS}`;x.fillText('Borrowed by',80,y+14);x.fillText('Out',300,y+14);x.fillText('Back',405,y+14);y+=48;
  x.strokeStyle='#a9bfd0';for(let i=0;i<9;i++){const r=info.loans[i];x.beginPath();x.moveTo(52,y+46);x.lineTo(W-52,y+46);x.stroke();
    if(r&&y<H-130){x.fillStyle='#26366f';x.font=`700 30px ${HAND}`;x.fillText(r.name,80,y+12,205);x.fillStyle='#a63328';x.font=`700 26px ${HAND}`;x.fillText(r.out,300,y+14,95);x.fillText(r.back||'',405,y+14,95)}
    y+=50;if(y>H-125)break}return c}
function drawInside(b,info){
  const W=560,H=840,[c,x]=canvas(W,H),[h,s]=hsl(okColor(b.color));x.fillStyle=`hsl(${h} ${Math.min(45,s*60)}% 82%)`;x.fillRect(0,0,W,H);
  x.strokeStyle=`hsl(${h} ${Math.min(45,s*60)}% 72%)`;x.lineWidth=5;for(let i=-H;i<W;i+=44){x.beginPath();x.moveTo(i,0);x.lineTo(i+H,H);x.stroke()}
  x.fillStyle='#fffdf6';x.fillRect(70,190,W-140,H-380);x.textBaseline='top';x.fillStyle='#1b1b1b';x.font=`600 24px ${SERIF}`;
  x.fillText(info.from,102,222,W-204);x.fillRect(102,262,W-204,2);x.fillStyle='#26366f';
  const t=fitText(x,info.note||'No note yet.',W-204,310,46,22,z=>`400 ${z}px ${HAND}`,1.12);t.L.forEach((q,i)=>x.fillText(q,102,284+i*t.size*1.12));return c}

export function Library(cv,cb){
  const T=THREE,R=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  R.shadowMap.enabled=true;R.shadowMap.autoUpdate=false;R.shadowMap.type=T.PCFSoftShadowMap;R.autoClear=false;
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  let dark=false,ajar=false;const S=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,80);S.add(cam);
  const V=(x,y,z)=>new T.Vector3(x,y,z);
  const lights=[new T.HemisphereLight(0xffffff,0x9a8a78,1.9),new T.DirectionalLight(0xfff2dc,2.3),new T.PointLight(0xffc987,0,5,1.4),new T.DirectionalLight(0xffffff,0)];
  const[hemi,sun,lamp,book]=lights;sun.position.set(-4,7,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;
  Object.assign(sun.shadow.camera,{left:-4,right:4,top:5,bottom:-4,near:1,far:26});lamp.position.set(0,2.6,.62);book.position.set(-3,5,9);book.layers.set(1);hemi.layers.enable(1);
  S.add(...lights);

  /* materials: photographed surfaces (ambientCG, CC0) with matching relief and gloss maps */
  const loader=new T.TextureLoader(),load=(f,color)=>{const t=loader.load(MEDIA+'tex/'+f,()=>wake());t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=R.capabilities.getMaxAnisotropy();if(color)t.colorSpace=T.SRGBColorSpace;return t};
  const grainN=load('grain-n.webp'),grainR=load('grain-r.webp'),relief=new T.Vector2(.75,.75);
  const cedar=new T.MeshStandardMaterial({map:load('cedar.webp',1),normalMap:grainN,normalScale:relief,roughnessMap:grainR,roughness:1,vertexColors:true}),
    trim=cedar.clone(),pine=new T.MeshStandardMaterial({map:load('pine.webp',1),normalMap:grainN,normalScale:relief,roughnessMap:grainR,roughness:1.1,vertexColors:true}),
    painted=new T.MeshStandardMaterial({map:load('paint.webp',1),normalMap:load('paint-n.webp'),roughness:.62,vertexColors:true}),
    rm=load('tin-rm.webp'),tin=new T.MeshStandardMaterial({map:load('tin.webp',1),roughnessMap:rm,metalnessMap:rm,roughness:1,metalness:1,side:T.DoubleSide}),
    iron=new T.MeshStandardMaterial({color:0x6d5644,roughnessMap:rm,roughness:1,metalness:.82});
  trim.color.set(0xf0d8cf);
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  /* A board with softened edges. UVs run along the grain at real scale; every board gets its own patch of wood and its own shade, darker at the joints. */
  const TILE=1.2;
  function board(w,h,d,grain,rad=.014){
    const q=5,G=new T.BoxGeometry(1,1,1,q,q,q),p=G.attributes.position,nm=G.attributes.normal,uv=G.attributes.uv,col=new Float32Array(p.count*3),size=[w,h,d],rr=Math.min(rad,w/2.2,h/2.2,d/2.2),half=.5/q,v=V(0,0,0),n=V(0,0,0),fn=V(0,0,0);
    const g=grain??size.indexOf(Math.max(...size)),o1=rnd()*7,o2=rnd()*7,sh=.88+rnd()*.16;
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);fn.fromBufferAttribute(nm,i);const c=[v.x,v.y,v.z],e=c.map(k=>Math.abs(Math.abs(k)-.5)<1e-4),edge=e.filter(Boolean).length>1;
      n.set(...c.map(k=>k-Math.sign(k)*half)).normalize();const P=c.map((k,j)=>(size[j]/2-rr)*Math.sign(k)+n.getComponent(j)*rr);
      const f=[0,1,2].find(j=>Math.abs(fn.getComponent(j))>.5),rest=[0,1,2].filter(j=>j!==f),along=rest.includes(g)?g:rest[0],across=rest.find(j=>j!==along);
      p.setXYZ(i,...P);nm.setXYZ(i,n.x,n.y,n.z);uv.setXY(i,P[along]/TILE+o1,P[across]/TILE+o2+f*.37);const k=sh*(edge?.62:1);col.set([k,k,k],i*3)}
    G.setAttribute('color',new T.BufferAttribute(col,3));return G}
  const add=(geo,m,x,y,z,p=house)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o};
  const box=(w,h,d,m,x,y,z,p=house,grain)=>add(board(w,h,d,grain),m,x,y,z,p);
  /* shapes cut from a board keep the same grain scale */
  function cut(shape,depth,m,x,y,z,p=house,vert,bevel=.012){const G=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:2}),u=G.attributes.uv,q=G.attributes.position,c=new Float32Array(q.count*3).fill(.94),a=rnd()*5,b=rnd()*5;
    for(let i=0;i<u.count;i++){const X=q.getX(i),Y=q.getY(i)+q.getZ(i)*.31;vert?u.setXY(i,Y/TILE+a,X/TILE+b):u.setXY(i,X/TILE+a,Y/TILE+b)}G.setAttribute('color',new T.BufferAttribute(c,3));return add(G,m,x,y,z,p)}
  /* soft contact shadows where surfaces meet */
  function shade(w,h,sides,x,y,z,rx=0,ry=0,p=house,strength=.55){const[c,k]=canvas(128,128),lay=(x0,y0,x1,y1,a)=>{const q=k.createLinearGradient(x0,y0,x1,y1);q.addColorStop(0,`rgba(20,6,2,${a})`);q.addColorStop(.35,`rgba(20,6,2,${a*.32})`);q.addColorStop(1,'rgba(20,6,2,0)');k.fillStyle=q;k.fillRect(0,0,128,128)};
    if(sides.t)lay(0,0,0,128*sides.t,strength);if(sides.b)lay(0,128,0,128-128*sides.b,strength);if(sides.l)lay(0,0,128*sides.l,0,strength);if(sides.r)lay(128,0,128-128*sides.r,0,strength);
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.position.set(x,y,z);m.rotation.set(rx,ry,0);m.renderOrder=1;p.add(m)}
  const screw=(x,y,z,p,s=.017)=>{const o=add(new T.SphereGeometry(s,12,8),iron,x,y,z,p);o.scale.z=.5;return o};

  /* the box */
  const house=new T.Group();S.add(house);const X=1.36,D=.75,HT=3.1;
  box(.14,HT,1.5,cedar,-X+.07,HT/2,0,house,1);box(.14,HT,1.5,cedar,X-.07,HT/2,0,house,1);box(2.86,.13,1.68,trim,0,-.065,.03,house,0);
  for(let i=0;i<5;i++)box(.497,HT,.06,pine,-1+i*.5,HT/2,-.72,house,1);
  box(2.46,.06,1.4,painted,0,.02,0,house,0);box(2.45,.07,1.34,painted,0,1.545,-.02,house,0);box(2.5,.08,1.5,pine,0,HT-.02,0,house,0);
  shade(2.44,1.46,{t:.45,b:.22,l:.22,r:.22},0,.78,-.685);shade(2.44,1.46,{t:.4,b:.22,l:.22,r:.22},0,2.32,-.685);
  for(const y of[.78,2.32])for(const e of[-1,1])shade(1.4,1.46,e<0?{r:.3,l:.6,t:.35,b:.15}:{l:.3,r:.6,t:.35,b:.15},e*1.215,y,0,0,-e*Math.PI/2);
  shade(2.44,1.36,{t:.55,l:.14,r:.14},0,.053,0,-Math.PI/2);shade(2.44,1.32,{t:.55,l:.14,r:.14},0,1.583,-.02,-Math.PI/2);
  for(const e of[-1,1])for(let i=0;i<6;i++)box(.035,HT,.1,cedar,e*(X+.012),HT/2,-.62+i*.25,house,1);
  cut(new T.Shape([[-X,0],[X,0],[X,.22],[0,1.13],[-X,.22]].map(p=>new T.Vector2(...p))),1.5,cedar,0,HT,-D+.012);
  box(2.9,.09,.22,trim,0,HT+.05,D+.09,house,0);shade(2.3,.3,{b:.6},0,HT+.24,D+.006,0,0,house,.45);
  const ang=Math.atan2(1.25,1.85),len=2.27;
  for(const e of[-1,1]){const pg=new T.PlaneGeometry(len,2.24,1,220),p=pg.attributes.position,u=pg.attributes.uv;for(let i=0;i<p.count;i++){p.setZ(i,Math.sin(p.getY(i)*34)*.028);u.setXY(i,p.getX(i)/2.4+e*.3,p.getY(i)/2.4)}pg.computeVertexNormals();
    const r=new T.Group(),m=new T.Mesh(pg,tin);m.rotation.x=-Math.PI/2;m.castShadow=m.receiveShadow=true;m.position.y=.09;r.add(m);r.position.set(e*.925,HT+.535+.09,0);r.rotation.z=-e*ang;house.add(r);
    box(len-.04,.21,.09,trim,0,-.05,1.02,r,0);box(len-.04,.05,1.9,cedar,0,.02,0,r,0);box(len,.022,.03,tin,0,.085,1.105,r);
    for(let i=0;i<4;i++){const y=Math.round((-.9+i*.6)*34/(2*Math.PI))*2*Math.PI/34+Math.PI/68;for(const k of[-.85,.75]){const q=add(new T.SphereGeometry(.024,10,8),iron,e*k*.98,.12,-y,r);q.scale.y=.6}}
    /* the fascia throws a soft shadow onto the gable */
    shade(1.5,.34,{t:1},-e*.3,-.26,D-.0,0,0,r,.6)}
  for(const e of[-1,1]){const c=box(.42,.02,2.27,tin,e*.17,HT+1.21,0);c.rotation.z=-e*ang}
  box(.56,4,.56,cedar,0,-2.13,0,house,1);shade(.56,.7,{t:1},0,-.48,.286,0,0,house,.7);
  for(const e of[-1,1]){const q=new T.Shape();q.moveTo(0,0);q.lineTo(e*.72,0);q.lineTo(e*.72,-.08);q.quadraticCurveTo(e*.2,-.18,e*.1,-.95);q.lineTo(0,-.95);cut(q,.26,trim,e*.28,-.13,-.13,house,1)}
  /* sign */
  const sign=new T.Mesh(new T.PlaneGeometry(1.9,.42),new T.MeshStandardMaterial({transparent:true,roughness:.7,normalMap:grainN,normalScale:relief,depthWrite:false,emissive:0xffffff,emissiveIntensity:.25}));sign.position.set(0,HT+.36,D+.014);sign.renderOrder=3;sign.receiveShadow=true;house.add(sign);
  function setName(n){const[c,x]=canvas(950,210);x.fillStyle='#fff0d4';x.textAlign='center';x.textBaseline='middle';const t=fitText(x,n,900,200,104,34,z=>`600 ${z}px ${SERIF}`,1);t.L.forEach((q,i)=>x.fillText(q,475,112+(i-(t.L.length-1)/2)*t.size));
    /* brush wear, so the lettering sits in the grain */
    x.globalCompositeOperation='destination-out';let k=hash(n);const rr=()=>(k=(k*16807)%2147483647)/2147483647;for(let i=0;i<240;i++){x.globalAlpha=rr()*.3;x.fillRect(rr()*950,rr()*210,20+rr()*110,.6+rr()*1.4)}
    const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;sign.material.map?.dispose();sign.material.map=sign.material.emissiveMap=tx;sign.material.needsUpdate=true;wake()}
  /* door */
  const door=new T.Group();door.position.set(1.31,0,D+.02);house.add(door);
  const DW=2.62,DH=3.02;box(.24,DH,.1,trim,-.12,DH/2+.03,.05,door,1);box(.24,DH,.1,trim,-DW+.12,DH/2+.03,.05,door,1);box(DW-.484,.24,.094,trim,-DW/2,DH-.09,.05,door,0);box(DW-.484,.24,.094,trim,-DW/2,.15,.05,door,0);
  /* thin bead holding the glass */
  for(const[w,h,x,y]of[[DW-.48,.03,-DW/2,DH-.225],[DW-.48,.03,-DW/2,.285],[.03,DH-.5,-.255,DH/2+.03],[.03,DH-.5,-DW+.255,DH/2+.03]])box(w,h,.05,cedar,x,y,.055,door);
  /* glass is only its reflection, added over what's behind it */
  const glass=new T.Mesh(new T.PlaneGeometry(DW-.46,DH-.46),new T.MeshPhysicalMaterial({color:0,roughness:.06,metalness:0,ior:1.9,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide,envMapIntensity:.38}));glass.position.set(-DW/2,DH/2+.03,.05);glass.renderOrder=5;door.add(glass);
  {const[c,x]=canvas(256,256);x.fillStyle='rgba(255,255,255,.055)';for(const[a,b]of[[70,64],[150,18]]){x.beginPath();x.moveTo(a,0);x.lineTo(a+b,0);x.lineTo(a+b-95,256);x.lineTo(a-95,256);x.fill()}
    const m=new T.Mesh(glass.geometry,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,side:T.DoubleSide,depthWrite:false}));m.position.copy(glass.position);m.renderOrder=6;door.add(m)}
  /* butterfly hinges and a drop latch in aged iron, like the photo */
  const ex=(s,d)=>new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:.007,bevelThickness:.007,bevelSegments:2,curveSegments:14});
  {const s=new T.Shape();s.moveTo(0,.07);s.lineTo(-.05,.1);s.quadraticCurveTo(-.085,.06,-.12,.092);s.quadraticCurveTo(-.15,.05,-.2,.062);s.quadraticCurveTo(-.185,.025,-.24,0);s.quadraticCurveTo(-.185,-.025,-.2,-.062);s.quadraticCurveTo(-.15,-.05,-.12,-.092);s.quadraticCurveTo(-.085,-.06,-.05,-.1);s.lineTo(0,-.07);
    const g=ex(s,.012);for(const y of[.55,2.5]){add(g,iron,-.012,y,.103,door);for(const[a,b]of[[-.06,.055],[-.06,-.055],[-.175,0]])screw(a,y+b,.124,door);
      for(let i=0;i<5;i++)add(new T.CylinderGeometry(.027,.027,.047,16),iron,.012,y-.1+i*.05,.122,door);for(const e of[-1,1])add(new T.SphereGeometry(.026,12,10),iron,.012,y+e*.135,.122,door);
      const f=add(g,iron,1.322,y,D+.015);f.scale.set(-.14,.9,1);/* fixed leaf on the box */}}
  {const s=new T.Shape();s.absellipse(0,0,.095,.145,0,Math.PI*2);add(ex(s,.014),iron,-DW+.12,1.6,.103,door);for(const e of[-1,1])screw(-DW+.12,1.6+e*.11,.126,door);
    const c=new T.CylinderGeometry(.034,.042,.06,20);c.rotateX(Math.PI/2);add(c,iron,-DW+.12,1.62,.15,door);
    const lv=new T.CatmullRomCurve3([V(0,0,0),V(.012,-.06,.03),V(.018,-.16,.035),V(.008,-.25,.018),V(-.01,-.29,.03)]);add(new T.TubeGeometry(lv,28,.02,10),iron,-DW+.12,1.62,.17,door);add(new T.SphereGeometry(.026,14,10),iron,-DW+.11,1.33,.2,door)}

  /* sky and street light for reflections (Poly Haven, CC0), stored as cube roots to keep the highlights */
  const pm=new T.PMREMGenerator(R),env={};
  for(const[k,gain]of[['day',.85],['night',.075]]){const i=new Image();i.onload=()=>{const[c,x]=canvas(i.width,i.height);x.drawImage(i,0,0);const s=x.getImageData(0,0,i.width,i.height).data,f=new Float32Array(s.length),W=i.width,H=i.height;
      for(let y=0;y<H;y++)for(let u=0;u<W*4;u++){const a=s[y*W*4+u]/255;f[(H-1-y)*W*4+u]=u%4===3?1:a*a*a*16*gain}
      const t=new T.DataTexture(f,W,H,T.RGBAFormat,T.FloatType);t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;env[k]=pm.fromEquirectangular(t).texture;t.dispose();S.environment=env[dark?'night':'day']||null;wake()};i.src=MEDIA+'tex/'+k+'.png'}

  /* backdrop for the focused book (second pass) */
  const veil=new T.Mesh(new T.PlaneGeometry(200,120),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));veil.position.z=-40;veil.renderOrder=-9;veil.layers.set(1);cam.add(veil);const veilTo=new T.Color('#ddd');
  /* Renaissance paintings behind the open book (public domain; names in CREDITS.txt). Loaded one at a time, when a book is tapped. */
  const ART={
    athens:{r:1.571,avg:'#897569',pal:['#826b5f', '#9a877b', '#b9aa9c', '#655147']},
    disputa:{r:1.571,avg:'#a4967a',pal:['#cecbba', '#907d5b', '#ab9e81', '#624f34']},
    supper:{r:2.946,avg:'#6a5944',pal:['#b6ac97', '#695942', '#8e7d66', '#413121']},
    harvesters:{r:1.357,avg:'#8b6e49',pal:['#a8804e', '#cabcaa', '#453520', '#7a5a34']},
    toledo:{r:0.889,avg:'#39443c',pal:['#404e44', '#252d27', '#53696a', '#353e34']},
    keys:{r:1.659,avg:'#8c7b68',pal:['#78809a', '#5c483f', '#cbc0a9', '#957651']},
    moses:{r:1.659,avg:'#807967',pal:['#706b5a', '#bebaa7', '#3f3a2f', '#968c76']},
    sermon:{r:1.695,avg:'#584f48',pal:['#a9a096', '#4c453e', '#70645a', '#282523']},
    memling:{r:1.071,avg:'#4a392a',pal:['#4d4330', '#723226', '#2e271d', '#6c654e']}};
  const hung=[0,1].map(i=>{const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false}));m.position.z=-39+i;m.renderOrder=-8+i;m.layers.set(1);m.userData.k=null;cam.add(m);return m}),artTex=new Map();let front2=0,wanted=null;
  function getArt(k){if(artTex.has(k)){const p=artTex.get(k);artTex.delete(k);artTex.set(k,p);return p}
    const p=new Promise((ok,no)=>loader.load(MEDIA+'art/'+k+'.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;ok(t)},undefined,no));artTex.set(k,p);p.catch(()=>artTex.delete(k));
    if(artTex.size>5)for(const[q,o]of artTex)if(q!==wanted&&!hung.some(m=>m.userData.k===q)){artTex.delete(q);o.then(t=>t.dispose()).catch(()=>{});break}return p}
  /* each book gets a painting that shares its colours, and neighbours never share one */
  let artFor=new Map();function assign(){artFor=new Map();const last=[];for(const b of list){const c=okColor(b.color),A=rgb(c);let best=null,d=1e9;for(const k in ART){if(last.includes(k))continue;const a=ART[k],near=Math.min(...a.pal.map(p=>{const B=rgb(p);return Math.hypot(A[0]-B[0],A[1]-B[1],A[2]-B[2])})),same=Math.max(0,.22-Math.abs(lum(c)-lum(a.avg)))*260,v=near+same;if(v<d){d=v;best=k}}artFor.set(b.id,best);last.push(best);if(last.length>4)last.shift()}}
  function hang(k){wanted=k;getArt(k).then(t=>{if(wanted!==k||!focusId)return;const cur=hung[front2];if(cur.userData.k===k)return;front2^=1;const m=hung[front2];m.userData.k=k;m.material.map=t;m.material.needsUpdate=true;m.material.opacity=0;m.renderOrder=-6;hung[front2^1].renderOrder=-7;wake()}).catch(()=>{})}
  function placeArt(m){const k=m.userData.k;m.visible=!!k;if(!k)return;const W=cv.clientWidth||1,H=cv.clientHeight||1,a=rect?.area||{w:W,h:H},d=-m.position.z,u=2*d*Math.tan(cam.fov*Math.PI/360)/H,r=ART[k].r,w=Math.max(a.w,a.h*r)*1.1*u;m.scale.set(w,w/r,1);
    m.position.x=(a.w/2-W/2)*u+Math.max(-1,Math.min(1,rot.y))*a.w*.03*u;m.position.y=-(a.h/2-H/2)*u-Math.max(-1,Math.min(1,rot.x))*a.h*.03*u;m.material.color.setScalar(dark?.52:.8)}
  const blob=(()=>{const[c,x]=canvas(128,128),q=x.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(0,0,0,.5)');q.addColorStop(.5,'rgba(0,0,0,.2)');q.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=q;x.fillRect(0,0,128,128);
    const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:0,depthWrite:false}));m.layers.set(1);m.renderOrder=2;S.add(m);return m})();

  /* books */
  const books=new Map(),PER=18;let list=[],page=0,mode='closed',focusId=null,inside=false,rect=null,rot={x:0,y:0},hotDoor=false;
  const pageMat=(()=>{const[c,x]=canvas(64,256);x.fillStyle='#f3ecd9';x.fillRect(0,0,64,256);for(let i=0;i<64;i+=2){x.fillStyle=`rgba(120,95,60,${.06+(i*7%5)*.035})`;x.fillRect(i,0,1,256)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({map:t,roughness:.95})})();
  const weave=(()=>{const[c,x]=canvas(128,128),d=x.createImageData(128,128);for(let y=0;y<128;y++)for(let i=0;i<128;i++){const v=150+((i>>1)+(y>>1)&1?38:-38)+rnd()*46-23,o=(y*128+i)*4;d.data[o]=d.data[o+1]=d.data[o+2]=v;d.data[o+3]=255}x.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,9);t.anisotropy=8;return t})();
  const paper=new T.MeshStandardMaterial({color:0xf7f1e0,roughness:.95});
  const tex=c=>{const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=R.capabilities.getMaxAnisotropy();return t};
  function dims(b){const a=Math.min(1,Math.max(.55,b.aspect||.667)),r=(hash(b.id)%100)/100;let h=a>.82?.98+r*.1:1.08+r*.19;const w=Math.min(1.24,h*a);return{h,w,t:Math.min(.22,Math.max(.1,.075+(+b.pages||300)*.00026))}}
  function build(b){
    const d=dims(b),{w,h,t}=d,o=new T.Group(),col=new T.MeshStandardMaterial({color:okColor(b.color),roughness:.62}),e=.018,m={cover:new T.MeshStandardMaterial({roughness:.5}),back:new T.MeshStandardMaterial({map:tex(drawBack(b)),roughness:.6}),spine:new T.MeshStandardMaterial({map:tex(drawSpine(b,t,h)),roughness:.7,bumpMap:weave,bumpScale:.6}),inside:new T.MeshStandardMaterial({color:0xe9e2d2,roughness:.9}),card:new T.MeshStandardMaterial({color:0xf7f1e0,roughness:.95})};
    const mesh=(geo,mat,x,y,z,p=o)=>{const q=new T.Mesh(geo,mat);q.position.set(x,y,z);q.castShadow=q.receiveShadow=true;p.add(q);return q};
    mesh(new T.BoxGeometry(w-.05,h-.045,t-2*e),[pageMat,pageMat,pageMat,pageMat,m.card,paper],-.008,0,0);
    mesh(new T.BoxGeometry(w,h,e),[col,col,col,col,m.inside,m.back],0,0,-t/2+e/2);
    const hinge=new T.Group();hinge.position.set(-w/2,0,t/2-e/2);o.add(hinge);mesh(new T.BoxGeometry(w,h,e),[col,col,col,col,m.cover,m.inside],w/2,0,0,hinge);
    const sg=new T.PlaneGeometry(t,h,10,1),p=sg.attributes.position;for(let i=0;i<p.count;i++){const u=p.getX(i)/(t/2);p.setZ(i,(1-u*u)*.022)}for(const k of['spine','cover','back']){m[k].emissive.set(0xffffff);m[k].emissiveIntensity=0;m[k].emissiveMap=m[k].map}sg.computeVertexNormals();const sp=mesh(sg,m.spine,-w/2-.004,0,0);sp.rotation.y=-Math.PI/2;
    mesh(new T.BoxGeometry(.012,h-.004,t-.008),col,-w/2+.004,0,0);
    const slip=mesh(new T.BoxGeometry(.006,.3,t*.62),new T.MeshStandardMaterial({color:0xf2c230,roughness:.8}),-w/2+.09,h/2-.03,0);
    const B={b,d,o,m,hinge,slip,own:[col,slip.material],path:[],q:new T.Quaternion(),p:V(0,0,0),s:1,sig:sig(b),layer:0,slot:null};o.userData.id=b.id;S.add(o);books.set(b.id,B);skin(B);return B}
  const sig=b=>JSON.stringify([b.title,b.author,b.color,b.pages,b.aspect,b.cover,b.blurb,b.genre,b.year]);
  function paintCover(B,img){const[c,x]=canvas(512,Math.round(512*B.d.h/B.d.w));x.drawImage(img,0,0,c.width,c.height);B.m.cover.map?.dispose();B.m.cover.map=B.m.cover.emissiveMap=tex(c);B.m.cover.needsUpdate=true;wake()}
  function skin(B){if(B.b.cover)B.m.cover.color.set(okColor(B.b.color));else paintCover(B,drawCover(B.b))}
  /* On the shelf only spines show, so a photo cover is fetched when its book is tapped or is next in line. This is what keeps a big box quick to open. */
  function fetchCover(id){const B=books.get(id);if(!B?.b.cover||B.asked)return;B.asked=true;cb.cover(B.b).then(i=>{if(books.get(id)!==B)return;B.m.cover.color.set(0xffffff);paintCover(B,i)}).catch(()=>{B.asked=false})}
  /* the tapped book glows where it stands, then app.js pulls it out */
  const halo=(()=>{const[c,x]=canvas(128,128),q=x.createRadialGradient(64,64,0,64,64,64);q.addColorStop(0,'rgba(255,226,150,.95)');q.addColorStop(.35,'rgba(255,200,100,.42)');q.addColorStop(1,'rgba(255,180,70,0)');x.fillStyle=q;x.fillRect(0,0,128,128);const m=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),blending:T.AdditiveBlending,transparent:true,opacity:0,depthWrite:false}));m.renderOrder=4;S.add(m);return m})();let glowing=null;
  function light(id){const B=books.get(id);if(!B?.slot)return;fetchCover(id);wanted=artFor.get(id);getArt(wanted).catch(()=>{});glowing=B;B.want=1;B.path=[{pose:()=>({p:B.slot.p.clone().setZ(B.slot.p.z+.2),q:B.slot.q,s:1}),hold:2},{}];wake()}
  function glow(dt){let on=0;for(const B of books.values()){const t=B.layer||focusId&&B.b.id!==focusId?0:B.want||0;if(B.layer)B.want=0;B.g=(B.g||0)+(t-(B.g||0))*(1-Math.exp(-dt*(t?14:4)));if(B.g>.01||t)on=1;for(const k of['spine','cover','back'])B.m[k].emissiveIntensity=B.g*.75}
    halo.material.opacity=glowing?(glowing.g||0)*.62:0;if(glowing?.slot){halo.position.copy(glowing.p);halo.position.z+=glowing.d.w/2+.06;const up=glowing.slot.q.angleTo(basisUp)<.3;halo.scale.set(up?.85:glowing.d.h*1.8,up?glowing.d.h*1.8:.85,1)}return on}
  function drop(B){if(glowing===B)glowing=null;S.remove(B.o);B.o.traverse(q=>q.geometry?.dispose());for(const m of[...Object.values(B.m),...B.own]){m.map?.dispose();m.dispose()}books.delete(B.b.id)}
  function setLayer(B,l){if(B.layer===l)return;B.layer=l;B.o.traverse(q=>{q.layers.set(l);if(q.isMesh)q.receiveShadow=!l})}
  const basisUp=new T.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2),basisFlat=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,0,-1),V(-1,0,0),V(0,1,0)));
  function slots(arr){
    const n=arr.length,top=Math.min(8,Math.floor(n/2)),up=Math.min(3,Math.ceil(top/2)),z=d=>.6-d.w/2-.02,out=[];
    let x=-1.17;const F2=1.585,F1=.055;
    const stand=(B,f)=>{const d=B.d;out.push([B,V(x+d.t/2,f+d.h/2,z(d)),basisUp.clone()]);x+=d.t+.006};
    arr.slice(0,up).forEach(B=>stand(B,F2));
    let y=F2;x+=.09;const st=arr.slice(up,top).sort((a,b)=>b.d.h-a.d.h||a.d.t-b.d.t);
    st.forEach(B=>{const j=((hash(B.b.id)%7)-3)*.007;out.push([B,V(x+st[0].d.h/2+j,y+B.d.t/2,z(B.d)),basisFlat.clone()]);y+=B.d.t+.003});
    x=-1.17;const bot=arr.slice(top);bot.forEach((B,i)=>{const free=1.17-x;
      if(i&&i===bot.length-1&&free>.62){const a=.13,d=B.d,bx=x+d.h*Math.sin(a)+.004,cx=d.t/2,cy=d.h/2;out.push([B,V(bx+cx*Math.cos(a)-cy*Math.sin(a),F1+cx*Math.sin(a)+cy*Math.cos(a),z(d)),new T.Quaternion().setFromAxisAngle(V(0,0,1),a).multiply(basisUp)])}
      else stand(B,F1)});
    return out}
  function layout(){
    const vis=list.slice(page*PER,page*PER+PER),keep=new Set(vis.map(b=>b.id));
    for(const B of[...books.values()])if(!keep.has(B.b.id))drop(B);
    const arr=vis.map(b=>{let B=books.get(b.id),old=null;if(B&&B.sig!==sig(b)){old=B;drop(B);B=null}
      if(!B){B=build(b);B.fresh=!old;if(old){B.p.copy(old.p);B.q.copy(old.q);B.s=old.s;B.path=old.path;setLayer(B,old.layer)}}B.b=b;B.slip.visible=!!cb.out(b);return B});
    for(const[B,p,q]of slots(arr)){B.slot={p,q};if(B.fresh){B.fresh=false;
      if(B.b.id===arriving){arriving=null;setLayer(B,1);const f=focusPose(B,true);B.p.copy(f.p);B.p.y-=2;B.q.copy(f.q);B.s=f.s;B.path=[{pose:()=>focusPose(B,true),hold:1.3},{front:1},{}]}else{B.p.copy(p);B.q.copy(q);B.s=1}}}
    if(focusId&&books.has(focusId))dress(focusId);stir=3;wake()}
  let arriving=null;
  const front=B=>({p:B.slot.p.clone().setZ(1.75),q:B.slot.q,s:1});
  const e1=new T.Euler();
  function focusPose(B,center){
    const W=cv.clientWidth||1,H=cv.clientHeight||1,r=!center&&rect||{x:0,y:0,w:W,h:H},d=4.2,vh=2*d*Math.tan(cam.fov*Math.PI/360),k=vh/H,wide=inside&&!center;
    const s=Math.min(r.h*(wide?.72:.74)*k/B.d.h,r.w*(wide?.82:.62)*k/(B.d.w*(wide?2:1)));
    const cx=(r.x+r.w/2-W/2)*k,cy=-(r.y+r.h/2-H/2)*k,p=V(cx+(wide?B.d.w*s*.48:0),cy,-d).applyMatrix4(cam.matrixWorld);
    e1.set((wide?-.12:.06)+rot.x,(wide?0:.42)+rot.y,0);return{p,s,q:cam.quaternion.clone().multiply(new T.Quaternion().setFromEuler(e1))}}
  function dress(id){const B=books.get(id);if(!B)return;const i=cb.info(B.b);for(const[k,c]of[['card',drawCard(B.b,i)],['inside',drawInside(B.b,i)]]){const m=B.m[k];m.map?.dispose();m.map=tex(c);m.color.set(0xffffff);m.needsUpdate=true}wake()}
  function setFocus(id){if(id===focusId)return;const old=books.get(focusId);if(old&&old.slot)old.path=[{front:1},{}];focusId=id;inside=false;rot={x:0,y:0};
    if(id){const i=list.findIndex(b=>b.id===id);if(i<0){focusId=null;return}const pg=Math.floor(i/PER);if(pg!==page){page=pg;layout()}
      const B=books.get(id);fetchCover(id);{const n=list.length;for(const d of[1,-1])if(n>1)fetchCover(list[(i+d+n)%n].id)}B.lands=false;B.path=B.layer?[{focus:1}]:[{front:1},{focus:1}];cb.sound?.('pull');const k=artFor.get(id);veilTo.set(ART[k].avg).multiplyScalar(dark?.4:.65);hang(k);{const n=list.length,i=list.findIndex(b=>b.id===id);if(n>1)setTimeout(()=>{if(focusId===id)getArt(artFor.get(list[(i+1)%n].id)).catch(()=>{})},900)}if(veil.material.opacity<.05)veil.material.color.copy(veilTo);dress(id)}wake()}

  /* camera and background */
  const C={y:1.7,yaw:0,pitch:.03,dist:12},tip={x:0,y:0};let doorA=0;
  function goal(){const a=cam.aspect,th=Math.tan(cam.fov*Math.PI/360),k=Math.min(.35,padPx/(cv.clientHeight||1)),fit=(w,h)=>Math.max(h/(1-k)/2/th,w/2/th/a),shut=mode==='closed',d=shut?fit(4.3,5.5):fit(2.95,4.9);
    /* leave room for the keys by looking a little lower */
    return{y:(shut?1.95:1.9)-th*d*k,yaw:tip.x*(shut?.07:.05),pitch:.03-tip.y*.02,dist:d+.75}}
  /* The street: rendered from this same eye point, hung far behind the box, with a strip of flowers in front of the post. */
  const yardTex={},card=(w,h,y,z,o)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false}));m.position.set(0,y,z);m.renderOrder=o;S.add(m);return m},far=card(38.34,17.43,2.1,-16,-5),near=card(16,5.76,-3,1,3);let padPx=0;
  function yard(){for(const[k,m]of[['',far],['-front',near]]){const f=(dark?'night':'day')+k,put=t=>{if(f!==(dark?'night':'day')+k)return;m.material.map=t;m.material.opacity=1;m.material.needsUpdate=true;wake()};
      if(yardTex[f])put(yardTex[f]);else loader.load(MEDIA+'yard/'+f+'.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;yardTex[f]=t;put(t)})}}
  /* always larger than the view, however tall or wide the screen */
  function fitYard(){let k=1.04;const th=Math.tan(cam.fov*Math.PI/360),was=mode;for(const m of['closed','open']){mode=m;const g=goal(),h=th*(g.dist+16);k=Math.max(k,(h+Math.abs(g.y-2.1)+.6)/8.71,(h*cam.aspect+1.6)/19.17)}mode='closed';const g=goal(),v=2*th*(g.dist-1);mode=was;far.scale.setScalar(k);
    /* flower heads just clear the keys */
    near.position.y=Math.min(-2.5,g.y-v/2+v*Math.min(.35,padPx/(cv.clientHeight||1))-.75)}
  function setTheme(d){dark=d;S.environment=env[d?'night':'day']||S.environment;hemi.intensity=d?.55:.75;hemi.color.set(d?0x9db2e8:0xffffff);sun.intensity=d?.7:2.5;sun.color.set(d?0xa9bcf2:0xfff2dc);book.intensity=d?2.8:.0;book.color.set(0xfff4e2);sun.layers[d?'disable':'enable'](1);if(!d)sun.layers.enable(1);yard()}
  function resize(){const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();fitYard();wake()}

  let stir=3,until=0,last=0,firstFrame=true;function wake(ms=1400){until=Math.max(until,performance.now()+ms)}
  function step(dt){
    const ease=k=>calm?1:1-Math.exp(-dt*k),G=goal(),kc=ease(firstFrame?1e9:3.4);firstFrame=false;for(const k in C)C[k]+=(G[k]-C[k])*kc;
    const cp=Math.cos(C.pitch);cam.position.set(Math.sin(C.yaw)*cp*C.dist,C.y+Math.sin(C.pitch)*C.dist,Math.cos(C.yaw)*cp*C.dist);cam.lookAt(0,C.y,0);cam.updateMatrixWorld();
    doorA+=((mode==='closed'?(hotDoor?.2:0):2.45)-doorA)*ease(3.6);door.rotation.y=doorA;if(mode==='open')ajar=true;else if(ajar&&doorA<.035){ajar=false;cb.sound?.('doorShut')}lamp.intensity=(dark?7:1.6)*Math.min(1,.35+doorA);
    let doorTo=mode==='closed'?(hotDoor?.2:0):2.45,busy=Math.abs(G.dist-C.dist)+Math.abs(G.yaw-C.yaw)>.003||Math.abs((mode==='closed'?(hotDoor?.2:0):2.45)-doorA)>.003,veiled=0;if(Math.abs(doorTo-doorA)>.003)stir=3;
    for(const B of books.values()){
      if(!B.slot)continue;const st=B.path[0]||{};let g;
      if(st.pose)g=st.pose();else if(st.focus)g=focusPose(B);else if(st.front)g=front(B);else{g={p:B.slot.p,q:B.slot.q,s:1};}
      const k=ease(st.focus||st.pose?6.5:9);B.p.lerp(g.p,k);B.q.slerp(g.q,k);B.s+=(g.s-B.s)*k;const far=B.p.distanceTo(g.p);
      if(far>.002){busy=true;stir=3}
      if(B.path.length>1){if(st.hold!==undefined){st.hold-=dt;busy=true;if(st.hold<=0)B.path.shift()}else if(far<.1){if(st.front&&!B.path[1].focus)B.lands=true;if(st.front)setLayer(B,B.path[1].focus?1:0);B.path.shift()}}
      else if(!st.focus&&far<.05&&B.layer)setLayer(B,0);
      if(B.lands&&!st.focus&&!st.front&&!st.pose&&far<.09){B.lands=false;cb.sound?.('place')}
      if(B.layer&&(st.focus||st.pose))veiled=1;
      const want=inside&&B.b.id===focusId?-2.75:0;B.hinge.rotation.y+=(want-B.hinge.rotation.y)*ease(5);if(Math.abs(want-B.hinge.rotation.y)>.004)busy=true;
      B.o.position.copy(B.p);B.o.quaternion.copy(B.q);B.o.scale.setScalar(B.s);
      if(B.layer){blob.position.copy(B.p).add(V(.12,-.16,-.45).applyQuaternion(cam.quaternion));blob.quaternion.copy(cam.quaternion);blob.scale.set(B.d.w*B.s*2,B.d.h*B.s*1.6,1)}}
    if(glow(dt))busy=true;const vf=focusId&&books.get(focusId)?.layer?1:0,m=veil.material;m.opacity+=(vf-m.opacity)*ease(6);m.color.lerp(veilTo,ease(m.opacity<.05?1e9:5));{const a=hung[front2],b=hung[front2^1];for(const q of hung)placeArt(q);if(vf&&a.userData.k){a.material.opacity+=(1-a.material.opacity)*ease(4.5);if(a.material.opacity>.99){a.material.opacity=1;b.material.opacity=0}}else for(const q of hung)q.material.opacity+=(0-q.material.opacity)*ease(7);if(vf?a.material.opacity<1&&a.userData.k:hung.some(q=>q.material.opacity>.004))busy=true;if(!vf&&!focusId&&a.material.opacity<.004){a.material.opacity=0;a.userData.k=b.userData.k=null}}blob.material.opacity=m.opacity*.95;if(Math.abs(vf-m.opacity)>.004)busy=true;return busy}
  let warm=true;
  /* the first draw compiles the focus-view shaders too, so pulling the first book out doesn't stutter */
  function draw(){if(warm&&books.size){warm=false;const t=[...books.values()].filter(B=>!B.layer);t.forEach(B=>setLayer(B,1));cam.layers.set(1);R.render(S,cam);t.forEach(B=>setLayer(B,0))}
    if(stir>0){stir--;R.shadowMap.needsUpdate=true}R.clear();cam.layers.set(0);if(veil.material.opacity<.995)R.render(S,cam);
    const any=veil.material.opacity>.004||[...books.values()].some(B=>B.layer);if(any){const bg=S.background;S.background=null;R.clearDepth();R.shadowMap.needsUpdate=false;cam.layers.set(1);R.render(S,cam);S.background=bg}}
  function loop(now){requestAnimationFrame(loop);if(document.hidden||L.paused)return;if(now>until){last=now;return}const dt=Math.min(.05,(now-last)/1000||.016);last=now;if(step(dt))wake(300);draw()}

  /* pointer */
  const ray=new T.Raycaster(),pt=new T.Vector2();let down=null;
  function hit(e,what){const r=cv.getBoundingClientRect();pt.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);cam.layers.enable(0);ray.setFromCamera(pt,cam);ray.layers.enableAll();return ray.intersectObjects(what,true)[0]}
  const bookAt=e=>{const on=[...books.values()].filter(B=>!B.layer),h=hit(e,on.map(B=>B.o));let o=h?.object;while(o&&!o.userData.id)o=o.parent;if(o)return o.userData.id;if(e.pointerType==='mouse')return null;
    const c=cv.getBoundingClientRect(),q=V(0,0,0);let best=null,d=22;for(const B of on){const xs=[],ys=[];for(const i of[-1,1])for(const j of[-1,1]){q.set(-B.d.w/2,i*B.d.h/2,j*B.d.t/2).applyQuaternion(B.q).add(B.p).project(cam);xs.push((q.x+1)/2*c.width+c.left);ys.push((1-q.y)/2*c.height+c.top)}
      const dx=Math.max(Math.min(...xs)-e.clientX,0,e.clientX-Math.max(...xs)),dy=Math.max(Math.min(...ys)-e.clientY,0,e.clientY-Math.max(...ys)),k=Math.hypot(dx,dy);if(k<d){d=k;best=B.b.id}}return best};
  cv.addEventListener('pointermove',e=>{
    if(down&&focusId){const dx=e.clientX-down.x,dy=e.clientY-down.y;rot.y=down.r.y+dx*.009;rot.x=Math.max(-.7,Math.min(.7,down.r.x+dy*.006));wake();return}
    if(e.pointerType==='mouse'){tip.x=e.clientX/innerWidth*2-1;tip.y=e.clientY/innerHeight*2-1;
      if(mode==='closed'){const h=!!hit(e,[house]);if(h!==hotDoor){hotDoor=h;cv.style.cursor=h?'pointer':''}}else if(!focusId)cv.style.cursor=bookAt(e)?'pointer':'';else cv.style.cursor=down?'grabbing':'grab';wake()}});
  cv.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY,t:performance.now(),r:{...rot}};cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointercancel',()=>down=null);
  cv.addEventListener('pointerup',e=>{if(!down)return;const moved=Math.hypot(e.clientX-down.x,e.clientY-down.y);const dx=e.clientX-down.x,quick=performance.now()-down.t<260&&Math.abs(dx)>45;down=null;if(moved>8){if(quick&&mode==='open')cb.flick(dx<0?1:-1);return}
    if(mode==='closed'){if(hit(e,[sign]))cb.sign();else if(hit(e,[house])){hotDoor=false;cb.open()}}
    else if(focusId){const B=books.get(focusId);if(B&&hit(e,[B.o]))cb.flip();else cb.back()}
    else{const id=bookAt(e);if(id)cb.pick(id)}});
  cv.addEventListener('pointerleave',e=>{if(e.pointerType!=='mouse')return;hotDoor=false;wake()});

  const L={paused:false,setBooks(b,newId){list=b;assign();arriving=newId||null;const pages=Math.max(1,Math.ceil(b.length/PER));if(newId)page=Math.floor(b.findIndex(q=>q.id===newId)/PER);page=Math.max(0,Math.min(page,pages-1));if(focusId&&!b.some(q=>q.id===focusId))focusId=null;layout()},
    setMode(m){if(m!==mode)cb.sound?.(m==='closed'?'doorClose':'doorOpen');mode=m;cv.style.cursor='';wake()},setFocus,dress,setName,setTheme,resize,setRect(r){rect=r;wake()},setInside(v){if(v!==inside)cb.sound?.(v?'coverOpen':'coverClose');inside=v;rot={x:0,y:0};wake()},
    setPage(n){page=n;layout()},
    get page(){return page},get pages(){return Math.max(1,Math.ceil(list.length/PER))},get visible(){return list.slice(page*PER,page*PER+PER)},
    setPad(v){padPx=v;fitYard();wake()},light,/* for tests */
    advance(s){for(let i=0;i<s*30;i++)step(1/30);draw()},reset(){firstFrame=true},screenOf(id){const v=books.get(id).p.clone().project(cam);return[(v.x+1)/2*cv.clientWidth,(1-v.y)/2*cv.clientHeight]}};
  setTheme(false);resize();requestAnimationFrame(loop);return L}
