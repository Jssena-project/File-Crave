// Excel (.xlsx) -> HTML for the PDF engine. SheetJS supplies values and formatted text (number formats, dates);
// this module reads the file itself for cell colors, bold/italic, alignment, column widths, merged cells,
// and for charts and pictures placed on each sheet. Charts are drawn from the chart XML (see chart.js).
// Charts and pictures are placed below the table of their sheet, in sheet order.
// Plain .xls and .csv files have no styles and fall back to a simple table.
PK.xlsx=(()=>{
const SS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',RNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const td=new TextDecoder();
const L=(el,n)=>el?[...el.children].filter(c=>c.localName===n):[];
const F1=(el,n)=>L(el,n)[0]||null;
const D=(el,n)=>el?[...el.getElementsByTagNameNS('*',n)]:[];
const at=(el,a)=>el?el.getAttribute(a):null;
const num=v=>{const n=parseFloat(v);return Number.isFinite(n)?n:null};
const px=s=>new DOMParser().parseFromString(s,'application/xml');
const txt=u=>td.decode(u);
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const IDX={0:'000000',1:'FFFFFF',2:'FF0000',3:'00FF00',4:'0000FF',5:'FFFF00',6:'FF00FF',7:'00FFFF',8:'000000',9:'FFFFFF',10:'FF0000',11:'00FF00',12:'0000FF',13:'FFFF00',14:'FF00FF',15:'00FFFF',16:'800000',17:'008000',18:'000080',19:'808000',20:'800080',21:'008080',22:'C0C0C0',23:'808080',43:'FFFFCC',44:'CCFFFF',45:'FFCCFF',46:'FFCC99',47:'99CCFF',48:'FF99CC',49:'CC99FF',50:'FFCC66',51:'99FFCC',52:'FFFF99'};
const THM=['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6'];
const DEFTH={lt1:'FFFFFF',dk1:'000000',lt2:'E7E6E6',dk2:'44546A',accent1:'4472C4',accent2:'ED7D31',accent3:'A5A5A5',accent4:'FFC000',accent5:'5B9BD5',accent6:'70AD47'};
function colorOf(el,th){if(!el)return null;const rgb=at(el,'rgb'),t=at(el,'theme'),ix=at(el,'indexed');let h=null;
 if(rgb)h=rgb.slice(-6).toUpperCase();else if(t!==null){const k=THM[+t];h=(th&&th[k])||DEFTH[k]||null}else if(ix!==null)h=IDX[+ix]||null;
 if(h&&at(el,'tint'))h=PK.chart.tint(h,+at(el,'tint'));return h}
function readStyles(files,th){const out={xf:[]};if(!files['xl/styles.xml'])return out;const d=px(txt(files['xl/styles.xml'])),root=d.documentElement;
 const fonts=L(F1(root,'fonts'),'font').map(f=>({b:!!F1(f,'b')&&at(F1(f,'b'),'val')!=='0',i:!!F1(f,'i')&&at(F1(f,'i'),'val')!=='0',sz:num(at(F1(f,'sz'),'val')),color:colorOf(F1(f,'color'),th),u:!!F1(f,'u')}));
 const fills=L(F1(root,'fills'),'fill').map(f=>{const pf=F1(f,'patternFill');if(!pf||at(pf,'patternType')!=='solid')return null;const fg=F1(pf,'fgColor');return colorOf(fg,th)});
 out.xf=L(F1(root,'cellXfs'),'xf').map(x=>{const f=fonts[+at(x,'fontId')]||{},al=F1(x,'alignment');let bg=fills[+at(x,'fillId')]||null;if(bg==='FFFFFF')bg=null;
  return{b:f.b,i:f.i,sz:f.sz,color:f.color&&f.color!=='000000'?f.color:null,bg,al:al?at(al,'horizontal'):null,u:f.u}});
 return out}
const rel=(files,part)=>{const p=part.replace(/([^/]+)$/,'_rels/$1.rels'),f=files[p];if(!f)return{};const o={};D(px(txt(f)),'Relationship').forEach(r=>{o[r.getAttribute('Id')]=r.getAttribute('Target')});return o};
const resolve=(base,t)=>{if(t.startsWith('/'))return t.slice(1);const parts=base.split('/').slice(0,-1);t.split('/').forEach(s=>{if(s==='..')parts.pop();else if(s!=='.')parts.push(s)});return parts.join('/')};
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const colPx=w=>Math.trunc((256*w+Math.trunc(128/7))/256*7);
async function imgData(u8,ext){if(/^(png)$/i.test(ext))return'data:image/png;base64,'+b64(u8);if(/^(jpe?g)$/i.test(ext))return'data:image/jpeg;base64,'+b64(u8);
 try{const bm=await createImageBitmap(new Blob([u8])),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);return c.toDataURL('image/png')}catch(e){return null}}
async function toHtml(buf,XLSX){
 const u8=new Uint8Array(buf),isZip=u8[0]===0x50&&u8[1]===0x4b;
 const wb=XLSX.read(buf,{type:'array'});
 let files=null;if(isZip){try{files=fflate.unzipSync(u8)}catch(e){files=null}}
 const full=files&&files['xl/workbook.xml'];
 let th=null,st={xf:[]},sheets=[];
 if(full){const tk=Object.keys(files).find(f=>/^xl\/theme\/theme\d*\.xml$/.test(f));th=tk?PK.chart.theme(txt(files[tk])):null;st=readStyles(files,th);
  const wbx=px(txt(files['xl/workbook.xml'])),rels=rel(files,'xl/workbook.xml');
  sheets=D(wbx,'sheet').map(s=>({name:at(s,'name'),hidden:at(s,'state')&&at(s,'state')!=='visible',part:resolve('xl/workbook.xml',rels[s.getAttributeNS(RNS,'id')]||'')}))}
 else sheets=wb.SheetNames.map(n=>({name:n,part:null}));
 const out=[];let maxW=0,warn=[];
 for(const sh of sheets){if(sh.hidden)continue;const ws=wb.Sheets[sh.name];if(!ws)continue;
  let sx=null,sstyle={},cols=[],rowsHidden={},defW=null,defH=15,rowH={};
  if(full&&sh.part&&files[sh.part]){sx=px(txt(files[sh.part]));
   D(sx,'c').forEach(c=>{const s=at(c,'s');if(s)sstyle[at(c,'r')]=+s});
   L(F1(sx.documentElement,'cols'),'col').forEach(c=>{for(let i=+at(c,'min');i<=Math.min(+at(c,'max'),200);i++)cols[i-1]={w:num(at(c,'width')),hidden:at(c,'hidden')==='1'||at(c,'hidden')==='true'}});
   const fp=F1(sx.documentElement,'sheetFormatPr');defW=num(at(fp,'defaultColWidth'))||(num(at(fp,'baseColWidth'))?num(at(fp,'baseColWidth'))+.71:8.43);if(fp&&num(at(fp,'defaultRowHeight')))defH=num(at(fp,'defaultRowHeight'));
   D(sx,'row').forEach(r=>{const n=+at(r,'r');if(at(r,'hidden')==='1')rowsHidden[n]=1;if(num(at(r,'ht')))rowH[n]=num(at(r,'ht'))})}
  else defW=8.43;
  // table
  let html='';const merges=ws['!merges']||[];
  if(ws['!ref']){const rg=XLSX.utils.decode_range(ws['!ref']),r1=Math.min(rg.e.r,rg.s.r+2999),mm={},skip={};
   merges.forEach(m=>{mm[m.s.r+','+m.s.c]={cs:m.e.c-m.s.c+1,rs:m.e.r-m.s.r+1};for(let r=m.s.r;r<=m.e.r;r++)for(let c=m.s.c;c<=m.e.c;c++)if(r!==m.s.r||c!==m.s.c)skip[r+','+c]=1});
   const vis=[];for(let c=rg.s.c;c<=rg.e.c;c++)if(!(cols[c]&&cols[c].hidden))vis.push(c);
   const wch=vis.map(c=>(cols[c]&&cols[c].w)||defW||8.43),natural=wch.reduce((a,b)=>a+colPx(b)*.75,0);maxW=Math.max(maxW,natural);
   const avail=(natural>500?770:500),k=natural>avail?Math.max(.5,avail/natural):1;
   let rows='';
   for(let r=rg.s.r;r<=r1;r++){if(rowsHidden[r+1])continue;let tds='',any=false;
    for(const c of vis){if(skip[r+','+c])continue;const a=XLSX.utils.encode_cell({r,c}),cell=ws[a],s=st.xf[sstyle[a]]||{},m=mm[r+','+c]||{cs:1,rs:1};
     const visSpan=m.cs>1?vis.filter(v=>v>=c&&v<c+m.cs).length:1;
     const text=cell?(cell.w!==undefined?cell.w:(cell.v!==undefined?String(cell.v):'')):'';if(text!=='')any=true;
     const attrs=[];if(visSpan>1)attrs.push('colspan="'+visSpan+'"');if(m.rs>1)attrs.push('rowspan="'+m.rs+'"');if(s.bg)attrs.push('bgcolor="'+s.bg+'"');
     const al=s.al&&/^(center|right|left)$/.test(s.al)?s.al:(s.al==='centerContinuous'?'center':(cell&&cell.t==='n'?'right':null));if(al&&al!=='left')attrs.push('align="'+al+'"');
     const z=Math.round(((s.sz||11)*.9*k)*10)/10,sp=['data-z="'+z+'"'];if(s.color)sp.push('data-c="'+s.color+'"');if(s.b)sp.push('data-b="1"');if(s.i)sp.push('data-i="1"');
     tds+='<td'+(attrs.length?' '+attrs.join(' '):'')+'><span '+sp.join(' ')+'>'+esc(text)+'</span></td>'}
    if(tds)rows+='<tr>'+tds+'</tr>'}
   if(rows)html+='<h2>'+esc(sh.name)+'</h2><table data-cw="'+wch.map(w=>(w+1).toFixed(1)).join(',')+'">'+rows+'</table>'}
  // charts and pictures
  if(full&&sx){const sr=rel(files,sh.part),dr=D(sx,'drawing')[0],dpart=dr&&sr[dr.getAttributeNS(RNS,'id')]?resolve(sh.part,sr[dr.getAttributeNS(RNS,'id')]):null;
   if(dpart&&files[dpart]){const dx=px(txt(files[dpart])),drl=rel(files,dpart),anchors=[...dx.documentElement.children].filter(a=>/Anchor$/.test(a.localName));
    const colW=i=>colPx((cols[i]&&cols[i].w)||defW||8.43)*.75,rowHt=i=>(rowH[i+1]||defH);
    const pos=n=>{const f=F1(n,'from');return f?{c:+F1(f,'col').textContent,r:+F1(f,'row').textContent,co:+F1(f,'colOff').textContent/12700,ro:+F1(f,'rowOff').textContent/12700}:null};
    const items=anchors.map(a=>{const f=pos(a),t=a.localName==='twoCellAnchor'?pos(F1(a,'to')):null;let w,h;
     if(t){w=0;for(let c=f.c;c<t.c;c++)w+=colW(c);w+=t.co-f.co;h=0;for(let r=f.r;r<t.r;r++)h+=rowHt(r);h+=t.ro-f.ro}
     else{const ex=F1(a,'ext');w=ex?+at(ex,'cx')/12700:360;h=ex?+at(ex,'cy')/12700:216}
     return{a,r:f?f.r:0,c:f?f.c:0,w:Math.max(80,w),h:Math.max(60,h)}}).sort((p,q)=>p.r-q.r||p.c-q.c);
    for(const it of items){const gf=F1(it.a,'graphicFrame'),pic=F1(it.a,'pic');
     if(gf){const ch=D(gf,'chart')[0],t=ch&&drl[ch.getAttributeNS(RNS,'id')];if(t){try{const part=resolve(dpart,t),m=PK.chart.parse(txt(files[part]),th);html+='<img src="'+PK.chart.render(m,it.w,it.h,2).toDataURL('image/png')+'" data-w="'+it.w.toFixed(1)+'" data-h="'+it.h.toFixed(1)+'">'}catch(e){warn.push('chart')}}}
     else if(pic){const bl=D(pic,'blip')[0],t=bl&&drl[bl.getAttributeNS(RNS,'embed')];if(t){const part=resolve(dpart,t),du=files[part]&&await imgData(files[part],part.split('.').pop());if(du)html+='<img src="'+du+'" data-w="'+it.w.toFixed(1)+'" data-h="'+it.h.toFixed(1)+'">'}}}}}
  if(html)out.push(html)}
 return{html:out.join('<hr class="pagebreak">'),opts:{landscape:maxW>500,m:{t:36,b:36,l:36,r:36}},warnings:warn.length}}
return{toHtml};
})();
