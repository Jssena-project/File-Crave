// Logika Scan (murni, tanpa DOM): perspektif 4 titik + filter dokumen. Piksel dalam format RGBA (Uint8ClampedArray).
PK.scan={
 // Heckbert: kotak satuan (0,0)(1,0)(1,1)(0,1) -> segiempat q = [tl,tr,br,bl]
 H(q){const[x0,y0]=q[0],[x1,y1]=q[1],[x2,y2]=q[2],[x3,y3]=q[3],sx=x0-x1+x2-x3,sy=y0-y1+y2-y3;
  if(Math.abs(sx)<1e-9&&Math.abs(sy)<1e-9)return{a:x1-x0,b:x3-x0,c:x0,d:y1-y0,e:y3-y0,f:y0,g:0,h:0};
  const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2,det=dx1*dy2-dx2*dy1,g=(sx*dy2-dx2*sy)/det,h=(dx1*sy-sx*dy1)/det;
  return{a:x1-x0+g*x1,b:x3-x0+h*x3,c:x0,d:y1-y0+g*y1,e:y3-y0+h*y3,f:y0,g,h}},
 map(q,u,v){const m=PK.scan.H(q),w=m.g*u+m.h*v+1;return[(m.a*u+m.b*v+m.c)/w,(m.d*u+m.e*v+m.f)/w]},
 // Luruskan: ambil piksel di dalam segiempat q dari gambar sumber (sw x sh) menjadi gambar ow x oh (bilinear)
 warp(src,sw,sh,q,ow,oh){const m=PK.scan.H(q),out=new Uint8ClampedArray(ow*oh*4);
  for(let y=0;y<oh;y++){const v=(y+.5)/oh;for(let x=0;x<ow;x++){const u=(x+.5)/ow,w=m.g*u+m.h*v+1;
   let X=(m.a*u+m.b*v+m.c)/w-.5,Y=(m.d*u+m.e*v+m.f)/w-.5;X=X<0?0:X>sw-1?sw-1:X;Y=Y<0?0:Y>sh-1?sh-1:Y;
   const x0=X|0,y0=Y|0,x1=x0+1<sw?x0+1:x0,y1=y0+1<sh?y0+1:y0,fx=X-x0,fy=Y-y0,i00=(y0*sw+x0)*4,i10=(y0*sw+x1)*4,i01=(y1*sw+x0)*4,i11=(y1*sw+x1)*4,o=(y*ow+x)*4;
   for(let k=0;k<4;k++)out[o+k]=(src[i00+k]*(1-fx)+src[i10+k]*fx)*(1-fy)+(src[i01+k]*(1-fx)+src[i11+k]*fx)*fy}}
  return out},
 // Auto-detect the page. Three independent masks are tried and the most rectangular result wins:
 //  A  bright paper on a darker background (Otsu threshold)
 //  B  color distance from the background estimated at the photo border (handles gray or colored desks)
 //  C  an area enclosed by strong edges, found by flooding in from the border (handles white paper on a white desk with a shadow line)
 // Returns [tl,tr,br,bl] in pixels with a .conf score (0-1), or null when nothing page-like is found.
 detect(px,w,h){const s=Math.max(1,Math.round(Math.max(w,h)/160)),sw=Math.ceil(w/s),sh=Math.ceil(h/s),n=sw*sh;
  const R=new Float32Array(n),G=new Float32Array(n),B=new Float32Array(n),g=new Float32Array(n);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){let r=0,gg=0,b=0,c=0;for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++){const X=x*s+dx,Y=y*s+dy;if(X<w&&Y<h){const i=(Y*w+X)*4;r+=px[i];gg+=px[i+1];b+=px[i+2];c++}}
   const k=y*sw+x;R[k]=r/c;G[k]=gg/c;B[k]=b/c;g[k]=.299*R[k]+.587*G[k]+.114*B[k]}
  const otsu=arr=>{const hs=new Uint32Array(256);arr.forEach(v=>hs[Math.max(0,Math.min(255,v|0))]++);const tot=arr.length;let sum=0;for(let i=0;i<256;i++)sum+=i*hs[i];let wb=0,sb=0,best=0,th=128;
   for(let t=0;t<256;t++){wb+=hs[t];if(!wb)continue;const wf=tot-wb;if(!wf)break;sb+=t*hs[t];const mb=sb/wb,mf=(sum-sb)/wf,v=wb*wf*(mb-mf)*(mb-mf);if(v>best){best=v;th=t}}return th};
  const largest=m=>{const lab=new Int32Array(n),st=[];let bc=0,bl=0,L=0;
   for(let i=0;i<n;i++){if(!m[i]||lab[i])continue;L++;let c=0;st.push(i);lab[i]=L;while(st.length){const p=st.pop();c++;const x=p%sw,y=(p/sw)|0;
    if(x>0&&m[p-1]&&!lab[p-1]){lab[p-1]=L;st.push(p-1)}if(x<sw-1&&m[p+1]&&!lab[p+1]){lab[p+1]=L;st.push(p+1)}if(y>0&&m[p-sw]&&!lab[p-sw]){lab[p-sw]=L;st.push(p-sw)}if(y<sh-1&&m[p+sw]&&!lab[p+sw]){lab[p+sw]=L;st.push(p+sw)}}
    if(c>bc){bc=c;bl=L}}return{lab,bl,bc}};
  const quadArea=q=>Math.abs(q[0][0]*q[1][1]-q[1][0]*q[0][1]+q[1][0]*q[2][1]-q[2][0]*q[1][1]+q[2][0]*q[3][1]-q[3][0]*q[2][1]+q[3][0]*q[0][1]-q[0][0]*q[3][1])/2;
  const angOk=q=>q.every((p,i)=>{const a=q[(i+3)%4],b=q[(i+1)%4],v1=[a[0]-p[0],a[1]-p[1]],v2=[b[0]-p[0],b[1]-p[1]],c=(v1[0]*v2[0]+v1[1]*v2[1])/((Math.hypot(v1[0],v1[1])*Math.hypot(v2[0],v2[1]))||1);return c>-.55&&c<.55});
  const cands=[];
  const add=(m,name,prio)=>{const c=largest(m);if(!c.bc)return;let tl,tr,br,bl,a1=1e9,a2=-1e9,a3=-1e9,a4=1e9,span=0;
   for(let y=0;y<sh;y++){let mn=sw,mx=-1;for(let x=0;x<sw;x++)if(c.lab[y*sw+x]===c.bl){if(x<mn)mn=x;if(x>mx)mx=x;const sP=x+y,dF=x-y;if(sP<a1){a1=sP;tl=[x,y]}if(dF>a2){a2=dF;tr=[x,y]}if(sP>a3){a3=sP;br=[x,y]}if(dF<a4){a4=dF;bl=[x,y]}}if(mx>=0)span+=mx-mn+1}
   const f=span/n;if(f<.1||f>.97||!tl)return;const q=[tl,tr,br,bl],A=quadArea(q);if(A<=0||!angOk(q))return;const r=Math.min(1,span/A);if(r<.8)return;cands.push({q,sc:r-prio,r,name,f})};
  // A: bright paper
  const th=otsu(g),mA=new Uint8Array(n);for(let i=0;i<n;i++)mA[i]=g[i]>th?1:0;add(mA,'A',0);
  // B: distance from the border color
  const med=a=>a.sort((x,y)=>x-y)[a.length>>1],bd=Math.max(2,Math.round(Math.min(sw,sh)*.06)),br=[],bg2=[],bb=[];
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(x<bd||y<bd||x>=sw-bd||y>=sh-bd){const k=y*sw+x;br.push(R[k]);bg2.push(G[k]);bb.push(B[k])}
  const mr=med(br),mg=med(bg2),mb2=med(bb),dist=new Float32Array(n);for(let i=0;i<n;i++)dist[i]=(Math.abs(R[i]-mr)+Math.abs(G[i]-mg)+Math.abs(B[i]-mb2))/3;
  const tO=Math.max(7,otsu(dist)*.8);[tO,14,9].forEach((t,k)=>{if(k&&t>=tO)return;const mB=new Uint8Array(n);for(let i=0;i<n;i++)mB[i]=dist[i]>t?1:0;add(mB,'B',.02+k*.005)});
  // C: region enclosed by strong edges
  const mag=new Float32Array(n);for(let y=1;y<sh-1;y++)for(let x=1;x<sw-1;x++){const k=y*sw+x,gx=g[k+1]-g[k-1]+(g[k-sw+1]-g[k-sw-1]+g[k+sw+1]-g[k+sw-1])/2,gy=g[k+sw]-g[k-sw]+(g[k+sw-1]-g[k-sw-1]+g[k+sw+1]-g[k-sw+1])/2;mag[k]=Math.hypot(gx,gy)}
  const srt=Float32Array.from(mag).sort(),eth=Math.max(10,srt[Math.floor(n*.86)]),wall=new Uint8Array(n);
  for(let y=1;y<sh-1;y++)for(let x=1;x<sw-1;x++)if(mag[y*sw+x]>eth){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)wall[(y+dy)*sw+x+dx]=1}
  const reach=new Uint8Array(n),q2=[];for(let x=0;x<sw;x++)for(const y of[0,sh-1]){const k=y*sw+x;if(!wall[k]&&!reach[k]){reach[k]=1;q2.push(k)}}for(let y=0;y<sh;y++)for(const x of[0,sw-1]){const k=y*sw+x;if(!wall[k]&&!reach[k]){reach[k]=1;q2.push(k)}}
  while(q2.length){const p=q2.pop(),x=p%sw,y=(p/sw)|0;if(x>0&&!wall[p-1]&&!reach[p-1]){reach[p-1]=1;q2.push(p-1)}if(x<sw-1&&!wall[p+1]&&!reach[p+1]){reach[p+1]=1;q2.push(p+1)}if(y>0&&!wall[p-sw]&&!reach[p-sw]){reach[p-sw]=1;q2.push(p-sw)}if(y<sh-1&&!wall[p+sw]&&!reach[p+sw]){reach[p+sw]=1;q2.push(p+sw)}}
  const mC=new Uint8Array(n);for(let i=0;i<n;i++)mC[i]=reach[i]?0:1;add(mC,'C',.04);
  if(!cands.length)return null;cands.sort((a,b)=>b.sc-a.sc);const best=cands[0];
  const out=best.q.map(p=>[Math.min(w-1,(p[0]+.5)*s),Math.min(h-1,(p[1]+.5)*s)]);out.conf=best.r;out.how=best.name;out.all=cands.map(c=>({n:c.name,r:+c.r.toFixed(2),f:+c.f.toFixed(2),q:c.q.map(p=>[p[0]*s,p[1]*s])}));return out},
 lum(px,n){const L=new Uint8ClampedArray(n);for(let i=0;i<n;i++)L[i]=.299*px[i*4]+.587*px[i*4+1]+.114*px[i*4+2];return L},
 // Filters (all change px in place):
 //  orig      untouched
 //  gray      grayscale with auto levels
 //  doc       Magic color: flattens shadows, paper turns white, text gets darker, colors stay
 //  noshadow  like doc but gentler, keeps the paper tone and light colors
 //  light     brighter and cleaner, good for dim photos and whiteboards
 //  sharp     unsharp mask for slightly blurry photos
 //  bw        crisp black and white (adaptive threshold)
 filter(px,w,h,mode){const n=w*h;if(mode==='orig')return px;
  const levels=(L)=>{const hi=new Uint32Array(256);L.forEach(v=>hi[v]++);let a=0,lo=0,up=255,c=0;for(let i=0;i<256;i++){c+=hi[i];if(!a&&c>n*.02){lo=i;a=1}if(c>n*.98){up=i;break}}return[lo,up]};
  if(mode==='sharp'){const o=new Uint8ClampedArray(px);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;for(let c=0;c<3;c++){const b=(o[i+c-4]+o[i+c+4]+o[i+c-w*4]+o[i+c+w*4]+o[i+c-w*4-4]+o[i+c-w*4+4]+o[i+c+w*4-4]+o[i+c+w*4+4]+o[i+c]*4)/12,v=o[i+c]+(o[i+c]-b)*1.1;px[i+c]=v<0?0:v>255?255:v}}return px}
  const L=PK.scan.lum(px,n);
  if(mode==='gray'){const[lo,up]=levels(L),s=255/Math.max(up-lo,1);for(let i=0;i<n;i++){const v=Math.max(0,Math.min(255,(L[i]-lo)*s));px[i*4]=px[i*4+1]=px[i*4+2]=v}return px}
  if(mode==='light'){const[lo,up]=levels(L),s=255/Math.max(up-lo,1),lut=new Uint8ClampedArray(256);for(let v=0;v<256;v++)lut[v]=255*Math.pow(Math.max(0,Math.min(1,(v-lo)*s/255)),.78);for(let i=0;i<n;i++){px[i*4]=lut[px[i*4]];px[i*4+1]=lut[px[i*4+1]];px[i*4+2]=lut[px[i*4+2]]}return px}
  if(mode==='doc'||mode==='noshadow'){const strong=mode==='doc',k=Math.max(8,Math.round(Math.min(w,h)/40)),gw=Math.ceil(w/k),gh=Math.ceil(h/k);let G=new Float32Array(gw*gh);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const gi=((y/k)|0)*gw+((x/k)|0),v=L[y*w+x];if(v>G[gi])G[gi]=v}
   for(let r=0;r<2;r++){const T=new Float32Array(G.length);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let s=0,c=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<gw&&yy<gh){s+=G[yy*gw+xx];c++}}T[y*gw+x]=s/c}G=T}
   const gam=new Uint8ClampedArray(256);for(let v=0;v<256;v++)gam[v]=255*Math.pow(v/255,1.12);
   for(let y=0;y<h;y++){const gy=Math.max(0,Math.min(gh-1,y/k-.5)),y0=gy|0,y1=Math.min(gh-1,y0+1),fy=gy-y0;
    for(let x=0;x<w;x++){const gx=Math.max(0,Math.min(gw-1,x/k-.5)),x0=gx|0,x1=Math.min(gw-1,x0+1),fx=gx-x0,
     B=(G[y0*gw+x0]*(1-fx)+G[y0*gw+x1]*fx)*(1-fy)+(G[y1*gw+x0]*(1-fx)+G[y1*gw+x1]*fx)*fy,s=255/Math.max(B,40),i=(y*w+x)*4;
     for(let c=0;c<3;c++){let v=px[i+c]*s;if(strong){v=(v-70)*(255/(235-70))}else{v=v>255?255:v<0?0:v;v=gam[v|0]}px[i+c]=v<0?0:v>255?255:v}}}return px}
  if(mode==='bw'){const W=w+1,I=new Uint32Array(W*(h+1));for(let y=0;y<h;y++){let r=0;for(let x=0;x<w;x++){r+=L[y*w+x];I[(y+1)*W+x+1]=I[y*W+x+1]+r}}
   const R=Math.max(7,Math.round(Math.min(w,h)/24));for(let y=0;y<h;y++){const ya=Math.max(0,y-R),yb=Math.min(h,y+R+1);for(let x=0;x<w;x++){const xa=Math.max(0,x-R),xb=Math.min(w,x+R+1),
    m=(I[yb*W+xb]-I[ya*W+xb]-I[yb*W+xa]+I[ya*W+xa])/((xb-xa)*(yb-ya)),v=L[y*w+x]<m*.9?0:255,i=(y*w+x)*4;px[i]=px[i+1]=px[i+2]=v}}return px}
  return px},
 // Brightness and contrast, each -60..60. Changes px in place.
 adjust(px,b,c){if(!b&&!c)return px;const f=(259*(c*2.55+255))/(255*(259-c*2.55)),lut=new Uint8ClampedArray(256);for(let v=0;v<256;v++)lut[v]=f*(v-128)+128+b*2.55;for(let i=0;i<px.length;i+=4){px[i]=lut[px[i]];px[i+1]=lut[px[i+1]];px[i+2]=lut[px[i+2]]}return px}
};
