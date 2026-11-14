// Logika alat PDF (memakai pdf-lib di browser). Semua fungsi menerima ArrayBuffer/Uint8Array dan mengembalikan Uint8Array.
// PK sudah dideklarasikan oleh parse.js (dimuat lebih dulu)
PK.pdf={
 // "1-3,5,8-10" -> indeks halaman (basis 0), sesuai urutan yang diketik
 range(s,n){const o=[];String(s||'').split(',').map(x=>x.trim()).filter(Boolean).forEach(p=>{const m=p.match(/^(\d+)(?:-(\d+))?$/);if(!m)throw new Error('Format halaman tidak valid: '+p);
  const a=+m[1],b=m[2]?+m[2]:a;if(a<1||b>n||a>b)throw new Error('Halaman di luar rentang 1-'+n+': '+p);for(let i=a;i<=b;i++)o.push(i-1)});
  if(!o.length)throw new Error('Isi nomor halaman, contoh: 1-3,5');return o},
 async merge(bufs){const out=await PDFLib.PDFDocument.create();
  for(const b of bufs){const d=await PDFLib.PDFDocument.load(b);(await out.copyPages(d,d.getPageIndices())).forEach(p=>out.addPage(p))}return out.save()},
 async pick(buf,s,mode){const d=await PDFLib.PDFDocument.load(buf),r=PK.pdf.range(s,d.getPageCount()),
  keep=mode==='hapus'?d.getPageIndices().filter(i=>!r.includes(i)):r;if(!keep.length)throw new Error('Tidak ada halaman tersisa.');
  const out=await PDFLib.PDFDocument.create();(await out.copyPages(d,keep)).forEach(p=>out.addPage(p));return out.save()},
 async rotate(buf,deg,s){const d=await PDFLib.PDFDocument.load(buf),r=s?PK.pdf.range(s,d.getPageCount()):d.getPageIndices();
  r.forEach(i=>{const p=d.getPage(i);p.setRotation(PDFLib.degrees(((p.getRotation().angle+deg)%360+360)%360))});return d.save()},
 // o: {numbers:bool, pos:'tengah'|'kanan', text:'', opacity:0.2}
 async stamp(buf,o){const d=await PDFLib.PDFDocument.load(buf),f=await d.embedFont(PDFLib.StandardFonts.Helvetica),pg=d.getPages(),g=PDFLib.rgb(.5,.5,.5);
  try{pg.forEach((p,i)=>{const{width:w,height:h}=p.getSize();
   if(o.numbers){const t=(i+1)+' / '+pg.length,tw=f.widthOfTextAtSize(t,10);p.drawText(t,{x:o.pos==='kanan'?w-tw-30:(w-tw)/2,y:20,size:10,font:f,color:g})}
   if(o.text){const sz=Math.min(w,h)/9,tw=f.widthOfTextAtSize(o.text,sz),c=Math.SQRT1_2;
    p.drawText(o.text,{x:w/2-(tw/2*c-sz/3*c),y:h/2-(tw/2*c+sz/3*c),size:sz,font:f,color:g,opacity:o.opacity??.2,rotate:PDFLib.degrees(45)})}})}
  catch(e){throw new Error('Teks memuat karakter yang tidak didukung (gunakan huruf latin biasa).')}
  return d.save()},
 // items: [{bytes, type:'jpg'|'png'}], size: 'a4' | 'asli'
 async fromImages(items,size){const out=await PDFLib.PDFDocument.create();
  for(const it of items){const im=it.type==='jpg'?await out.embedJpg(it.bytes):await out.embedPng(it.bytes),W=im.width,H=im.height;
   if(size==='a4'){const pw=595.28,ph=841.89,m=28,s=Math.min((pw-2*m)/W,(ph-2*m)/H,1),w=W*s,h=H*s;out.addPage([pw,ph]).drawImage(im,{x:(pw-w)/2,y:(ph-h)/2,width:w,height:h})}
   else out.addPage([W,H]).drawImage(im,{x:0,y:0,width:W,height:H})}
  return out.save()}
};
