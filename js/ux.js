// Usability layer shared by all tool pages (stage 8):
//  - a 3-step bar (Choose file, Set options, Download) that follows what the person does
//  - drop a file anywhere on a tool page
//  - file summary with a thumbnail and page count under the file picker
//  - plain-language error messages (PK.nice)
//  - a bottom navigation bar on phones
PK.nice=m=>{for(const[r,t]of PK.ux.NICE)if(r.test(m))return t;return null};
PK.ux=(()=>{
 const NICE=[
  [/size is zero bytes|file is empty|zero bytes/i,'This file is empty (0 bytes). Choose a different file.'],
  [/Cannot read propert(y|ies) of (undefined|null)|undefined is not an object|null is not an object/i,'This file is damaged or has an unusual structure and could not be read. If it is a PDF, try Repair PDF first.'],
  [/Failed to load js\/vendor|Failed to load vendor|Failed to load .*\.js/i,'This tool needs a library that is not saved for offline use yet. Connect to the internet once, or use "Save all tools for offline use" at the bottom of the page.'],
  [/No PDF header|Failed to parse PDF|Invalid PDF|InvalidPDF|Missing PDF|not a PDF/i,'This file does not look like a valid PDF. If you are sure it is one, try Repair PDF.'],
  [/input document.*encrypted|is encrypted|PasswordException|No password given|Incorrect password/i,'This PDF is password protected. Unlock it first with the Unlock PDF tool.'],
  [/end of central directory|zip file|Corrupted zip|not a zip|Bad compressed size/i,'This file could not be opened. Check that it is the right type, for example .docx or .xlsx (not the older .doc), and that it is not damaged.'],
  [/allocation failed|out of memory|Invalid array length|Array buffer allocation/i,'This file is too large for your browser to handle. Try a smaller file, or split the PDF first.'],
  [/Failed to fetch|NetworkError|Load failed|network/i,'The network request failed. Check your internet connection and try again.'],
  [/could not be decoded|InvalidStateError|createImageBitmap/i,'This image could not be read. Try another file or a different format.'],
  [/Unsupported file|CFB|File is password-protected/i,'This spreadsheet could not be read. Check that it is a valid .xlsx, .xls or .csv file and that it is not password protected.']];
 const NOPREV=['potong','ttd','susun','edit','sensor','form','banding','scan','pdfinfo'];
 let tok=0,obs=null;
 const accepts=(inp,f)=>{const a=(inp.getAttribute('accept')||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);if(!a.length)return true;return a.some(t=>t.startsWith('.')?f.name.toLowerCase().endsWith(t):t.endsWith('/*')?f.type.startsWith(t.slice(0,-1)):f.type===t)};
 const sz=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
 const filePick=()=>[...document.querySelectorAll('#app .wrap input[type=file]')].filter(i=>!i.hasAttribute('capture'));
 function init(id){
  if(obs){obs.disconnect();obs=null}
  const w=$('#app .wrap');if(!w)return;const inputs=filePick();
  if(id==='scan'||!inputs.length)return;
  const sub=w.querySelector('.sub');
  if(sub){sub.insertAdjacentHTML('afterend','<ol class=steps><li class=on><b>1</b>Choose file</li><li><b>2</b>Set options</li><li><b>3</b>Download</li></ol>')}
  const li=[...w.querySelectorAll('.steps li')],set=n=>li.forEach((x,i)=>{x.className=i<n?'done':i===n?'on':''});let step=0;
  const first=inputs[0],row=first.closest('.row')||first.parentNode,fi=document.createElement('div');fi.className='finfo';row.insertAdjacentElement('afterend',fi);
  inputs.forEach(inp=>inp.addEventListener('change',()=>{const n=inputs.reduce((a,i)=>a+i.files.length,0);if(n&&step<1){step=1;set(1)}else if(!n){step=0;set(0)}summ(inp,fi,id)}));
  const res=$('#res');if(res){obs=new MutationObserver(()=>{const t=(res.textContent||'').trim(),bad=/b3261e/.test(res.innerHTML);
    if(!t)return;if(bad)set(1);else if(/^Done/.test(t))set(3);else if(step>=1)set(2)});obs.observe(res,{childList:true,subtree:true})}}
 async function summ(inp,fi,id){const my=++tok,fs=[...inp.files];fi.innerHTML='';if(!fs.length)return;
  const total=fs.reduce((a,f)=>a+f.size,0),name=fs.length>1?fs.length+' files · '+sz(total):'<b>'+esc(fs[0].name)+'</b> · '+sz(total);fi.innerHTML='<span>'+name+'</span>';
  if(fs.length!==1)return;const f=fs[0];let img=null,extra='';
  try{if(/^image\//.test(f.type)){const bm=await createImageBitmap(f),k=Math.min(1,160/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);img=c.toDataURL('image/jpeg',.7);extra=' · '+bm.width+' × '+bm.height+' px'}
   else if(/\.pdf$/i.test(f.name)&&!NOPREV.includes(id)&&f.size<60e6&&typeof pdfDocOf==='function'){const doc=await pdfDocOf(f);const c=document.createElement('canvas');await renderTo(doc,1,.3,c);img=c.toDataURL('image/jpeg',.7);extra=' · '+doc.numPages+' page'+(doc.numPages>1?'s':'')}}catch(e){}
  if(my!==tok)return;fi.innerHTML=(img?'<img src="'+img+'" alt="">':'')+'<span>'+name+esc(extra)+'</span>'}
 // drop a file anywhere on a tool page
 let depth=0;const dv=document.createElement('div');dv.id='dropv';dv.textContent='Drop your file to use it here';document.body.appendChild(dv);
 const onTool=()=>!!PK.curId&&filePick().length>0;
 const hasFiles=e=>e.dataTransfer&&[...(e.dataTransfer.types||[])].includes('Files');
 addEventListener('dragenter',e=>{if(!onTool()||!hasFiles(e))return;e.preventDefault();depth++;document.body.classList.add('dragging')});
 addEventListener('dragover',e=>{if(onTool()&&hasFiles(e))e.preventDefault()});
 addEventListener('dragleave',e=>{if(!onTool())return;depth=Math.max(0,depth-1);if(!depth)document.body.classList.remove('dragging')});
 addEventListener('drop',e=>{if(!onTool()||!hasFiles(e))return;e.preventDefault();depth=0;document.body.classList.remove('dragging');
  const files=[...e.dataTransfer.files],cands=PK.curId==='scan'?[$('#gal')].filter(Boolean):filePick();let done=false;
  for(const inp of cands){const ok=files.filter(f=>accepts(inp,f));if(!ok.length)continue;const dt=new DataTransfer();(inp.multiple?ok:ok.slice(0,1)).forEach(f=>dt.items.add(f));inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));done=true;break}
  if(!done&&typeof say==='function')say('This tool cannot use that kind of file. Choose a file of the type shown on the page.',1)});
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(b)PK.lastBtn=b},true);
 // bottom navigation for phones
 const NAV=[['home','Tools','#/','layers'],['pdf','PDF','#/tab/pdf','file'],['conv','Convert','#/tab/word','copy'],['img','Images','#/tab/img','img'],['scan','Scan','#/t/scan','cam']];
 const nav=document.createElement('nav');nav.className='bnav';nav.setAttribute('aria-label','Main');nav.innerHTML=NAV.map(n=>'<a href="'+n[2]+'" data-k="'+n[0]+'">'+ic(n[3])+'<span>'+n[1]+'</span></a>').join('');document.body.appendChild(nav);
 const mark=()=>{const[,k,id]=(location.hash||'#/').split('/');let key='home';if(k==='tab'||k==='t'){const tab=k==='tab'?id:(ALL.find(t=>t.id===id)||{}).tab;key=({pdf:'pdf',sec:'pdf',ai:'pdf',word:'conv',excel:'conv',more:'conv',img:'img',scan:'scan'})[tab]||'home';if(k==='tab'&&id==='all')key='home'}
  nav.querySelectorAll('a').forEach(a=>a.classList.toggle('on',a.dataset.k===key))};
 addEventListener('hashchange',mark);mark();
 return{init,NICE,mark};
})();
if(PK.curId)PK.ux.init(PK.curId);

// ---- service worker, update notice and "save for offline use"
const upd=()=>{if($('#updbar'))return;const d=document.createElement('div');d.id='updbar';d.innerHTML='A new version of FileCrave is ready. <button type=button class=ulk>Reload</button>';d.querySelector('button').onclick=()=>location.reload();document.body.appendChild(d)};
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('sw.js').then(reg=>{reg.addEventListener('updatefound',()=>{const w=reg.installing;if(w)w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)upd()})})}).catch(()=>{});
(async()=>{const b=$('#offl'),s=$('#offs');if(!b)return;if(!('caches' in window)||location.protocol==='file:'||!self.OFFLINE_FILES){b.parentNode.style.display='none';return}
 const mb=(self.OFFLINE_FILES.reduce((a,f)=>a+f[1],0)/1e6).toFixed(0)+' MB';
 const missing=async()=>{const c=await caches.open(self.CACHE_V),m=[];for(const f of self.OFFLINE_FILES)if(!(await c.match(f[0])))m.push(f);return m};
 const refresh=async()=>{const m=await missing();b.textContent='Save all tools for offline use ('+mb+')';if(!m.length){b.style.display='none';s.textContent='All tools are saved on this device and work offline.'}else{b.style.display='';s.textContent=m.length<self.OFFLINE_FILES.length?'Some tools are saved already.':''}};
 b.onclick=async()=>{b.disabled=true;const c=await caches.open(self.CACHE_V),m=await missing();let n=0;try{for(const f of m){s.textContent='Saving '+(++n)+' of '+m.length+'…';const r=await fetch(f[0],{cache:'reload'});if(!r.ok)throw new Error(f[0]);await c.put(f[0],r)}}catch(e){s.textContent='Saving stopped. Check your connection and try again.'}b.disabled=false;refresh()};
 refresh()})();
