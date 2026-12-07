// AI dengan kunci milik pengguna (API kompatibel OpenAI; Groq gratis mendukung panggilan langsung dari browser). Your key is never sent to our server.
PK.ai={
 async test(c){const r=await fetch(c.base.replace(/\/+$/,'')+'/models',{headers:{Authorization:'Bearer '+c.key}});
  if(!r.ok){let m='';try{m=(await r.json()).error.message||''}catch(e){}return{ok:false,msg:'the provider answered '+r.status+(r.status===401?' (the key was rejected; copy it again from the provider)':r.status===429?' (rate limit reached; try again later)':'')+(m?': '+String(m).slice(0,160):'')}}
  let list=[];try{list=((await r.json()).data||[]).map(x=>x.id)}catch(e){}return{ok:true,list,model:list.length?list.includes(c.model):null}},
 async chat(c,msgs){const r=await fetch(c.base.replace(/\/+$/,'')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.key},body:JSON.stringify({model:c.model,messages:msgs,temperature:.2})});
  if(!r.ok){let m='';try{m=(await r.json()).error.message||''}catch(e){}throw new Error('The AI provider rejected the request ('+r.status+')'+(m?': '+String(m).slice(0,200):'')+(r.status===401?'. Check your API key.':r.status===429?'. The free limit was reached; try again later.':''))}
  const j=await r.json();return((j.choices&&j.choices[0]&&j.choices[0].message&&j.choices[0].message.content)||'').trim()},
 split(t,n){const out=[];let cur='';for(const para of String(t).split(/\n{2,}/)){if(cur&&(cur+para).length>n){out.push(cur);cur=''}if(para.length>n){if(cur){out.push(cur);cur=''}for(let i=0;i<para.length;i+=n)out.push(para.slice(i,i+n))}else cur+=(cur?'\n\n':'')+para}if(cur)out.push(cur);return out},
 async summarize(c,text,lang){const L=lang||'English',sys={role:'system',content:'You are a careful document summarizer. Do not add facts that are not in the text.'};let parts=PK.ai.split(text,6000);const cut=parts.length>5;parts=parts.slice(0,5);const sums=[];
  for(const p of parts)sums.push(await PK.ai.chat(c,[sys,{role:'user',content:'Summarize the following part of a document in '+L+', as short bullet points:\n\n'+p}]));
  const out=parts.length===1?sums[0]:await PK.ai.chat(c,[sys,{role:'user',content:'Combine the following partial summaries into one complete summary in '+L+' (at most 12 points):\n\n'+sums.join('\n\n')}]);
  return(cut?'(Note: only the first ~30,000 characters were summarized.)\n\n':'')+out},
 async translate(c,text,to,prog){const parts=PK.ai.split(text,3500);if(parts.length>12)throw new Error('The document is too long for free translation (about 40,000 characters maximum).');const out=[];
  for(let i=0;i<parts.length;i++){if(prog)prog(i+1,parts.length);out.push(await PK.ai.chat(c,[{role:'system',content:'You are a professional translator. Translate only, with no extra commentary. Keep numbers, names and paragraph breaks.'},{role:'user',content:'Translate to '+to+':\n\n'+parts[i]}]))}return out.join('\n\n')}
};
