/* Dados 3D: física de cuerpo rígido propia + render en canvas 2D con perspectiva. */
(function(){
'use strict';
const R=()=>{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]/4294967296};
const rr=(a,b)=>a+(b-a)*R(), rint=n=>1+Math.floor(R()*n);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]),nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
const qmul=(a,b)=>[a[0]*b[0]-a[1]*b[1]-a[2]*b[2]-a[3]*b[3],a[0]*b[1]+a[1]*b[0]+a[2]*b[3]-a[3]*b[2],a[0]*b[2]-a[1]*b[3]+a[2]*b[0]+a[3]*b[1],a[0]*b[3]+a[1]*b[2]-a[2]*b[1]+a[3]*b[0]];
const qn=q=>{const l=Math.hypot(q[0],q[1],q[2],q[3])||1;return[q[0]/l,q[1]/l,q[2]/l,q[3]/l]};
const qrot=(q,v)=>{const u=[q[1],q[2],q[3]];const t=mul(cross(u,v),2);return add(add(v,mul(t,q[0])),cross(u,t))};
const qrand=()=>{const u1=R(),u2=R(),u3=R(),a=Math.sqrt(1-u1),b=Math.sqrt(u1);return[a*Math.sin(2*Math.PI*u2),a*Math.cos(2*Math.PI*u2),b*Math.sin(2*Math.PI*u3),b*Math.cos(2*Math.PI*u3)]};
const qaxis=(ax,an)=>{const s=Math.sin(an/2);return[Math.cos(an/2),ax[0]*s,ax[1]*s,ax[2]*s]};

/* ---------- geometry ---------- */
const PHI=(1+Math.sqrt(5))/2,C36=Math.cos(Math.PI/5);
const SIZE={4:1.35,6:1.2,8:1.2,10:1.15,12:1.2,20:1.25};
const kOf=t=>String(t).startsWith('d10')?10:+String(t).slice(1);
function rawVerts(k){
 const cube=()=>{const o=[];for(const x of[-1,1])for(const y of[-1,1])for(const z of[-1,1])o.push([x,y,z]);return o};
 if(k===4)return[[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]];
 if(k===6)return cube();
 if(k===8)return[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 if(k===10){const e=.105,h=e*(1+C36)/(1-C36),o=[[0,h,0],[0,-h,0]];for(let i=0;i<10;i++){const a=i*Math.PI/5;o.push([Math.cos(a),i%2?-e:e,Math.sin(a)])}return o}
 if(k===12){const o=cube(),a=1/PHI,b=PHI;for(const s of[-1,1])for(const t of[-1,1]){o.push([0,s*a,t*b]);o.push([s*a,t*b,0]);o.push([s*b,0,t*a])}return o}
 const o=[];for(const s of[-1,1])for(const t of[-1,1]){o.push([0,s,t*PHI]);o.push([s,t*PHI,0]);o.push([s*PHI,0,t])}return o;
}
function hull(P){const F=[],seen=new Set();const n=P.length;
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)for(let k=j+1;k<n;k++){
  let nn=cross(sub(P[j],P[i]),sub(P[k],P[i]));if(len(nn)<1e-9)continue;nn=nrm(nn);let d=dot(nn,P[i]),pos=0,neg=0;
  for(const p of P){const s=dot(nn,p)-d;if(s>1e-6)pos++;else if(s<-1e-6)neg++}
  if(pos&&neg)continue;if(pos){nn=mul(nn,-1);d=-d}
  const key=nn.map(x=>Math.round(x*1e4)).join(',');if(seen.has(key))continue;seen.add(key);
  const idx=[];for(let m=0;m<n;m++)if(Math.abs(dot(nn,P[m])-d)<1e-4)idx.push(m);
  const c=mul(idx.reduce((a,m)=>add(a,P[m]),[0,0,0]),1/idx.length);const u=nrm(sub(P[idx[0]],c)),w=cross(nn,u);
  idx.sort((a,b)=>{const pa=sub(P[a],c),pb=sub(P[b],c);return Math.atan2(dot(pa,w),dot(pa,u))-Math.atan2(dot(pb,w),dot(pb,u))});
  F.push({idx,n:nn,d,c})}
 return F}
const SHAPES={};
function shape(k){if(SHAPES[k])return SHAPES[k];
 let P=rawVerts(k);const m=Math.max(...P.map(len));P=P.map(p=>mul(p,SIZE[k]/m));
 const F=hull(P);
 if(k!==4){let next=1;for(const f of F){if(f.val)continue;const o=F.find(g=>g!==f&&!g.val&&dot(g.n,f.n)<-.99);f.val=next;if(o)o.val=F.length+1-next;next++}}
 for(const f of F){let up;
  if(k===6){up=nrm(sub(mul(add(P[f.idx[0]],P[f.idx[1]]),.5),f.c))}
  else{let best=f.idx[0],bd=-1;for(const i of f.idx){const dd=len(sub(P[i],f.c));if(dd>bd+1e-6){bd=dd;best=i}}up=nrm(sub(P[best],f.c))}
  f.up=up;f.right=cross(up,f.n);
  f.loc=f.idx.map(i=>{const d=sub(P[i],f.c);return[dot(d,f.right)*100,-dot(d,up)*100]});
  let ir=1e9;for(let j=0;j<f.loc.length;j++){const a=f.loc[j],b=f.loc[(j+1)%f.loc.length],ex=b[0]-a[0],ey=b[1]-a[1];ir=Math.min(ir,Math.abs(ex*a[1]-ey*a[0])/Math.hypot(ex,ey))}f.ir=ir}
 return SHAPES[k]={k,P,F,r:SIZE[k]}}
function topFace(S,q){let best=null,by=-2;for(const f of S.F){const y=qrot(q,f.n)[1];if(y>by){by=y;best=f}}return best}
function valueOf(t,S,q){
 if(S.k===4){let bi=0,by=-1e9;S.P.forEach((p,i)=>{const y=qrot(q,p)[1];if(y>by){by=y;bi=i}});return bi+1}
 const v=topFace(S,q).val;return t==='d10t'||t==='d10u'?v%10:v}
function label(t,v){if(t==='d10t'){const x=v%10;return x?String(x*10):'00'}if(t==='d10u')return String(v%10);return String(v)}

/* ---------- physics ---------- */
const G=-55,DT=1/180,TRAY={W:12,D:7};
const PLANES=[[[0,1,0],0,.3,.5],[[1,0,0],-TRAY.W,.5,.3],[[-1,0,0],-TRAY.W,.5,.3],[[0,0,1],-TRAY.D,.5,.3],[[0,0,-1],-TRAY.D,.5,.3]];
function apply(a,b,ra,rb,J){a.v=add(a.v,J);a.w=add(a.w,mul(cross(ra,J),1/a.I));if(b){b.v=sub(b.v,J);b.w=sub(b.w,mul(cross(rb,J),1/b.I))}}
function impulse(a,b,x,n,e,mu){
 const ra=sub(x,a.p),rb=b?sub(x,b.p):null;
 const vel=()=>{let u=add(a.v,cross(a.w,ra));if(b)u=sub(u,add(b.v,cross(b.w,rb)));return u};
 let u=vel();const vn=dot(u,n);if(vn>=0)return 0;
 const rna=cross(ra,n);let k=1+dot(rna,rna)/a.I;if(b){const rnb=cross(rb,n);k+=1+dot(rnb,rnb)/b.I}
 const j=-(1+(vn<-2?e:0))*vn/k;apply(a,b,ra,rb,mul(n,j));
 u=vel();const ut=sub(u,mul(n,dot(u,n))),tl=len(ut);
 if(tl>1e-6){const tt=mul(ut,1/tl),rta=cross(ra,tt);let kt=1+dot(rta,rta)/a.I;if(b){const rtb=cross(rb,tt);kt+=1+dot(rtb,rtb)/b.I}apply(a,b,ra,rb,mul(tt,-Math.min(tl/kt,mu*j)))}
 return j}
function planes(b){let floor=false;
 for(const[n,d,e,mu]of PLANES){let minS=0;
  for(const v of b.S.P){const x=add(b.p,qrot(b.q,v));const s=dot(n,x)-d;if(s<0){minS=Math.min(minS,s);impulse(b,null,x,n,e,mu);if(n[1]===1)floor=true}}
  if(minS<0)b.p=add(b.p,mul(n,-minS*.8))}
 return floor}
function vin(a,b){
 const FB=b.S.F.map(f=>[qrot(b.q,f.n),f.d]);let hit=false;
 for(const v of a.S.P){const x=add(a.p,qrot(a.q,v)),rel=sub(x,b.p);let best=-1e9,bn=null,inside=true;
  for(const[n,d]of FB){const s=dot(n,rel)-d;if(s>0){inside=false;break}if(s>best){best=s;bn=n}}
  if(!inside)continue;hit=true;impulse(a,b,x,bn,.35,.25);const c=mul(bn,-best*.5);a.p=add(a.p,c);b.p=sub(b.p,c)}
 return hit}
function pair(a,b){if(a.sleep&&b.sleep)return;if(len(sub(a.p,b.p))>a.r+b.r)return;
 if(vin(a,b)|vin(b,a)){for(const x of[a,b]){if(x.sleep){x.sleep=false}x.still=0}}}
function step(B,s){const late=s>180*2.6?Math.min(1,(s-180*2.6)/(180*1.5)):0;
 for(const b of B){if(b.sleep)continue;if(late){b.v=mul(b.v,1-.03*late);b.w=mul(b.w,1-.05*late)}b.v[1]+=G*DT;b.p=add(b.p,mul(b.v,DT));const dq=qmul([0,b.w[0],b.w[1],b.w[2]],b.q);
  b.q=qn([b.q[0]+.5*DT*dq[0],b.q[1]+.5*DT*dq[1],b.q[2]+.5*DT*dq[2],b.q[3]+.5*DT*dq[3]]);b.v=mul(b.v,.9993);b.w=mul(b.w,.9975)}
 for(let it=0;it<3;it++){for(const b of B)if(!b.sleep&&planes(b)&&it===0){b.w=mul(b.w,.993);b.v=[b.v[0]*.997,b.v[1],b.v[2]*.997]}
  for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)pair(B[i],B[j])}
 for(const b of B){if(b.sleep)continue;if(len(b.v)<.15+.5*late&&len(b.w)<.3+.9*late){if(++b.still>40){b.sleep=true;b.v=[0,0,0];b.w=[0,0,0]}}else b.still=0}
}
function simulate(types){
 const B=types.map(t=>{const S=shape(kOf(t));return{t,S,r:S.r,I:.32*S.r*S.r,p:[0,0,0],v:[0,0,0],q:qrand(),w:[0,0,0],still:0,sleep:false}});
 const n=B.length,cols=Math.min(n,5),x0=rr(-TRAY.W*.45,TRAY.W*.45);
 B.forEach((b,i)=>{const col=i%5,row=Math.floor(i/5);
  b.p=[Math.max(-TRAY.W+1.6,Math.min(TRAY.W-1.6,x0+(col-(cols-1)/2)*2.8)),2.6+row*2.8+R()*.6,TRAY.D-1.7-R()*.6];
  b.v=[rr(-5,5)-x0*.3,rr(0,4),-rr(10,19)];b.w=mul(nrm([rr(-1,1),rr(-1,1),rr(-1,1)]),rr(10,24))});
 const f=[],rec=()=>{for(const b of B)f.push(Math.round(b.p[0]*100),Math.round(b.p[1]*100),Math.round(b.p[2]*100),Math.round(b.q[0]*1e4),Math.round(b.q[1]*1e4),Math.round(b.q[2]*1e4),Math.round(b.q[3]*1e4))};
 rec();let s=0;
 while(s<180*6){step(B,s);if(++s%6===0){rec();if(B.every(b=>b.sleep))break}}
 return{types:types.slice(),fps:30,f,res:B.map(b=>valueOf(b.t,b.S,qn(b.q.map(x=>Math.round(x*1e4)/1e4))))};
}

/* ---------- expressions ---------- */
function parse(expr){const e=String(expr).toLowerCase().replace(/\s+/g,'').replace(/d%/g,'d100');const re=/([+-]?)(\d*)d(\d+)|([+-]?)(\d+)/g;let m;const terms=[];
 while((m=re.exec(e))){if(m[3]){const n=Math.min(+m[2]||1,30),f=+m[3];if(f<2||f>1000)return null;terms.push({sign:m[1]==='-'?-1:1,n,f})}else terms.push({sign:m[4]==='-'?-1:1,mod:+m[5]})}
 return terms.some(t=>t.mod==null)?terms:null}
function roll(expr,adv){const terms=parse(expr);if(!terms)return null;const list=[];
 for(const t of terms){if(t.mod!=null)continue;t.adv=adv&&t.n===1&&t.f===20;t.dice=[];const cnt=t.adv?2:t.n;
  for(let i=0;i<cnt;i++){if(t.f===100)t.dice.push({t:'d10t'},{t:'d10u'});else t.dice.push({t:[4,6,8,10,12,20].includes(t.f)?'d'+t.f:null,f:t.f})}list.push(...t.dice)}
 const phys=list.filter(d=>d.t);let sim=null;
 if(phys.length&&phys.length<=14){sim=simulate(phys.map(d=>d.t));phys.forEach((d,i)=>d.v=sim.res[i])}
 for(const d of list)if(d.v==null)d.v=d.t==='d10t'||d.t==='d10u'?rint(10)-1:rint(d.f);
 let total=0;const parts=[];
 for(const t of terms){if(t.mod!=null){total+=t.sign*t.mod;parts.push((t.sign<0?'-':'+')+t.mod);continue}
  let vals;if(t.f===100){vals=[];for(let i=0;i<t.dice.length;i+=2){const v=t.dice[i].v*10+t.dice[i+1].v;vals.push(v===0?100:v)}}else vals=t.dice.map(d=>d.v);
  if(t.adv){const k=(adv==='dis'?Math.min:Math.max)(...vals);total+=t.sign*k;parts.push(`[${vals[0]}, ${vals[1]}→${k}]`)}
  else{total+=t.sign*vals.reduce((a,b)=>a+b,0);parts.push((t.sign<0?'-':'')+`[${vals.join(', ')}]`)}}
 return{total,detail:parts.join(' '),pack:sim}}

/* ---------- styles ---------- */
const FONTS={serif:'Alegreya, Georgia, serif',sans:'"Alegreya Sans", system-ui, sans-serif',fantasy:'"Uncial Antiqua", Georgia, serif'};
const MATS={plastic:{ks:.38,sh:26},metal:{ks:.95,sh:9},glass:{ks:.9,sh:46},marble:{ks:.3,sh:30},wood:{ks:.1,sh:10}};
const DEF={body:'#b8262f',ink:'#ffffff',mat:'plastic',font:'serif'};
const PRESETS=[{name:'Rubí',body:'#9b111e',ink:'#f6e7c8',mat:'glass',font:'serif'},{name:'Hueso',body:'#e9ddc2',ink:'#3a2716',mat:'plastic',font:'fantasy'},{name:'Obsidiana',body:'#17171c',ink:'#d9b44a',mat:'glass',font:'fantasy'},{name:'Oro',body:'#c9a227',ink:'#3a2804',mat:'metal',font:'serif'},{name:'Esmeralda',body:'#0f6b4b',ink:'#ffffff',mat:'glass',font:'sans'},{name:'Mármol',body:'#e4e4e1',ink:'#1d2a44',mat:'marble',font:'serif'},{name:'Roble',body:'#8a5a2b',ink:'#f3e2c3',mat:'wood',font:'fantasy'},{name:'Acero',body:'#8d96a0',ink:'#111418',mat:'metal',font:'sans'}];
const DM_STYLE={body:'#1c1c22',ink:'#e0b84b',mat:'metal',font:'fantasy'};
const hexOk=c=>/^#[0-9a-f]{6}$/i.test(String(c||''));
function clean(s){s=s||{};return{body:hexOk(s.body)?s.body:DEF.body,ink:hexOk(s.ink)?s.ink:DEF.ink,mat:MATS[s.mat]?s.mat:'plastic',font:FONTS[s.font]?s.font:'serif'}}
const hex=c=>{const n=parseInt(c.slice(1),16);return[n>>16&255,n>>8&255,n&255]};
const rgb=(a,al)=>`rgba(${a.map(x=>Math.round(Math.max(0,Math.min(255,x)))).join(',')},${al==null?1:al})`;
const texCache=new Map();
function tex(st){if(st.mat!=='marble'&&st.mat!=='wood')return null;const key=st.mat+st.body;if(texCache.has(key))return texCache.get(key);
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),base=hex(st.body);g.fillStyle=rgb(base);g.fillRect(0,0,256,256);
 let s=7;for(const ch of key)s=(s*31+ch.charCodeAt(0))>>>0;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
 if(st.mat==='marble'){for(let i=0;i<22;i++){g.strokeStyle=rgb(base.map(x=>x+(r()<.5?80:-70)),.2+r()*.35);g.lineWidth=.5+r()*2.4;g.beginPath();let x=r()*256,y=r()*256;g.moveTo(x,y);for(let j=0;j<4;j++){const nx=x+r()*140-70,ny=y+r()*140-70;g.bezierCurveTo(x+r()*80-40,y+r()*80-40,nx+r()*80-40,ny+r()*80-40,nx,ny);x=nx;y=ny}g.stroke()}}
 else{for(let i=0;i<48;i++){g.strokeStyle=rgb(base.map(x=>x-25-r()*45),.16+r()*.3);g.lineWidth=.7+r()*2.4;g.beginPath();const y0=i*5.4+r()*3;g.moveTo(0,y0);for(let x=0;x<=256;x+=16)g.lineTo(x,y0+Math.sin(x/38+i*.6)*3.2+r()*1.4);g.stroke()}}
 texCache.set(key,c);return c}

/* ---------- render ---------- */
const L=nrm([-.45,1,.35]);
function camera(w,h,bw,bd,tilt){tilt=tilt==null?.3:tilt;const dist=46,C=[0,dist*Math.cos(tilt),dist*Math.sin(tilt)],F=nrm(mul(C,-1)),Rt=nrm(cross(F,[0,1,0])),U=cross(Rt,F);
 const f=Math.min(w*dist/(2*bw+1.2),h*dist/((2*bd+1.2)*Math.cos(tilt)+2.5));
 return{C,f,proj(P){const d=sub(P,C),z=dot(d,F);return[w/2+f*dot(d,Rt)/z,h/2-f*dot(d,U)/z,z]}}}
function draw(ctx,cam,dpr,items,opt){
 const W=ctx.canvas.width,H=ctx.canvas.height;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
 const T=opt.rot?(v=>[v[2],v[1],-v[0]]):(v=>v);
 const faces=[];
 for(const it of items){const st=it.st,p=T(it.p);
  const g=[p[0]-L[0]*p[1]/L[1],0,p[2]-L[2]*p[1]/L[1]],sp=cam.proj(g),rp=cam.f*it.S.r/sp[2]*1.05,al=.42*Math.max(.12,1-p[1]/9);
  ctx.setTransform(dpr,0,0,dpr,0,0);const gr=ctx.createRadialGradient(sp[0],sp[1],0,sp[0],sp[1],rp);gr.addColorStop(0,`rgba(0,0,0,${al})`);gr.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(sp[0],sp[1],rp,0,7);ctx.fill();
  const glass=st.mat==='glass',top=it.done&&it.S.k!==4?topFace(it.S,it.q):null;
  for(const f of it.S.F){const n=T(qrot(it.q,f.n)),c=T(add(it.p,qrot(it.q,f.c))),tc=sub(cam.C,c),front=dot(n,tc)>0;if(!front&&!glass)continue;
   faces.push({it,f,n,c,front,depth:len(tc),hl:f===top})}}
 faces.sort((a,b)=>b.depth-a.depth);
 for(const fc of faces){const{it,f,n,c}=fc,st=it.st,M=MATS[st.mat],q=it.q;
  const right=T(qrot(q,f.right)),up=T(qrot(q,f.up)),P0=cam.proj(c),Px=cam.proj(add(c,mul(right,.01))),Py=cam.proj(add(c,mul(up,-.01)));
  const a=Px[0]-P0[0],b=Px[1]-P0[1],cc=Py[0]-P0[0],d=Py[1]-P0[1],sc=Math.hypot(a,b)||1e-3;
  ctx.setTransform(dpr*a,dpr*b,dpr*cc,dpr*d,dpr*P0[0],dpr*P0[1]);
  ctx.beginPath();f.loc.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  ctx.globalAlpha=st.mat==='glass'?(fc.front?.8:.38):1;
  const tx=tex(st);ctx.fillStyle=tx?(it._pat||(it._pat=ctx.createPattern(tx,'repeat'))):st.body;ctx.fill();
  const lam=Math.max(0,dot(n,L));let shade=st.mat==='metal'?.28+.5*lam+.3*Math.max(0,n[1]):.44+.56*lam;
  if(shade<1){ctx.fillStyle=`rgba(0,0,0,${Math.min(.85,(1-shade)*.9)})`;ctx.fill()}else{ctx.fillStyle=`rgba(255,255,255,${Math.min(.35,(shade-1)*.6)})`;ctx.fill()}
  const V=nrm(sub(cam.C,c)),Hh=nrm(add(L,V)),spc=Math.pow(Math.max(0,dot(n,Hh)),M.sh)*M.ks;
  if(spc>.02){ctx.fillStyle=`rgba(255,255,255,${Math.min(.85,spc)})`;ctx.fill()}
  ctx.lineJoin='round';ctx.lineWidth=1.5/sc;ctx.strokeStyle=st.mat==='glass'?'rgba(255,255,255,.35)':'rgba(0,0,0,.3)';ctx.stroke();
  if(fc.hl){ctx.lineWidth=3.2/sc;ctx.strokeStyle='#f0c14b';ctx.stroke()}
  const ink=hex(st.ink),k=.55+.45*Math.min(1,shade+.15),inkC=rgb(ink.map(x=>x*k),1),shd='rgba(0,0,0,.35)';
  const font=FONTS[st.font];
  const num=(txt,x,y,rot,size)=>{ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.font=`700 ${size}px ${font}`;ctx.textAlign='center';ctx.textBaseline='middle';
   ctx.fillStyle=shd;ctx.fillText(txt,size*.03,size*.05);ctx.fillStyle=inkC;ctx.fillText(txt,0,0);
   if(txt==='6'||txt==='9'){ctx.fillRect(-size*.2,size*.4,size*.4,size*.07)}ctx.restore()};
  if(it.S.k===4){f.idx.forEach((vi,j)=>{const[x,y]=f.loc[j];num(String(vi+1),x*.5,y*.5,Math.atan2(x,-y),f.ir*.8)})}
  else{const t=label(it.t,f.val);num(t,0,it.S.k===10?f.ir*.28:0,0,f.ir*(t.length>1?(t.length>2?.8:1.02):1.3)*(it.S.k===10?.92:1))}
  ctx.globalAlpha=1}
 ctx.setTransform(dpr,0,0,dpr,0,0);
 if(opt.after)opt.after(ctx,cam,T);
}
const slerp=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];const bb=d<0?b.map(x=>-x):b;return qn(a.map((x,i)=>x+(bb[i]-x)*t))};
const reduce=()=>{try{return document.body.classList.contains('calm')}catch(e){return false}};
function play(host,msg){return new Promise(res=>{
 const pk=msg&&msg.pack;if(!pk||!Array.isArray(pk.types)||!Array.isArray(pk.f)||!pk.types.length||pk.types.length>14){res();return}
 const types=pk.types.filter(t=>/^d(4|6|8|10|12|20|10t|10u)$/.test(t));if(types.length!==pk.types.length){res();return}
 const N=types.length,nf=Math.floor(pk.f.length/(N*7));if(nf<2||reduce()){res();return}
 const st=clean(msg.style);
 const rect=host?host.getBoundingClientRect():{left:0,top:0,width:innerWidth,height:innerHeight};
 const w=Math.max(200,rect.width),h=Math.max(200,rect.height),dpr=Math.min(2,window.devicePixelRatio||1),rot=h>w*1.15;
 const cv=document.createElement('canvas');cv.className='dice-fx';cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
 Object.assign(cv.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:w+'px',height:h+'px',pointerEvents:'none',zIndex:60,transition:'opacity .5s'});
 document.body.appendChild(cv);const ctx=cv.getContext('2d');
 const cam=rot?camera(w,h,TRAY.D,TRAY.W):camera(w,h,TRAY.W,TRAY.D);
 const items=types.map(t=>({t,S:shape(kOf(t)),st,p:[0,0,0],q:[1,0,0,0]}));
 const fr=(i,j)=>{const o=(i*N+j)*7,F=pk.f;return[[F[o]/100,F[o+1]/100,F[o+2]/100],qn([F[o+3],F[o+4],F[o+5],F[o+6]])]};
 const dur=(nf-1)/(pk.fps||30)*1000,t0=performance.now();let resolved=false;
 const vals=types.map((t,j)=>{const q=fr(nf-1,j)[1];return label(t,valueOf(t,items[j].S,q)).replace(/^0$/,'0')});
 const after=(c,cm,T)=>{c.font=`700 15px ${FONTS.sans}`;c.textAlign='center';c.textBaseline='middle';
  items.forEach((it,j)=>{const p=T(it.p),s=cm.proj([p[0],p[1]+it.S.r+.9,p[2]]);const tw=c.measureText(vals[j]).width+16;c.fillStyle='rgba(20,20,20,.82)';c.beginPath();c.roundRect?c.roundRect(s[0]-tw/2,s[1]-13,tw,26,13):c.rect(s[0]-tw/2,s[1]-13,tw,26);c.fill();c.fillStyle='#f0c14b';c.fillText(vals[j],s[0],s[1]+1)});
  if(msg.label){c.font=`700 17px ${FONTS.sans}`;const lb=String(msg.label).slice(0,80),tw=c.measureText(lb).width+28;c.fillStyle='rgba(15,25,20,.88)';c.beginPath();c.roundRect?c.roundRect(w/2-tw/2,14,tw,36,18):c.rect(w/2-tw/2,14,tw,36);c.fill();c.fillStyle='#fff';c.fillText(lb,w/2,33)}};
 const frame=now=>{const t=Math.max(0,now-t0);const fi=Math.min(nf-1,t/1000*(pk.fps||30)),i=Math.floor(fi),a=fi-i,done=t>=dur;
  items.forEach((it,j)=>{const[p0,q0]=fr(i,j),[p1,q1]=fr(Math.min(nf-1,i+1),j);it.p=p0.map((x,k)=>x+(p1[k]-x)*a);it.q=slerp(q0,q1,a);it.done=done});
  try{draw(ctx,cam,dpr,items,{rot,after:done?after:null})}catch(e){}
  if(done&&!resolved){resolved=true;setTimeout(res,250)}
  if(t<dur+2200)requestAnimationFrame(frame);else{cv.style.opacity='0';setTimeout(()=>cv.remove(),600)}};
 requestAnimationFrame(frame);
})}
function preview(cv,style,type){let st=clean(style),t=type||'d20',run=true;const ctx=cv.getContext('2d'),dpr=Math.min(2,window.devicePixelRatio||1);
 const loop=now=>{if(!run)return;const w=cv.clientWidth||220,h=cv.clientHeight||220;if(cv.width!==Math.round(w*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
  const cam=camera(w,h,1.45,1.45,.5),S=shape(kOf(t)),q=qmul(qaxis(nrm([.3,1,.2]),now/1400),qaxis([1,0,0],.5+Math.sin(now/1900)*.4));
  try{draw(ctx,cam,dpr,[{t,S,st,p:[0,S.r+.25+Math.sin(now/500)*.12,0],q}],{})}catch(e){}requestAnimationFrame(loop)};
 requestAnimationFrame(loop);return{set(s,ty){st=clean(s);if(ty)t=ty},stop(){run=false}}}
window.Dice={roll,play,preview,parse,clean,PRESETS,DM_STYLE,DEF,_sim:simulate,_shape:shape,_valueOf:valueOf};
})();
