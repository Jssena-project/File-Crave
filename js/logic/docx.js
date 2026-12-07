// Word (.docx) -> HTML for the PDF engine. mammoth builds the structure (headings, lists, tables, images);
// this module adds what mammoth drops: text color, size and font family, highlight, paragraph alignment,
// table cell shading (direct and from table styles), page size and margins, and charts (drawn from the chart XML).
// It works by writing small marker characters into the document text before mammoth runs, then turning them into
// <span data-*> attributes afterwards (see engine_v2.js for the attributes).
PK.docx=(()=>{
const NS='http://schemas.openxmlformats.org/wordprocessingml/2006/main',RNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const td=new TextDecoder(),te=new TextEncoder();
const L=(el,n)=>el?[...el.children].filter(c=>c.localName===n):[];
const F1=(el,n)=>L(el,n)[0]||null;
const D=(el,n)=>el?[...el.getElementsByTagNameNS('*',n)]:[];
const wv=el=>el?el.getAttributeNS(NS,'val'):null;
const wa=(el,a)=>el?el.getAttributeNS(NS,a):null;
const on=el=>{if(!el)return undefined;const v=wv(el);return !(v==='0'||v==='false'||v==='off')};
const HL={yellow:'FFFF00',green:'00FF00',cyan:'00FFFF',magenta:'FF00FF',blue:'0000FF',red:'FF0000',darkBlue:'000080',darkCyan:'008080',darkGreen:'008000',darkMagenta:'800080',darkRed:'800000',darkYellow:'808000',darkGray:'808080',lightGray:'C0C0C0',black:'000000',white:'FFFFFF'};
const SERIF=/times|georgia|cambria|garamond|palatino|book antiqua|century|baskerville|minion|constantia|serif$/i,MONO=/courier|consolas|mono|lucida console|menlo/i;
const fam=n=>!n?null:MONO.test(n)?'m':SERIF.test(n)&&!/sans/i.test(n)?'s':'a';
const px=s=>new DOMParser().parseFromString(s,'application/xml');
const txt=u=>td.decode(u);
function themeInfo(files){const k=Object.keys(files).find(f=>/^word\/theme\/theme\d*\.xml$/.test(f));if(!k)return{colors:null,minor:null,major:null,xml:null};const xml=txt(files[k]),d=px(xml);
 const font=n=>{const e=D(d,n)[0],l=e&&F1(e,'latin');return l?l.getAttribute('typeface'):null};
 return{colors:PK.chart.theme(xml),minor:font('minorFont'),major:font('majorFont')}}
function rpr(el,th){if(!el)return{};const o={},sz=wv(F1(el,'sz')),c=F1(el,'color'),rf=F1(el,'rFonts'),hl=wv(F1(el,'highlight')),sh=F1(el,'shd');
 if(sz)o.sz=+sz/2;
 if(c){const v=wv(c),tc=wa(c,'themeColor');if(tc&&th.colors){const m={text1:'dk1',background1:'lt1',text2:'dk2',background2:'lt2',accent1:'accent1',accent2:'accent2',accent3:'accent3',accent4:'accent4',accent5:'accent5',accent6:'accent6'}[tc];if(m&&th.colors[m])o.color=th.colors[m]}if(!o.color&&v&&v!=='auto')o.color=v.toUpperCase();if(v==='auto'&&!tc)o.color=null}
 if(rf){let n=wa(rf,'ascii')||wa(rf,'hAnsi')||wa(rf,'cs');const t=wa(rf,'asciiTheme')||wa(rf,'hAnsiTheme');if(t)n=/major/i.test(t)?th.major:th.minor;if(n)o.font=fam(n)}
 const b=on(F1(el,'b')),i=on(F1(el,'i'));if(b!==undefined)o.b=b;if(i!==undefined)o.i=i;
 if(hl&&hl!=='none')o.hl=HL[hl]||null;
 if(sh){const f=wa(sh,'fill');if(f&&f!=='auto')o.shd=f.toUpperCase()}
 if(on(F1(el,'vanish')))o.vanish=true;
 return o}
const merge=(...a)=>Object.assign({},...a.map(x=>{const o={};for(const k in x)if(x[k]!==undefined)o[k]=x[k];return o}));
function readStyles(files,th){const S={},defs={rpr:{},defP:null};if(!files['word/styles.xml'])return{S,defs};
 const d=px(txt(files['word/styles.xml'])),dd=F1(d.documentElement,'docDefaults');
 if(dd)defs.rpr=rpr(F1(F1(dd,'rPrDefault'),'rPr'),th);
 L(d.documentElement,'style').forEach(s=>{const id=wa(s,'styleId'),type=wa(s,'type'),e={id,type,based:wv(F1(s,'basedOn')),rpr:rpr(F1(s,'rPr'),th),jc:wv(F1(F1(s,'pPr'),'jc')),cond:{}};
  if(type==='paragraph'&&wa(s,'default')==='1')defs.defP=id;
  if(type==='table')L(s,'tblStylePr').forEach(t=>{const tp=wa(t,'type'),tc=F1(t,'tcPr'),shd=tc&&F1(tc,'shd');e.cond[tp]={rpr:rpr(F1(t,'rPr'),th),bg:shd&&wa(shd,'fill')&&wa(shd,'fill')!=='auto'?wa(shd,'fill').toUpperCase():null}});
  if(type==='table'){const tc=F1(s,'tcPr'),shd=tc&&F1(tc,'shd');e.bg=shd&&wa(shd,'fill')&&wa(shd,'fill')!=='auto'?wa(shd,'fill').toUpperCase():null}
  S[id]=e});
 return{S,defs}}
const chain=(S,id,key,seen=new Set())=>{const s=S[id];if(!s||seen.has(id))return key==='rpr'?{}:undefined;seen.add(id);
 if(key==='rpr')return merge(s.based?chain(S,s.based,key,seen):{},s.rpr);return s.jc||(s.based?chain(S,s.based,key,seen):undefined)};
const jcMap=v=>v==='center'?'center':v==='right'||v==='end'?'right':null;
const ownerP=n=>{while(n&&n.localName!=='p')n=n.parentNode;return n};
const ownerOf=(n,name)=>{while(n&&n.localName!==name)n=n.parentNode;return n};
function relsOf(files,part){const p=part.replace(/([^/]+)$/,'_rels/$1.rels'),f=files[p];if(!f)return{};const d=px(txt(f)),o={};D(d,'Relationship').forEach(r=>{o[r.getAttribute('Id')]=r.getAttribute('Target')});return o}
const resolve=(base,t)=>{const parts=base.split('/').slice(0,-1);t.split('/').forEach(s=>{if(s==='..')parts.pop();else if(s!=='.')parts.push(s)});return parts.join('/')};
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
async function toHtml(buf,mammoth){
 const files=fflate.unzipSync(new Uint8Array(buf));
 if(!files['word/document.xml'])throw new Error('This does not look like a .docx file.');
 const th=themeInfo(files),{S,defs}=readStyles(files,th),doc=px(txt(files['word/document.xml'])),body=D(doc,'body')[0];
 const rels=relsOf(files,'word/document.xml'),charts=[];
 // 1. charts -> placeholders; picture size -> docPr descr
 D(body,'drawing').forEach(dr=>{const ch=D(dr,'chart')[0],ext=D(dr,'extent')[0],w=ext?+ext.getAttribute('cx')/12700:432,h=ext?+ext.getAttribute('cy')/12700:260;
  if(ch){const rid=ch.getAttributeNS(RNS,'id'),t=rels[rid];let url=null,err=null;
   try{if(t){const part=resolve('word/document.xml',t),cx=files[part];if(cx){const m=PK.chart.parse(txt(cx),th.colors);url=PK.chart.render(m,w,h,2).toDataURL('image/png')}}}catch(e){err=e}
   charts.push({url,w,h});const r=dr.parentNode,t2=doc.createElementNS(NS,'w:t');t2.textContent='\uE010'+(charts.length-1)+'\uE011';r.replaceChild(t2,dr)}
  else{const dp=D(dr,'docPr')[0];if(dp&&ext)dp.setAttribute('descr','FCX:'+w.toFixed(1)+','+h.toFixed(1))}});
 // 2. table styles -> per-cell shading and overlay formatting
 const cellInfo=new Map();
 D(body,'tbl').forEach(tbl=>{const pr=F1(tbl,'tblPr'),sid=wv(F1(pr,'tblStyle')),st=S[sid],look=F1(pr,'tblLook');if(!st)return;
  const lv=look?(wa(look,'val')||''):'',bit=n=>parseInt(lv||'0',16)&n,flag=(a,n)=>look&&wa(look,a)!==null&&wa(look,a)!==''?wa(look,a)==='1'||wa(look,a)==='true':!!bit(n);
  const firstRow=flag('firstRow',0x20),noH=flag('noHBand',0x200),rows=L(tbl,'tr');
  let wholeR=chain(S,sid,'rpr'),idx=0;
  rows.forEach((tr,i)=>{let key=null;if(i===0&&firstRow)key='firstRow';else if(!noH){key=((i-(firstRow?1:0))%2===0)?'band1Horz':'band2Horz'}
   const c=key&&st.cond[key];let b=c&&c.bg,ov=c?c.rpr:{};if(!c&&st.bg)b=null;
   L(tr,'tc').forEach(tc=>{cellInfo.set(tc,{bg:b,ov:merge(wholeR,ov)})})})});
 // 3. markers
 const START='\uE000',MID='\uE001',END='\uE002';
 const markRun=(r,props)=>{const ts=L(r,'t');if(!ts.length)return false;
  ts[0].textContent=START+props+MID+ts[0].textContent;const last=ts[ts.length-1];last.textContent=last.textContent+END;return true};
 const bgHex=(tc)=>{const pr=F1(tc,'tcPr'),sh=pr&&F1(pr,'shd'),f=sh&&wa(sh,'fill');return f&&f!=='auto'?f.toUpperCase():null};
 const paras=D(body,'p');
 paras.forEach(p=>{const ppr=F1(p,'pPr'),sid=wv(F1(ppr,'pStyle'))||defs.defP,tc=ownerOf(p,'tc'),ci=tc&&cellInfo.get(tc);
  const jc=jcMap(wv(F1(ppr,'jc'))||chain(S,sid,'jc')),pst=chain(S,sid,'rpr');let alDone=false,cellDone=false;
  const cellBg=tc?(bgHex(tc)||(ci&&ci.bg)||null):null,isFirstP=tc&&F1(tc,'p')===p;
  const runs=D(p,'r').filter(r=>ownerP(r)===p);
  runs.forEach(r=>{const rst=wv(F1(F1(r,'rPr'),'rStyle')),direct=rpr(F1(r,'rPr'),th),
    e=merge(defs.rpr,ci?ci.ov:{},pst,rst?chain(S,rst,'rpr'):{},direct);
   if(e.vanish){L(r,'t').forEach(t=>t.textContent='');return}
   const o=[];o.push('z='+(e.sz||11));if(e.color&&e.color!=='000000')o.push('c='+e.color);if(e.font&&e.font!=='a')o.push('f='+e.font);
   const hl=e.hl||e.shd;if(hl&&hl!=='FFFFFF')o.push('h='+hl);if(e.b)o.push('b=1');if(e.i)o.push('i=1');
   if(!alDone&&jc){o.push('al='+jc)}if(isFirstP&&!cellDone&&cellBg){o.push('cb='+cellBg)}
   if(markRun(r,o.join(';'))){if(jc)alDone=true;if(isFirstP&&cellBg)cellDone=true}});
  if(isFirstP&&cellBg&&!cellDone){const r=doc.createElementNS(NS,'w:r'),t=doc.createElementNS(NS,'w:t');t.textContent=START+'cb='+cellBg+MID+' '+END;r.appendChild(t);p.appendChild(r)}});
 // 4. page setup from the last section
 const sp=D(body,'sectPr').pop(),pgSz=sp&&F1(sp,'pgSz'),pgMar=sp&&F1(sp,'pgMar'),opts={};
 if(pgSz&&wa(pgSz,'w')&&wa(pgSz,'h')){opts.pw=+wa(pgSz,'w')/20;opts.ph=+wa(pgSz,'h')/20}
 if(pgMar)opts.m={t:+wa(pgMar,'top')/20,b:Math.abs(+wa(pgMar,'bottom'))/20,l:+wa(pgMar,'left')/20,r:+wa(pgMar,'right')/20};
 if(opts.m&&Object.values(opts.m).some(v=>!Number.isFinite(v)))delete opts.m;
 files['word/document.xml']=te.encode(new XMLSerializer().serializeToString(doc));
 const zip=fflate.zipSync(files,{level:1});
 // 5. mammoth for the structure
 const res=await mammoth.convertToHtml({arrayBuffer:zip.buffer.slice(zip.byteOffset,zip.byteOffset+zip.byteLength)},{
  ignoreEmptyParagraphs:false,
  styleMap:["p[style-name='Title'] => h1.title:fresh","p[style-name='Subtitle'] => h2.subtitle:fresh","u => u","br[type='page'] => hr.pagebreak"],
  convertImage:mammoth.images.imgElement(async el=>{const u8=new Uint8Array(await el.readAsArrayBuffer()),ct=el.contentType||'';
   if(/^image\/(png|jpeg|jpg)$/i.test(ct))return{src:'data:'+ct+';base64,'+b64(u8)};
   try{const bm=await createImageBitmap(new Blob([u8],{type:ct})),c=document.createElement('canvas');c.width=bm.width;c.height=bm.height;c.getContext('2d').drawImage(bm,0,0);return{src:c.toDataURL('image/png')}}catch(e){return{src:''}}})});
 // 6. markers -> spans, placeholders -> images
 const A={z:'data-z',c:'data-c',f:'data-f',h:'data-h',b:'data-b',i:'data-i',al:'data-al',cb:'data-cb'};
 let html=res.value.replace(/\uE000([^\uE001]*)\uE001/g,(_,p)=>'<span '+p.split(';').map(kv=>{const [k,v]=kv.split('=');return A[k]?A[k]+'="'+v+'"':''}).join(' ')+'>').replace(/\uE002/g,'</span>');
 html=html.replace(/(<span[^>]*>)?\uE010(\d+)\uE011(<\/span>)?/g,(m,sp,i)=>{const c=charts[+i];if(!c||!c.url)return '';const al=sp&&(sp.match(/data-al="(\w+)"/)||[])[1];return '<img src="'+c.url+'" data-w="'+c.w+'" data-h="'+c.h+'"'+(al?' data-al="'+al+'"':'')+'>'});
 html=html.replace(/<img([^>]*?) alt="FCX:([\d.]+),([\d.]+)"/g,'<img$1 data-w="$2" data-h="$3"');
 return{html,opts,warnings:res.messages.length}}
return{toHtml};
})();
