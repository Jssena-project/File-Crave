// AI dengan kunci milik pengguna (API kompatibel OpenAI; Groq gratis mendukung panggilan langsung dari browser). Kunci tidak dikirim ke server kami.
PK.ai={
 async chat(c,msgs){const r=await fetch(c.base.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.key},body:JSON.stringify({model:c.model,messages:msgs,temperature:.2})});
  if(!r.ok){let m='';try{m=(await r.json()).error.message||''}catch(e){}throw new Error('Penyedia AI menolak permintaan ('+r.status+')'+(m?': '+String(m).slice(0,200):'')+(r.status===401?'. Periksa kunci API.':r.status===429?'. Batas gratis tercapai, coba lagi nanti.':''))}
  const j=await r.json();return((j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'').trim()},
 split(t,n){const out=[];let cur='';for(const para of String(t).split(/\n{2,}/)){if(cur&&(cur+para).length>n){out.push(cur);cur=''}if(para.length>n){if(cur){out.push(cur);cur=''}for(let i=0;i<para.length;i+=n)out.push(para.slice(i,i+n))}else cur+=(cur?'\n\n':'')+para}if(cur)out.push(cur);return out},
 async summarize(c,text,lang){const L=lang||'Indonesia',sys={role:'system',content:'Kamu peringkas dokumen yang teliti. Jangan menambah fakta yang tidak ada di teks.'};let parts=PK.ai.split(text,6000);const cut=parts.length>5;parts=parts.slice(0,5);const sums=[];
  for(const p of parts)sums.push(await PK.ai.chat(c,[sys,{role:'user',content:'Ringkas bagian dokumen berikut dalam bahasa '+L+', dengan poin-poin singkat:\n\n'+p}]));
  const out=parts.length===1?sums[0]:await PK.ai.chat(c,[sys,{role:'user',content:'Gabungkan ringkasan bagian berikut menjadi satu ringkasan utuh dalam bahasa '+L+' (maksimal 12 poin):\n\n'+sums.join('\n\n')}]);
  return(cut?'(Catatan: hanya sekitar 30.000 karakter pertama yang diringkas.)\n\n':'')+out},
 async translate(c,text,to,prog){const parts=PK.ai.split(text,3500);if(parts.length>12)throw new Error('Dokumen terlalu panjang untuk terjemahan gratis (maksimal sekitar 40.000 karakter).');const out=[];
  for(let i=0;i<parts.length;i++){if(prog)prog(i+1,parts.length);out.push(await PK.ai.chat(c,[{role:'system',content:'Kamu penerjemah profesional. Terjemahkan saja, tanpa komentar tambahan. Pertahankan angka, nama, dan pemisah paragraf.'},{role:'user',content:'Terjemahkan ke bahasa '+to+':\n\n'+parts[i]}]))}return out.join('\n\n')}
};
