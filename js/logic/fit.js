// Pencarian kualitas terbaik di bawah ukuran target (PDF dan gambar) + tata letak foto pas. Logika murni; pengkode gambar disuntikkan.
PK.fit={
 // ladder: rung dari kualitas tertinggi ke terendah (ukuran menurun). Mengembalikan rung terbaik yang <= target.
 async search(ladder,sizeOf,target){const memo={},get=async i=>memo[i]??(memo[i]=await sizeOf(ladder[i]));let lo=0,hi=ladder.length-1;
  if((await get(0))<=target)return{i:0,size:memo[0],hit:true};if((await get(hi))>target)return{i:hi,size:memo[hi],hit:false};
  while(hi-lo>1){const m=(lo+hi)>>1;if((await get(m))<=target)hi=m;else lo=m}return{i:hi,size:memo[hi],hit:true}},
 pdfLadder:[{dpi:150,q:.8},{dpi:130,q:.7},{dpi:110,q:.6},{dpi:100,q:.5},{dpi:90,q:.45},{dpi:80,q:.4},{dpi:72,q:.35},{dpi:72,q:.3,g:1},{dpi:64,q:.25,g:1},{dpi:56,q:.2,g:1},{dpi:48,q:.18,g:1}],
 // pages: [{wpt,hpt,...}], enc(page,rung) -> Uint8Array JPEG
 async pdf(pages,target,enc){const L=PK.fit.pdfLadder,cache={},build=async i=>{if(cache[i])return cache[i];const items=[];for(const p of pages)items.push({bytes:await enc(p,L[i]),wpt:p.wpt,hpt:p.hpt});return cache[i]={items,size:items.reduce((s,x)=>s+x.bytes.length,0)+400*pages.length+800}};
  const r=await PK.fit.search(L,async rung=>(await build(L.indexOf(rung))).size,target);let i=r.i,pdf=await PK.pdf.imagesToPdf((await build(i)).items);
  while(pdf.length>target&&i<L.length-1){i++;pdf=await PK.pdf.imagesToPdf((await build(i)).items)}return{bytes:pdf,rung:L[i],hit:pdf.length<=target}},
 imgLadder(keep){const o=[];for(const s of keep?[1]:[1,.85,.7,.55,.4,.3])for(const q of[.92,.85,.78,.7,.6,.5,.4,.3])o.push([s,q]);return o.sort((a,b)=>b[0]*b[0]*(b[1]+.15)-a[0]*a[0]*(a[1]+.15))},
 // src: sumber gambar; enc(src,skala,kualitas) -> Uint8Array JPEG
 async image(src,target,enc,keep){const L=PK.fit.imgLadder(keep),cache={},get=async rg=>cache[rg]||(cache[rg]=await enc(src,rg[0],rg[1])),r=await PK.fit.search(L,async rg=>(await get(rg)).length,target);return{bytes:await get(L[r.i]),rung:L[r.i],hit:r.hit}}
};
PK.photo={
 SIZES:{'2x3':[2,3],'3x4':[3,4],'4x6':[4,6]},PAGES:{A4:[21,29.7],'4R':[10.16,15.24]},
 layout(pw,ph,cw,ch,m=1,g=.2){const cols=Math.max(0,Math.floor((pw-2*m+g+1e-9)/(cw+g))),rows=Math.max(0,Math.floor((ph-2*m+g+1e-9)/(ch+g))),w=cols*cw+(cols-1)*g,h=rows*ch+(rows-1)*g,x0=(pw-w)/2,y0=(ph-h)/2,o=[];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)o.push({x:x0+c*(cw+g),y:y0+r*(ch+g)});return o},
 async sheet(bytes,cw,ch,copies,page){const[pw,ph]=PK.photo.PAGES[page]||PK.photo.PAGES.A4,k=72/2.54,d=await PDFLib.PDFDocument.create(),im=await d.embedJpg(bytes),p=d.addPage([pw*k,ph*k]),pos=PK.photo.layout(pw,ph,cw,ch,page==='4R'?.5:1),n=copies?Math.min(copies,pos.length):pos.length;
  for(let i=0;i<n;i++){const o=pos[i];p.drawImage(im,{x:o.x*k,y:(ph-o.y-ch)*k,width:cw*k,height:ch*k})}return{bytes:await d.save(),count:n,max:pos.length}}
};
