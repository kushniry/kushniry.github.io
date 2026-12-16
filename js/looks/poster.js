// «Живий плакат»: місця портретів узято з плаката, стовбур і гілки — одна картинка (art/wood.webp).
// Нових людей, яких на плакаті немає, розкладка ставить сама й домальовує їм гілочку.
import { rnd, f1, bz, bw, ribbon, maskOf } from "./geom.js";

// центри портретів на плакаті, пікселі оригіналу 4842×7087; w — дерев'яна рамка, g — зелена
const CT={"0":[2391,5976,"w"],"1":[2576,5976,"w"],"2":[2810,5350,"w"],"3":[2967,5310,"w"],"4":[3243,5402,"w"],"5":[3400,5423,"w"],"6":[3661,5568,"w"],"7":[3807,5649,"w"],"8":[4051,5679,"g"],"9":[3839,5382,"g"],"10":[3195,4981,"w"],"11":[3314,4862,"w"],"12":[3519,4691,"w"],"13":[3628,4563,"w"],"14":[3394,5070,"w"],"15":[3548,5030,"w"],"16":[3825,4862,"w"],"17":[3979,4803,"w"],"18":[4336,4913,"g"],"19":[4351,4704,"g"],"20":[3874,5088,"w"],"21":[4028,5053,"w"],"22":[4177,5233,"g"],"23":[2201,5040,"w"],"24":[2042,4994,"w"],"25":[1833,5086,"w"],"26":[1680,5131,"w"],"27":[1543,5309,"w"],"28":[1490,5488,"w"],"29":[1229,5137,"g"],"30":[1322,5376,"g"],"31":[1446,4862,"w"],"32":[1288,4897,"w"],"33":[954,4993,"w"],"34":[625,5180,"g"],"35":[839,4796,"w"],"36":[698,4712,"w"],"37":[373,4679,"g"],"38":[465,4429,"g"],"39":[448,4889,"g"],"40":[1543,4617,"w"],"41":[1401,4534,"w"],"42":[1192,4543,"w"],"43":[1035,4563,"w"],"44":[1011,4166,"g"],"45":[1289,4272,"g"],"46":[2813,4282,"w"],"47":[2961,4216,"w"],"48":[3241,4199,"w"],"49":[3387,4157,"w"],"50":[3614,4296,"g"],"51":[3837,4033,"g"],"52":[3281,3954,"w"],"53":[3442,3893,"w"],"54":[3675,3781,"w"],"55":[3842,3767,"w"],"56":[2242,3493,"w"],"57":[2085,3464,"w"],"58":[1876,3554,"w"],"59":[1745,3669,"w"],"60":[1585,3874,"w"],"61":[1448,3962,"w"],"62":[1545,4204,"g"],"63":[1204,3936,"g"],"64":[1511,3655,"w"],"65":[1360,3702,"w"],"66":[1555,3298,"w"],"67":[1251,3345,"w"],"68":[1014,3385,"w"],"69":[866,3459,"w"],"70":[759,3766,"g"],"71":[519,3624,"g"],"72":[620,3338,"g"],"73":[1434,3179,"w"],"74":[1122,3145,"g"],"75":[1744,3172,"w"],"76":[1637,3039,"w"],"77":[1476,2849,"w"],"78":[1320,2822,"w"],"79":[1072,2768,"g"],"80":[1702,2807,"w"],"81":[1840,2723,"w"],"82":[2713,3167,"w"],"83":[2835,3063,"w"],"84":[3153,3089,"w"],"85":[3355,3246,"w"],"86":[3502,3326,"w"],"87":[4033,3497,"g"],"88":[3743,3508,"g"],"89":[3823,3248,"g"],"90":[3757,2854,"w"],"91":[3884,2787,"w"],"92":[3897,3027,"w"],"93":[4063,3022,"w"],"94":[3063,2838,"w"],"95":[3213,2768,"w"],"96":[3792,2555,"w"],"97":[3947,2525,"w"],"98":[4232,2388,"g"],"99":[4001,2254,"g"],"100":[3591,2392,"g"],"101":[3256,2507,"w"],"102":[3020,2394,"g"],"103":[2293,2663,"w"],"104":[2229,2509,"w"],"105":[2046,2354,"w"],"106":[1897,2290,"w"],"107":[1653,2099,"w"],"108":[1692,1948,"w"],"109":[1884,1986,"g"],"110":[1332,2451,"w"],"111":[1182,2483,"w"],"112":[867,2685,"g"],"113":[869,2385,"g"],"114":[1398,2230,"w"],"115":[1270,2129,"w"],"116":[996,2040,"g"],"117":[1261,1848,"g"],"118":[2692,2191,"w"],"119":[2837,2121,"w"],"120":[3239,2086,"w"],"121":[3396,2079,"w"],"122":[3890,1916,"g"],"123":[3710,1766,"g"],"124":[3104,1904,"w"],"125":[3236,1809,"w"],"126":[3550,1579,"g"],"127":[3388,1433,"g"],"128":[3146,1505,"g"],"129":[2270,1808,"w"],"130":[2147,1665,"w"],"131":[2126,1404,"w"],"132":[2215,1249,"w"],"133":[2198,959,"g"],"134":[1851,1416,"w"],"135":[1703,1336,"w"],"136":[1488,1139,"g"],"137":[2545,1696,"w"],"138":[2669,1586,"w"],"139":[3013,1253,"w"],"140":[3121,1109,"w"],"141":[3357,696,"g"],"142":[3088,766,"g"],"143":[2766,1289,"w"],"144":[2691,1128,"w"],"145":[2846,924,"g"],"146":[2519,929,"g"]};
// місце на плакаті прив'язане до сталого ключа людини (key), а не до її номера в масиві
const GREEN=Object.keys(CT).filter(k=>CT[k][2]==='g'); // порядок збігається з аркушем листя pleaf.webp
// на плакаті ці портрети висять без гілки: домальовуємо гілочку корою від найближчої видимої деревини
// (точку на малюнку знайдено один раз за прозорістю wood.webp, у пікселях плаката)
const BARE={"12":[3288,5083],"54":[3631,4060],"64":[1645,3726],"68":[1348,3305],"77":[1760,3290],"80":[1764,3290],"107":[1802,2490]};
const FY=224,FS=.65; // засновники й масштаб коріння
const rootRect=[(1680-2483)*FS,FY+(5460-5976)*FS,1660*FS,1020*FS];

export function poster(F){
const {P,mates,kids,branch,desc}=F;
function finish(T,LB,AT,rootTop){const edge={};LB.forEach(l=>{if(l.id>=0)edge[l.id]=ribbon(l.p,Math.max(8,Math.min(15,l.w0*.4)),Math.max(7,Math.min(12,l.w1*.5)))});
 const seg=(p,q)=>ribbon([p,[p[0]+(q[0]-p[0])*.33,p[1]+(q[1]-p[1])*.33],[p[0]+(q[0]-p[0])*.66,p[1]+(q[1]-p[1])*.66],q],14,14);
 /* уздовж стовбура лінія йде вертикальною кривою, а не навскіс */
 const trunk=(p,q)=>ribbon([p,[p[0]*.2,p[1]+(q[1]-p[1])*.35],[q[0]*.2,p[1]+(q[1]-p[1])*.65],q],14,14);
 const route=path=>{const a=[],t=[];for(let i=1;i<path.length;i++){const x=path[i-1],y=path[i],up=P[x].blood&&P[x].par>=0&&(P[x].par===y||P[x].par===P[y].sp),dn=P[y].blood&&P[y].par>=0&&(P[y].par===x||P[y].par===P[x].sp),c=up?x:dn?y:-1;if(c<0)continue;a.push(edge[c]||'');{const z=LB.find(l=>l.id===c).p[0],o=T.N.find(v=>v.id===(up?y:x));if(o.g>0&&Math.hypot(o.x-z[0],o.y-z[1])>14)a.push(seg([o.x,o.y],z))}if(AT[c])t.push(c)}

  if(t.length===2)a.push(trunk(AT[t[0]],AT[t[1]]));else if(t.length===1)a.push(trunk(AT[t[0]],[0,rootTop]));return a.join('')};
 const[ca,cb,cc,cd]=T.all;return{...T,cv:{x:ca-160,y:cb-100,w:cc-ca+320,h:cd-cb+200},LB,edge,route,mask:maskOf(T.N),leaves:['','',''],dark:'',body:'',lite:'',trunk:'',bark:'',barkL:'',back:'',veins:'',art:true}}
return function layout(wide){
const K=.42,N=[],LB=[],AT={},LF=[],at={},X=c=>f1((c-2483)*K),Y=c=>f1((c-5976)*K+FY),ids=P.filter(p=>CT[p.key]).map(p=>p.id),green=ids.filter(i=>CT[P[i].key][2]==='g');
 ids.forEach(i=>{const q=P[i],c=CT[q.key],n={id:i,x:X(c[0]),y:Y(c[1]),w:84,h:101,kind:c[2]==='g'?'leaf':'wood',br:branch(i),g:q.g};at[i]=n;N.push(n)});
 // пари на плакаті стоять упритул, але кілька рамок налізли одна на одну: відсуваємо чоловіка чи дружину до звичної відстані
 N.forEach(n=>{const q=P[n.id];if(q.blood||!at[q.sp])return;const o=at[q.sp],dx=n.x-o.x,dy=n.y-o.y,e=Math.hypot(dx/84,dy/101);if(e>0&&e<.88){n.x=f1(o.x+dx*.88/e);n.y=f1(o.y+dy*.88/e)}});
 const g1=P[0].un[0].k;N.forEach(n=>{n.side=n.id===0?-1:n.id===1?1:at[n.br].x>=0?1:-1});
 green.forEach(i=>LF.push({id:i,br:branch(i),x:at[i].x,y:at[i].y,own:GREEN.indexOf(P[i].key)}));
 // нові люди: місця на плакаті для них немає, тож шукаємо вільне біля батьків чи партнера
 const TW=[];P.forEach(q=>{const i=q.id;if(at[i])return;const s=q.blood?[q.par,...mates(q.par)].map(j=>at[j]).filter(Boolean).sort((a,b)=>Math.abs(b.x)-Math.abs(a.x))[0]:at[q.sp];if(!s)return;const side=s.side;
  const pref=q.blood?[s.x+side*96,s.y-72]:[s.x+side*74,s.y+6];let best=null,m=1e18;
  for(let dx=-320;dx<=320;dx+=8)for(let dy=-320;dy<=320;dy+=8){const x=pref[0]+dx,y=pref[1]+dy;let v=Math.hypot(dx,dy*1.15);if(v>=m)continue;
   if(side*x<110)v+=4000;if(y>FY-200)v+=4000;
   for(const n of N){if(!q.blood&&n===s){const d=Math.hypot(n.x-x,n.y-y);v+=d<62?2e4:Math.abs(d-74)*6;continue} // партнер стоїть упритул, як на плакаті
    const e=Math.hypot((n.x-x)/96,(n.y-y)/116);if(e<1)v+=2e4*(1-e)+3000;else if(e<1.3)v+=(1.3-e)*400}
   if(q.blood&&v<m)for(let t=.2;t<.86;t+=.13){const px=s.x+(x-s.x)*t,py=s.y+(y-s.y)*t;for(const n of N)if(n!==s&&Math.hypot((n.x-px)/46,(n.y-py)/56)<1)v+=900} // гілочка не йде крізь чужі портрети
   if(v<m){m=v;best=[x,y]}}
  const n={id:i,x:f1(best[0]),y:f1(best[1]),w:84,h:101,kind:q.blood&&!kids(i).length?'leaf':'wood',br:branch(i),g:q.g,side,fresh:1};at[i]=n;N.push(n);
  if(q.blood){const dx=n.x-s.x,dy=n.y-s.y;TW.push({id:i,p:[[s.x,s.y],[s.x+dx*.45,s.y+dy*.1],[s.x+dx*.7,s.y+dy*.75],[n.x,n.y]]});
   if(n.kind==='leaf'){const own=(i*7)%GREEN.length,o=at[ids.find(j=>P[j].key===GREEN[own])]||n;LF.push({id:i,br:n.br,x:n.x,y:n.y,own,flip:o.side!==side})}}});
 const tx=y=>y>-1400?0:8;g1.forEach(i=>{const n=at[i],m=mates(i).map(j=>at[j]).concat(n).sort((a,b)=>Math.abs(a.x)-Math.abs(b.x))[0],s=n.side,ay=Math.max(m.y+46,-1545);AT[i]=[tx(ay)+s*6,ay];LB.push({id:i,p:[AT[i],[s*36,ay-6],[m.x-s*44,m.y+26],[m.x,m.y]],w0:24,w1:20})});
 N.map(n=>n.id).forEach(i=>{const q=P[i];if(!q.blood||q.g<2)return;const c=at[i],o=[q.par,...mates(q.par)].map(j=>at[j]).sort((a,b)=>Math.hypot(a.x-c.x,a.y-c.y)-Math.hypot(b.x-c.x,b.y-c.y))[0],dx=c.x-o.x,dy=c.y-o.y;LB.push({id:i,p:[[o.x,o.y],[o.x+dx*.4,o.y+dy*.25+8],[o.x+dx*.65,o.y+dy*.7+8],[c.x,c.y]],w0:20,w1:18});const w=BARE[q.key];if(w){const a=[X(w[0]),Y(w[1])],ex=c.x-a[0],ey=c.y-a[1];TW.push({id:i,p:[a,[a[0]+ex*.45,a[1]+ey*.1],[a[0]+ex*.75,a[1]+ey*.7],[c.x,c.y]],w0:16,w1:9})}});
 const xs=N.map(n=>n.x),ys=N.map(n=>n.y),B=g1.map(i=>{const o=N.filter(q=>q.br===i);return{i,b:[Math.min(...o.map(q=>q.x))-100,Math.min(...o.map(q=>q.y))-80,Math.max(...o.map(q=>q.x))+100,Math.max(...o.map(q=>q.y))+90],x:at[i].x,y:at[i].y+4,n:1+mates(i).length+desc(i),side:at[i].side}});
 return finish({N,labs:[],B,all:[Math.min(...xs)-110,Math.min(...ys)-110,Math.max(...xs)+110,FY+270],S:[],LF,TW,wood:[(0-2483)*K,(0-5976)*K+FY,2033,2772],fs:1.06,k0:wide?.31:.2},LB,AT,FY-60)}

}

// малюємо на двох полотнах: деревина позаду портретів і переднє листя
export function paint(cw,cl,T,I,q){const{x:X,y:Y,w:W,h:H}=T.cv;[cw,cl].forEach(e=>{e.width=Math.round(W*q);e.height=Math.round(H*q)});
 const g=cw.getContext('2d'),h=cl.getContext('2d'),base=x=>x.setTransform(q,0,0,q,-X*q,-Y*q);base(g);base(h);
 const lf=(x,s)=>{x.save();x.translate(s.x,s.y);x.rotate(s.ang);const k=s.len/170;x.scale(k,k*(Math.cos(s.ang)<0?-1:1));x.drawImage(I.oak,s.v*192,s.t*192,192,192,-5,-96,192,192);x.restore()};
 const rib=(p,w0,w1,k,fade)=>{let len=0,o=bz(p,0);for(let i=1;i<=24;i++){const n=bz(p,i/24);len+=Math.hypot(n[0]-o[0],n[1]-o[1]);o=n}const n=Math.max(8,Math.ceil(len/5));let sx=rnd(k+3)*600;for(let i=0;i<n;i++){const u=bz(p,i/n),v=bz(p,(i+1)/n),w=bw(w0,w1,(i+.5)/n),ds=Math.hypot(v[0]-u[0],v[1]-u[1]),an=Math.atan2(v[1]-u[1],v[0]-u[0]),sw=Math.min(60,Math.max(1,ds*200/w*.8));if(sx+sw>=1318)sx=0;g.save();if(fade)g.globalAlpha=Math.min(1,(i+.5)/n*fade);g.translate(u[0],u[1]);g.rotate(an);if(Math.cos(an)<-.02)g.scale(1,-1);g.drawImage(I.bark,sx,0,sw,200,-.6,-w/2,ds+1.4,w);g.restore();sx+=sw}};
 T.S.filter(s=>!s.z).forEach(s=>lf(g,s));
 if(T.wood){g.drawImage(I.wood,...T.wood);(T.TW||[]).forEach((t,i)=>rib(t.p,t.w0||15,t.w1||8,i+70,3))}
 else{const L=[...T.LB].sort((x,y)=>x.w0-y.w0);L.filter(l=>!l.top).forEach((l,i)=>rib(l.p,l.w0,l.w1,i));rib(T.trunk2.p,T.trunk2.w0,T.trunk2.w1,5);L.filter(l=>l.top).sort((x,y)=>Math.abs(y.p[3][0])-Math.abs(x.p[3][0])).forEach((l,i)=>rib(l.p,l.w0,l.w1,i+40,T.lush?4.5:5));g.drawImage(I.root,...T.rootR)}
 T.S.filter(s=>s.z).forEach(s=>lf(h,s))}
