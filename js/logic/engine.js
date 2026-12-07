// HTML layout engine -> PDF (vector, selectable text), v2.
// Reads a small HTML subset: h1-h6, p, div, ul/ol/li (nested), table (colspan, rowspan, bgcolor, align), br, hr, pre,
// blockquote, a, b/i/u/s, img (data URI png/jpg, optional data-w / data-h in pt).
// Inline formatting comes from <span> data attributes:
//   data-c text color (hex)   data-z size (pt)   data-f font family (a sans, s serif, m mono)
//   data-h highlight (hex)    data-b bold        data-al paragraph align (left, center, right)
//   data-cb table cell background (hex)
// <hr class="pagebreak"> starts a new page. Options: landscape, pw, ph (page size pt), m {t,r,b,l} margins pt, tableSize.
PK.engine={
 esc:s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),
 tableHtml(name,aoa){const e=PK.engine.esc;return `<h2>${e(name)}</h2><table>${aoa.map((r,i)=>`<tr>${r.map(c=>`<${i?'td':'th'}>${e(c)}</${i?'td':'th'}>`).join('')}</tr>`).join('')}</table>`},
 async fromHtml(html,o={}){
  const d=await PDFLib.PDFDocument.create(),S=PDFLib.StandardFonts,rgb=PDFLib.rgb;
  const FM={a:{r:S.Helvetica,b:S.HelveticaBold,i:S.HelveticaOblique,bi:S.HelveticaBoldOblique},s:{r:S.TimesRoman,b:S.TimesRomanBold,i:S.TimesRomanItalic,bi:S.TimesRomanBoldItalic},m:{r:S.Courier,b:S.CourierBold,i:S.CourierOblique,bi:S.CourierBoldOblique}};
  const F={};for(const k in FM){F[k]={};for(const s in FM[k])F[k][s]=await d.embedFont(FM[k][s])}
  const dm=o.margin||48,mm=o.m||{},MT=mm.t??dm,MB=mm.b??dm,ML=mm.l??dm,MR=mm.r??dm;
  const PW=o.pw||(o.landscape?841.89:595.28),PH=o.ph||(o.landscape?595.28:841.89),CW=PW-ML-MR;
  let page=d.addPage([PW,PH]),y=PH-MT,dirty=false;
  const doc=new DOMParser().parseFromString(html,'text/html'),okc=new Map();
  const col=h=>{if(!h)return rgb(0,0,0);const n=parseInt(h,16);return Number.isNaN(n)?rgb(0,0,0):rgb((n>>16&255)/255,(n>>8&255)/255,(n&255)/255)};
  const cl=s=>String(s).replace(/[\u00a0\t]/g,' ').replace(/\u2192/g,'->').replace(/\u2265/g,'>=').replace(/\u2264/g,'<=').replace(/[\u2018\u2019]/g,"'").replace(/[\u2013\u2014]/g,'-').replace(/[\s\S]/gu,c=>{if(okc.has(c))return okc.get(c);let r=c;try{F.a.r.encodeText(c)}catch(e){r=/\s/.test(c)?' ':'?'}okc.set(c,r);return r});
  const newPage=()=>{page=d.addPage([PW,PH]);y=PH-MT;dirty=false};
  const ensure=h=>{if(y-h<MB&&dirty)newPage();dirty=true};
  const font=r=>F[r.f||'a'][(r.b?'b':'')+(r.i?'i':'')||'r'];
  const BLK=/^(p|div|ul|ol|li|table|h[1-6]|pre|blockquote|hr|section|article|main|header|footer|body)$/;
  const runs=(n,st,out)=>{for(const c of n.childNodes){
    if(c.nodeType===3){out.push({...st,t:cl(c.nodeValue.replace(/\s+/g,' '))});continue}
    if(c.nodeType!==1)continue;const t=c.tagName.toLowerCase();
    if(t==='br'){out.push({br:1});continue}
    if(/^(script|style|img|table|ul|ol|head)$/.test(t))continue;
    const s={...st};
    if(/^(b|strong|th|h[1-6])$/.test(t))s.b=1;if(/^(i|em)$/.test(t))s.i=1;if(t==='u')s.u=1;if(/^(s|strike|del)$/.test(t))s.s=1;
    if(/^(code|pre|tt|kbd)$/.test(t))s.f='m';
    if(t==='a'&&c.getAttribute('href')){s.c=st.c||'0563C1';s.u=1}
    const ds=c.dataset||{};
    if(ds.c)s.c=ds.c;if(ds.z)s.z=+ds.z;if(ds.f)s.f=ds.f;if(ds.h)s.h=ds.h;if(ds.b)s.b=1;if(ds.i)s.i=1;
    if(ds.al&&!out.al)out.al=ds.al;
    if(/^(p|div|li|h[1-6]|blockquote)$/.test(t)&&out.length&&!out[out.length-1].br)out.push({br:1});
    runs(c,s,out)}return out};
  const mg=l=>{const o2=[];for(const s of l){const q=o2[o2.length-1];if(q&&q.f===s.f&&q.z===s.z&&q.c===s.c&&q.h===s.h&&q.u===s.u&&q.s===s.s){q.t+=s.t;q.w+=s.w}else o2.push({...s})}return o2};
  const lay=(rs,size,w)=>{const L=[[]];let x=0;const add=(it)=>{L[L.length-1].push(it);x+=it.w};
   for(const r of rs){if(r.br){L.push([]);x=0;continue}const f=font(r),z=r.z||size,mk=(t,wd)=>({t,f,w:wd,z,c:r.c,h:r.h,u:r.u,s:r.s});
    for(const p of r.t.split(/(\s+)/)){if(!p)continue;const wd=f.widthOfTextAtSize(p,z);
     if(/^\s+$/.test(p)){if(x>0)add(mk(' ',f.widthOfTextAtSize(' ',z)));continue}
     if(x+wd>w&&x>0){L.push([]);x=0}
     if(wd>w){let cur='';for(const ch of p){if(cur&&f.widthOfTextAtSize(cur+ch,z)>w-x){add(mk(cur,f.widthOfTextAtSize(cur,z)));L.push([]);x=0;cur=ch}else cur+=ch}if(cur)add(mk(cur,f.widthOfTextAtSize(cur,z)));continue}
     add(mk(p,wd))}}return L};
  const drawSeg=(s,x,by)=>{if(s.h)page.drawRectangle({x,y:by-s.z*.22,width:s.w,height:s.z*1.2,color:col(s.h)});
   if(s.t.trim())page.drawText(s.t,{x,y:by,size:s.z,font:s.f,color:col(s.c)});
   if(s.u)page.drawLine({start:{x,y:by-s.z*.12},end:{x:x+s.w,y:by-s.z*.12},thickness:Math.max(.4,s.z/18),color:col(s.c)});
   if(s.s)page.drawLine({start:{x,y:by+s.z*.3},end:{x:x+s.w,y:by+s.z*.3},thickness:Math.max(.4,s.z/18),color:col(s.c)})};
  const lineW=l=>{let w=0;l.forEach(s=>w+=s.w);if(l.length&&l[l.length-1].t===' ')w-=l[l.length-1].w;return w};
  const para=(rs,size,c={})=>{const ind=c.ind||0,w=CW-ind,ls=lay(rs,size,w),al=rs.al||c.al||'left';
   if(ls.every(l=>!l.length)&&!c.bullet)return;
   ls.forEach((l,k)=>{const sz=l.length?Math.max(...l.map(s=>s.z)):size,lh=sz*1.3;ensure(lh);y-=lh;
    if(k===0&&c.bullet)page.drawText(c.bullet,{x:ML+ind-14,y:y+sz*.28,size:sz,font:F.a.r,color:rgb(0,0,0)});
    const lw=lineW(l);let x=ML+ind+(al==='center'?(w-lw)/2:al==='right'?w-lw:0);mg(l).forEach(s=>{drawSeg(s,x,y+s.z*.28);x+=s.w})});
   y-=c.after??size*.45};
  const img=el=>{const m=(el.getAttribute('src')||'').match(/^data:image\/(png|jpe?g);base64,(.+)$/i);if(!m)return;return(async()=>{try{
    const b=Uint8Array.from(atob(m[2]),ch=>ch.charCodeAt(0)),im=/png/i.test(m[1])?await d.embedPng(b):await d.embedJpg(b);
    let w=+el.getAttribute('data-w')||im.width*.75,h=+el.getAttribute('data-h')||w*im.height/im.width;const s=Math.min(1,CW/w,(PH-MT-MB)/h);w*=s;h*=s;
    ensure(h);y-=h;const al=el.getAttribute('data-al'),x=ML+(al==='center'?(CW-w)/2:al==='right'?CW-w:0);page.drawImage(im,{x,y,width:w,height:h});y-=8}catch(e){}})()};
  const table=(t,c)=>{
   const trs=[...t.querySelectorAll('tr')].filter(tr=>tr.closest('table')===t);if(!trs.length)return;
   const occ=[],cells=[];let nc=0;
   trs.forEach((tr,r)=>{occ[r]=occ[r]||[];let ci=0;[...tr.children].filter(x=>/^t[dh]$/i.test(x.tagName)).forEach(x=>{while(occ[r][ci])ci++;
     const cs=Math.max(1,+x.getAttribute('colspan')||1),rs=Math.max(1,+x.getAttribute('rowspan')||1),th=/^th$/i.test(x.tagName),bgEl=x.querySelector('[data-cb]');
     const cell={r,c:ci,cs,rs,runs:runs(x,{b:th?1:0},[]),bg:x.getAttribute('bgcolor')||(bgEl&&bgEl.dataset.cb)||(th?'EDEDED':null),al:x.getAttribute('align')||(bgEl&&bgEl.dataset.al)||null};
     cell.al=cell.runs.al||cell.al;cells.push(cell);
     for(let i=0;i<rs;i++){occ[r+i]=occ[r+i]||[];for(let j=0;j<cs;j++)occ[r+i][ci+j]=1}ci+=cs;nc=Math.max(nc,ci)})});
   if(!cells.length)return;nc=Math.max(1,nc);
   const sz=o.tableSize||(nc>7?7.5:nc>5?8.5:9.5),pad=3.5,avail=CW-(c.ind||0);
   let cw;const wts=(t.getAttribute('data-cw')||'').split(',').map(Number);
   if(wts.length>=nc&&wts.slice(0,nc).every(x=>x>0))cw=wts.slice(0,nc).map(x=>Math.max(3,x));
   else{cw=Array(nc).fill(4);cells.forEach(x=>{if(x.cs===1){const L=x.runs.reduce((s,q)=>s+(q.t||'').length,0);cw[x.c]=Math.max(cw[x.c],Math.min(40,L))}});cw=cw.map(x=>Math.max(28,x))}
   const sc=avail/cw.reduce((a,b)=>a+b,0);cw=cw.map(x=>x*sc);
   const wOf=x=>{let w=0;for(let j=0;j<x.cs;j++)w+=cw[x.c+j];return w};
   cells.forEach(x=>{x.lines=lay(x.runs,sz,wOf(x)-2*pad);x.need=x.lines.reduce((s,l)=>s+(l.length?Math.max(...l.map(q=>q.z)):sz)*1.3,0)+2*pad});
   const rh=Array(trs.length).fill(sz*1.3+2*pad);
   cells.filter(x=>x.rs===1).forEach(x=>{rh[x.r]=Math.max(rh[x.r],x.need)});
   cells.filter(x=>x.rs>1).forEach(x=>{let s=0;for(let i=0;i<x.rs&&x.r+i<rh.length;i++)s+=rh[x.r+i];if(x.need>s)rh[Math.min(rh.length-1,x.r+x.rs-1)]+=x.need-s});
   const xs=[0];cw.forEach(w=>xs.push(xs[xs.length-1]+w));
   for(let r=0;r<trs.length;r++){ensure(rh[r]);const rowTop=y;
    cells.filter(x=>x.r===r).forEach(x=>{let h=0;for(let i=0;i<x.rs&&r+i<rh.length;i++)h+=rh[r+i];h=Math.min(h,Math.max(rh[r],rowTop-MB));
     const px=ML+(c.ind||0)+xs[x.c],w=wOf(x);
     page.drawRectangle({x:px,y:rowTop-h,width:w,height:h,borderColor:rgb(.62,.62,.62),borderWidth:.5,color:x.bg?col(x.bg):undefined});
     x.lines.forEach((l,k)=>{const lw=lineW(l),lz=l.length?Math.max(...l.map(q=>q.z)):sz;let tx=px+pad+(x.al==='center'?(w-2*pad-lw)/2:x.al==='right'?w-2*pad-lw:0);
      let top=rowTop-pad;for(let q=0;q<k;q++)top-=(x.lines[q].length?Math.max(...x.lines[q].map(s=>s.z)):sz)*1.3;
      mg(l).forEach(s=>{drawSeg(s,tx,top-lz*1.3+s.z*.3);tx+=s.w})})});
    y-=rh[r]}
   y-=8};
  const list=(el,c)=>{let n=0;for(const li of el.children){if(li.tagName.toLowerCase()!=='li')continue;n++;para(runs(li,{},[]),11,{ind:(c.ind||0)+18,bullet:el.tagName.toLowerCase()==='ol'?n+'.':'\u2022',after:3});for(const k of li.children){const t=k.tagName.toLowerCase();if(t==='ul'||t==='ol')list(k,{ind:(c.ind||0)+18})}}y-=4};
  const block=async(n,c)=>{for(const k of n.childNodes){if(k.nodeType===3){if(k.nodeValue.trim())para([{t:cl(k.nodeValue.replace(/\s+/g,' '))}],11,c);continue}if(k.nodeType!==1)continue;const t=k.tagName.toLowerCase();
   if(/^h[1-6]$/.test(t)){const sz=[22,18,15,13,12,11][+t[1]-1];y-=sz*.35;para(runs(k,{b:1},[]),sz,{...c,after:sz*.4})}
   else if(t==='ul'||t==='ol')list(k,c);else if(t==='table')table(k,c);
   else if(t==='hr'){if(/pagebreak/.test(k.className)){if(dirty)newPage()}else{ensure(10);y-=6;page.drawLine({start:{x:ML,y},end:{x:PW-MR,y},thickness:.6,color:rgb(.6,.6,.6)});y-=6}}
   else if(t==='img')await img(k);
   else if(t==='pre'){const tx=k.textContent.replace(/\r/g,'').split('\n'),rs=[];tx.forEach((l,i)=>{if(i)rs.push({br:1});rs.push({t:cl(l),f:'m'})});para(rs,9,{...c,after:6})}
   else if(t==='blockquote')await block(k,{...c,ind:(c.ind||0)+20});
   else if(/^(script|style|head)$/.test(t)){}
   else if(t!=='p'&&BLK.test(t)&&[...k.children].some(x=>BLK.test(x.tagName.toLowerCase())||x.tagName.toLowerCase()==='img'))await block(k,c);
   else{para(runs(k,{},[]),11,c);for(const im of k.querySelectorAll('img'))await img(im)}}};
  await block(doc.body,{});return d.save()}
};
