// Родина й спорідненість. Нічого не знає про малювання, тож однаково служить будь-якому вигляду.
// P — масив людей: id = місце в масиві; поля описано в tree/README.md.
export function family(P){
const MON=['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const sib=i=>P[i].par<0?[]:P[P[i].par].un.flatMap(u=>u.k).filter(k=>k!==i);
const parents=i=>{const q=P[i];if(!q.blood||q.par<0)return[];const s=P[q.par].un[q.ui].s;return s<0?[q.par]:[q.par,s]};
const kids=i=>{const q=P[i];return q.blood?q.un.flatMap(u=>u.k):P[q.sp].un[q.ui].k};
const mates=i=>{const q=P[i];return q.blood?q.un.map(u=>u.s).filter(s=>s>=0):[q.sp]};
const up=i=>{const a=[];for(let x=i;x>=0;x=P[x].par)a.push(x);return a};
const desc=i=>kids(i).reduce((s,k)=>s+1+mates(k).length+desc(k),0);
const branch=i=>{const a=up(P[i].blood?i:P[i].sp);return a.length<2?-1:a[a.length-2]};
const date=s=>{const[d,m,y]=s.split('.');return +d+' '+MON[m-1]+' '+y};
const year=s=>s.split('.')[2];
const years=i=>P[i].d?year(P[i].b)+' – '+year(P[i].d):year(P[i].b);
const age=i=>{const[d,m,y]=P[i].b.split('.').map(Number);const e=P[i].d?P[i].d.split('.').map(Number):[new Date().getDate(),new Date().getMonth()+1,new Date().getFullYear()];return e[2]-y-((e[1]<m||(e[1]===m&&e[0]<d))?1:0)};
const plural=(n,a,b,c)=>{const t=n%100,o=n%10;return n+' '+(t>10&&t<15?c:o===1?a:o>1&&o<5?b:c)};
const full=i=>[P[i].n,P[i].o].filter(Boolean).join(' ');
const pair=i=>{const a=P[i],m=mates(i);if(m.length!==1||a.f.slice(0,4)!==P[m[0]].f.slice(0,4))return a.f;const q=a.s==='m'?a:P[m[0]];return q.f.replace(/(с|ц)ький$/,'$1ькі')};
const sur=i=>P[i].f+(P[i].m?' ('+P[i].m+')':'');
// спорідненість
const ORD=['','','двоюрідн','троюрідн','чотириюрідн','п’ятиюрідн'];
function term(u,d,f){const g=(m,w)=>f?w:m,ord=n=>n>1?ORD[n]+g('ий ','а '):'';const pra=n=>'пра'.repeat(Math.max(0,n));
 if(!u&&!d)return'це ви';
 if(!d)return u===1?g('батько','мама'):pra(u-2)+g('дідусь','бабуся');
 if(!u)return d===1?g('син','донька'):d===2?g('онук','онука'):pra(d-2)+g('внук','внучка');
 if(u===d)return ord(u)+g('брат','сестра');
 if(u>d){const k=u-d;return k===1?ord(d)+g('дядько','тітка'):ord(d+1)+pra(k-2)+g('дідусь','бабуся')}
 const k=d-u;return k===1?ord(u)+g('племінник','племінниця'):ord(u+1)+(k===2?g('онук','онука'):pra(k-2)+g('внук','внучка'))}
function kinBlood(a,b){const A=up(a),B=up(b);const c=A.find(x=>B.includes(x));const u=A.indexOf(c),d=B.indexOf(c);const f=P[b].s==='f';let t=term(u,d,f);
 if(u===1&&d===1&&P[a].ui!==P[b].ui)t+=P[c].s==='f'?' по мамі':' по батькові';
 return{t,u,d,c,path:[...A.slice(0,u+1),...B.slice(0,d).reverse()]}}
function kin(me,x){if(me<0)return{t:'',path:[]};if(me===x)return{t:'це ви',path:[x]};
 const f=P[x].s==='f',m=P[me].blood?me:P[me].sp;
 if(!P[me].blood){if(x===m)return{t:f?'дружина':'чоловік',path:[me,x]};const k=kids(me).includes(x);const r=kin(m,x);return k?{t:f?'донька':'син',path:[me,x],c:m}:{t:r.t+' · через '+(P[m].s==='f'?'дружину':'чоловіка'),path:[me,...r.path],c:r.c}}
 if(P[x].blood)return kinBlood(me,x);
 const s=P[x].sp,r=kinBlood(me,s);
 if(s===me)return{t:f?'дружина':'чоловік',path:[me,x]};
 if(!r.d&&r.u){const ch=r.path[r.path.length-2];if(P[ch].ui===P[x].ui)return{t:term(r.u,0,f),path:[...r.path.slice(0,-1),x],c:r.c}}
 return{t:(f?'дружина':'чоловік')+': '+P[s].n+' вам '+r.t,path:[...r.path,x],c:r.c}}
return{P,sib,parents,kids,mates,up,desc,branch,date,year,years,age,plural,full,pair,sur,kin,term};
}
