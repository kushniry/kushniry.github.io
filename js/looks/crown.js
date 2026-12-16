// «Крона» — запасний вигляд: розкладка повністю автоматична. Малювання (SVG) додамо, якщо повернемося до неї.
import { rnd, f1, limb, leaf, vein } from "./geom.js";
export function crown(F){
const {P,mates,kids,branch,desc}=F;
return function layout(wide){ // автоматична розкладка крони; extra-людей додавати не треба окремо — усе рахується з P
 const U={},COL=wide?285:208,X0=wide?330:226,LIFT=wide?30:34;const odd=[0,0];const g1=P[0].un[0].k;
 const isLeaf=i=>!P[i].un.length;
 const S=g=>g===0?112:g===1?78:64;
 // щільне пакування: кожне піддерево стає якомога нижче, але так, щоб портрети й підписи не торкалися
 const pack=(acc,bx,m)=>{let s=0;bx.forEach(k=>acc.forEach(a=>{if(k[0]<a[2]+6&&k[2]>a[0]-6)s=Math.min(s,a[1]-m-k[3])}));return s};
 function build(i,side,c){const q=P[i],ks=kids(i),s=S(q.g),ms=mates(i).length,x=X0+(q.g-1)*COL+(!ks.length&&!ms&&wide&&odd[c]++%2?165:0)+(rnd(i)-.5)*(ks.length||ms||wide?16:64);
  const own=[],acc=[],ys=[];let prev=1e9;
  ks.forEach(k=>{const r=build(k,side,c);let d=acc.length?pack(acc,r.bx,10):0;d=Math.min(d,prev-r.y-46);r.move(d);acc.push(...r.bx);ys.push(r.y);prev=r.y});
  const y=ys.length?(ys[0]+ys[ys.length-1])/2+LIFT+rnd(i+50)*8:0,out=x+ms*s*.86;
  own.push([x-s/2-4,y-s*.625-12,out+s/2+4,y+s*.625+8]);
  if(ks.length)own.push([(x+out)/2-68,y+s*.625,(x+out)/2+68,y+s*.625+46]);else own.push([out+s/2,y-29*Math.max(1,ms+1),out+s/2+136,y+29*Math.max(1,ms+1)]);
  const u=U[i]={i,side,y,x:side*x};const all=own.concat(acc);
  const r={y,bx:all,move(d){r.y+=d;(function mv(j){U[j].y+=d;kids(j).forEach(mv)})(i);all.forEach(b=>{b[1]+=d;b[3]+=d})}};return r}
 const AC=[[],[]],last=[0,0];
 g1.forEach((i,k)=>{const c=k%2,r=build(i,c?-1:1,c);const d=k<2?(c?-170:-70)-Math.max(...r.bx.map(b=>b[3])):Math.min(pack(AC[c],r.bx,26),last[c]-r.y-190);r.move(d);AC[c].push(...r.bx);last[c]=r.y});
 const top=Math.min(...Object.values(U).map(u=>u.y))-90,rootY=250;
 const N=[],AT={};
 const body=[],dark=[],lite=[],edge={};const L=[[],[],[]],V=[],BK=[];
 const join=(id,x0,y0,w0,x1,y1,w1,b)=>{dark.push(limb(x0,y0+3,w0+4,x1,y1+3,w1+4,b));body.push(limb(x0,y0,w0,x1,y1,w1,b));lite.push(limb(x0,y0-w0*.12,w0*.42,x1,y1-w1*.12,w1*.4,b));edge[id]=limb(x0,y0,Math.max(7,w0*.5),x1,y1,Math.max(6,w1*.6),b)};
 const wd=i=>5+3.4*Math.sqrt(desc(i)+1);
 const tw=y=>{const t=Math.min(1,Math.max(0,(rootY-y)/(rootY-top)));return 58-36*t}; // півширина стовбура
 Object.values(U).forEach(u=>{const q=P[u.i],s=S(q.g),ms=mates(u.i),lf=isLeaf(u.i)&&q.g>1;
  // кровна людина ближче до стовбура, партнер — далі
  const put=(id,x,y,s,kind)=>N.push({id,x:f1(x),y:f1(y),w:s,h:s*1.25,kind,side:u.side,br:branch(id),g:q.g});
  const inx=u.x;u.out=inx;let xs=inx;
  put(u.i,inx,u.y,s,lf?'leaf':'wood');
  ms.forEach((m,k)=>{xs+=u.side*s*.86;put(m,xs,u.y+(k%2?6:-8),s,'wood')});u.out=xs;
  u.lab={x:lf||!kids(u.i).length?xs+u.side*(s/2+(lf?22:12)):(inx+xs)/2,y:u.y,mode:lf||!kids(u.i).length?'side':'under',s};
  if(q.g===1){const ay=Math.min(u.y+(wide?150:165),rootY-150),w=wd(u.i)*1.5;AT[u.i]=[u.side*(tw(ay)-16),ay];join(u.i,u.side*(tw(ay)-16),ay,w+14,inx,u.y+6,w*.8,-70)}
  if(lf){const a=u.side>0?-.22-rnd(u.i)*.35:Math.PI+.22+rnd(u.i)*.35;const len=140,bx=inx-Math.cos(a)*62,by=u.y-Math.sin(a)*62+4;[-1.15,1.05].forEach((d,j)=>{const z=a+d+(rnd(u.i+j*7)-.5)*.4;BK.push(leaf(inx-Math.cos(a)*30,u.y-Math.sin(a)*30,88+rnd(u.i+j)*18,z,1.25))});L[u.i%3].push(leaf(bx,by,len,a,1.45));V.push(vein(bx,by,len,a))}});
 Object.values(U).forEach(u=>{const ks=kids(u.i);ks.forEach(k=>{const c=U[k];const pi=P[k].ui,ms=P[u.i].un[pi].s;const sx=ms>=0?N.find(n=>n.id===ms).x:u.x;
   const w=wd(k);join(k,sx+u.side*8,u.y+10,Math.min(w*1.25,wd(u.i)),c.x-u.side*(P[k].un.length?4:30),c.y+4,w*.75,0);
   if(!isLeaf(k)){const mx=(sx+c.x)/2,my=(u.y+c.y)/2,a=(u.side>0?0:Math.PI);[[-1.25,.0],[1.2,10]].forEach((d,j)=>L[(k+j)%3].push(leaf(mx+u.side*d[1],my,56+rnd(k+3+j)*24,a+d[0]*(.7+rnd(k+j)*.5),1.15)))}})});
 // стовбур із коренем
 const ats=Object.values(U).filter(u=>P[u.i].g===1).map(u=>Math.min(u.y+(wide?150:165),rootY-150));const t=Math.min(...ats)-70,w0=tw(rootY),pt=[];
 const trunk='M'+[-(w0+22),rootY-120].join(' ')+'C'+[-(w0-6),rootY-700,-42,t+700,-15,t].join(' ')+'C'+[-10,t-34,12,t-34,15,t].join(' ')+'C'+[44,t+700,w0-8,rootY-700,w0+20,rootY-120].join(' ')+
  'C'+[w0+34,rootY+40,w0+120,rootY+74,330,rootY+104].join(' ')+'C'+[210,rootY+104,150,rootY+100,120,rootY+96].join(' ')+'C'+[170,rootY+130,230,rootY+150,262,rootY+196].join(' ')+'C'+[180,rootY+150,110,rootY+140,70,rootY+116].join(' ')+'C'+[50,rootY+140,40,rootY+170,44,rootY+206].join(' ')+'C'+[10,rootY+170,-6,rootY+150,-20,rootY+120].join(' ')+'C'+[-60,rootY+140,-120,rootY+150,-190,rootY+200].join(' ')+'C'+[-160,rootY+150,-130,rootY+120,-110,rootY+98].join(' ')+'C'+[-180,rootY+98,-250,rootY+104,-340,rootY+112].join(' ')+'C'+[-190,rootY+70,-(w0+34),rootY+50,-(w0+22),rootY-120].join(' ')+'Z';
 [-2.5,-2,-1.57,-1.1,-.6].forEach((a,j)=>L[j%3].push(leaf(0,t+6,j===2?120:96,a,1.2)));
 const bark=[],barkL=[];for(let k=0;k<26;k++){const y=t+60+rnd(k)*(rootY-t-260),h=120+rnd(k+30)*260,x=(rnd(k+60)-.5)*1.5*tw(y);(k%3?bark:barkL).push(limb(x,y,2,x+(rnd(k+90)-.5)*16,y+h,3+rnd(k+9)*6,h*.4))}
 [[-70,60,-230,102],[80,60,240,102],[-30,96,-150,170],[50,96,200,160]].forEach(a=>bark.push(limb(a[0],rootY+a[1],9,a[2],rootY+a[3],2,0)));
 [[0,-60],[1,60]].forEach(a=>N.push({id:a[0],x:a[1],y:rootY-26,w:112,h:140,kind:'wood',side:a[0]?1:-1,br:-1,g:0}));
 const labs=Object.values(U).map(u=>({...u.lab,id:u.i,ids:[u.i,...mates(u.i)],side:u.side,br:branch(u.i)}));
 labs.push({x:-134,y:rootY-26,mode:'side',s:112,id:0,ids:[0],side:-1,br:-1},{x:134,y:rootY-26,mode:'side',s:112,id:1,ids:[1],side:1,br:-1});
 // лінія між двома людьми: гілками, а якщо спільний предок у корені, то й стовбуром
 const route=path=>{const a=[],t=[];for(let i=1;i<path.length;i++){const x=path[i-1],y=path[i];const up=P[x].blood&&P[x].par>=0&&(P[x].par===y||P[x].par===P[y].sp),dn=P[y].blood&&P[y].par>=0&&(P[y].par===x||P[y].par===P[x].sp);const c=up?x:dn?y:-1;if(c<0)continue;a.push(edge[c]);if(AT[c])t.push(c)}
  if(t.length===2){const[p,q]=t.map(c=>AT[c]);a.push(limb(p[0],p[1],12,q[0],q[1],12,0))}else if(t.length===1){const p=AT[t[0]];a.push(limb(p[0],p[1],12,0,rootY-90,12,0))}return a.join('')};
 const box=ids=>{const a=N.filter(n=>ids(n));return[Math.min(...a.map(n=>n.x-n.w/2)),Math.min(...a.map(n=>n.y-n.h/2)),Math.max(...a.map(n=>n.x+n.w/2)),Math.max(...a.map(n=>n.y+n.h/2))]};
 const all=box(()=>true);const B=g1.map(i=>{const b=box(n=>n.br===i);const s=U[i].side;if(s>0)b[2]+=120;else b[0]-=120;b[3]+=40;return{i,b,x:U[i].x+U[i].side*(wide?-30:45),y:U[i].y,n:1+mates(i).length+desc(i),side:s}});
 return{N,labs,B,dark:dark.join(''),body:body.join(''),lite:lite.join(''),edge,leaves:L.map(a=>a.join('')),back:BK.join(''),mask:N.map(n=>{const a=n.w/2,b=n.h/2;return'M'+(n.x-a)+' '+n.y+'a'+a+' '+b+' 0 1 0 '+2*a+' 0a'+a+' '+b+' 0 1 0 '+-2*a+' 0Z'}).join(''),ay:Object.fromEntries(Object.values(U).filter(u=>P[u.i].g===1).map(u=>[u.i,Math.min(u.y+(wide?150:165),rootY-150)])),veins:V.join(''),trunk,bark:bark.join(''),barkL:barkL.join(''),all:[all[0]-150,all[1]-40,all[2]+150,rootY+210],route,U}}
}
