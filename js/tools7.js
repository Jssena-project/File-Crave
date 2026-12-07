// Stage 7 tools: Edit Image (crop, rotate, flip), QR Code, PDF Info and Metadata, PDF Page Size.
// ---------------------------------------------------------------- Edit Image
function imageEdit(){
 setTimeout(()=>{
  let W=null,sel=null,drag=null;const cv=$('#ic'),MAXS=6000;
  const clampSel=()=>{sel.w=Math.max(8,Math.min(sel.w,W.width));sel.h=Math.max(8,Math.min(sel.h,W.height));sel.x=Math.max(0,Math.min(sel.x,W.width-sel.w));sel.y=Math.max(0,Math.min(sel.y,W.height-sel.h))};
  const info=()=>{$('#si').textContent=W?'Selection: '+Math.round(sel.w)+' × '+Math.round(sel.h)+' px (image '+W.width+' × '+W.height+' px)':''};
  const draw=()=>{if(!W)return;const k=Math.min(1,900/W.width);cv.width=Math.round(W.width*k);cv.height=Math.round(W.height*k);const x=cv.getContext('2d');x.drawImage(W,0,0,cv.width,cv.height);
   const r=[sel.x*k,sel.y*k,sel.w*k,sel.h*k];x.fillStyle='rgba(13,13,13,.5)';x.beginPath();x.rect(0,0,cv.width,cv.height);x.rect(r[0],r[1],r[2],r[3]);x.fill('evenodd');
   x.strokeStyle='#fff';x.lineWidth=2;x.strokeRect(r[0],r[1],r[2],r[3]);x.strokeStyle='#0d0d0d';x.lineWidth=1;x.strokeRect(r[0]-1,r[1]-1,r[2]+2,r[3]+2);
   x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=1;x.beginPath();for(let i=1;i<3;i++){x.moveTo(r[0]+r[2]*i/3,r[1]);x.lineTo(r[0]+r[2]*i/3,r[1]+r[3]);x.moveTo(r[0],r[1]+r[3]*i/3);x.lineTo(r[0]+r[2],r[1]+r[3]*i/3)}x.stroke();
   [[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]]].forEach(c=>{x.fillStyle='#fff';x.fillRect(c[0]-7,c[1]-7,14,14);x.strokeStyle='#0d0d0d';x.lineWidth=1.5;x.strokeRect(c[0]-7,c[1]-7,14,14)});info()};
  const full=()=>{sel={x:0,y:0,w:W.width,h:W.height};applyAR(true)};
  const ar=()=>+$('#ar').value;
  const applyAR=(fit)=>{const r=ar();if(!r)return;if(fit){const w=Math.min(W.width,W.height*r),h=w/r;sel={x:(W.width-w)/2,y:(W.height-h)/2,w,h}}else{sel.h=sel.w/r;if(sel.h>W.height){sel.h=W.height;sel.w=sel.h*r}}clampSel()};
  const pt=e=>{const rc=cv.getBoundingClientRect(),k=cv.width/W.width;return[(e.clientX-rc.left)*cv.width/rc.width/k,(e.clientY-rc.top)*cv.height/rc.height/k]};
  const load=async f=>{let bm;try{bm=await createImageBitmap(f)}catch(e){throw new Error('Could not read image: '+f.name)}const s=Math.min(1,MAXS/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);W=c;W.scaledFrom=s<1?bm.width+' × '+bm.height:null;full();$('#ew').style.display='block';draw()};
  $('#f1').onchange=e=>guard(async()=>{const f=e.target.files[0];if(f){await load(f);say('Drag on the image to choose the area to keep. Drag a corner to resize it.'+(W.scaledFrom?' This photo ('+W.scaledFrom+' px) was reduced to fit your browser memory; the saved file will be at most 6000 px on the longest side.':''))}});
  cv.onpointerdown=e=>{if(!W)return;const p=pt(e),k=cv.width/W.width,hr=16/k,cs=[[sel.x,sel.y],[sel.x+sel.w,sel.y],[sel.x+sel.w,sel.y+sel.h],[sel.x,sel.y+sel.h]];let hit=-1,bd=hr;cs.forEach((c,i)=>{const d=Math.hypot(c[0]-p[0],c[1]-p[1]);if(d<bd){bd=d;hit=i}});
   if(hit>=0)drag={m:'r',a:cs[(hit+2)%4]};else if(p[0]>=sel.x&&p[0]<=sel.x+sel.w&&p[1]>=sel.y&&p[1]<=sel.y+sel.h)drag={m:'m',dx:p[0]-sel.x,dy:p[1]-sel.y};else drag={m:'r',a:p};cv.setPointerCapture(e.pointerId);e.preventDefault()};
  cv.onpointermove=e=>{if(!drag||!W)return;const p=pt(e);
   if(drag.m==='m'){sel.x=p[0]-drag.dx;sel.y=p[1]-drag.dy;clampSel()}
   else{const a=drag.a;let dx=Math.max(0,Math.min(W.width,p[0]))-a[0],dy=Math.max(0,Math.min(W.height,p[1]))-a[1],w=Math.abs(dx),h=Math.abs(dy);const r=ar();if(r){if(w/Math.max(h,1)>r)w=h*r;else h=w/r}
    const sx=dx<0?-1:1,sy=dy<0?-1:1;let x2=a[0]+sx*w,y2=a[1]+sy*h;if(x2<0||x2>W.width){const lim=sx<0?a[0]:W.width-a[0];w=Math.min(w,lim);if(r)h=w/r;x2=a[0]+sx*w}if(y2<0||y2>W.height){const lim=sy<0?a[1]:W.height-a[1];h=Math.min(h,lim);if(r)w=h*r;y2=a[1]+sy*h}
    sel={x:Math.min(a[0],a[0]+sx*w),y:Math.min(a[1],a[1]+sy*h),w:Math.max(2,w),h:Math.max(2,h)}}draw()};
  cv.onpointerup=cv.onpointercancel=()=>{drag=null;if(W){if(sel.w<8||sel.h<8)full();draw()}};
  $('#ar').onchange=()=>{if(!W)return;applyAR(false);draw()};
  const xf=fn=>{if(!W)return;const c=document.createElement('canvas'),sw=fn.swap,ow=W.width,oh=W.height,o=sel;c.width=sw?oh:ow;c.height=sw?ow:oh;const x=c.getContext('2d');fn.f(x,c,W);W=c;sel=fn.m(o,ow,oh);clampSel();draw()};
  $('#rl').onclick=()=>xf({swap:1,m:(s,w,h)=>({x:s.y,y:w-(s.x+s.w),w:s.h,h:s.w}),f:(x,c,s)=>{x.translate(0,c.height);x.rotate(-Math.PI/2);x.drawImage(s,0,0)}});
  $('#rr').onclick=()=>xf({swap:1,m:(s,w,h)=>({x:h-(s.y+s.h),y:s.x,w:s.h,h:s.w}),f:(x,c,s)=>{x.translate(c.width,0);x.rotate(Math.PI/2);x.drawImage(s,0,0)}});
  $('#fh').onclick=()=>xf({m:(s,w,h)=>({x:w-(s.x+s.w),y:s.y,w:s.w,h:s.h}),f:(x,c,s)=>{x.translate(c.width,0);x.scale(-1,1);x.drawImage(s,0,0)}});
  $('#fv').onclick=()=>xf({m:(s,w,h)=>({x:s.x,y:h-(s.y+s.h),w:s.w,h:s.h}),f:(x,c,s)=>{x.translate(0,c.height);x.scale(1,-1);x.drawImage(s,0,0)}});
  $('#rs').onclick=()=>{if(!W)return;full();draw()};
  $('#go').onclick=()=>guard(async()=>{if(!W)throw new Error('Choose an image first.');const f=$('#f1').files[0],t=$('#of').value,c=document.createElement('canvas');c.width=Math.round(sel.w);c.height=Math.round(sel.h);const x=c.getContext('2d');
   if(t==='jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(W,sel.x,sel.y,sel.w,sel.h,0,0,c.width,c.height);
   const b=await new Promise(ok=>c.toBlob(ok,'image/'+t,.92));if(!b||b.type!=='image/'+t)throw new Error('This browser cannot save '+t.toUpperCase()+'. Choose JPG or PNG.');
   saveB(base(f)+'-edited.'+(t==='jpeg'?'jpg':t),b,b.type);say('Done: '+c.width+' × '+c.height+' px ('+kb(b.size)+'). Download started.')});
 });
 return pg('Edit Image','Crop, rotate and flip a photo.',`<div class=row>${imgIn(false)}<label>Crop shape<select id=ar><option value=0>Free</option><option value=1>1:1 square</option><option value=1.3333>4:3</option><option value=0.75>3:4</option><option value=1.7778>16:9</option><option value=1.5>3:2</option><option value=0.6667>2:3</option></select></label><label>Save as<select id=of><option value=jpeg>JPG</option><option value=png>PNG</option><option value=webp>WebP</option></select></label></div>
 <div id=ew style="display:none"><p class=mu id=si style="margin:0 0 8px"></p><canvas id=ic style="width:100%;max-width:900px;touch-action:none;background:var(--ib);display:block"></canvas>
 <div class=row><button class="btn o" id=rl>↺ Rotate</button><button class="btn o" id=rr>Rotate ↻</button><button class="btn o" id=fh>Flip horizontal</button><button class="btn o" id=fv>Flip vertical</button><button class="btn o" id=rs>Reset crop</button><button class=btn id=go>Download</button></div></div>`)}
// ---------------------------------------------------------------- QR Code
function qrCode(){
 setTimeout(async()=>{
  try{await PK.loadScript('js/vendor/qrcode.js');await PK.loadScript('js/vendor/qrcode_UTF8.js')}catch(e){say('Could not load the QR library.',1);return}
  let cur=null;
  const eW=s=>String(s).replace(/([\\;,:"])/g,'\\$1');
  const val=id=>($('#'+id)||{}).value||'';
  const payload=()=>{const t=$('#qt').value;
   if(t==='wifi'){const sec=val('qs'),pw=val('qp');if(!val('qn').trim())return'';return 'WIFI:T:'+(sec==='nopass'?'nopass':sec)+';S:'+eW(val('qn'))+';'+(sec==='nopass'?'':'P:'+eW(pw)+';')+(($('#qh')||{}).checked?'H:true;':'')+';'}
   if(t==='mail'){const a=val('qa').trim();if(!a)return'';const q=[];if(val('qj'))q.push('subject='+encodeURIComponent(val('qj')));if(val('qb'))q.push('body='+encodeURIComponent(val('qb')));return 'mailto:'+a+(q.length?'?'+q.join('&'):'')}
   if(t==='tel'){const n=val('qa').replace(/[^\d+]/g,'');return n?'tel:'+n:''}
   return val('qx')};
  const fields=()=>{const t=$('#qt').value;$('#qf').innerHTML=t==='wifi'?`<label>Network name (SSID)<input id=qn style="width:200px"></label><label>Security<select id=qs><option value=WPA>WPA/WPA2/WPA3</option><option value=WEP>WEP</option><option value=nopass>No password</option></select></label><label>Password<input id=qp style="width:200px"></label><label>Hidden network<input id=qh type=checkbox></label>`:
   t==='mail'?`<label>Email address<input id=qa style="width:220px" placeholder="name@example.com"></label><label>Subject<input id=qj style="width:200px"></label><label>Message<input id=qb style="width:240px"></label>`:
   t==='tel'?`<label>Phone number<input id=qa style="width:220px" placeholder="+62 812 3456 7890"></label>`:`<label>Text or link<textarea id=qx rows=3 style="width:min(520px,90vw);padding:10px" placeholder="https://example.com"></textarea></label>`;
   $('#qf').querySelectorAll('input,select,textarea').forEach(e=>e.oninput=e.onchange=make);make()};
  const make=()=>{const p=payload(),c=$('#qc'),m=$('#qm');cur=null;
   if(!p){c.getContext('2d').clearRect(0,0,c.width,c.height);c.width=c.height=1;m.textContent='Enter the details above to make a QR code.';return}
   let qr;try{qr=qrcode(0,$('#qe').value);qr.addData(p);qr.make()}catch(e){c.width=c.height=1;m.textContent='There is too much data for a QR code. Shorten it or use a lower error correction level.';return}
   const n=qr.getModuleCount(),q=Math.max(0,Math.min(10,+$('#qz').value||0)),size=Math.max(200,Math.min(2000,+$('#qs2').value||600)),u=Math.max(1,Math.floor(size/(n+2*q))),px=u*(n+2*q),dk=$('#qd').value,lt=$('#ql').value;
   c.width=c.height=px;const x=c.getContext('2d');x.fillStyle=lt;x.fillRect(0,0,px,px);x.fillStyle=dk;for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))x.fillRect((k+q)*u,(r+q)*u,u,u);
   cur={qr,n,q,u,px,dk,lt};const lum=h=>{const v=parseInt(h.slice(1),16);return .299*(v>>16)+.587*((v>>8)&255)+.114*(v&255)};
   m.textContent='QR version '+((n-17)/4)+' · '+n+' × '+n+' modules · '+px+' × '+px+' px'+(Math.abs(lum(dk)-lum(lt))<110?'. Low contrast: some scanners may not read it.':'')};
  $('#qt').onchange=fields;['qe','qz','qs2','qd','ql'].forEach(i=>{$('#'+i).oninput=$('#'+i).onchange=make});
  $('#dp').onclick=()=>{if(!cur){say('Make a QR code first.',1);return}$('#qc').toBlob(b=>saveB('qr-code.png',b,'image/png'),'image/png')};
  $('#ds').onclick=()=>{if(!cur){say('Make a QR code first.',1);return}const{qr,n,q,dk,lt}=cur;let d='';for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(qr.isDark(r,k))d+='M'+(k+q)+' '+(r+q)+'h1v1h-1z';const t=n+2*q;
   saveB('qr-code.svg',new Blob(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+t+' '+t+'" shape-rendering="crispEdges"><rect width="'+t+'" height="'+t+'" fill="'+lt+'"/><path d="'+d+'" fill="'+dk+'"/></svg>'],{type:'image/svg+xml'}),'image/svg+xml')};
  fields()});
 return pg('QR Code','Make a QR code for a link, text, Wi-Fi network, email or phone number. The code is drawn on your device.',`<div class=row><label>Type<select id=qt><option value=text>Text or link</option><option value=wifi>Wi-Fi network</option><option value=mail>Email</option><option value=tel>Phone number</option></select></label></div><div class=row id=qf></div>
 <div class=row><label>Error correction<select id=qe><option value=L>Low (7%)</option><option value=M selected>Medium (15%)</option><option value=Q>Quartile (25%)</option><option value=H>High (30%)</option></select></label><label>Size (px)<input id=qs2 type=number value=600 min=200 max=2000 style="width:100px"></label><label>Quiet zone<input id=qz type=number value=4 min=0 max=10 style="width:80px"></label><label>Dark color<input id=qd type=color value="#000000" style="width:60px;padding:2px"></label><label>Light color<input id=ql type=color value="#ffffff" style="width:60px;padding:2px"></label></div>
 <div class="card pan" style="display:inline-block;margin-top:6px"><canvas id=qc width=1 height=1 style="max-width:min(320px,80vw);height:auto;display:block;image-rendering:pixelated"></canvas></div><p class=mu id=qm style="margin:8px 0"></p>
 <div class=row><button class=btn id=dp>Download PNG</button><button class="btn o" id=ds>Download SVG</button></div>`)}
// ---------------------------------------------------------------- PDF Info and Metadata
function pdfInfo(){
 setTimeout(()=>{
  let doc=null,file=null;const F=['ti','au','su','kw','cr','pr'];
  const fmtD=d=>d?d.toLocaleString():'Not set';
  const paper=(w,h)=>{const P={A3:[841.89,1190.55],A4:[595.28,841.89],A5:[419.53,595.28],Letter:[612,792],Legal:[612,1008]};const a=Math.min(w,h),b=Math.max(w,h);for(const k in P)if(Math.abs(a-P[k][0])<3&&Math.abs(b-P[k][1])<3)return ' ('+k+')';return''};
  const fill=()=>{const p=doc.getPage(0),{width:w,height:h}=p.getSize();
   $('#it').innerHTML=[['File',esc(file.name)],['File size',kb(file.size)],['Pages',doc.getPageCount()],['First page size',Math.round(w)+' × '+Math.round(h)+' pt · '+(w/72*25.4).toFixed(0)+' × '+(h/72*25.4).toFixed(0)+' mm'+paper(w,h)],['Created',fmtD(doc.getCreationDate())],['Modified',fmtD(doc.getModificationDate())]].map(r=>`<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('');
   $('#ti').value=doc.getTitle()||'';$('#au').value=doc.getAuthor()||'';$('#su').value=doc.getSubject()||'';$('#kw').value=doc.getKeywords()||'';$('#cr').value=doc.getCreator()||'';$('#pr').value=doc.getProducer()||'';$('#iw').style.display='block'};
  $('#f1').onchange=e=>guard(async()=>{const f=e.target.files[0];if(!f)return;file=f;doc=null;$('#iw').style.display='none';
   try{doc=await PDFLib.PDFDocument.load(await f.arrayBuffer(),{updateMetadata:false})}catch(err){if(/encrypt/i.test(err.message))throw new Error('This PDF is password protected. Unlock it first with the Unlock PDF tool.');throw new Error('This file could not be read as a PDF. Try Repair PDF.')}
   fill();say('Read '+doc.getPageCount()+' pages. Edit the details below, then save.')});
  const out=async()=>{const o=await doc.save();saveB(base(file)+'-info.pdf',o);return o};
  $('#sv').onclick=()=>guard(async()=>{if(!doc)throw new Error('Choose a PDF first.');doc.setTitle($('#ti').value);doc.setAuthor($('#au').value);doc.setSubject($('#su').value);doc.setKeywords($('#kw').value.split(',').map(s=>s.trim()).filter(Boolean));doc.setCreator($('#cr').value);doc.setProducer($('#pr').value);doc.setModificationDate(new Date());const o=await out();say('Done ('+kb(o.length)+'). The new details were saved to a copy of your file.')});
  $('#rm').onclick=()=>guard(async()=>{if(!doc)throw new Error('Choose a PDF first.');const ctx=doc.context,inf=ctx.lookup(ctx.trailerInfo.Info);if(inf&&inf.keys)inf.keys().forEach(k=>inf.delete(k));doc.catalog.delete(PDFLib.PDFName.of('Metadata'));const o=await out();F.forEach(i=>$('#'+i).value='');say('Done ('+kb(o.length)+'). Title, author, subject, keywords, dates and the producer name were removed from the copy. Text and pages are unchanged.')});
 });
 return pg('PDF Info and Metadata','See what is inside a PDF, edit its title, author and keywords, or remove its metadata before sharing.',`<div class=row>${pdfIn('f1')}</div>
 <div id=iw style="display:none"><div class="card pan"><table id=it></table></div><div class=row style="margin-top:18px"><label>Title<input id=ti style="width:260px"></label><label>Author<input id=au style="width:200px"></label><label>Subject<input id=su style="width:260px"></label><label>Keywords (comma separated)<input id=kw style="width:260px"></label><label>Creator<input id=cr style="width:200px"></label><label>Producer<input id=pr style="width:200px"></label></div><div class=row><button class=btn id=sv>Save changes</button><button class="btn o" id=rm>Remove all metadata</button></div></div>`)}
// ---------------------------------------------------------------- PDF Page Size
function pdfSize(){
 setTimeout(()=>{
  const SZ={A3:[841.89,1190.55],A4:[595.28,841.89],A5:[419.53,595.28],Letter:[612,792],Legal:[612,1008]};
  $('#go').onclick=()=>guard(async()=>{const f=one('f1'),src=await PDFLib.PDFDocument.load(await f.arrayBuffer()),pages=src.getPages();
   pages.forEach((p,i)=>{if(p.getRotation().angle%360)throw new Error('Page '+(i+1)+' is rotated. Normalize it first with Rotate PDF.')});
   const[tw0,th0]=SZ[$('#ps').value],mode=$('#po').value,m=Math.max(0,Math.min(60,+$('#pm').value||0))*72/25.4,shrink=$('#pk').checked,o=await PDFLib.PDFDocument.create(),emb=await o.embedPages(pages);
   emb.forEach(e=>{const land=mode==='land'||(mode==='keep'&&e.width>e.height),tw=land?th0:tw0,th=land?tw0:th0,pg2=o.addPage([tw,th]);let s=Math.min((tw-2*m)/e.width,(th-2*m)/e.height);if(shrink)s=Math.min(1,s);
    pg2.drawPage(e,{x:(tw-e.width*s)/2,y:(th-e.height*s)/2,width:e.width*s,height:e.height*s})});
   const b=await o.save();saveB(base(f)+'-'+$('#ps').value+'.pdf',b);say('Done: '+pages.length+' pages resized to '+$('#ps').value+' ('+kb(b.length)+'). Links and form fields are not kept.')});
 });
 return pg('PDF Page Size','Resize every page to a standard paper size. Content is scaled to fit and centered.',`<div class=row>${pdfIn('f1')}<label>Paper<select id=ps><option>A4</option><option>A3</option><option>A5</option><option>Letter</option><option>Legal</option></select></label><label>Orientation<select id=po><option value=keep>Keep each page's orientation</option><option value=port>Portrait</option><option value=land>Landscape</option></select></label><label>Margin (mm)<input id=pm type=number value=0 min=0 max=60 style="width:90px"></label><label>Only shrink, never enlarge<input id=pk type=checkbox></label><button class=btn id=go>Resize</button></div>`)}
