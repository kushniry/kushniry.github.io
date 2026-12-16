// Спільна геометрія видів: гілки, що звужуються, дубові листки, криві Безьє.
export const rnd=i=>{const s=Math.sin(i*127.1+11.7)*43758.5453;return s-Math.floor(s)};
export const f1=v=>Math.round(v*10)/10;
// гілка, що звужується: від (x0,y0,w0) до (x1,y1,w1)
export function limb(x0,y0,w0,x1,y1,w1,bend,off){const c=[[x0,y0],[x0+(x1-x0)*.5,y0+bend],[x0+(x1-x0)*.55,y1-bend*.2],[x1,y1]],L=[],R=[],N=16;
 for(let i=0;i<=N;i++){const t=i/N,m=1-t,b=[m*m*m,3*m*m*t,3*m*t*t,t*t*t],d=[-3*m*m,3*m*m-6*m*t,6*m*t-3*t*t,3*t*t];let x=0,y=0,dx=0,dy=0;c.forEach((q,j)=>{x+=q[0]*b[j];y+=q[1]*b[j];dx+=q[0]*d[j];dy+=q[1]*d[j]});
  const l=Math.hypot(dx,dy)||1,w=(w0+(w1-w0)*Math.pow(t,.7))/2,nx=-dy/l,ny=dx/l;const o=off||0;
  L.push(f1(x+nx*w*(1-o))+' '+f1(y+ny*w*(1-o)));R.push(f1(x-nx*w)+' '+f1(y-ny*w));
  if(o<0){L[i]=f1(x+nx*w*-o)+' '+f1(y+ny*w*-o);R[i]=f1(x+nx*w)+' '+f1(y+ny*w)}}
 return'M'+L.join('L')+'L'+R.reverse().join('L')+'Z'}
// дубовий листок: стебло в (0,0), кінчик у (100,0)
const OAK=[[0,0],[14,-3,20,-18,30,-20],[40,-22,36,-10,43,-13],[48,-34,64,-36,66,-25],[67,-16,60,-13,68,-13],[78,-26,90,-22,87,-12],[85,-8,100,-8,101,0],[100,8,85,8,87,12],[90,22,78,26,68,13],[60,13,67,16,66,25],[64,36,48,34,43,13],[36,10,40,22,30,20],[20,18,14,3,0,0]];
export function leaf(x,y,len,ang,flat){const s=len/100,c=Math.cos(ang)*s,n=Math.sin(ang)*s,k=flat||1;const q=(a,b)=>f1(x+a*c-b*k*n)+' '+f1(y+a*n+b*k*c);
 return OAK.map((o,i)=>i?'C'+q(o[0],o[1])+' '+q(o[2],o[3])+' '+q(o[4],o[5]):'M'+q(0,0)).join('')+'Z'}
export const vein=(x,y,len,ang)=>{const s=len/100,c=Math.cos(ang)*s,n=Math.sin(ang)*s,q=(a,b)=>f1(x+a*c-b*n)+' '+f1(y+a*n+b*c);return'M'+q(0,0)+'L'+q(90,0)+'M'+q(30,0)+'L'+q(46,-18)+'M'+q(30,0)+'L'+q(46,18)+'M'+q(52,0)+'L'+q(70,-13)+'M'+q(52,0)+'L'+q(70,13)};
export const bz=(p,t)=>{const m=1-t,b=[m*m*m,3*m*m*t,3*m*t*t,t*t*t],d=[-3*m*m,3*m*m-6*m*t,6*m*t-3*t*t,3*t*t];let x=0,y=0,dx=0,dy=0;for(let j=0;j<4;j++){x+=p[j][0]*b[j];y+=p[j][1]*b[j];dx+=p[j][0]*d[j];dy+=p[j][1]*d[j]}const l=Math.hypot(dx,dy)||1;return[x,y,dx/l,dy/l]};
export const bw=(w0,w1,t)=>w0+(w1-w0)*Math.pow(t,.6);
export const ribbon=(p,w0,w1)=>{const L=[],R=[];for(let i=0;i<=18;i++){const t=i/18,[x,y,a,b]=bz(p,t),w=bw(w0,w1,t)/2;L.push(f1(x-b*w)+' '+f1(y+a*w));R.push(f1(x+b*w)+' '+f1(y-a*w))}return'M'+L.join('L')+'L'+R.reverse().join('L')+'Z'};
export const maskOf=N=>N.map(n=>{const a=n.w/2,b=n.h/2;return'M'+(n.x-a)+' '+n.y+'a'+a+' '+b+' 0 1 0 '+2*a+' 0a'+a+' '+b+' 0 1 0 '+-2*a+' 0Z'}).join('');
