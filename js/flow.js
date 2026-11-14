// Alur terhubung: hasil satu alat langsung dipakai alat lain tanpa unduh dan unggah ulang. Pintu file pintar di beranda.
PK.kind=(type,name)=>/pdf/i.test(type)||/\.pdf$/i.test(name)?'pdf':/^image\//.test(type)||/\.(jpe?g|png|webp)$/i.test(name)?'image':/\.docx$/i.test(name)?'docx':/\.(xlsx|xls|csv)$/i.test(name)?'xls':/\.html?$/i.test(name)?'html':'other';
PK.NEXT={pdf:[['kompres','Kompres'],['ttd','Tanda tangan'],['nomor','Nomor halaman'],['watermark','Watermark'],['kunci','Lindungi'],['ocr','OCR'],['merge','Gabung'],['hapus','Hapus halaman'],['pdf2jpg','PDF ke JPG'],['potong','Potong']],
 image:[['jpg2pdf','Gambar ke PDF'],['imgkompres','Kompres gambar'],['imgukuran','Ubah ukuran'],['imgformat','Ubah format'],['fotopas','Foto pas'],['ocr','OCR']],docx:[['word2pdf','Word ke PDF']],xls:[['xls2pdf','Excel ke PDF']],html:[['html2pdf','HTML ke PDF']],other:[]};
PK.chips=(kind,ex)=>(PK.NEXT[kind]||[]).filter(x=>x[0]!==ex).map(x=>`<button class="btn o" data-go="${x[0]}">${x[1]}</button>`).join('');
PK.nextHtml=()=>{const l=PK.last;if(!l||l.shown||Date.now()-l.ts>5000)return'';l.shown=true;const c=PK.chips(PK.kind(l.type,l.name),PK.curId);
 return c?`<div class="card pan" style="margin-top:12px"><b>Lanjutkan dengan hasil ini</b><p class=mu style="margin:4px 0 8px">Tanpa unduh dan unggah ulang.</p><div class=row style="margin:0">${c}</div></div>`:''};
PK.fill=(inp,blob,name)=>{const f=new File([blob],name,{type:blob.type});try{const dt=new DataTransfer();dt.items.add(f);inp.files=dt.files}catch(e){Object.defineProperty(inp,'files',{value:[f],configurable:true})}inp.dispatchEvent(new Event('change',{bubbles:true}))};
PK.consume=()=>{const inp=document.querySelector('#app input[type=file]'),src=PK.hand||PK.last;if(!inp||!src)return;const acc=(inp.accept||'').toLowerCase(),k=PK.kind(src.blob.type,src.name),
  ok=k==='pdf'?/pdf/.test(acc):k==='image'?/image|png|jpe?g/.test(acc):k==='docx'?/docx/.test(acc):k==='xls'?/xls|csv/.test(acc):k==='html'?/htm/.test(acc):false;
 if(!ok){PK.hand=null;return}const card=document.querySelector('#app .card.pan');
 if(PK.hand){PK.fill(inp,PK.hand.blob,PK.hand.name);if(card)card.insertAdjacentHTML('afterbegin',`<p class=mu style="margin:0 0 8px">${ic('check')} Memakai hasil sebelumnya: <b>${esc(PK.hand.name)}</b> (${kb(PK.hand.blob.size)})</p>`);PK.hand=null}
 else if(card&&!document.querySelector('#app [data-use]'))card.insertAdjacentHTML('afterbegin',`<p class=mu style="margin:0 0 8px">Berkas terakhir: <b>${esc(src.name)}</b> <button class="btn o" style="padding:4px 10px" data-use>Pakai</button></p>`)};
document.addEventListener('click',e=>{const t=e.target,g=t.closest&&t.closest('[data-go]'),u=t.closest&&t.closest('[data-use]');
 if(g&&PK.last){PK.hand={blob:PK.last.blob,name:PK.last.name};location.hash='#/t/'+g.dataset.go}
 else if(u&&PK.last){PK.hand={blob:PK.last.blob,name:PK.last.name};const p=u.closest('p');if(p)p.remove();PK.consume()}});
PK.door=()=>{const dz=$('#dz'),inp=$('#dzf');if(!dz)return;const take=f=>{if(!f)return;PK.last={name:f.name,blob:f,type:f.type||'',ts:0,shown:true};const k=PK.kind(f.type||'',f.name),c=PK.chips(k);
  $('#dzs').innerHTML=c?`<div class="card pan" style="max-width:560px;margin:12px auto 0;text-align:left"><b>${esc(f.name)}</b> <span class=mu>(${kb(f.size)})</span><p class=mu style="margin:4px 0 8px">Mau diapakan?</p><div class=row style="margin:0">${c}</div></div>`:`<p class=mu style="margin-top:12px">Jenis file ini belum didukung.</p>`};
 dz.onclick=()=>inp.click();inp.onchange=()=>take(inp.files[0]);['dragover','drop'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();if(ev==='drop'&&e.dataTransfer)take(e.dataTransfer.files[0])}))};
