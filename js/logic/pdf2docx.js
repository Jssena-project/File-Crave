// PDF -> Word (.docx).
// Modes:
//   rich   text with fonts, sizes, bold/italic and colors, plus pictures and charts cut out of the page
//   text   same text styling, no pictures
//   image  every page as one picture (looks identical, not editable)
// How "rich" finds graphics: the page is rendered to a canvas, text areas are blanked out, and what is left
// (shapes, charts, photos) is grouped into regions. Thin table lines and text boxes are left as text; big colored
// or dense regions are cut out as PNG pictures and placed in reading order. Text over a picture stays in the picture.
PK.p2d=(()=>{
const SC=2,G=6,te=new TextEncoder();
const clean=n=>{if(!n)return null;let s=n.replace(/^[A-Z]{6}\+/,'').replace(/[-,](Bold|Italic|Oblique|BoldItalic|BoldOblique|Regular|Roman|Medium|Semibold|Light|Black).*$/i,'').replace(/(PSMT|MT|PS)$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').trim();
 if(/times/i.test(s))return'Times New Roman';if(/arial|helvetica/i.test(s))return'Arial';if(/courier/i.test(s))return'Courier New';if(/calibri/i.test(s))return'Calibri';if(/cambria/i.test(s))return'Cambria';return s||'Arial'};
const hex=(r,g,b)=>[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase();
const xesc=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const b64u8=d=>{const s=atob(d.split(',')[1]),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
// ---- color of a text item, measured from the rendered pixels ----
function sample(d,W,x0,y0,x1,y1,pbg){x0=Math.max(0,Math.floor(x0));y0=Math.max(0,Math.floor(y0));x1=Math.min(W-1,Math.ceil(x1));y1=Math.min(Math.floor(d.length/4/W)-1,Math.ceil(y1));if(x1<=x0||y1<=y0)return{c:null,bg:null};
 const h=new Map(),px=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=(y*W+x)*4,k=(d[i]>>4)<<8|(d[i+1]>>4)<<4|(d[i+2]>>4);h.set(k,(h.get(k)||0)+1);px.push(i)}
 let bk=0,bc=0;h.forEach((c,k)=>{if(c>bc){bc=c;bk=k}});const br=((bk>>8)&15)*17,bg=((bk>>4)&15)*17,bb=(bk&15)*17;
 const bgHex=pbg&&(Math.abs(br-pbg[0])+Math.abs(bg-pbg[1])+Math.abs(bb-pbg[2])>45)?hex(br,bg,bb):null;
 let mx=0;const ds=px.map(i=>{const v=Math.abs(d[i]-br)+Math.abs(d[i+1]-bg)+Math.abs(d[i+2]-bb);if(v>mx)mx=v;return v});if(mx<90)return{c:null,bg:bgHex};
 let r=0,g=0,b=0,n=0;px.forEach((i,j)=>{if(ds[j]>=mx*.75){r+=d[i];g+=d[i+1];b+=d[i+2];n++}});r/=n;g/=n;b/=n;
 return{c:(r<70&&g<70&&b<70)?null:hex(r,g,b),bg:bgHex}}
function pageBg(d,W,H){const hist=new Map();for(let y=0;y<H;y+=7)for(let x=0;x<W;x+=7){const i=(y*W+x)*4,k=(d[i]>>3)<<10|(d[i+1]>>3)<<5|(d[i+2]>>3);hist.set(k,(hist.get(k)||0)+1)}
 let bk=0,bc=0;hist.forEach((c,k)=>{if(c>bc){bc=c;bk=k}});return[((bk>>10)&31)*8+4,((bk>>5)&31)*8+4,(bk&31)*8+4]}
// ---- graphic regions ----
function figures(d,W,H,items,pageHasText,bgc3){
 const tm=new Uint8Array(W*H);items.forEach(t=>{for(let y=Math.max(0,t.b[1]-1);y<Math.min(H,t.b[3]+1);y++)tm.fill(1,y*W+Math.max(0,t.b[0]-1),y*W+Math.min(W,t.b[2]+1))});
 const br=bgc3[0],bg=bgc3[1],bb=bgc3[2];
 const gw=Math.ceil(W/G),gh=Math.ceil(H/G),cnt=new Uint16Array(gw*gh);
 for(let y=0;y<H;y++){const row=y*W,cy=((y/G)|0)*gw;for(let x=0;x<W;x++){if(tm[row+x])continue;const i=(row+x)*4;if(Math.abs(d[i]-br)+Math.abs(d[i+1]-bg)+Math.abs(d[i+2]-bb)>60)cnt[cy+((x/G)|0)]++}}
 const on=new Uint8Array(gw*gh);for(let i=0;i<on.length;i++)on[i]=cnt[i]>=3?1:0;
 const R=3,dil=new Uint8Array(gw*gh);for(let y=0;y<gh;y++)for(let x=0;x<gw;x++){if(!on[y*gw+x])continue;for(let dy=-R;dy<=R;dy++){const yy=y+dy;if(yy<0||yy>=gh)continue;for(let dx=-R;dx<=R;dx++){const xx=x+dx;if(xx>=0&&xx<gw)dil[yy*gw+xx]=1}}}
 const seen=new Uint8Array(gw*gh),comps=[];
 for(let s=0;s<dil.length;s++){if(!dil[s]||seen[s])continue;const q=[s];seen[s]=1;let x0=gw,y0=gh,x1=0,y1=0;
  while(q.length){const c=q.pop(),cx=c%gw,cy=(c/gw)|0;if(on[c]){x0=Math.min(x0,cx);x1=Math.max(x1,cx);y0=Math.min(y0,cy);y1=Math.max(y1,cy)}
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=gw||ny>=gh)continue;const n=ny*gw+nx;if(dil[n]&&!seen[n]){seen[n]=1;q.push(n)}}}
  if(x1>=x0)comps.push([x0*G,y0*G,(x1+1)*G,(y1+1)*G])}
 const out=[];
 for(const c of comps){const bw=c[2]-c[0],bh=c[3]-c[1];if(bw/SC<50||bh/SC<18)continue;
  let nb=0,ns=0;const bins=new Map();
  for(let y=c[1];y<Math.min(H,c[3]);y+=1){for(let x=c[0];x<Math.min(W,c[2]);x+=1){if(tm[y*W+x])continue;const i=(y*W+x)*4;if(Math.abs(d[i]-br)+Math.abs(d[i+1]-bg)+Math.abs(d[i+2]-bb)>60){nb++;if(Math.max(d[i],d[i+1],d[i+2])-Math.min(d[i],d[i+1],d[i+2])>50)ns++;const k=(d[i]>>5)<<6|(d[i+1]>>5)<<3|(d[i+2]>>5);bins.set(k,(bins.get(k)||0)+1)}}}
  const ratio=nb/(bw*bh),sat=nb?ns/nb:0,nbins=[...bins.values()].filter(v=>v>=nb*.005).length;
  let ta=0;items.forEach(t=>{const cx=(t.b[0]+t.b[2])/2,cy=(t.b[1]+t.b[3])/2;if(cx>=c[0]&&cx<=c[2]&&cy>=c[1]&&cy<=c[3])ta+=(t.b[2]-t.b[0])*(t.b[3]-t.b[1])});
  const tableLike=ratio<.1&&sat<.05&&nbins<=3,textBox=ta/(bw*bh)>.5&&ratio<.4,bigBg=bw*bh>.85*W*H&&pageHasText;
  out.push({r:c.slice(),fig:!(tableLike||textBox||bigBg)&&bw/SC>=60&&bh/SC>=45})}
 return out}
function mergeFigs(out,items){
 // merge overlapping regions, then absorb nearby text (axis labels, legends, captions)
 const M=8*SC;let ch=true;while(ch){ch=false;for(let i=0;i<out.length&&!ch;i++)for(let j=i+1;j<out.length&&!ch;j++){const a=out[i],b=out[j];if(a[0]<b[2]+M&&b[0]<a[2]+M&&a[1]<b[3]+M&&b[1]<a[3]+M){out[i]=[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];out.splice(j,1);ch=true}}}
 out.forEach(f=>{const e=[f[0]-M,f[1]-M,f[2]+M,f[3]+M];items.forEach(t=>{if(t.b[0]<e[2]&&t.b[2]>e[0]&&t.b[1]<e[3]&&t.b[3]>e[1]){f[0]=Math.min(f[0],t.b[0]);f[1]=Math.min(f[1],t.b[1]);f[2]=Math.max(f[2],t.b[2]);f[3]=Math.max(f[3],t.b[3])}})});
 return out.map(f=>[Math.max(0,f[0]-3),Math.max(0,f[1]-3),f[2]+3,f[3]+3])}
// ---- text lines and paragraphs ----
function lines(items){const L=[];items.slice().sort((a,b)=>b.y-a.y||a.x-b.x).forEach(i=>{const l=L.find(l=>Math.abs(l.y-i.y)<=Math.max(2,i.z*.4));if(l){l.items.push(i);l.z=Math.max(l.z,i.z)}else L.push({y:i.y,z:i.z,items:[i]})});
 L.forEach(l=>{l.items.sort((a,b)=>a.x-b.x);const runs=[],segs=[];let prev=null,seg=null;
  l.items.forEach(i=>{const gap=prev?i.x-(prev.x+prev.w):0,big=prev&&gap>i.z*3;
   if(!prev||big){seg={x:i.x,runs:[]};segs.push(seg)}
   let t=i.s;if(prev&&!big&&gap>i.z*.12&&!/\s$/.test(prev.s)&&!/^\s/.test(t))t=' '+t;
   const r=seg.runs[seg.runs.length-1];if(r&&r.b===i.bd&&r.i===i.it&&r.c===i.c&&r.h===i.h&&Math.abs(r.z-i.z)<.6&&r.f===i.f)r.t+=t;else seg.runs.push({t,b:i.bd,i:i.it,c:i.c,h:i.h,z:i.z,f:i.f});prev=i});
  l.segs=segs;l.x0=l.items[0].x;l.x1=Math.max(...l.items.map(i=>i.x+i.w));l.text=segs.map(s=>s.runs.map(r=>r.t).join('')).join(' ').trim()});
 return L.sort((a,b)=>b.y-a.y)}
// ---- tables: text laid out in rows and aligned columns inside a ruled or shaded region ----
function gridOf(inner,left0){const L=lines(inner);if(L.length<2)return null;
 const segs=l=>{const o=[];let prev=null;l.items.forEach(i=>{const gap=prev?i.x-(prev.x+prev.w):0;if(!prev||gap>i.z*.9)o.push({x:i.x,x1:i.x+i.w,items:[i]});else{const s=o[o.length-1];s.items.push(i);s.x1=i.x+i.w}prev=i});return o};
 const rows=L.map(l=>({l,segs:segs(l)}));const multi=rows.filter(r=>r.segs.length>=2);if(multi.length<2)return null;
 const iv=[];multi.forEach(r=>r.segs.forEach(s=>iv.push([s.x,s.x1])));iv.sort((a,b)=>a[0]-b[0]);
 const cols=[];iv.forEach(v=>{const c=cols[cols.length-1];if(c&&v[0]<=c.x1+3)c.x1=Math.max(c.x1,v[1]);else cols.push({x0:v[0],x1:v[1]})});
 if(cols.length<2)return null;
 const used=cols.map(c=>multi.filter(r=>r.segs.some(s=>s.x<=c.x1+1&&s.x1>=c.x0-1)).length);if(used.filter(n=>n>=2).length<2)return null;
 return{rows,cols}}
function tableBlock(g,r,d,W,pbg,ph,pw){const cols=g.cols,bounds=[Math.min(r[0]/SC,cols[0].x0-3)];for(let i=1;i<cols.length;i++)bounds.push((cols[i-1].x1+cols[i].x0)/2);bounds.push(Math.max(r[2]/SC,cols[cols.length-1].x1+3));
 const rows=g.rows.map(rw=>{const cells=cols.map(()=>({items:[],span:1,skip:false}));
  rw.segs.forEach(s=>{const ov=cols.map(c=>Math.min(s.x1,c.x1)-Math.max(s.x,c.x0)),hit=ov.map((v,k)=>v>2?k:-1).filter(k=>k>=0);
   if(rw.segs.length===1&&hit.length>=2){const a=hit[0],b=hit[hit.length-1];cells[a].items.push(...s.items);cells[a].span=b-a+1;for(let k=a+1;k<=b;k++)cells[k].skip=true;return}
   let bi=0,bo=-1e9;ov.forEach((v,k)=>{if(v>bo){bo=v;bi=k}});cells[bi].items.push(...s.items)});
  const ytop=ph-rw.l.y-rw.l.z*.9,ybot=ph-rw.l.y+rw.l.z*.4;
  return{cells:cells.map((c,k)=>{if(c.skip)return{skip:true,runs:[]};const its=c.items.sort((a,b)=>a.x-b.x),k2=k+c.span-1;let runs=[];its.forEach((i,n)=>{let t=i.s;if(n&&!/\s$/.test(its[n-1].s)&&!/^\s/.test(t))t=' '+t;const q=runs[runs.length-1];if(q&&q.b===i.bd&&q.i===i.it&&q.c===i.c&&Math.abs(q.z-i.z)<.6&&q.f===i.f)q.t+=t;else runs.push({t,b:i.bd,i:i.it,c:i.c,z:i.z,f:i.f})});
   const bx0=bounds[k],bx1=bounds[k2+1];let sx0=bx0,sx1=bx1;if(its.length){sx0=Math.max(bx0,Math.min(...its.map(i=>i.x))-3);sx1=Math.min(bx1,Math.max(...its.map(i=>i.x+i.w))+3)}
   const bg=sample(d,W,sx0*SC+1,ytop*SC,sx1*SC-1,ybot*SC,pbg).bg;
   let al=null;if(its.length){const x0=its[0].x,x1=Math.max(...its.map(i=>i.x+i.w)),gl=x0-bx0,gr=bx1-x1;if(Math.abs(gl-gr)<4&&gl>6)al='center';else if(gr+3<gl&&gl>8)al='right'}
   return{runs,bg,al,span:c.span}}),z:rw.l.z}});
 return{table:{cols:bounds.slice(1).map((b,i)=>b-bounds[i]),rows},top:Math.min(...g.rows.map(x=>ph-x.l.y-x.l.z*.85)),bottom:Math.max(...g.rows.map(x=>ph-x.l.y+x.l.z*.25)),r}}
// ---- docx writer ----
function runXml(r){const sz=Math.max(2,Math.round(r.z*2));const parts=String(r.t).split('\t').map(p=>p?`<w:t xml:space="preserve">${xesc(p)}</w:t>`:'').join('<w:tab/>');
 return `<w:r><w:rPr><w:rFonts w:ascii="${xesc(r.f||'Arial')}" w:hAnsi="${xesc(r.f||'Arial')}" w:cs="${xesc(r.f||'Arial')}"/>${r.b?'<w:b/>':''}${r.i?'<w:i/>':''}${r.c?`<w:color w:val="${r.c}"/>`:''}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${r.h?`<w:shd w:val="clear" w:color="auto" w:fill="${r.h}"/>`:''}</w:rPr>${parts}</w:r>`}
function build(model){
 const media=[],body=[];let did=1;
 model.pages.forEach((pg,pi)=>{pg.blocks.forEach((b,bi)=>{const pb=pi>0&&bi===0?'<w:pageBreakBefore/>':'';
  if(b.table){const T=b.table,tw=T.cols.reduce((a,c)=>a+c,0);
   body.push(`<w:tbl><w:tblPr><w:tblW w:w="${Math.round(tw*20)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(k=>`<w:${k} w:val="single" w:sz="4" w:space="0" w:color="A6A6A6"/>`).join('')}</w:tblBorders><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${T.cols.map(c=>`<w:gridCol w:w="${Math.round(c*20)}"/>`).join('')}</w:tblGrid>${T.rows.map(rw=>`<w:tr>${rw.cells.map((c,k)=>{if(c.skip)return '';const sp=c.span||1,cw=T.cols.slice(k,k+sp).reduce((a,v)=>a+v,0);return `<w:tc><w:tcPr><w:tcW w:w="${Math.round(cw*20)}" w:type="dxa"/>${sp>1?`<w:gridSpan w:val="${sp}"/>`:''}${c.bg?`<w:shd w:val="clear" w:color="auto" w:fill="${c.bg}"/>`:''}</w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20"/>${c.al?`<w:jc w:val="${c.al}"/>`:''}</w:pPr>${c.runs.map(runXml).join('')}</w:p></w:tc>`}).join('')}</w:tr>`).join('')}</w:tbl><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>`);return}
  if(b.img){media.push(b.img);const id=media.length,cx=Math.round(b.w*12700),cy=Math.round(b.h*12700);
   body.push(`<w:p><w:pPr>${pb}<w:spacing w:before="${Math.round((b.before||0)*20)}" w:after="0"/>${b.al?`<w:jc w:val="${b.al}"/>`:''}</w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${did++}" name="Picture ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="image${id}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`)}
  else{const tabs=b.tabs&&b.tabs.length?`<w:tabs>${b.tabs.map(t=>`<w:tab w:val="left" w:pos="${Math.round(t*20)}"/>`).join('')}</w:tabs>`:'';
   body.push(`<w:p><w:pPr>${pb}${tabs}<w:spacing w:before="${Math.round((b.before||0)*20)}" w:after="0"/>${b.ind?`<w:ind w:left="${Math.round(b.ind*20)}"/>`:''}${b.al?`<w:jc w:val="${b.al}"/>`:''}${b.outline!=null?`<w:outlineLvl w:val="${b.outline}"/>`:''}</w:pPr>${b.runs.map(runXml).join('')}</w:p>`)}})});
 const m=model.margins,pw=Math.round(model.pw*20),ph=Math.round(model.ph*20),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
 const doc=H+`<w:document ${NS}><w:body>${body.join('')||'<w:p/>'}<w:sectPr><w:pgSz w:w="${pw}" w:h="${ph}"/><w:pgMar w:top="${Math.round(m.t*20)}" w:right="${Math.round(m.r*20)}" w:bottom="${Math.round(m.b*20)}" w:left="${Math.round(m.l*20)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
 const files={'[Content_Types].xml':te.encode(H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
  '_rels/.rels':te.encode(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
  'word/document.xml':te.encode(doc),
  'word/_rels/document.xml.rels':te.encode(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+media.map((_,i)=>`<Relationship Id="rIdImg${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image${i+1}.png"/>`).join('')+'</Relationships>')};
 media.forEach((u,i)=>{files['word/media/image'+(i+1)+'.png']=u});
 return fflate.zipSync(files,{level:1})}
// ---- main ----
async function convert(doc,mode,progress){
 const pages=[];let pw=595.28,ph=841.89,gl=Infinity,gr=0,gt=Infinity,stats={figs:0,tables:0,pages:doc.numPages,textRuns:0};
 for(let n=1;n<=doc.numPages;n++){progress&&progress(n,doc.numPages);
  const page=await doc.getPage(n),v1=page.getViewport({scale:1}),vp=page.getViewport({scale:SC}),c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);await page.render({canvasContext:ctx,viewport:vp}).promise;
  if(n===1){pw=v1.width;ph=v1.height}
  if(mode==='image'){pages.push({blocks:[{img:b64u8(c.toDataURL('image/png')),w:v1.width,h:v1.height}]});continue}
  const tc=await page.getTextContent(),W=c.width,H=c.height,img=ctx.getImageData(0,0,W,H),d=img.data;
  const fcache={};const finfo=fn=>{if(fcache[fn])return fcache[fn];let o={name:null,b:false,i:false};try{if(page.commonObjs.has(fn)){const f=page.commonObjs.get(fn);o={name:f.name||f.fallbackName||null,b:!!f.bold,i:!!f.italic}}}catch(e){}
   const nm=o.name||'';if(/bold|black|heavy|semibold/i.test(nm))o.b=true;if(/italic|oblique/i.test(nm))o.i=true;o.f=clean(nm);return fcache[fn]=o};
  let items=tc.items.filter(i=>i.str&&i.str.trim()!=='').map(i=>{const z=Math.hypot(i.transform[0],i.transform[1])||i.height||10,fi=finfo(i.fontName);
   const r=vp.convertToViewportRectangle([i.transform[4],i.transform[5]-z*.22,i.transform[4]+i.width,i.transform[5]+z*.85]);
   return{s:i.str,x:i.transform[4],y:i.transform[5],w:i.width,z,bd:fi.b,it:fi.i,f:fi.f,b:[Math.floor(Math.min(r[0],r[2])),Math.floor(Math.min(r[1],r[3])),Math.ceil(Math.max(r[0],r[2])),Math.ceil(Math.max(r[1],r[3]))]}});
  const pbg=pageBg(d,W,H);let figs=[],tblocks=[];
  if(mode==='rich'){
   if(!items.length)figs=[[0,0,W,H]];
   else{const comps=figures(d,W,H,items,true,pbg),fr=[],mid=t=>[(t.b[0]+t.b[2])/2,(t.b[1]+t.b[3])/2];
    comps.forEach(c=>{const inner=items.filter(t=>{const m=mid(t);return m[0]>=c.r[0]&&m[0]<=c.r[2]&&m[1]>=c.r[1]&&m[1]<=c.r[3]});
     if(inner.length>=4){inner.forEach(t=>t.c=sample(d,W,t.b[0],t.b[1],t.b[2],t.b[3],pbg).c);const g=gridOf(inner);if(g){const tb=tableBlock(g,c.r,d,W,pbg,ph,pw);tblocks.push(tb);const set=new Set(inner);items=items.filter(t=>!set.has(t));return}}
     if(c.fig)fr.push(c.r.slice())});
    figs=mergeFigs(fr,items)}}
  const inFig=t=>figs.some(f=>t.b[0]<f[2]&&t.b[2]>f[0]&&t.b[1]<f[3]&&t.b[3]>f[1]);
  items=items.filter(t=>!inFig(t));
  items.forEach(t=>{const sm=sample(d,W,t.b[0],t.b[1],t.b[2],t.b[3],pbg);t.c=sm.c;t.h=sm.bg});
  const L=lines(items);
  // paragraphs
  const zs=L.map(l=>l.z).sort((a,b)=>a-b),med=zs[zs.length>>1]||11,left=L.length?Math.min(...L.map(l=>l.x0)):36,right=L.length?Math.max(...L.map(l=>l.x1)):pw-36;
  const blocks=[];let cur=null,prev=null;
  L.forEach(l=>{l.segs.forEach(sg=>sg.runs.forEach((r,ri)=>{if(ri===0)r.t=r.t.replace(/^[\uE000-\uF8FF\u25AA\u25CF\u2022\u00B7]+\s*/,'\u2022  ')}));l.text=l.text.replace(/^[\uE000-\uF8FF]+/,'\u2022');const top=ph-l.y-l.z*.85;const head=l.z>=med*1.25&&l.text.length<140;
   const wrap=cur&&prev&&!cur.head&&!head&&Math.abs(l.x0-prev.x0)<=l.z*1.5&&(prev.y-l.y)<=Math.max(prev.z,l.z)*1.75&&prev.x1>=right-(right-left)*.12&&prev.segs.length===1&&l.segs.length===1;
   if(wrap){const last=cur.runs[cur.runs.length-1];cur.runs.push({...l.segs[0].runs[0],t:' '+l.segs[0].runs[0].t},...l.segs[0].runs.slice(1));cur.bottom=ph-l.y+l.z*.25}
   else{const mid=(l.x0+l.x1)/2,narrow=(l.x1-l.x0)<(right-left)*.8;let al=null;
    if(l.segs.length===1&&narrow&&Math.abs(mid-pw/2)<pw*.03&&l.x0>left+pw*.06)al='center';else if(l.segs.length===1&&narrow&&Math.abs(l.x1-right)<pw*.02&&l.x0>left+(right-left)*.3)al='right';
    const runs=[];const tabs=[];l.segs.forEach((s,k)=>{if(k){runs.push({t:'\t',z:l.z,f:s.runs[0].f});tabs.push(s.x-left)}s.runs.forEach(r=>runs.push(r))});
    cur={runs,head,al,ind:al?0:Math.max(0,l.x0-left),tabs:tabs.length?tabs:null,top,bottom:ph-l.y+l.z*.25,z:l.z,outline:l.z>=med*1.5&&l.text.length<140?0:head?1:null};
    if(tabs.length)cur.ind=0;blocks.push(cur)}
   prev=l});
  figs.forEach(f=>{const w=(f[2]-f[0])/SC,h=(f[3]-f[1])/SC,cc=document.createElement('canvas');cc.width=f[2]-f[0];cc.height=f[3]-f[1];cc.getContext('2d').drawImage(c,f[0],f[1],cc.width,cc.height,0,0,cc.width,cc.height);
   const mid=(f[0]+f[2])/2/SC;blocks.push({img:b64u8(cc.toDataURL('image/png')),w,h,top:f[1]/SC,bottom:f[3]/SC,al:Math.abs(mid-pw/2)<pw*.06?'center':(mid>pw*.62?'right':null)});stats.figs++});
  tblocks.forEach(t=>blocks.push({table:t.table,top:t.top,bottom:t.bottom,z:11,tbl:1}));stats.tables=(stats.tables||0)+tblocks.length;
  blocks.sort((a,b)=>a.top-b.top);
  let pb=null;blocks.forEach(b=>{const gap=pb==null?Math.max(0,b.top-(pages.length?0:0)):b.top-pb;b.before=Math.max(0,Math.min(400,pb==null?0:gap-(b.z||11)*.3));pb=b.bottom});
  if(blocks.length){gl=Math.min(gl,left);gr=Math.max(gr,pw-right);gt=Math.min(gt,blocks[0].top)}
  stats.textRuns+=L.length;pages.push({blocks,top:blocks.length?blocks[0].top:0})}
 const cl=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
 const margins=mode==='image'?{t:0,r:0,b:0,l:0}:{l:cl(gl,18,110),r:cl(gr,18,110),t:cl(gt,18,100),b:36};
 return{model:{pages,pw,ph,margins},stats}}
async function toDocx(doc,mode,progress){const r=await convert(doc,mode,progress);return{data:build(r.model),stats:r.stats}}
return{toDocx};
})();
