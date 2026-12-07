// Logika PDF tahap 3: kompres ringan, perbaiki, coret/anotasi, lembar kartu (KTP), qpdf (kunci/buka), OCR (pembungkus Tesseract.js).
PK.loadScript=src=>(PK._ls=PK._ls||{})[src]||(PK._ls[src]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Failed to load '+src));document.head.appendChild(s)}));
Object.assign(PK.pdf,{
 async light(buf){const d=await PDFLib.PDFDocument.load(buf);d.setProducer('');d.setCreator('');return d.save({useObjectStreams:true})},
 async imagesToPdf(items){const d=await PDFLib.PDFDocument.create();for(const it of items){const im=await d.embedJpg(it.bytes);d.addPage([it.wpt,it.hpt]).drawImage(im,{x:0,y:0,width:it.wpt,height:it.hpt})}return d.save()},
 // Perbaiki struktur: baca toleran, salin halaman ke dokumen baru (xref dibangun ulang)
 async repair(buf){const d=await PDFLib.PDFDocument.load(buf,{throwOnInvalidObject:false}),n=await PDFLib.PDFDocument.create();(await n.copyPages(d,d.getPageIndices())).forEach(p=>n.addPage(p));if(!n.getPageCount())throw new Error('No readable pages.');return n.save()},
 // items: {p:indeks halaman, t:'text'|'hl'|'cover'|'blk', x,y,w,h: fraksi dari kiri-atas area tampilan, text,size,color}
 async annotate(buf,items){const d=await PDFLib.PDFDocument.load(buf),f=await d.embedFont(PDFLib.StandardFonts.Helvetica),pgs=d.getPages(),
  hex=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');const n=parseInt(m?m[1]:'000000',16);return PDFLib.rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)};
  for(const it of items){const p=pgs[it.p];if(!p)continue;if(p.getRotation().angle%360!==0)throw new Error('Page '+(it.p+1)+' is rotated. Normalize it first with Rotate PDF.');
   const b=p.getCropBox(),X=b.x+it.x*b.width,Y=b.y+b.height-it.y*b.height;
   if(it.t==='text'){const sz=it.size||14;try{p.drawText(String(it.text),{x:X,y:Y-sz,size:sz,font:f,color:hex(it.color)})}catch(e){throw new Error('The text contains unsupported characters (use plain Latin letters).')}}
   else{const w=it.w*b.width,h=it.h*b.height;p.drawRectangle({x:X,y:Y-h,width:w,height:h,color:hex(it.t==='hl'?'#ffeb3b':it.t==='cover'?'#ffffff':'#000000'),opacity:it.t==='hl'?.4:1})}}
  return d.save()},
 // Ganti halaman tertentu dengan gambar (untuk sensor permanen / kompres); halaman lain disalin apa adanya. rep: {indeks:{bytes,wpt,hpt}}
 async mix(buf,rep){const d=await PDFLib.PDFDocument.load(buf),o=await PDFLib.PDFDocument.create();for(let i=0;i<d.getPageCount();i++){const r=rep[i];if(r){const im=await o.embedJpg(r.bytes);o.addPage([r.wpt,r.hpt]).drawImage(im,{x:0,y:0,width:r.wpt,height:r.hpt})}else{const[p]=await o.copyPages(d,[i]);o.addPage(p)}}return o.save()},
 // Dua sisi kartu (KTP/KK) satu halaman A4, lebar 85,6 mm, dengan watermark pencegah penyalahgunaan
 async cardSheet(items,wm){const d=await PDFLib.PDFDocument.create(),PW=595.28,PH=841.89,p=d.addPage([PW,PH]),f=await d.embedFont(PDFLib.StandardFonts.HelveticaBold),CWp=85.6*72/25.4,ang=20*Math.PI/180;let y=PH-60;
  for(const it of items){const im=it.type==='png'?await d.embedPng(it.bytes):await d.embedJpg(it.bytes),w=CWp,h=w*im.height/im.width,x=(PW-w)/2;y-=h;p.drawImage(im,{x,y,width:w,height:h});p.drawRectangle({x,y,width:w,height:h,borderColor:PDFLib.rgb(.7,.7,.7),borderWidth:.6});
   if(wm){const sz=Math.min(18,w/Math.max(wm.length,1)*1.6),tw=f.widthOfTextAtSize(wm,sz);try{p.drawText(wm,{x:x+w/2-(tw/2*Math.cos(ang)-sz/3*Math.sin(ang)),y:y+h/2-(tw/2*Math.sin(ang)+sz/3*Math.cos(ang)),size:sz,font:f,color:PDFLib.rgb(.8,0,0),opacity:.45,rotate:PDFLib.degrees(20)})}catch(e){throw new Error('The watermark text contains unsupported characters.')}}
   y-=36}
  return d.save()}
});
// qpdf (WASM, Apache-2.0): kunci dan buka kunci PDF dengan enkripsi AES-256 sungguhan
PK.qpdf={
 async load(){if(PK.qpdfFactory)return PK.qpdfFactory;await PK.loadScript('js/vendor/qpdf.js');return PK.qpdfFactory=window.Module},
 async run(args,bytes){const F=await PK.qpdf.load(),m=await F({locateFile:f=>'js/vendor/'+f,print:()=>{},printErr:()=>{}});m.FS.writeFile('/in.pdf',bytes);let code=0;try{code=m.callMain(args)}catch(e){code=e&&e.status!==undefined?e.status:1}
  let out=null;try{out=m.FS.readFile('/out.pdf')}catch(e){}return{code,out}},
 async encrypt(bytes,user,owner){if(!user)throw new Error('Enter a password.');const r=await PK.qpdf.run(['--encrypt',user,owner||user+'#owner','256','--','/in.pdf','/out.pdf'],bytes);if(!r.out||r.code===2)throw new Error('Failed to protect the PDF. The file may be damaged; try Repair PDF first.');return r.out},
 async decrypt(bytes,pw){const r=await PK.qpdf.run(['--decrypt','--password='+(pw||''),'/in.pdf','/out.pdf'],bytes);if(!r.out||r.code===2)throw new Error('Could not unlock. Check the password, or the file may not be locked.');return r.out}
};
// OCR: pembungkus Tesseract.js (English and Indonesian data included), jalur dirakit dari lokasi halaman
PK.ocr={
 paths(){const u=p=>new URL(p,document.baseURI).href;return{workerPath:u('js/vendor/tess/worker.min.js'),corePath:u('js/vendor/tess'),langPath:u('js/vendor/tess/lang'),gzip:true}},
 async worker(T,paths,log,lang){return T.createWorker(lang||'eng',1,{...(paths||PK.ocr.paths()),logger:log||(()=>{})})},
 async page(wk,img,wantPdf){const r=await wk.recognize(img,{},wantPdf?{pdf:true,text:true}:{text:true});return{text:r.data.text||'',conf:Math.round(r.data.confidence||0),pdf:wantPdf&&r.data.pdf?new Uint8Array(r.data.pdf):null}}
};
