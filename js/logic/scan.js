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
 // Deteksi otomatis kertas terang di latar lebih gelap -> [tl,tr,br,bl] dalam piksel, atau null bila tidak yakin
 detect(px,w,h){const s=Math.max(1,Math.round(Math.max(w,h)/160)),sw=Math.ceil(w/s),sh=Math.ceil(h/s),g=new Uint8Array(sw*sh);
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){let a=0,c=0;for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++){const X=x*s+dx,Y=y*s+dy;if(X<w&&Y<h){const i=(Y*w+X)*4;a+=.299*px[i]+.587*px[i+1]+.114*px[i+2];c++}}g[y*sw+x]=a/c}
  const hs=new Uint32Array(256);g.forEach(v=>hs[v]++);const tot=g.length;let sum=0;for(let i=0;i<256;i++)sum+=i*hs[i];let wb=0,sb=0,best=0,th=128;
  for(let t=0;t<256;t++){wb+=hs[t];if(!wb)continue;const wf=tot-wb;if(!wf)break;sb+=t*hs[t];const mb=sb/wb,mf=(sum-sb)/wf,v=wb*wf*(mb-mf)*(mb-mf);if(v>best){best=v;th=t}}
  const lab=new Int32Array(sw*sh),st=[];let bc=0,bl=0,L=0;
  for(let i=0;i<g.length;i++){if(g[i]<=th||lab[i])continue;L++;let c=0;st.push(i);lab[i]=L;while(st.length){const p=st.pop();c++;const x=p%sw,y=(p/sw)|0;
   if(x>0&&!lab[p-1]&&g[p-1]>th){lab[p-1]=L;st.push(p-1)}if(x<sw-1&&!lab[p+1]&&g[p+1]>th){lab[p+1]=L;st.push(p+1)}if(y>0&&!lab[p-sw]&&g[p-sw]>th){lab[p-sw]=L;st.push(p-sw)}if(y<sh-1&&!lab[p+sw]&&g[p+sw]>th){lab[p+sw]=L;st.push(p+sw)}}
   if(c>bc){bc=c;bl=L}}
  if(bc<sw*sh*.12||bc>sw*sh*.97)return null;
  let tl,tr,br,bll,a1=1e9,a2=-1e9,a3=-1e9,a4=1e9;
  for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(lab[y*sw+x]===bl){const sP=x+y,dF=x-y;if(sP<a1){a1=sP;tl=[x,y]}if(dF>a2){a2=dF;tr=[x,y]}if(sP>a3){a3=sP;br=[x,y]}if(dF<a4){a4=dF;bll=[x,y]}}
  return[tl,tr,br,bll].map(p=>[Math.min(w-1,(p[0]+.5)*s),Math.min(h-1,(p[1]+.5)*s)])},
 lum(px,n){const L=new Uint8ClampedArray(n);for(let i=0;i<n;i++)L[i]=.299*px[i*4]+.587*px[i*4+1]+.114*px[i*4+2];return L},
 // mode: orig | gray | doc (hapus bayangan, kertas jadi putih) | bw (hitam-putih tajam). Mengubah px di tempat.
 filter(px,w,h,mode){const n=w*h;if(mode==='orig')return px;const L=PK.scan.lum(px,n);
  if(mode==='gray'){const hi=new Uint32Array(256);L.forEach(v=>hi[v]++);let a=0,lo=0,up=255,c=0;for(let i=0;i<256;i++){c+=hi[i];if(!a&&c>n*.02){lo=i;a=1}if(c>n*.98){up=i;break}}
   const s=255/Math.max(up-lo,1);for(let i=0;i<n;i++){const v=Math.max(0,Math.min(255,(L[i]-lo)*s));px[i*4]=px[i*4+1]=px[i*4+2]=v}return px}
  if(mode==='doc'){const k=Math.max(8,Math.round(Math.min(w,h)/40)),gw=Math.ceil(w/k),gh=Math.ceil(h/k);let G=new Float32Array(gw*gh);
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const gi=((y/k)|0)*gw+((x/k)|0),v=L[y*w+x];if(v>G[gi])G[gi]=v}
   for(let r=0;r<2;r++){const T=new Float32Array(G.length);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){let s=0,c=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy;if(xx>=0&&yy>=0&&xx<gw&&yy<gh){s+=G[yy*gw+xx];c++}}T[y*gw+x]=s/c}G=T}
   for(let y=0;y<h;y++){const gy=Math.max(0,Math.min(gh-1,y/k-.5)),y0=gy|0,y1=Math.min(gh-1,y0+1),fy=gy-y0;
    for(let x=0;x<w;x++){const gx=Math.max(0,Math.min(gw-1,x/k-.5)),x0=gx|0,x1=Math.min(gw-1,x0+1),fx=gx-x0,
     B=(G[y0*gw+x0]*(1-fx)+G[y0*gw+x1]*fx)*(1-fy)+(G[y1*gw+x0]*(1-fx)+G[y1*gw+x1]*fx)*fy,s=255/Math.max(B,40),i=(y*w+x)*4;
     for(let c=0;c<3;c++){let v=px[i+c]*s;v=(v-70)*(255/(235-70));px[i+c]=v<0?0:v>255?255:v}}}return px}
  if(mode==='bw'){const W=w+1,I=new Uint32Array(W*(h+1));for(let y=0;y<h;y++){let r=0;for(let x=0;x<w;x++){r+=L[y*w+x];I[(y+1)*W+x+1]=I[y*W+x+1]+r}}
   const R=Math.max(7,Math.round(Math.min(w,h)/24));for(let y=0;y<h;y++){const ya=Math.max(0,y-R),yb=Math.min(h,y+R+1);for(let x=0;x<w;x++){const xa=Math.max(0,x-R),xb=Math.min(w,x+R+1),
    m=(I[yb*W+xb]-I[ya*W+xb]-I[yb*W+xa]+I[ya*W+xa])/((xb-xa)*(yb-ya)),v=L[y*w+x]<m*.9?0:255,i=(y*w+x)*4;px[i]=px[i+1]=px[i+2]=v}}return px}
  return px}
};
