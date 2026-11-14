// Logika PDF tahap 2: pisah, susun ulang, potong, tanda tangan, formulir, bandingkan (murni, tanpa DOM).
Object.assign(PK.pdf,{
 splitPlan(n,mode,arg){
  if(mode==='tiap')return Array.from({length:n},(_,i)=>[i]);
  if(mode==='n'){const k=parseInt(arg)||0;if(k<1)throw new Error('Isi jumlah halaman per file.');const o=[];for(let i=0;i<n;i+=k)o.push(Array.from({length:Math.min(k,n-i)},(_,j)=>i+j));return o}
  const parts=String(arg||'').split(';').map(s=>s.trim()).filter(Boolean);if(!parts.length)throw new Error('Isi rentang, contoh: 1-3;4-6;7');return parts.map(p=>PK.pdf.range(p,n))},
 async split(buf,mode,arg){const d=await PDFLib.PDFDocument.load(buf),plan=PK.pdf.splitPlan(d.getPageCount(),mode,arg),out=[];
  for(const idx of plan){const o=await PDFLib.PDFDocument.create();(await o.copyPages(d,idx)).forEach(p=>o.addPage(p));out.push({pages:idx.map(i=>i+1),bytes:await o.save()})}return out},
 // items: [{i: indeks halaman sumber, rot: derajat tambahan}] sesuai urutan baru
 async arrange(buf,items){if(!items.length)throw new Error('Tidak ada halaman tersisa.');const d=await PDFLib.PDFDocument.load(buf),o=await PDFLib.PDFDocument.create(),pg=await o.copyPages(d,items.map(x=>x.i));
  pg.forEach((p,k)=>{const r=items[k].rot||0;if(r)p.setRotation(PDFLib.degrees(((p.getRotation().angle+r)%360+360)%360));o.addPage(p)});return o.save()},
 // margin sesuai tampilan {t,r,b,l} -> margin pada koordinat halaman tanpa rotasi
 cropMap(m,rot){rot=((rot%360)+360)%360;return rot===0?{t:m.t,r:m.r,b:m.b,l:m.l}:rot===90?{l:m.t,t:m.r,r:m.b,b:m.l}:rot===180?{b:m.t,l:m.r,t:m.b,r:m.l}:{r:m.t,b:m.r,l:m.b,t:m.l}},
 async crop(buf,mm,range){const d=await PDFLib.PDFDocument.load(buf),k=72/25.4,idx=range?PK.pdf.range(range,d.getPageCount()):d.getPageIndices();
  idx.forEach(i=>{const p=d.getPage(i),b=p.getCropBox(),u=PK.pdf.cropMap({t:mm.t*k,r:mm.r*k,b:mm.b*k,l:mm.l*k},p.getRotation().angle),nw=b.width-u.l-u.r,nh=b.height-u.t-u.b;
   if(nw<20||nh<20)throw new Error('Potongan terlalu besar pada halaman '+(i+1)+'.');p.setCropBox(b.x+u.l,b.y+u.b,nw,nh)});return d.save()},
 // pos: {cx,cy,w} fraksi dari kiri-atas area tampilan halaman (cx,cy = titik tengah; w = lebar gambar/lebar halaman)
 async sign(buf,img,type,pages,pos){const d=await PDFLib.PDFDocument.load(buf),im=type==='png'?await d.embedPng(img):await d.embedJpg(img);
  pages.forEach(i=>{const p=d.getPage(i);if(p.getRotation().angle%360!==0)throw new Error('Halaman '+(i+1)+' diputar. Normalkan dulu dengan Putar PDF.');
   const b=p.getCropBox(),w=pos.w*b.width,h=w*im.height/im.width;p.drawImage(im,{x:b.x+pos.cx*b.width-w/2,y:b.y+b.height-pos.cy*b.height-h/2,width:w,height:h})});return d.save()},
 async fields(buf){const d=await PDFLib.PDFDocument.load(buf),L=PDFLib;return d.getForm().getFields().map(x=>{const o={name:x.getName()};
  if(x instanceof L.PDFTextField){o.type='text';o.value=x.getText()||''}
  else if(x instanceof L.PDFCheckBox){o.type='check';o.value=x.isChecked()}
  else if(x instanceof L.PDFDropdown||x instanceof L.PDFRadioGroup||x instanceof L.PDFOptionList){o.type='pilih';o.options=x.getOptions();const s=x.getSelected();o.value=Array.isArray(s)?(s[0]||''):(s||'')}
  else o.type='lain';return o})},
 async fill(buf,vals,flatten){const d=await PDFLib.PDFDocument.load(buf),f=d.getForm(),L=PDFLib;
  try{for(const x of f.getFields()){const n=x.getName();if(!(n in vals))continue;const v=vals[n];
   if(x instanceof L.PDFTextField)x.setText(String(v));else if(x instanceof L.PDFCheckBox)v?x.check():x.uncheck();
   else if(x instanceof L.PDFDropdown||x instanceof L.PDFOptionList){v?x.select(v):x.clear()}else if(x instanceof L.PDFRadioGroup&&v)x.select(v)}}
  catch(e){throw new Error('Isian memuat karakter yang tidak didukung formulir ini ('+e.message+')')}
  if(flatten)f.flatten();return d.save()},
 async pageTexts(doc){const o=[];for(let i=1;i<=doc.numPages;i++){const t=await(await doc.getPage(i)).getTextContent();o.push(t.items.map(x=>x.str).join(' ').replace(/\s+/g,' ').trim())}return o},
 async openText(buf){pdfjsLib.GlobalWorkerOptions.workerSrc='js/vendor/pdf.worker.min.js';return PK.pdf.pageTexts(await pdfjsLib.getDocument({data:buf}).promise)}
});
// Selisih kata (LCS). Hasil: [{t:'=' | '-' | '+', s:'teks'}]
PK.diff=(a,b)=>{let s=0;while(s<a.length&&s<b.length&&a[s]===b[s])s++;let ea=a.length,eb=b.length;while(ea>s&&eb>s&&a[ea-1]===b[eb-1]){ea--;eb--}
 const A=a.slice(s,ea),B=b.slice(s,eb),n=A.length,m=B.length,ops=[],push=(t,w)=>{if(!w.length)return;const l=ops[ops.length-1];if(l&&l.t===t)l.s+=' '+w.join(' ');else ops.push({t,s:w.join(' ')})};
 push('=',a.slice(0,s));
 if(n*m>16e6){push('-',A);push('+',B)}
 else{const W=m+1,T=new Uint16Array((n+1)*W);for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)T[i*W+j]=A[i]===B[j]?T[(i+1)*W+j+1]+1:Math.max(T[(i+1)*W+j],T[i*W+j+1]);
  let i=0,j=0;while(i<n&&j<m){if(A[i]===B[j]){push('=',[A[i]]);i++;j++}else if(T[(i+1)*W+j]>=T[i*W+j+1]){push('-',[A[i]]);i++}else{push('+',[B[j]]);j++}}push('-',A.slice(i));push('+',B.slice(j))}
 push('=',a.slice(ea));return ops};
