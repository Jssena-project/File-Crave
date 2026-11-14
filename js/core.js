const PK=window.PK={};
const $=s=>document.querySelector(s),esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
PK.brandArr=()=>(window.PK_CONFIG||{}).brand||['Alat','Berkas'];
PK.brand=()=>{const b=PK.brandArr();return b[0]+(b[1]?'<b>'+b[1]+'</b>':'')};PK.brandText=()=>PK.brandArr().join('');
PK.theme=m=>{document.documentElement.dataset.theme=m;try{localStorage.setItem('ab_theme',m)}catch(e){}};
PK.toggleTheme=()=>PK.theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
PK.recent=()=>{try{return JSON.parse(localStorage.getItem('ab_recent'))||[]}catch(e){return[]}};
PK.push=id=>{try{localStorage.setItem('ab_recent',JSON.stringify([id,...PK.recent().filter(x=>x!==id)].slice(0,6)))}catch(e){}};
PK.log=()=>{};
