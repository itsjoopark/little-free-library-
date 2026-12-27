import { canvas } from './scene.js';
/* Photo to flat cover: perspective correction and a spine colour taken from the cover's left edge */
export function homography(q,W,H){ /* maps output pixels to photo pixels */
  const s=[[0,0],[W,0],[W,H],[0,H]],A=[];s.forEach(([x,y],i)=>{const[u,v]=q[i];A.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v])});
  for(let c=0;c<8;c++){let p=c;for(let r=c+1;r<8;r++)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];if(Math.abs(A[c][c])<1e-9)return null;
    for(let r=0;r<8;r++)if(r!==c){const f=A[r][c]/A[c][c];for(let k=c;k<9;k++)A[r][k]-=f*A[c][k]}}
  return A.map((r,i)=>r[8]/r[i])}
export function flatten(src,q,H){
  const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),a=Math.min(1.1,Math.max(.5,(d(q[0],q[1])+d(q[3],q[2]))/(d(q[0],q[3])+d(q[1],q[2])||1))),W=Math.round(H*a),m=homography(q,W,H);if(!m)return null;
  const sw=src.width,sh=src.height,S=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data,[c,x]=canvas(W,H),I=x.createImageData(W,H),O=I.data;
  for(let y=0,o=0;y<H;y++)for(let i=0;i<W;i++,o+=4){const w=m[6]*i+m[7]*y+1,u=Math.min(sw-1.001,Math.max(0,(m[0]*i+m[1]*y+m[2])/w)),v=Math.min(sh-1.001,Math.max(0,(m[3]*i+m[4]*y+m[5])/w)),X=u|0,Y=v|0,fx=u-X,fy=v-Y,p=(Y*sw+X)*4,r=p+sw*4;
    for(let k=0;k<3;k++)O[o+k]=(S[p+k]*(1-fx)+S[p+4+k]*fx)*(1-fy)+(S[r+k]*(1-fx)+S[r+4+k]*fx)*fy;O[o+3]=255}
  x.putImageData(I,0,0);return c}
export function spineColor(c){const x=c.getContext('2d'),d=x.getImageData(Math.round(c.width*.02),Math.round(c.height*.04),Math.max(4,Math.round(c.width*.12)),Math.round(c.height*.92)).data,B={};
  for(let i=0;i<d.length;i+=16){const k=(d[i]>>5)+','+(d[i+1]>>5)+','+(d[i+2]>>5),b=B[k]||(B[k]=[0,0,0,0]);b[0]++;b[1]+=d[i];b[2]+=d[i+1];b[3]+=d[i+2]}
  const t=Object.values(B).sort((a,b)=>b[0]-a[0])[0];return'#'+[1,2,3].map(i=>Math.round(t[i]/t[0]).toString(16).padStart(2,'0')).join('')}

/* Find the book in the photo. Straight edges are collected with a Hough vote, paired into four-sided shapes, and each shape is scored on
   how much of its outline is a real edge and how differently it reads from its surroundings. `hint` is a rough guess at the corners. */
export function findCover(src,hint){
  const k=300/Math.max(src.width,src.height),W=Math.round(src.width*k),H=Math.round(src.height*k),[c,x]=canvas(W,H);x.imageSmoothingQuality='high';x.drawImage(src,0,0,W,H);
  const D=x.getImageData(0,0,W,H).data,N=W*H,P=[0,1,2].map(ch=>{let a=new Float32Array(N);for(let i=0;i<N;i++)a[i]=D[i*4+ch];
    for(let pass=0;pass<2;pass++){const b=new Float32Array(N);for(let y=0;y<H;y++)for(let i=0;i<W;i++){const l=Math.max(0,i-1),r=Math.min(W-1,i+1),u=Math.max(0,y-1),d=Math.min(H-1,y+1);b[y*W+i]=(a[y*W+i]*4+(a[y*W+l]+a[y*W+r]+a[u*W+i]+a[d*W+i])*2+a[u*W+l]+a[u*W+r]+a[d*W+l]+a[d*W+r])/16}a=b}return a});
  const G=new Float32Array(N),GX=new Float32Array(N),GY=new Float32Array(N);
  for(let y=1;y<H-1;y++)for(let i=1;i<W-1;i++){const o=y*W+i;let best=0;for(const a of P){const gx=a[o+1]-a[o-1]+.5*(a[o+1-W]-a[o-1-W]+a[o+1+W]-a[o-1+W]),gy=a[o+W]-a[o-W]+.5*(a[o+W-1]-a[o-W-1]+a[o+W+1]-a[o-W+1]),m=gx*gx+gy*gy;if(m>best){best=m;GX[o]=gx;GY[o]=gy}}G[o]=Math.sqrt(best)}
  const st=Float32Array.from(G).sort(),hi=Math.max(9,st[Math.floor(N*.86)]);
  /* vote */
  const A=180,off=Math.ceil(Math.hypot(W,H)),RN=off*2+1,V=new Float32Array(A*RN),cs=[],sn=[];for(let a=0;a<A;a++){cs.push(Math.cos(a*Math.PI/A));sn.push(Math.sin(a*Math.PI/A))}
  for(let y=2;y<H-2;y++)for(let i=2;i<W-2;i++){const o=y*W+i,g=G[o];if(g<hi*.55)continue;const t=Math.round(Math.atan2(GY[o],GX[o])*A/Math.PI),w=Math.min(1,g/hi/1.6);for(let q=-6;q<=6;q++){const a=((t+q)%A+A)%A;V[a*RN+Math.round(i*cs[a]+y*sn[a])+off]+=w}}
  const lines=(ok,n)=>{const L=[];for(let a=0;a<A;a++)if(ok(a))for(let r=2;r<RN-2;r++){const v=V[a*RN+r]+.6*(V[a*RN+r-1]+V[a*RN+r+1]);if(v>14)L.push([v,a,r-off])}L.sort((p,q)=>q[0]-p[0]);const out=[];
    for(const l of L){if(out.length>=n)break;const cx=W/2,cy=H/2,d=(a,r)=>r-cx*cs[a]-cy*sn[a];if(out.every(m=>{let da=Math.abs(m[1]-l[1]),s=1;if(da>90){da=180-da;s=-1}return da>5||Math.abs(d(l[1],l[2])-s*d(m[1],m[2]))>4}))out.push(l)}return out};
  const vert=lines(a=>a<38||a>142,16),horz=lines(a=>a>52&&a<128,16);
  const meet=(p,q)=>{const a=p[1],b=q[1],d=cs[a]*sn[b]-sn[a]*cs[b];return[(p[2]*sn[b]-sn[a]*q[2])/d,(cs[a]*q[2]-p[2]*cs[b])/d]};
  const at=(x0,y0,ch)=>P[ch][Math.max(0,Math.min(H-1,Math.round(y0)))*W+Math.max(0,Math.min(W-1,Math.round(x0)))];
  const side=(p,q,cx,cy)=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);let nx=-dy/l,ny=dx/l;if((cx-p[0])*nx+(cy-p[1])*ny<0){nx=-nx;ny=-ny}
    let hit=0,n=0;const inn=[0,0,0],ou=[0,0,0];let edge=0;for(let i=1;i<28;i++){const t=i/28,X=p[0]+dx*t,Y=p[1]+dy*t;if(X<1||Y<1||X>W-2||Y>H-2){edge++;continue}n++;let b=0;for(let s=-1.5;s<=1.5;s+=.75){const o=Math.round(Y+ny*s)*W+Math.round(X+nx*s),g=G[o]||0;if(g>b&&Math.abs(GX[o]*nx+GY[o]*ny)>g*.8)b=g}hit+=Math.min(1,b/hi);for(let ch=0;ch<3;ch++){inn[ch]+=at(X+nx*5,Y+ny*5,ch);ou[ch]+=at(X-nx*5,Y-ny*5,ch)}}
    if(n<12)return null;return{hit:hit/(n+edge*.6),inn:inn.map(v=>v/n),ou:ou.map(v=>v/n)}};
  const diff=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),memo=new Map();let best=null;
  const hp=hint&&hint.map(([u,v])=>[u*k,v*k]),big=Math.max(W,H);
  for(let i=0;i<vert.length;i++)for(let j=0;j<vert.length;j++){if(i===j)continue;for(let m=0;m<horz.length;m++)for(let n=0;n<horz.length;n++){if(m===n)continue;
    const q=[meet(vert[i],horz[m]),meet(vert[j],horz[m]),meet(vert[j],horz[n]),meet(vert[i],horz[n])];
    if(q.some(p=>!(p[0]>-W*.03&&p[0]<W*1.03&&p[1]>-H*.03&&p[1]<H*1.03)))continue;if(q[1][0]-q[0][0]<18||q[2][0]-q[3][0]<18||q[3][1]-q[0][1]<18||q[2][1]-q[1][1]<18)continue;
    let ar=0;q.forEach((p,z)=>{const w=q[(z+1)%4];ar+=p[0]*w[1]-w[0]*p[1]});ar=ar/2/N;if(ar<.09)continue;
    const L=[0,1,2,3].map(z=>diff([...q[z],0],[...q[(z+1)%4],0])),asp=(L[0]+L[2])/(L[1]+L[3]);if(asp<.42||asp>1.25)continue;const skew=Math.min(L[0],L[2])/Math.max(L[0],L[2])*Math.min(L[1],L[3])/Math.max(L[1],L[3]);if(skew<.5)continue;
    let near=0;if(hp){near=q.reduce((s,p,z)=>s+Math.hypot(p[0]-hp[z][0],p[1]-hp[z][1]),0)/4/big;if(near>.13)continue}
    const cx=q.reduce((s,p)=>s+p[0],0)/4,cy=q.reduce((s,p)=>s+p[1],0)/4,s=[0,1,2,3].map(z=>{const a=q[z],b=q[(z+1)%4],key=a.map(v=>v|0)+'|'+b.map(v=>v|0)+'|'+(z<1||z>2?0:1);if(!memo.has(key))memo.set(key,side(a,b,cx,cy));return memo.get(key)});if(s.some(v=>!v))continue;
    const hits=s.map(v=>v.hit),mean=hits.reduce((a,b)=>a+b)/4,low=Math.min(...hits);if(low<.3)continue;
    /* what lies just outside should be one surface: the table, not more of the cover */
    const con=s.reduce((a,v)=>a+Math.min(1,diff(v.inn,v.ou)/60),0)/4,same=1-Math.min(1,(diff(s[0].ou,s[2].ou)+diff(s[1].ou,s[3].ou)+diff(s[0].ou,s[1].ou))/330);
    const form=1-Math.min(1,Math.abs(asp-.67)/.6);
    const score=mean*1.0+low*.5+con*.35+same*.4+Math.sqrt(ar)*.55+form*.2+skew*.25-(hp?near*7:0);
    if(!best||score>best.score)best={q,score,mean,low}}}
  if(!best)return null;
  /* settle each side on the strongest edge nearby, then meet the sides again */
  const q=best.q,fit=[0,1,2,3].map(z=>{const p=q[z],r=q[(z+1)%4],dx=r[0]-p[0],dy=r[1]-p[1],l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l,T=[],S=[];
    for(let i=2;i<39;i++){const t=i/40;let b=hi*.5,bs=null;for(let s=-3;s<=3;s+=.5){const X=p[0]+dx*t+nx*s,Y=p[1]+dy*t+ny*s;if(X<1||Y<1||X>W-2||Y>H-2)continue;const g=G[Math.round(Y)*W+Math.round(X)]*(1-Math.abs(s)*.06);if(g>b){b=g;bs=s}}if(bs!==null){T.push(t);S.push(bs)}}
    if(T.length<12)return[p,r];const med=[...S].sort((a,b)=>a-b)[S.length>>1];let sw=0,st=0,ss=0,tt=0,ts=0;T.forEach((t,i)=>{if(Math.abs(S[i]-med)>1.6)return;sw++;st+=t;ss+=S[i];tt+=t*t;ts+=t*S[i]});const m=(sw*ts-st*ss)/(sw*tt-st*st||1),b0=(ss-m*st)/sw;return[[p[0]+nx*b0,p[1]+ny*b0],[r[0]+nx*(b0+m),r[1]+ny*(b0+m)]]});
  const X=(a,b)=>{const[p,r]=a,[u,v]=b,d=(p[0]-r[0])*(u[1]-v[1])-(p[1]-r[1])*(u[0]-v[0]),e=p[0]*r[1]-p[1]*r[0],f=u[0]*v[1]-u[1]*v[0];return[(e*(u[0]-v[0])-(p[0]-r[0])*f)/d,(e*(u[1]-v[1])-(p[1]-r[1])*f)/d]};
  let out=[X(fit[3],fit[0]),X(fit[0],fit[1]),X(fit[1],fit[2]),X(fit[2],fit[3])];if(out.some((p,i)=>!(Math.hypot(p[0]-q[i][0],p[1]-q[i][1])<9)))out=q;
  /* half a pixel in, so no table shows along the edges */
  const cx=out.reduce((s,p)=>s+p[0],0)/4,cy=out.reduce((s,p)=>s+p[1],0)/4;out=out.map(p=>{const dx=cx-p[0],dy=cy-p[1],l=Math.hypot(dx,dy);return[p[0]+dx/l*.9,p[1]+dy/l*.9]});
  return{quad:out.map(([u,v])=>[Math.min(src.width,Math.max(0,u/k)),Math.min(src.height,Math.max(0,v/k))]),sure:best.mean>.72&&best.low>.5,score:best.score,mean:best.mean,low:best.low}}
