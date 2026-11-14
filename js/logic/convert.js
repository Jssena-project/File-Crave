// Analisis teks PDF (via pdf.js) -> paragraf, Markdown, tabel, dan pembuat .docx minimal.
PK.conv={
 group(its){const L=[];its.sort((a,b)=>b.y-a.y||a.x-b.x);for(const i of its){const l=L.find(l=>Math.abs(l.y-i.y)<=Math.max(2,i.z*.4));if(l){l.items.push(i);l.z=Math.max(l.z,i.z)}else L.push({y:i.y,z:i.z,items:[i]})}
  L.forEach(l=>{l.items.sort((a,b)=>a.x-b.x);l.text=l.items.map(i=>i.s).join(' ').replace(/\s+/g,' ').trim()});return L.sort((a,b)=>b.y-a.y)},
 async pages(doc){const out=[];for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n),v=p.getViewport({scale:1}),tc=await p.getTextContent(),
  its=tc.items.filter(i=>i.str&&i.str.trim()!=='').map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width,z:Math.hypot(i.transform[0],i.transform[1])||i.height}));
  out.push({w:v.width,h:v.height,lines:PK.conv.group(its)})}return out},
 paras(pages){const zs=pages.flatMap(p=>p.lines.map(l=>l.z)).sort((a,b)=>a-b),med=zs[zs.length>>1]||11,out=[];
  pages.forEach(p=>{let cur=null,prev=null,ph=false;p.lines.forEach(l=>{const head=l.z>=med*1.25&&l.text.length<140;
   if(head){cur=null;out.push({text:l.text,head:l.z>=med*1.6?1:2});prev=l;ph=true;return}
   if(cur&&prev&&!ph&&(prev.y-l.y)<=Math.max(prev.z,l.z)*1.7)cur.text+=' '+l.text;else{cur={text:l.text};out.push(cur)}prev=l;ph=false});out.push({page:1})});
  return out.filter((x,i,a)=>!(x.page&&(i===a.length-1)))},
 markdown(pages){return PK.conv.paras(pages).map(p=>p.page?'---':p.head===1?'# '+p.text:p.head===2?'## '+p.text:/^([•\-*·]|\d+[.)])\s/.test(p.text)?'- '+p.text.replace(/^([•\-*·]|\d+[.)])\s+/,''):p.text).join('\n\n')+'\n'},
 table(pages){const rows=[];pages.forEach(p=>p.lines.forEach(l=>{const cells=[];let last=null;l.items.forEach(i=>{if(last&&i.x-(last.x+last.w)<=Math.max(5,i.z*.7))cells[cells.length-1].s+=' '+i.s;else cells.push({s:i.s,x:i.x});last=i});rows.push(cells)}));
  const T=rows.filter(r=>r.length>=2);if(!T.length)return rows.map(r=>[r.map(c=>c.s).join(' ')]);
  const cols=[];[...new Set(T.flat().map(c=>Math.round(c.x)))].sort((a,b)=>a-b).forEach(x=>{if(cols.every(k=>Math.abs(k-x)>8))cols.push(x)});
  return rows.map(r=>{if(r.length<2)return[r.map(c=>c.s).join(' ')];const o=Array(cols.length).fill('');r.forEach(c=>{let bi=0,bd=1e9;cols.forEach((k,i)=>{const d=Math.abs(k-c.x);if(d<bd){bd=d;bi=i}});o[bi]=o[bi]?o[bi]+' '+c.s:c.s});return o})},
 docx(paras){const x=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',te=new TextEncoder(),
  body=paras.filter(p=>!p.page).map(p=>`<w:p><w:r><w:rPr>${p.head?'<w:b/>':''}<w:sz w:val="${p.head===1?36:p.head===2?28:22}"/></w:rPr><w:t xml:space="preserve">${x(p.text)}</w:t></w:r></w:p>`).join('');
  return fflate.zipSync({'[Content_Types].xml':te.encode(H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
   '_rels/.rels':te.encode(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
   'word/document.xml':te.encode(H+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>')})}
};
// PDF -> PowerPoint: tiap halaman jadi satu slide bergambar. G = konstruktor PptxGenJS, imgs: [{data:'data:image/jpeg;base64,...', w, h}] (w,h dalam pt)
PK.pptFrom=(G,imgs,type)=>{const p=new G(),W=imgs[0].w/72,H=imgs[0].h/72;p.defineLayout({name:'PDF',width:W,height:H});p.layout='PDF';imgs.forEach(im=>{const s=p.addSlide(),k=Math.min(W/(im.w/72),H/(im.h/72)),w=im.w/72*k,h=im.h/72*k;s.addImage({data:im.data.replace(/^data:/,''),x:(W-w)/2,y:(H-h)/2,w,h})});return p.write({outputType:type||'blob'})};
