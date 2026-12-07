// Office chart (DrawingML chart part) -> canvas image. Used by Word/Excel to PDF.
// Reads the cached values stored inside the chart XML, so no spreadsheet engine is needed.
// Supported: column/bar (clustered, stacked, 100%), line, area, pie, doughnut, scatter, combo charts, secondary axis.
// Not supported (drawn as a labelled placeholder): radar, bubble, stock, surface, map and other new chart types.
PK.chart=(()=>{
const L=(el,n)=>el?[...el.children].filter(c=>c.localName===n):[];
const F1=(el,n)=>L(el,n)[0]||null;
const D=(el,n)=>el?[...el.getElementsByTagNameNS('*',n)]:[];
const at=(el,a)=>el?el.getAttribute(a):null;
const num=v=>{const n=parseFloat(v);return Number.isFinite(n)?n:null};
const OFFICE=['4472C4','ED7D31','A5A5A5','FFC000','5B9BD5','70AD47'];
const hex2=n=>Math.max(0,Math.min(255,Math.round(n))).toString(16).padStart(2,'0');
const toRgb=h=>[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];
const fromRgb=a=>hex2(a[0])+hex2(a[1])+hex2(a[2]);
function rgb2hsl([r,g,b]){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0,l=(mx+mn)/2;if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6}return[h,s,l]}
function hsl2rgb([h,s,l]){const f=(p,q,t)=>{if(t<0)t+=1;if(t>1)t-=1;return t<1/6?p+(q-p)*6*t:t<1/2?q:t<2/3?p+(q-p)*(2/3-t)*6:p};if(!s){const v=l*255;return[v,v,v]}const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;return[f(p,q,h+1/3)*255,f(p,q,h)*255,f(p,q,h-1/3)*255]}
// resolve an a:solidFill / color element to a hex string using the theme palette
function color(el,th){if(!el)return null;let c=F1(el,'srgbClr')||F1(el,'schemeClr')||F1(el,'sysClr')||F1(el,'prstClr')||(['srgbClr','schemeClr','sysClr','prstClr'].includes(el.localName)?el:null);
 if(!c){const sf=F1(el,'solidFill');return sf?color(sf,th):null}
 let h;const n=c.localName,v=at(c,'val');
 if(n==='srgbClr')h=v.toUpperCase();
 else if(n==='sysClr')h=(at(c,'lastClr')||'000000').toUpperCase();
 else if(n==='prstClr')h=({black:'000000',white:'FFFFFF',red:'FF0000',green:'008000',blue:'0000FF',yellow:'FFFF00',gray:'808080',grey:'808080'})[v]||'000000';
 else{const m={tx1:'dk1',bg1:'lt1',tx2:'dk2',bg2:'lt2'}[v]||v;h=(th&&th[m])||({dk1:'000000',lt1:'FFFFFF',dk2:'44546A',lt2:'E7E6E6',accent1:OFFICE[0],accent2:OFFICE[1],accent3:OFFICE[2],accent4:OFFICE[3],accent5:OFFICE[4],accent6:OFFICE[5]})[m]||'000000'}
 let hsl=rgb2hsl(toRgb(h));
 for(const k of c.children){const x=num(at(k,'val'))/100000;if(k.localName==='lumMod')hsl[2]*=x;else if(k.localName==='lumOff')hsl[2]+=x;else if(k.localName==='tint')hsl[2]=hsl[2]+(1-hsl[2])*(1-x);else if(k.localName==='shade')hsl[2]*=x}
 hsl[2]=Math.max(0,Math.min(1,hsl[2]));return fromRgb(hsl2rgb(hsl))}
const text=el=>el?D(el,'t').map(t=>t.textContent).join(''):'';
function pts(cache){if(!cache)return[];const n=num(at(F1(cache,'ptCount'),'val'))||0,a=Array(n).fill(null);L(cache,'pt').forEach(p=>{const i=+at(p,'idx'),v=F1(p,'v');if(v)a[i]=v.textContent});return a}
function ref(el){if(!el)return{p:[],fmt:null};const r=F1(el,'numRef')||F1(el,'strRef')||F1(el,'multiLvlStrRef');if(!r){const lit=F1(el,'numLit')||F1(el,'strLit');return{p:pts(lit),fmt:null}}
 if(r.localName==='multiLvlStrRef'){const c=F1(r,'multiLvlStrCache'),lv=L(c,'lvl')[0];return{p:pts(lv),fmt:null}}
 const c=F1(r,'numCache')||F1(r,'strCache');return{p:pts(c),fmt:c?text(F1(c,'formatCode')):null,fmtCode:c&&F1(c,'formatCode')?F1(c,'formatCode').textContent:null}}
function theme(xml){if(!xml)return null;const d=new DOMParser().parseFromString(xml,'application/xml'),t={};for(const k of ['dk1','lt1','dk2','lt2','accent1','accent2','accent3','accent4','accent5','accent6']){const e=D(d,k)[0];if(!e)continue;const c=e.firstElementChild;if(c)t[k]=(c.localName==='sysClr'?at(c,'lastClr'):at(c,'val')||'000000').toUpperCase()}return t}
function parse(xml,th){
 const d=new DOMParser().parseFromString(xml,'application/xml'),cs=D(d,'chartSpace')[0];if(!cs)return null;
 const ch=F1(cs,'chart'),pa=F1(ch,'plotArea'),m={title:null,legend:null,plots:[],axes:{},unsupported:null,th};
 const ttl=F1(ch,'title');if(ttl&&at(F1(ch,'autoTitleDeleted'),'val')!=='1')m.title=text(ttl)||null;
 const lg=F1(ch,'legend');if(lg&&!F1(lg,'delete'))m.legend=at(F1(lg,'legendPos'),'val')||'r';
 for(const ax of [...L(pa,'catAx'),...L(pa,'valAx'),...L(pa,'dateAx'),...L(pa,'serAx')]){const id=at(F1(ax,'axId'),'val'),sc=F1(ax,'scaling');
  m.axes[id]={kind:ax.localName,del:at(F1(ax,'delete'),'val')==='1',min:num(at(F1(sc,'min'),'val')),max:num(at(F1(sc,'max'),'val')),rev:at(F1(sc,'orientation'),'val')==='maxMin',
   grid:!!F1(ax,'majorGridlines'),title:F1(ax,'title')?text(F1(ax,'title')):null,fmt:at(F1(ax,'numFmt'),'formatCode'),pos:at(F1(ax,'axPos'),'val'),major:num(at(F1(ax,'majorUnit'),'val')),
   between:(at(F1(ax,'crossBetween'),'val')||'between')!=='midCat',log:!!F1(sc,'logBase')}}
 for(const pl of pa.children){const n=pl.localName;if(!/Chart$/.test(n))continue;
  const kind=({barChart:'bar',bar3DChart:'bar',lineChart:'line',line3DChart:'line',areaChart:'area',area3DChart:'area',pieChart:'pie',pie3DChart:'pie',doughnutChart:'doughnut',scatterChart:'scatter'})[n];
  if(!kind){m.unsupported=n.replace(/Chart$/,'').replace(/3D$/,'');continue}
  const P={kind,dir:at(F1(pl,'barDir'),'val')||'col',grouping:at(F1(pl,'grouping'),'val')||'standard',gap:num(at(F1(pl,'gapWidth'),'val')),overlap:num(at(F1(pl,'overlap'),'val')),hole:num(at(F1(pl,'holeSize'),'val'))||50,first:num(at(F1(pl,'firstSliceAng'),'val'))||0,
   style:at(F1(pl,'scatterStyle'),'val')||'lineMarker',axIds:L(pl,'axId').map(a=>at(a,'val')),marker:at(F1(pl,'marker'),'val'),ser:[]};
  const pdl=F1(pl,'dLbls');
  L(pl,'ser').forEach((s,i)=>{const nm=F1(s,'tx')?(text(F1(s,'tx'))||(ref(F1(s,'tx')).p[0])||''):'';
   const isS=kind==='scatter',cat=ref(F1(s,isS?'xVal':'cat')),val=ref(F1(s,isS?'yVal':'val'));
   const sp=F1(s,'spPr'),ln=F1(sp,'ln'),lnNo=ln&&!!F1(ln,'noFill'),fillEl=sp&&F1(sp,'solidFill'),lnFill=ln&&F1(ln,'solidFill');
   const dp={};L(s,'dPt').forEach(p=>{const c=color(F1(F1(p,'spPr'),'solidFill'),th);if(c)dp[+at(F1(p,'idx'),'val')]=c});
   const dl=F1(s,'dLbls')||pdl,mk=F1(s,'marker'),sym=mk?at(F1(mk,'symbol'),'val'):null;
   s={name:nm,cat:cat.p,val:val.p.map(num),fmt:val.fmtCode,color:isS?(color(F1(F1(mk,'spPr'),'solidFill'),th)||color(lnFill,th)):(kind==='line')?(color(lnFill,th)||color(fillEl,th)):(color(fillEl,th)||color(lnFill,th)),lnNo,dp,
    dl:dl&&!F1(dl,'delete')?{val:at(F1(dl,'showVal'),'val')==='1',pct:at(F1(dl,'showPercent'),'val')==='1',cat:at(F1(dl,'showCatName'),'val')==='1',fmt:at(F1(dl,'numFmt'),'formatCode')}:null,
   symbol:sym,smooth:at(F1(s,'smooth'),'val')==='1',w:num(at(ln,'w'))};
   if(s.color==='FFFFFF')s.color=null;
   if(isS){s.x=cat.p.map(num)}
   P.ser.push(s)});
  m.plots.push(P)}
 if(!m.title&&m.plots.length&&m.plots.flatMap(p=>p.ser).length===1&&at(F1(ch,'autoTitleDeleted'),'val')!=='1'&&!ttl&&false)m.title=m.plots[0].ser[0].name;
 return m}
// ---------- number formatting ----------
function fmtNum(v,code){if(v==null||Number.isNaN(v))return '';let c=(code||'General').split(';')[0];
 if(/^general$/i.test(c)||!c){const a=Math.abs(v);return a>=1e9?+(v/1e9).toFixed(2)+'B':Number.isInteger(v)?String(v):String(+v.toFixed(a<1?3:2))}
 const pct=/%/.test(c),dec=(c.match(/\.([0#]+)/)||[,''])[1].length,th=/,/.test(c.replace(/"[^"]*"/g,'')),pre=(c.match(/^[^0#]*?"?([^0#"]*)"?[0#]/)||[,''])[1].replace(/[\\_*?]/g,'').trim();
 let x=pct?v*100:v;let s=Math.abs(x).toFixed(dec);if(th)s=s.replace(/\B(?=(\d{3})+(?!\d))/g,',');
 const suf=(c.match(/[0#]%?"?([^0#%"]*)"?$/)||[,''])[1];
 return (x<0?'-':'')+pre+s+(pct?'%':'')+(!pct&&suf&&/[A-Za-z]/.test(suf)?suf:'')}
function niceScale(mn,mx,count,fixedMin,fixedMax,major){
 if(mn===mx){mx=mn+1}
 const span=mx-mn,raw=span/Math.max(1,count),mag=Math.pow(10,Math.floor(Math.log10(raw))),r=raw/mag,step=major||(r<=1?1:r<=2?2:r<=2.5?2.5:r<=5?5:10)*mag;
 const lo=fixedMin!=null?fixedMin:Math.floor(mn/step+1e-9)*step,hi=fixedMax!=null?fixedMax:Math.ceil(mx/step-1e-9)*step;
 return{min:lo,max:hi===lo?lo+step:hi,step}}
// ---------- drawing ----------
function render(m,W,H,scale=2){
 const c=document.createElement('canvas');c.width=Math.round(W*scale);c.height=Math.round(H*scale);const x=c.getContext('2d');x.scale(scale,scale);
 x.fillStyle='#fff';x.fillRect(0,0,W,H);x.strokeStyle='#d9d9d9';x.lineWidth=1;x.strokeRect(.5,.5,W-1,H-1);
 const fs=Math.max(8,Math.min(12,W/44)),FONT='Arial, Helvetica, sans-serif',txt='#595959',th=m.th||null;
 const set=(sz,b)=>{x.font=(b?'bold ':'')+sz+'px '+FONT};
 const pal=i=>{const base=(th?['accent1','accent2','accent3','accent4','accent5','accent6'].map(k=>th[k]||OFFICE[0]):OFFICE),b=base[i%6],k=Math.floor(i/6);if(!k)return b;const h=rgb2hsl(toRgb(b));h[2]=k%2?Math.max(.15,h[2]*(1-.25*Math.ceil(k/2))):Math.min(.85,h[2]+(1-h[2])*.25*Math.ceil(k/2));return fromRgb(hsl2rgb(h))};
 if(!m||!m.plots.length){set(fs*1.2);x.fillStyle='#7f7f7f';x.textAlign='center';x.fillText(m&&m.unsupported?'Chart type not supported yet ('+m.unsupported+')':'Chart could not be read',W/2,H/2);return c}
 let top=8,left=8,right=W-8,bottom=H-8;
 if(m.title){set(fs*1.5,0);x.fillStyle='#404040';x.textAlign='center';x.textBaseline='top';x.fillText(m.title,W/2,top,W-20);top+=fs*1.5+8}
 const pie=m.plots.some(p=>p.kind==='pie'||p.kind==='doughnut');
 const all=m.plots.flatMap(p=>p.ser.map(s=>({p,s})));
 // legend entries
 let entries=[];
 if(pie){const P=m.plots.find(p=>p.kind==='pie'||p.kind==='doughnut'),s=P.ser[0];entries=(s.cat.length?s.cat:s.val.map((_,i)=>String(i+1))).map((n,i)=>({n:n||'',c:s.dp[i]||pal(i)}))}
 else entries=all.map(({p,s},i)=>({n:s.name||'Series '+(i+1),c:s.color||pal(i),line:p.kind==='line'||p.kind==='scatter'}));
 if(m.legend&&entries.length&&(pie||entries.length>0)){
  set(fs,0);const pos=m.legend,sw=fs*1.1,gap=fs*.8;
  if(pos==='r'||pos==='l'){const w=Math.min(W*.3,Math.max(...entries.map(e=>x.measureText(e.n).width))+sw+gap*1.5),h=entries.length*fs*1.6,y0=(top+bottom)/2-h/2,x0=pos==='r'?right-w:left;
   entries.forEach((e,i)=>{const yy=y0+i*fs*1.6;x.fillStyle='#'+e.c;if(e.line){x.fillRect(x0,yy+fs*.45,sw,2)}else x.fillRect(x0,yy+fs*.15,sw*.8,sw*.8);x.fillStyle=txt;x.textAlign='left';x.textBaseline='top';x.fillText(e.n,x0+sw+4,yy,w-sw-6)});
   if(pos==='r')right-=w+8;else left+=w+8}
  else{let tw=0;entries.forEach(e=>tw+=x.measureText(e.n).width+sw+gap+4);const rows=tw>right-left?Math.ceil(tw/(right-left)):1,ry=pos==='t'?top:bottom-rows*fs*1.5;
   let xx=Math.max(left,(left+right)/2-Math.min(tw,right-left)/2),yy=ry;
   entries.forEach(e=>{const w=x.measureText(e.n).width+sw+gap+4;if(xx+w>right&&xx>left){xx=left;yy+=fs*1.5}x.fillStyle='#'+e.c;if(e.line)x.fillRect(xx,yy+fs*.45,sw,2);else x.fillRect(xx,yy+fs*.15,sw*.8,sw*.8);x.fillStyle=txt;x.textAlign='left';x.textBaseline='top';x.fillText(e.n,xx+sw+4,yy);xx+=w});
   if(pos==='t')top+=rows*fs*1.5+4;else bottom-=rows*fs*1.5+4}}
 // ---- pie / doughnut ----
 if(pie){const P=m.plots.find(p=>p.kind==='pie'||p.kind==='doughnut'),s=P.ser[0],vals=s.val.map(v=>Math.max(0,v||0)),tot=vals.reduce((a,b)=>a+b,0)||1;
  const cx=(left+right)/2,cy=(top+bottom)/2,R=Math.max(10,Math.min(right-left,bottom-top)/2-fs*2.4);let a=-Math.PI/2+P.first*Math.PI/180;
  vals.forEach((v,i)=>{const da=v/tot*Math.PI*2;x.beginPath();x.moveTo(cx,cy);x.arc(cx,cy,R,a,a+da);x.closePath();x.fillStyle='#'+(s.dp[i]||pal(i));x.fill();x.strokeStyle='#fff';x.lineWidth=1.5;x.stroke();
   if(s.dl&&v>0){const parts=[];if(s.dl.cat)parts.push(s.cat[i]||'');if(s.dl.val)parts.push(fmtNum(v,s.dl.fmt||s.fmt));if(s.dl.pct)parts.push(Math.round(v/tot*100)+'%');
    if(parts.length){const mid=a+da/2;set(fs,0);const tw=x.measureText(parts.join(' ')).width,inside=da>.35&&tw<2*R*.66*Math.sin(da/2)*.95,rr=inside?R*(P.kind==='doughnut'?(1+P.hole/100)/2:.68):R+fs*.6;x.textAlign=inside?'center':(Math.cos(mid)>=0?'left':'right');x.textBaseline='middle';
     const lum=(()=>{const q=toRgb(s.dp[i]||pal(i));return .299*q[0]+.587*q[1]+.114*q[2]})();x.fillStyle=inside?(lum<150?'#fff':'#262626'):txt;x.fillText(parts.join(' '),cx+Math.cos(mid)*rr,cy+Math.sin(mid)*rr)}}
   a+=da});
  if(P.kind==='doughnut'){x.beginPath();x.arc(cx,cy,R*P.hole/100,0,Math.PI*2);x.fillStyle='#fff';x.fill()}
  return c}
 // ---- cartesian ----
 const axOf=P=>m.axes[P.axIds[1]]||{},cxOf=P=>m.axes[P.axIds[0]]||{};
 const sc=m.plots.find(p=>p.kind==='scatter');
 const ids=[...new Set(m.plots.map(p=>p.axIds[1]))];
 const ncat=sc?0:Math.max(1,...all.map(({s})=>Math.max(s.cat.length,s.val.length)));
 const cats=sc?[]:(all.map(({s})=>s.cat).find(a=>a.length)||Array.from({length:ncat},(_,i)=>String(i+1)));
 const horiz=m.plots.some(p=>p.kind==='bar'&&p.dir==='bar');
 // value scale per value axis
 const scales={};
 ids.forEach(id=>{let mn=Infinity,mx=-Infinity;const ps=m.plots.filter(p=>p.axIds[1]===id);
  ps.forEach(P=>{const stack=/stacked/i.test(P.grouping)&&(P.kind==='bar'||P.kind==='area'),pctS=/percent/i.test(P.grouping);
   if(pctS){mn=0;mx=Math.max(mx,1);return}
   if(stack){for(let i=0;i<ncat;i++){let pos=0,neg=0;P.ser.forEach(s=>{const v=s.val[i]||0;v>=0?pos+=v:neg+=v});mx=Math.max(mx,pos);mn=Math.min(mn,neg,0)}}
   else P.ser.forEach(s=>{(P.kind==='scatter'?s.val:s.val).forEach(v=>{if(v!=null){mn=Math.min(mn,v);mx=Math.max(mx,v)}})});
   if(P.kind==='bar'||P.kind==='area'){mn=Math.min(mn,0);mx=Math.max(mx,0)}});
  if(!Number.isFinite(mn)){mn=0;mx=1}
  const ax=m.axes[id]||{};if(ps.every(p=>p.kind==='line')&&mn>0&&(mx-mn)/mx<.5&&ax.min==null)mn=mn-(mx-mn)*.6;else if(mn>0&&ax.min==null)mn=0;
  scales[id]=niceScale(mn,mx,Math.max(3,Math.min(8,Math.round((bottom-top)/(fs*3.2)))),ax.min,ax.max,ax.major)});
 // x numeric scale for scatter
 let xs=null;if(sc){let mn=Infinity,mx=-Infinity;sc.ser.forEach(s=>s.x.forEach(v=>{if(v!=null){mn=Math.min(mn,v);mx=Math.max(mx,v)}}));if(!Number.isFinite(mn)){mn=0;mx=1}const ax=m.axes[sc.axIds[0]]||{};xs=niceScale(mn,mx,6,ax.min,ax.max,ax.major)}
 const first=m.plots[0],a1=axOf(first),a2=ids.length>1?m.axes[ids[1]]:null;
 const sFmt=id=>{const ax=m.axes[id]||{},P=m.plots.find(p=>p.axIds[1]===id),pctS=/percent/i.test(P.grouping);return pctS?'0%':(ax.fmt&&!/^general$/i.test(ax.fmt)?ax.fmt:(P.ser[0]&&P.ser[0].fmt&&!/^general$/i.test(P.ser[0].fmt)?P.ser[0].fmt:'General'))};
 // axis titles and label space
 set(fs,0);const vTitle=(horiz?cxOf(first):a1).title,hTitle=(horiz?a1:cxOf(first)).title;
 if(hTitle){bottom-=fs+8}if(vTitle){left+=fs+8}
 const vlab=id=>{const s=scales[id],a=[];for(let v=s.min;v<=s.max+s.step*1e-6;v+=s.step)a.push(+v.toFixed(10));return a};
 const labW=Math.max(...vlab(ids[0]).map(v=>x.measureText(fmtNum(v,sFmt(ids[0]))).width),10);
 const catW0=Math.max(...cats.map(t=>x.measureText(String(t||'')).width),10);
 let PL=left+(horiz?catW0+8:labW+8),PR=right-(a2&&!horiz?Math.max(...vlab(ids[1]).map(v=>x.measureText(fmtNum(v,sFmt(ids[1]))).width))+8:6),PT=top+fs,PB=bottom-(horiz?fs+8:fs+8);
 const rot=!horiz&&!sc&&catW0*ncat>(PR-PL)*.95;if(rot)PB-=Math.min(catW0,70)*.72;
 if(PR<=PL+20||PB<=PT+20){PL=left+30;PR=right-10;PT=top+10;PB=bottom-30}
 const PWd=PR-PL,PHt=PB-PT;
 // value -> pixel helpers (vertical charts)
 const vy=(id,v)=>{const s=scales[id];return PB-(v-s.min)/(s.max-s.min)*PHt},hx=(id,v)=>{const s=scales[id];return PL+(v-s.min)/(s.max-s.min)*PWd};
 const catPos=(i,between)=>{if(horiz){const h=PHt/ncat;const ri=a1.rev||cxOf(first).rev?i:ncat-1-i;return PT+(ri+.5)*h}return between===false&&ncat>1?PL+i*PWd/(ncat-1):PL+(i+.5)*PWd/ncat};
 // gridlines + value axis labels
 set(fs,0);x.fillStyle=txt;x.strokeStyle='#d9d9d9';x.lineWidth=1;
 const mainId=ids[0],ms=scales[mainId];
 vlab(mainId).forEach(v=>{if(horiz){const px=hx(mainId,v);if((m.axes[mainId]||{}).grid!==false){x.beginPath();x.moveTo(px,PT);x.lineTo(px,PB);x.stroke()}x.textAlign='center';x.textBaseline='top';x.fillText(fmtNum(v,sFmt(mainId)),px,PB+4)}
  else{const py=vy(mainId,v);if((m.axes[mainId]||{}).grid||v===ms.min){x.beginPath();x.moveTo(PL,py);x.lineTo(PR,py);x.stroke()}x.textAlign='right';x.textBaseline='middle';x.fillText(fmtNum(v,sFmt(mainId)),PL-5,py)}});
 if(a2&&!horiz)vlab(ids[1]).forEach(v=>{x.textAlign='left';x.textBaseline='middle';x.fillText(fmtNum(v,sFmt(ids[1])),PR+5,vy(ids[1],v))});
 // category / x axis labels
 if(!sc){set(fs,0);x.fillStyle=txt;const step=rot?1:Math.max(1,Math.ceil(catW0*1.1/((horiz?PHt:PWd)/ncat)));
  for(let i=0;i<ncat;i+=horiz?1:step){const t=String(cats[i]??'');const p=catPos(i,first.kind!=='bar'?(m.axes[first.axIds[1]]||{}).between:true);
   if(horiz){x.textAlign='right';x.textBaseline='middle';x.fillText(t,PL-6,p,catW0)}
   else if(rot){x.save();x.translate(p,PB+6);x.rotate(-Math.PI/4);x.textAlign='right';x.textBaseline='middle';x.fillText(t,0,0,70);x.restore()}
   else{x.textAlign='center';x.textBaseline='top';x.fillText(t,p,PB+5,Math.max(20,PWd/ncat*step))}}}
 else{xs&&(()=>{for(let v=xs.min;v<=xs.max+xs.step*1e-6;v+=xs.step){const px=PL+(v-xs.min)/(xs.max-xs.min)*PWd;x.textAlign='center';x.textBaseline='top';x.fillText(fmtNum(+v.toFixed(10),(m.axes[sc.axIds[0]]||{}).fmt),px,PB+5)}})()}
 // axis lines
 x.strokeStyle='#bfbfbf';x.beginPath();if(horiz){x.moveTo(PL,PT);x.lineTo(PL,PB)}else{x.moveTo(PL,PB);x.lineTo(PR,PB)}x.stroke();
 // axis titles
 set(fs,1);x.fillStyle=txt;
 if(hTitle){x.textAlign='center';x.textBaseline='top';x.fillText(hTitle,(PL+PR)/2,H-8-fs-(m.legend==='b'?fs*1.6:0)-0)}
 if(vTitle){x.save();x.translate(left-fs-2,(PT+PB)/2);x.rotate(-Math.PI/2);x.textAlign='center';x.textBaseline='top';x.fillText(vTitle,0,0);x.restore()}
 // series
 let si=0;const barPlots=m.plots.filter(p=>p.kind==='bar'),colorOf=(s,i)=>'#'+(s.color||pal(i));
 const sIndex=new Map();all.forEach(({s},i)=>sIndex.set(s,i));
 const label=(s,v,px,py,al,id,P,i)=>{if(!s.dl||(!s.dl.val&&!s.dl.pct&&!s.dl.cat))return;const parts=[];if(s.dl.cat)parts.push(cats[i]||'');if(s.dl.val)parts.push(fmtNum(v,s.dl.fmt||(P&&/percent/i.test(P.grouping)?'0%':s.fmt)));if(!parts.length)return;set(fs*.95,0);x.fillStyle='#404040';x.textAlign=al||'center';x.textBaseline='bottom';x.fillText(parts.join(' '),px,py)};
 // bars
 const nBarSer=barPlots.filter(p=>!/stacked|percent/i.test(p.grouping)).reduce((a,p)=>a+p.ser.length,0)+barPlots.filter(p=>/stacked|percent/i.test(p.grouping)).length;
 let bslot=0;
 m.plots.forEach(P=>{
  if(P.kind!=='bar')return;const id=P.axIds[1],stack=/stacked|percent/i.test(P.grouping),pctS=/percent/i.test(P.grouping),gap=(P.gap??150)/100,ov=(P.overlap??(stack?100:0))/100,groups=stack?1:P.ser.length,band=(horiz?PHt:PWd)/ncat;
  const bw=band/(groups-(groups-1)*ov+gap);
  for(let i=0;i<ncat;i++){let pos=0,neg=0;const tot=pctS?P.ser.reduce((a,s)=>a+Math.abs(s.val[i]||0),0)||1:1;
   P.ser.forEach((s,k)=>{let v=s.val[i];if(v==null)return;const color=(s.dp&&s.dp[i])?'#'+s.dp[i]:colorOf(s,sIndex.get(s));if(pctS)v=v/tot;const cpos=catPos(i);let g=stack?0:k;const off=(g*(1-ov)-(groups-(groups-1)*ov)/2+ .0)*bw+0;
    x.fillStyle=color;
    if(horiz){const x0=stack?(v>=0?hx(id,pos):hx(id,neg)):hx(id,Math.max(0,ms.min)),x1=stack?(v>=0?hx(id,pos+v):hx(id,neg+v)):hx(id,v),yy=cpos+off*1;x.fillRect(Math.min(x0,x1),yy,Math.abs(x1-x0),bw);label(s,pctS?v:v,Math.max(x0,x1)+2,yy+bw/2+fs*.35,'left',id,P,i)}
    else{const y0=stack?(v>=0?vy(id,pos):vy(id,neg)):vy(id,Math.max(0,scales[id].min)),y1=stack?(v>=0?vy(id,pos+v):vy(id,neg+v)):vy(id,v),xx=cpos+off*1;x.fillRect(xx,Math.min(y0,y1),bw,Math.abs(y1-y0));label(s,v,xx+bw/2,Math.min(y0,y1)-2,'center',id,P,i)}
    if(stack){v>=0?pos+=v:neg+=v}})}
  bslot++});
 // areas
 m.plots.forEach(P=>{if(P.kind!=='area')return;const id=P.axIds[1],stack=/stacked|percent/i.test(P.grouping),btw=(m.axes[id]||{}).between!==false?false:false;const base=Array(ncat).fill(0);
  P.ser.forEach(s=>{const col=colorOf(s,sIndex.get(s));x.beginPath();const top2=[];for(let i=0;i<ncat;i++){const v=s.val[i]||0,px=catPos(i,false),y1=vy(id,(stack?base[i]:0)+v);top2.push([px,y1])}
   x.moveTo(top2[0][0],stack?vy(id,base[0]):vy(id,Math.max(0,scales[id].min)));top2.forEach(p=>x.lineTo(p[0],p[1]));for(let i=ncat-1;i>=0;i--)x.lineTo(catPos(i,false),stack?vy(id,base[i]):vy(id,Math.max(0,scales[id].min)));x.closePath();x.globalAlpha=.85;x.fillStyle=col;x.fill();x.globalAlpha=1;x.strokeStyle=col;x.lineWidth=1.5;x.stroke();
   if(stack)for(let i=0;i<ncat;i++)base[i]+=s.val[i]||0})});
 // lines
 m.plots.forEach(P=>{if(P.kind!=='line')return;const id=P.axIds[1],stack=/stacked|percent/i.test(P.grouping),base=Array(ncat).fill(0);
  P.ser.forEach(s=>{const col=colorOf(s,sIndex.get(s)),pts2=[];for(let i=0;i<ncat;i++){const v=s.val[i];if(v==null){pts2.push(null);continue}const val=(stack?base[i]:0)+v;if(stack)base[i]=val;pts2.push([catPos(i,(m.axes[id]||{}).between),vy(id,val),v])}
   x.strokeStyle=col;x.lineWidth=Math.max(1.5,(s.w||28575)/12700);x.lineJoin='round';x.beginPath();let pen=false;pts2.forEach(p=>{if(!p){pen=false;return}pen?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]);pen=true});if(!s.lnNo)x.stroke();
   const showMk=s.symbol?s.symbol!=='none':P.marker!=='0';
   pts2.forEach((p,i)=>{if(!p)return;if(showMk){x.fillStyle=col;x.beginPath();x.arc(p[0],p[1],3.2,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=.8;x.stroke()}label(s,p[2],p[0],p[1]-5,'center',id,P,i)})})});
 // scatter
 if(sc)sc.ser.forEach((s,k)=>{const col=colorOf(s,sIndex.get(s)),id=sc.axIds[1],pp=[];s.val.forEach((v,i)=>{const xv=s.x[i];if(v==null||xv==null)return;pp.push([PL+(xv-xs.min)/(xs.max-xs.min)*PWd,vy(id,v)])});
  if(/line/i.test(sc.style)&&!s.lnNo&&sc.style!=='marker'){x.strokeStyle=col;x.lineWidth=1.8;x.beginPath();pp.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()}
  if(s.symbol!=='none')pp.forEach(p=>{x.fillStyle=col;x.beginPath();x.arc(p[0],p[1],3.4,0,7);x.fill()})});
 return c}
const tint=(h,t)=>{const q=rgb2hsl(toRgb(h));q[2]=t<0?q[2]*(1+t):q[2]*(1-t)+t;q[2]=Math.max(0,Math.min(1,q[2]));return fromRgb(hsl2rgb(q))};
return{parse,render,theme,color,tint};
})();
