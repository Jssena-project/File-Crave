// Scan to PDF (CamScanner-style). Everything runs in the browser.
// Flow: take or import photos -> auto-detect and adjust corners (with a magnifier) -> filter and adjust -> save page -> PDF / JPG / text.
// Extras: scan types, quick scan (auto-crop every photo), live camera with auto-capture, searchable PDF (OCR), share, saved scans on this device (opt-in).
function scanView(){
 setTimeout(()=>{
  const TY={doc:{f:'doc',kt:false,t:'Pages are cropped and cleaned for reading.'},id:{f:'orig',kt:true,t:'Scan the front, then the back. Both go on one A4 sheet.'},rc:{f:'bw',kt:false,t:'Receipts become crisp black and white.'},wb:{f:'light',kt:false,t:'Whiteboards get a brighter, cleaner look.'},bk:{f:'doc',kt:false,t:'Book pages get shadows flattened.'}};
  const FL=[['orig','Original'],['doc','Magic color'],['light','Lighten'],['noshadow','No shadow'],['gray','Grayscale'],['bw','Black and white'],['sharp','Sharpen']];
  const S={P:[],cur:null,f:'doc',rot:0,adj:{b:0,c:0},ql:.85,base:null,q:null,c:null,d:-1,out:null,fc:null,raf:0};
  const loadC=async(blob,max)=>{let bm;try{bm=await createImageBitmap(blob)}catch(e){bm=await new Promise((ok,no)=>{const u=URL.createObjectURL(blob),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);ok(im)};im.onerror=()=>no(new Error('Could not read image'));im.src=u})}
   const w=bm.width||bm.naturalWidth,h=bm.height||bm.naturalHeight,s=Math.min(1,max/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return c};
  const thumb=c=>{const t=document.createElement('canvas'),s=160/Math.max(c.width,c.height);t.width=Math.max(1,Math.round(c.width*s));t.height=Math.max(1,Math.round(c.height*s));t.getContext('2d').drawImage(c,0,0,t.width,t.height);return t.toDataURL('image/jpeg',.7)};
  const blobOf=(c,q)=>new Promise(ok=>c.toBlob(ok,'image/jpeg',q));
  const defQ=(w,h)=>[[.05*w,.05*h],[.95*w,.05*h],[.95*w,.95*h],[.05*w,.95*h]];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  // ---- pipeline: crop -> filter -> adjust -> rotate ----
  const makeBase=(c,q)=>{const id=c.getContext('2d').getImageData(0,0,c.width,c.height),w0=Math.max(dist(q[0],q[1]),dist(q[3],q[2])),h0=Math.max(dist(q[0],q[3]),dist(q[1],q[2]));
   if(w0<40||h0<40)throw new Error('The crop area is too small.');const s=Math.min(1,2200/Math.max(w0,h0)),ow=Math.round(w0*s),oh=Math.round(h0*s);return{w:ow,h:oh,data:PK.scan.warp(id.data,c.width,c.height,q,ow,oh)}};
  const paint=(b,px,rot,target)=>{const t=document.createElement('canvas');t.width=b.w;t.height=b.h;t.getContext('2d').putImageData(new ImageData(px,b.w,b.h),0,0);
   const r=rot%360,sw=r%180,rc=target||document.createElement('canvas');rc.width=sw?b.h:b.w;rc.height=sw?b.w:b.h;const x=rc.getContext('2d');x.setTransform(1,0,0,1,0,0);x.translate(rc.width/2,rc.height/2);x.rotate(r*Math.PI/180);x.drawImage(t,-b.w/2,-b.h/2);return rc};
  const render=(b,f,adj,rot)=>{const px=PK.scan.adjust(PK.scan.filter(new Uint8ClampedArray(b.data),b.w,b.h,f),adj.b,adj.c);return paint(b,px,rot)};
  const showRes=()=>{const b=S.base;if(!b)return;if(!S.fc||S.fc.b!==b||S.fc.f!==S.f)S.fc={b,f:S.f,px:PK.scan.filter(new Uint8ClampedArray(b.data),b.w,b.h,S.f)};
   const px=PK.scan.adjust(new Uint8ClampedArray(S.fc.px),S.adj.b,S.adj.c);S.out=paint(b,px,S.rot,$('#rc'))};
  const later=()=>{if(S.raf)return;S.raf=requestAnimationFrame(()=>{S.raf=0;showRes()})};
  // ---- strip of pages ----
  const strip=()=>{$('#strip').innerHTML=S.P.map((p,i)=>`<div class="card sp${p===S.cur?' cur':''}"><img src="${p.th||''}" alt=""><div class=mu>Page ${i+1}${p.res?'':' (not saved yet)'}</div><div class=sb><button class="btn o" data-a="l${i}" title="Move left">←</button><button class="btn o" data-a="r${i}" title="Move right">→</button><button class="btn o" data-a="e${i}">Edit</button>${p.res?`<button class="btn o" data-a="j${i}">JPG</button>`:''}<button class="btn o" data-a="x${i}" title="Delete">✕</button></div></div>`).join('');
   $('#exp').style.display=S.P.some(p=>p.res)?'block':'none';$('#qb').style.display=S.P.some(p=>!p.res)?'flex':'none'};
  const fl=()=>{$('#fl').innerHTML=FL.map(f=>`<button class="btn o${S.f===f[0]?' on':''}" data-f="${f[0]}">${f[1]}</button>`).join('')};
  const sync=()=>{$('#br').value=S.adj.b;$('#ct').value=S.adj.c};
  const close=()=>{S.cur=null;S.c=null;S.base=null;S.fc=null;$('#edw').style.display='none'};
  // ---- crop editor with magnifier ----
  const drawEd=()=>{const c=S.c,e=$('#ec'),W=Math.min(c.width,900),k=W/c.width;e.width=W;e.height=Math.round(c.height*k);const x=e.getContext('2d');x.drawImage(c,0,0,e.width,e.height);
   const q=S.q.map(a=>[a[0]*k,a[1]*k]),r=Math.max(12,W/42);x.fillStyle='rgba(0,0,0,.35)';x.beginPath();x.rect(0,0,e.width,e.height);x.moveTo(q[0][0],q[0][1]);q.slice(1).reverse().forEach(a=>x.lineTo(a[0],a[1]));x.closePath();x.fill('evenodd');
   x.strokeStyle='#3b82f6';x.lineWidth=Math.max(2,W/300);x.beginPath();q.forEach((a,j)=>j?x.lineTo(a[0],a[1]):x.moveTo(a[0],a[1]));x.closePath();x.stroke();
   q.forEach((a,j)=>{x.fillStyle=j===S.d?'#f59e0b':'#3b82f6';x.beginPath();x.arc(a[0],a[1],r,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=2;x.stroke()});
   if(S.d>=0){const a=q[S.d],R=Math.min(80,W/5),lx=a[0]>e.width/2?R+10:e.width-R-10,ly=R+10,z=3,sw=2*R/(z*k),sx=S.q[S.d][0]-sw/2,sy=S.q[S.d][1]-sw/2;
    x.save();x.beginPath();x.arc(lx,ly,R,0,7);x.clip();x.fillStyle='#000';x.fillRect(lx-R,ly-R,2*R,2*R);x.drawImage(c,sx,sy,sw,sw,lx-R,ly-R,2*R,2*R);x.restore();
    x.strokeStyle='#fff';x.lineWidth=3;x.beginPath();x.arc(lx,ly,R,0,7);x.stroke();x.strokeStyle='#3b82f6';x.lineWidth=1.5;x.beginPath();x.moveTo(lx-R*.35,ly);x.lineTo(lx+R*.35,ly);x.moveTo(lx,ly-R*.35);x.lineTo(lx,ly+R*.35);x.stroke()}};
  const detect=c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height);return PK.scan.detect(d.data,c.width,c.height)};
  const auto=()=>{if(!S.c)return null;const q=detect(S.c);if(q){S.q=q;drawEd()}return q};
  const msgDetect=q=>{$('#dm').textContent=q?(q.conf>=.9?'Corners detected automatically. Drag the dots if they are off.':'Corners detected, but please check them.'):'The page was not detected clearly. Drag the dots to its corners.'};
  const openEd=async p=>{try{S.cur=p;S.c=await loadC(p.src,2000);const w=S.c.width,h=S.c.height;S.q=p.quad?p.quad.map(a=>[a[0]*w,a[1]*h]):defQ(w,h);S.f=p.f;S.rot=p.rot;S.adj={...p.adj};S.base=null;S.fc=null;let q=null;if(!p.quad)try{q=auto()}catch(e){}
    $('#edw').style.display='grid';$('#rc').width=1;$('#rc').height=1;drawEd();fl();sync();strip();msgDetect(p.quad?{conf:1}:q);$('#edw').scrollIntoView({behavior:'smooth',block:'nearest'})}catch(e){say('Could not open the photo: '+esc(e.message),1)}};
  const add=async fs=>{const first=S.P.length;for(const f of fs){if(!/^image\//.test(f.type))continue;if(S.P.length>=40){say('Maximum 40 pages per document.',1);break}
    const p={src:f,quad:null,f:S.f,rot:0,adj:{b:0,c:0},res:null,th:null};try{p.th=thumb(await loadC(f,400));S.P.push(p)}catch(e){say('Could not read image: '+esc(f.name),1)}}
   strip();if(S.P.length>first&&!S.cur&&!$('#qa').checked)openEd(S.P[first]);else if(S.P.length>first&&$('#qa').checked)quick()};
  // ---- quick scan: auto-crop, filter and save every unsaved page ----
  const quick=async()=>{const todo=S.P.filter(p=>!p.res);let n=0;for(const p of todo){say('Quick scan '+(++n)+' of '+todo.length+'…');try{const c=await loadC(p.src,2000);let q=null;try{q=detect(c)}catch(e){}if(!q)q=defQ(c.width,c.height);
     const b=makeBase(c,q),out=render(b,p.f,p.adj,p.rot),bl=await blobOf(out,S.ql);p.res=bl;p.th=thumb(out);p.quad=q.map(a=>[a[0]/c.width,a[1]/c.height]);p.auto=!!q.conf}catch(e){say('Quick scan failed on a page: '+esc(e.message),1)}await new Promise(r=>setTimeout(r))}
   if(S.cur)close();strip();say('Quick scan done. '+S.P.filter(p=>p.res).length+' pages saved. Use Edit on any page to fine-tune it.')};
  // ---- inputs ----
  $('#b1').onclick=()=>$('#cam').click();$('#b2').onclick=()=>$('#gal').click();
  $('#cam').onchange=e=>{add([...e.target.files]);e.target.value=''};$('#gal').onchange=e=>{add([...e.target.files]);e.target.value=''};$('#ql').onchange=e=>{S.ql=+e.target.value};
  $('#ty').onchange=e=>{const t=TY[e.target.value];S.f=t.f;$('#kt').checked=t.kt;$('#th').textContent=t.t;if(S.cur){fl();S.base&&showRes()}};
  $('#qk').onclick=quick;
  // ---- live camera with auto-capture ----
  $('#live').onclick=async()=>{let st;try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920}},audio:false})}catch(e){say('The camera could not be opened. Use the Take photo button or Choose from gallery.',1);return}
   const o=document.createElement('div');o.className='login';
   o.innerHTML='<div class=lc style="max-width:700px;padding:14px"><div style="position:relative"><video autoplay playsinline muted style="width:100%;display:block;background:#000"></video><canvas id=ov style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none"></canvas></div><p class=mu id=cn style="margin:8px 0 2px">0 photos taken</p><p class=mu id=ht style="margin:0 0 8px">Point the camera at a document.</p><div class=row style="margin:0"><button class=btn id=sn>Take photo</button><label>Auto-capture<input type=checkbox id=ac checked></label><button class="btn o" id=cl>Done</button></div></div>';document.body.appendChild(o);
   const v=o.querySelector('video'),ov=o.querySelector('#ov'),ht=o.querySelector('#ht');v.srcObject=st;let n=0,last=null,stable=0,armed=true,capQ=null;
   const snap=()=>{if(!v.videoWidth)return;const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);v.style.opacity='.3';setTimeout(()=>v.style.opacity='1',120);c.toBlob(b=>{add([new File([b],'camera-'+(++n)+'.jpg',{type:'image/jpeg'})]);o.querySelector('#cn').textContent=n+' photos taken'},'image/jpeg',.92)};
   const sm=document.createElement('canvas'),sx=sm.getContext('2d',{willReadFrequently:true});
   const tick=()=>{if(!v.videoWidth)return;const s=Math.min(1,240/Math.max(v.videoWidth,v.videoHeight));sm.width=Math.round(v.videoWidth*s);sm.height=Math.round(v.videoHeight*s);sx.drawImage(v,0,0,sm.width,sm.height);
    let q=null;try{q=PK.scan.detect(sx.getImageData(0,0,sm.width,sm.height).data,sm.width,sm.height)}catch(e){}
    ov.width=ov.clientWidth||sm.width;ov.height=ov.clientHeight||sm.height;const g=ov.getContext('2d'),kx=ov.width/sm.width,ky=ov.height/sm.height;g.clearRect(0,0,ov.width,ov.height);
    const mx=Math.max(sm.width,sm.height);
    if(q&&q.conf>=.85){g.fillStyle='rgba(59,130,246,.22)';g.strokeStyle='#3b82f6';g.lineWidth=3;g.beginPath();q.forEach((a,j)=>j?g.lineTo(a[0]*kx,a[1]*ky):g.moveTo(a[0]*kx,a[1]*ky));g.closePath();g.fill();g.stroke();
     if(last&&q.every((a,j)=>dist(a,last[j])<.025*mx))stable++;else stable=0;last=q;
     if(capQ&&q.some((a,j)=>dist(a,capQ[j])>.08*mx))armed=true;
     ht.textContent=armed?(stable>=1?'Hold steady…':'Page found.'):'Photo taken. Move to the next page.';
     if(stable>=4&&armed&&o.querySelector('#ac').checked){snap();armed=false;capQ=q;stable=0}}
    else{stable=0;last=null;if(!q)armed=true;ht.textContent='Point the camera at a document.'}};
   const tm=setInterval(tick,350);const stop=()=>{clearInterval(tm);st.getTracks().forEach(t=>t.stop());o.remove()};
   o.querySelector('#cl').onclick=stop;o.querySelector('#sn').onclick=snap};
  // ---- crop canvas interaction ----
  const ec=$('#ec'),pos=e=>{const r=ec.getBoundingClientRect(),k=ec.width/S.c.width;return[(e.clientX-r.left)*ec.width/r.width/k,(e.clientY-r.top)*ec.height/r.height/k]};
  ec.onpointerdown=e=>{if(!S.c)return;const p=pos(e),k=ec.width/S.c.width,lim=Math.max(36,ec.width/14)/k;let b=-1,bd=lim;S.q.forEach((a,j)=>{const d=dist(a,p);if(d<bd){bd=d;b=j}});S.d=b;if(b>=0){ec.setPointerCapture(e.pointerId);e.preventDefault();drawEd()}};
  ec.onpointermove=e=>{if(S.d<0||!S.c)return;const p=pos(e);S.q[S.d]=[Math.max(0,Math.min(S.c.width,p[0])),Math.max(0,Math.min(S.c.height,p[1]))];drawEd()};
  ec.onpointerup=ec.onpointercancel=()=>{S.d=-1;if(S.c)drawEd()};
  $('#au').onclick=()=>{if(!S.c)return;msgDetect(auto())};
  $('#rs').onclick=()=>{if(!S.c)return;S.q=defQ(S.c.width,S.c.height);drawEd();$('#dm').textContent='Corners reset.'};
  $('#ap').onclick=()=>{try{if(!S.c)return;S.base=makeBase(S.c,S.q);S.fc=null;showRes()}catch(e){say(esc(e.message),1)}};
  $('#fl').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;S.f=b.dataset.f;fl();S.base&&showRes()};
  $('#br').oninput=e=>{S.adj.b=+e.target.value;later()};$('#ct').oninput=e=>{S.adj.c=+e.target.value;later()};$('#ar').onclick=()=>{S.adj={b:0,c:0};sync();later()};
  $('#rl').onclick=()=>{S.rot=(S.rot+270)%360;S.base&&showRes()};$('#rr').onclick=()=>{S.rot=(S.rot+90)%360;S.base&&showRes()};
  $('#sv').onclick=async()=>{if(!S.base||!S.cur){say('Press Crop first, then Save page.',1);return}const p=S.cur,b=await blobOf(S.out,S.ql);if(!b){say('Could not save the page.',1);return}
   p.res=b;p.th=thumb(S.out);p.f=S.f;p.rot=S.rot;p.adj={...S.adj};p.quad=S.q.map(a=>[a[0]/S.c.width,a[1]/S.c.height]);const nx=S.P.find(x=>!x.res);close();strip();say('Page '+(S.P.indexOf(p)+1)+' saved.');if(nx)openEd(nx)};
  $('#strip').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const k=b.dataset.a[0],i=+b.dataset.a.slice(1),p=S.P[i];
   if(k==='x'){S.P.splice(i,1);if(S.cur===p)close();strip()}else if(k==='e')openEd(p);
   else if(k==='l'&&i>0){[S.P[i-1],S.P[i]]=[S.P[i],S.P[i-1]];strip()}else if(k==='r'&&i<S.P.length-1){[S.P[i+1],S.P[i]]=[S.P[i],S.P[i+1]];strip()}
   else if(k==='j'&&p.res)saveB(nm()+'-page-'+(i+1)+'.jpg',p.res,'image/jpeg')};
  // ---- export ----
  const nm=()=>($('#nm').value||'').trim().replace(/[\\/:*?"<>|]+/g,'-')||'scan-'+new Date().toISOString().slice(0,10);
  const savedPages=()=>{const ok=S.P.filter(p=>p.res);if(!ok.length)throw new Error('No pages have been saved yet. Crop, then press Save page.');return ok};
  const fitA4=async b=>{const d=await PDFLib.PDFDocument.load(b);d.getPages().forEach(pg=>{const{width:w,height:h}=pg.getSize(),k=Math.min(595.28/w,841.89/h);pg.setSize(w*k,h*k);pg.scaleContent(k,k);pg.scaleAnnotations(k,k)});return d.save()};
  const ocrRun=async(blobs,wantPdf)=>{await PK.loadScript('js/vendor/tess/tesseract.min.js');say('Loading the OCR engine (a few MB the first time, then cached)…');
   const wk=await PK.ocr.worker(Tesseract,null,()=>{},$('#ol').value),out=[];try{for(let i=0;i<blobs.length;i++){say('OCR page '+(i+1)+' of '+blobs.length+'…');out.push(await PK.ocr.page(wk,blobs[i],wantPdf))}}finally{await wk.terminate()}return out};
  const pdfBytes=async()=>{const ok=savedPages();
   if($('#so').checked&&!$('#kt').checked){const r=await ocrRun(ok.map(p=>p.res),true),m=await PK.pdf.merge(r.map(x=>x.pdf));return $('#sz').value==='a4'?fitA4(m):m}
   const it=[];for(const p of ok)it.push({bytes:await p.res.arrayBuffer(),type:'jpg'});
   return $('#kt').checked?PK.pdf.cardSheet(it.slice(0,2),$('#wm').value.trim()):PK.pdf.fromImages(it,$('#sz').value)};
  $('#pdf').onclick=()=>guard(async()=>{const o=await pdfBytes(),n=savedPages().length;saveB(nm()+'.pdf',o);say('Done: '+n+' pages ('+kb(o.length)+').'+(n<S.P.length?' '+(S.P.length-n)+' pages were not saved and are not included.':'')+($('#so').checked?' The text in the PDF is searchable.':''))});
  const shb=$('#sh');if(shb)shb.onclick=()=>guard(async()=>{const o=await pdfBytes(),f=new File([o],nm()+'.pdf',{type:'application/pdf'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:nm()});say('Shared.')}else throw new Error('Sharing files is not supported in this browser. Use Download PDF.')});
  $('#jz').onclick=()=>guard(async()=>{const ok=savedPages();if(ok.length===1){saveB(nm()+'.jpg',ok[0].res,'image/jpeg');say('Done: 1 JPG.');return}const f={};for(let i=0;i<ok.length;i++)f[nm()+'-page-'+(i+1)+'.jpg']=new Uint8Array(await ok[i].res.arrayBuffer());saveB(nm()+'-pages.zip',fflate.zipSync(f,{level:0}),'application/zip');say('Done: '+ok.length+' JPG files in one ZIP.')});
  $('#ex').onclick=()=>guard(async()=>{const ok=savedPages(),r=await ocrRun(ok.map(p=>p.res),false),t=r.map(x=>x.text.trim()).filter(Boolean).join('\n\n');$('#tx').value=t;$('#txw').style.display='block';say(t?'Done: '+t.length+' characters. Check the result; OCR is not always perfect.':'No text was found on these pages.')});
  $('#tc').onclick=async()=>{try{await navigator.clipboard.writeText($('#tx').value);say('Text copied.')}catch(e){$('#tx').select();say('Press Ctrl+C to copy the selected text.')}};
  $('#td').onclick=()=>saveB(nm()+'.txt',new Blob([$('#tx').value],{type:'text/plain'}),'text/plain');
  // ---- saved scans on this device (opt-in, stored only in this browser) ----
  const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('filecrave',1);r.onupgradeneeded=()=>r.result.createObjectStore('scans',{keyPath:'id',autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
  const hdo=async(mode,fn)=>{const d=await idb();return new Promise((ok,no)=>{const st=d.transaction('scans',mode).objectStore('scans'),rq=fn(st);rq.onsuccess=()=>ok(rq.result);rq.onerror=()=>no(rq.error)})};
  const hist=async()=>{let all=[];try{all=await hdo('readonly',s=>s.getAll())}catch(e){}all.sort((a,b)=>b.ts-a.ts);const w=$('#hist');
   w.style.display=all.length?'block':'none';$('#hl').innerHTML=all.map(r=>`<div class=hr><img src="${r.th}" alt=""><div><b>${esc(r.name)}</b><div class=mu>${new Date(r.ts).toLocaleString()} · ${r.pages.length} page${r.pages.length>1?'s':''}</div></div><div class=sb><button class="btn o" data-h="o${r.id}">Open</button><button class="btn o" data-h="d${r.id}">PDF</button><button class="btn o" data-h="x${r.id}">Delete</button></div></div>`).join('');return all};
  $('#hs').onclick=()=>guard(async()=>{const ok=savedPages();await hdo('readwrite',s=>s.add({name:nm(),ts:Date.now(),th:ok[0].th,pages:ok.map(p=>p.res)}));await hist();say('Saved on this device. It stays in this browser only; delete it any time from "Saved on this device".')});
  $('#hl').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;const k=b.dataset.h[0],id=+b.dataset.h.slice(1);guard(async()=>{const r=await hdo('readonly',s=>s.get(id));if(!r)return;
   if(k==='x'){await hdo('readwrite',s=>s.delete(id));await hist();say('Deleted.')}
   else if(k==='d'){const it=[];for(const b2 of r.pages)it.push({bytes:await b2.arrayBuffer(),type:'jpg'});saveB(r.name+'.pdf',await PK.pdf.fromImages(it,'a4'))}
   else{for(const b2 of r.pages)S.P.push({src:b2,quad:[[0,0],[1,0],[1,1],[0,1]],f:'orig',rot:0,adj:{b:0,c:0},res:b2,th:null});for(const p of S.P.filter(p=>!p.th)){try{p.th=thumb(await loadC(p.res,400))}catch(e){}}strip();$('#nm').value=r.name;say('Opened "'+esc(r.name)+'". Use Edit on a page to change it.')}})};
  $('#ha').onclick=()=>guard(async()=>{await hdo('readwrite',s=>s.clear());await hist();say('All saved scans were deleted from this browser.')});
  hist();fl();
 });
 return `<h1>Scan to PDF</h1><p class=sub>Photograph a document, crop its corners, pick a filter, then save it as a PDF. Runs in your browser; photos are not uploaded.</p>
 <div class="card pan"><div class=row><button class=btn id=b1>${ic('cam')} Take photo</button><button class="btn o" id=b2>Choose from gallery</button><button class="btn o" id=live>Live camera</button></div>
 <div class=row><label>Scan type<select id=ty><option value=doc>Document</option><option value=id>ID card</option><option value=rc>Receipt</option><option value=wb>Whiteboard</option><option value=bk>Book page</option></select></label><label>Save quality<select id=ql><option value=.7>Small file</option><option value=.85 selected>Standard</option><option value=.93>High</option></select></label><label>Quick scan (auto-crop new photos)<input id=qa type=checkbox></label></div>
 <p class=mu id=th style="margin:0">Pages are cropped and cleaned for reading.</p>
 <input id=cam type=file accept="image/*" capture=environment hidden><input id=gal type=file accept="image/*" multiple hidden></div>
 <div id=qb class=card style="display:none;margin-top:14px;padding:14px 18px;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><span class=mu>Some pages are not saved yet.</span><button class=btn id=qk>Quick scan all</button></div>
 <div id=edw class=g2 style="display:none;margin-top:18px"><div class="card pan"><b>1. Crop</b><p class=mu id=dm style="margin:4px 0 10px">Drag the four blue dots to the corners of the document.</p><canvas id=ec style="width:100%;touch-action:none;background:var(--ib)"></canvas><div class=row><button class="btn o" id=rs>Reset</button><button class="btn o" id=au>Auto-detect</button><button class=btn id=ap>Crop</button></div></div>
 <div class="card pan"><b>2. Result</b><p class=mu style="margin:4px 0 10px">Pick a filter, adjust, rotate if needed, then save.</p><canvas id=rc style="width:100%;background:var(--ib)"></canvas><div id=fl class=row></div>
 <div class=row><label>Brightness<input id=br type=range min=-50 max=50 value=0 style="width:150px"></label><label>Contrast<input id=ct type=range min=-50 max=50 value=0 style="width:150px"></label><button class="btn o" id=ar>Reset</button></div>
 <div class=row><button class="btn o" id=rl>↺ Rotate</button><button class="btn o" id=rr>Rotate ↻</button><button class=btn id=sv>Save page</button></div></div></div>
 <div id=strip style="display:flex;gap:10px;overflow-x:auto;margin-top:18px"></div>
 <div class="card pan" id=exp style="display:none;margin-top:18px"><b>3. Export</b>
 <div class=row><label>File name<input id=nm placeholder="scan-name" style="width:200px"></label><label>Page size<select id=sz><option value=a4>A4 (standard)</option><option value=asli>Match photo</option></select></label><label>Make the text searchable (OCR)<input id=so type=checkbox></label><label>Language of the text<select id=ol><option value=eng>English</option><option value=ind>Indonesian</option><option value="eng+ind">English + Indonesian</option></select></label></div>
 <div class=row><label>ID card mode: put the first 2 pages on one A4 sheet<input id=kt type=checkbox></label><label>Card watermark<input id=wm placeholder="For ... use only" style="width:200px"></label></div>
 <div class=row><button class=btn id=pdf>Download PDF</button>${navigator.canShare?'<button class="btn o" id=sh>Share PDF</button>':''}<button class="btn o" id=jz>Download JPGs</button><button class="btn o" id=ex>Extract text</button><button class="btn o" id=hs>Save on this device</button></div>
 <div id=txw style="display:none;margin-top:12px"><textarea id=tx rows=8 style="width:100%;font:13px/1.5 ui-monospace,monospace;padding:10px"></textarea><div class=row><button class="btn o" id=tc>Copy</button><button class="btn o" id=td>Download .txt</button></div></div></div>
 <div class="card pan" id=hist style="display:none;margin-top:18px"><div class=sh style="margin:0 0 10px"><b>Saved on this device</b><button class="btn o" id=ha>Delete all</button></div><p class=mu style="margin:0 0 8px">These scans are stored only in this browser. Nothing is uploaded.</p><div id=hl></div></div>
 <div id=res style="margin-top:18px"></div>`}
