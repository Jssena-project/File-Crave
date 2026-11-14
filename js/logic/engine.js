// Mesin tata letak HTML sederhana -> PDF (vektor, teks bisa dipilih).
// Mendukung: h1-h6, p, div, ul/ol/li (bersarang), table, br, hr, pre, blockquote, img (data URI png/jpg), tebal/miring. CSS tidak dibaca.
PK.engine={
 tableHtml(name,aoa){const e=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');return `<h2>${e(name)}</h2><table>${aoa.map((r,i)=>`<tr>${r.map(c=>`<${i?'td':'th'}>${e(c)}</${i?'td':'th'}>`).join('')}</tr>`).join('')}</table>`},
 async fromHtml(html,o={}){
  const d=await PDFLib.PDFDocument.create(),S=PDFLib.StandardFonts,rgb=PDFLib.rgb,F={r:await d.embedFont(S.Helvetica),b:await d.embedFont(S.HelveticaBold),i:await d.embedFont(S.HelveticaOblique),bi:await d.embedFont(S.HelveticaBoldOblique),m:await d.embedFont(S.Courier)};
  const PW=o.landscape?841.89:595.28,PH=o.landscape?595.28:841.89,M=o.margin||48,CW=PW-2*M;let page=d.addPage([PW,PH]),y=PH-M;
  const doc=new DOMParser().parseFromString(html,'text/html'),okc=new Map();
  const cl=s=>String(s).replace(/[\u00a0\t]/g,' ').replace(/\u2192/g,'->').replace(/\u2265/g,'>=').replace(/\u2264/g,'<=').replace(/[\s\S]/gu,c=>{if(okc.has(c))return okc.get(c);let r=c;try{F.r.encodeText(c)}catch(e){r=/\s/.test(c)?' ':'?'}okc.set(c,r);return r});
  const ensure=h=>{if(y-h<M){page=d.addPage([PW,PH]);y=PH-M}};
  const font=r=>r.m?F.m:r.b&&r.i?F.bi:r.b?F.b:r.i?F.i:F.r,BLK=/^(p|div|ul|ol|li|table|h[1-6]|pre|blockquote|hr|section|article|main|header|footer|body)$/;
  const runs=(n,st,out)=>{for(const c of n.childNodes){if(c.nodeType===3)out.push({t:cl(c.nodeValue.replace(/\s+/g,' ')),b:st.b,i:st.i,m:st.m});
   else if(c.nodeType===1){const t=c.tagName.toLowerCase();if(t==='br')out.push({br:1});else if(!/^(script|style|img|table|ul|ol|head)$/.test(t))runs(c,{b:st.b||/^(b|strong|th|h[1-6])$/.test(t),i:st.i||/^(i|em)$/.test(t),m:st.m||/^(code|pre|tt|kbd)$/.test(t)},out)}}return out};
  const mg=l=>{const o=[];for(const s of l){const q=o[o.length-1];if(q&&q.f===s.f){q.t+=s.t;q.w+=s.w}else o.push({t:s.t,f:s.f,w:s.w})}return o};
  const lay=(rs,size,w)=>{const L=[[]];let x=0;for(const r of rs){if(r.br){L.push([]);x=0;continue}const f=font(r);for(const p of r.t.split(/(\s+)/)){if(!p)continue;const wd=f.widthOfTextAtSize(p,size);
   if(/^\s+$/.test(p)){if(x>0){L[L.length-1].push({t:' ',f,w:wd});x+=wd}continue}
   if(x+wd>w&&x>0){L.push([]);x=0}
   if(wd>w){let cur='';for(const ch of p){if(cur&&f.widthOfTextAtSize(cur+ch,size)>w-x){L[L.length-1].push({t:cur,f,w:f.widthOfTextAtSize(cur,size)});L.push([]);x=0;cur=ch}else cur+=ch}if(cur){const cw=f.widthOfTextAtSize(cur,size);L[L.length-1].push({t:cur,f,w:cw});x+=cw}continue}
   L[L.length-1].push({t:p,f,w:wd});x+=wd}}return L};
  const para=(rs,size,c={})=>{const ind=c.ind||0,w=CW-ind,lh=size*1.35,ls=lay(rs,size,w);if(ls.every(l=>!l.length)&&!c.bullet)return;
   ls.forEach((l,k)=>{ensure(lh);y-=lh;if(k===0&&c.bullet)page.drawText(c.bullet,{x:M+ind-14,y:y+size*.28,size,font:F.r,color:rgb(0,0,0)});let x=M+ind;mg(l).forEach(s=>{page.drawText(s.t,{x,y:y+size*.28,size,font:s.f,color:rgb(0,0,0)});x+=s.w})});y-=c.after??size*.45};
  const img=el=>{const m=(el.getAttribute('src')||'').match(/^data:image\/(png|jpe?g);base64,(.+)$/i);if(!m)return;return(async()=>{try{const b=Uint8Array.from(atob(m[2]),ch=>ch.charCodeAt(0)),im=/png/i.test(m[1])?await d.embedPng(b):await d.embedJpg(b),s=Math.min(1,CW/im.width,(PH-2*M)/im.height),w=im.width*s,h=im.height*s;ensure(h);y-=h;page.drawImage(im,{x:M,y,width:w,height:h});y-=8}catch(e){}})()};
  const table=(t,c)=>{const rows=[...t.querySelectorAll('tr')].map(tr=>[...tr.children].filter(x=>/^t[dh]$/i.test(x.tagName)).map(x=>({r:runs(x,{b:/^th$/i.test(x.tagName)},[]),th:/^th$/i.test(x.tagName)})));if(!rows.length)return;
   const nc=Math.max(1,...rows.map(r=>r.length)),sz=o.tableSize||(nc>7?7.5:nc>5?8.5:9.5),pad=4,avail=CW-(c.ind||0),len=Array(nc).fill(4);
   rows.forEach(r=>r.forEach((x,i)=>{len[i]=Math.max(len[i],Math.min(40,x.r.reduce((s,q)=>s+(q.t||'').length,0)))}));let cw=len.map(l=>Math.max(28,l)),sc=avail/cw.reduce((a,b)=>a+b,0);cw=cw.map(x=>x*sc);
   for(const row of rows){const cells=row.map((x,i)=>lay(x.r,sz,cw[i]-2*pad)),rh=Math.max(1,...cells.map(l=>l.length))*sz*1.3+2*pad;ensure(rh);let x=M+(c.ind||0);
    row.forEach((cell,i)=>{page.drawRectangle({x,y:y-rh,width:cw[i],height:rh,borderColor:rgb(.6,.6,.6),borderWidth:.5,color:cell.th?rgb(.93,.93,.93):undefined});
     cells[i].forEach((l,k)=>{let tx=x+pad;mg(l).forEach(s=>{page.drawText(s.t,{x:tx,y:y-pad-(k+1)*sz*1.3+sz*.3,size:sz,font:s.f,color:rgb(0,0,0)});tx+=s.w})});x+=cw[i]});y-=rh}y-=8};
  const list=(el,c)=>{let n=0;for(const li of el.children){if(li.tagName.toLowerCase()!=='li')continue;n++;para(runs(li,{},[]),11,{ind:(c.ind||0)+18,bullet:el.tagName.toLowerCase()==='ol'?n+'.':'-',after:3});for(const k of li.children){const t=k.tagName.toLowerCase();if(t==='ul'||t==='ol')list(k,{ind:(c.ind||0)+18})}}y-=4};
  const pend=[];
  const block=async(n,c)=>{for(const k of n.childNodes){if(k.nodeType===3){if(k.nodeValue.trim())para([{t:cl(k.nodeValue.replace(/\s+/g,' '))}],11,c);continue}if(k.nodeType!==1)continue;const t=k.tagName.toLowerCase();
   if(/^h[1-6]$/.test(t)){const sz=[22,18,15,13,12,11][+t[1]-1];y-=sz*.35;para(runs(k,{b:1},[]),sz,{...c,after:sz*.4})}
   else if(t==='ul'||t==='ol')list(k,c);else if(t==='table')table(k,c);
   else if(t==='hr'){ensure(10);y-=6;page.drawLine({start:{x:M,y},end:{x:PW-M,y},thickness:.6,color:rgb(.6,.6,.6)});y-=6}
   else if(t==='img')await img(k);
   else if(t==='pre'){const tx=k.textContent.replace(/\r/g,'').split('\n'),rs=[];tx.forEach((l,i)=>{if(i)rs.push({br:1});rs.push({t:cl(l),m:1})});para(rs,9,{...c,after:6})}
   else if(t==='blockquote')await block(k,{...c,ind:(c.ind||0)+20});
   else if(/^(script|style|head)$/.test(t)){}
   else if(t!=='p'&&BLK.test(t)&&[...k.children].some(x=>BLK.test(x.tagName.toLowerCase())||x.tagName.toLowerCase()==='img'))await block(k,c);
   else{para(runs(k,{},[]),11,c);for(const im of k.querySelectorAll('img'))await img(im)}}};
  await block(doc.body,{});return d.save()}
};
