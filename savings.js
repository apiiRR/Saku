const pots=()=>state.pots||[], balance=p=>p.current??p.log.reduce((a,e)=>a+e.value,0), totalSaved=()=>pots().reduce((a,p)=>a+balance(p),0)
let chosen=-1
function initSavings(){
 if(!state.pots)state.pots=['Reksa Dana','Saham','Dana Darurat'].map(name=>({name,log:[]}))
}
const shade=i=>['#ff8739','#9070d3','#42ae90','#ee6580','#509be0','#d4a325'][i%6]
const badge=i=>`<i style="background:${shade(i)}30;color:#482f24">${I(['chart-pie','briefcase','heart','wallet','gift'][i%5])}</i>`
function savingLink(){
 return btn('<i>'+I('briefcase')+'</i><div><h3>Aset</h3><small>Saldo dan riwayat tabungan</small></div>'+I('chevron-right'),'go(9)','item assetLink')
}
function savingPage(){
 let a=pots(),total=totalSaved()
 if(!a[chosen])chosen=-1
 let filtered=a.flatMap((p,i)=>chosen<0||chosen===i?p.log.map((e,j)=>({...e,i,j})):[]).sort((a,b)=>b.date.localeCompare(a.date))
 return `<section class="hero savingHero"><div>Total tabungan ${btn(I(hide?'eye-off':'eye'),'hide=!hide;render()')}</div><div class=money>${rp(total)}</div>
 <div class=allocation>${a.map((p,i)=>`<div style="background:${shade(i)};width:${total?100*balance(p)/total:0}%"></div>`).join('')}</div>
 <div class=row>${btn('↙ Setor','movement()','')}${btn('↗ Tarik','movement(-1)','')}</div></section>
 <small style="margin:10px 4px">Total berdasarkan setoran dan penarikan, terpisah dari saldo utama. Harga pasar tidak diperbarui otomatis.</small>
 ${head('Pos tabungan',btn('+ Buat pos','potForm()'))}
 <section class="box list">${a.map((p,i)=>btn(`${badge(i)}<div>${esc(p.name)}<small>${p.demo?'Contoh · ':''}${total?+(balance(p)*100/total).toFixed(1):0}% dari total</small></div><b>${rp(balance(p))}</b>${I('chevron-right')}`,'detail('+i+')','item')).join('')||'<p>Buat pos untuk mulai menabung.</p>'}</section>
 ${head('Rekap bulanan')}<section class="box list">${[0,-1,-2].map(n=>{let k=monthStep(currentCycle(),n);return metrics([fmt(k+'-01',{month:'long',year:'numeric'})],[values(k)[3]])}).join('')}</section><small>Setoran bersih per periode 25–24</small>
 ${head('Riwayat tabungan')}
 <select aria-label="Filter pos" onchange="chosen=+this.value;render()"><option value="-1">Semua pos</option>${options(chosen)}</select>
 <section class="box list">${filtered.map(e=>btn(`<div>${e.value>0?'Setor':'Tarik'} · ${esc(a[e.i].name)}<small>${fmt(e.date,{dateStyle:'medium'})}</small></div><b class="${e.value>0?'in':'out'}">${e.value>0?'+':'−'}${rp(Math.abs(e.value))}</b>`,'movement('+Math.sign(e.value)+','+e.i+','+e.j+')','item')).join('')||empty}</section>
 ${wide('Unduh CSV tabungan','exportSavings()')}${wide('Impor CSV tabungan','document.querySelector("#savingFile").click()')}<input id=savingFile type=file accept=".csv" style="display:none" onchange="importSavings(this.files[0])"> `
}
function options(sel){return pots().map((p,i)=>`<option value="${i}" ${sel===i?'selected':''}>${esc(p.name)}</option>`).join('')}
function detail(i){
 let p=pots()[i]
 modal(esc(p.name),`<h2>${rp(balance(p))}</h2>${wide('Setor','movement(1,'+i+')','primary')}${wide('Tarik','movement(-1,'+i+')')}${wide('Lihat riwayat','chosen='+i+';d.close();render();document.querySelector("main select").scrollIntoView()')}${wide('Ubah nama','potForm('+i+')')}${wide('Hapus pos','dropPot('+i+')','out')}`)
}
function dropPot(i){
 if(confirm('Hapus pos beserta seluruh riwayatnya?')){chosen=-1;save({pots:pots().filter((_,j)=>i!==j)})}
}
function amountField(value=''){return `<input type=number min=1 max=99999999999999 required name=amount inputmode=numeric value="${value}" placeholder="0">`}
function potForm(i=-1){
 modal(i<0?'Buat pos tabungan':'Ubah nama pos',`<form onsubmit="event.preventDefault();storePot(this,${i})"><label>Nama pos<input name=titleText maxlength=40 required placeholder="Misalnya Emas" value="${esc(pots()[i]?.name||'')}"></label><button class="primary wide">Simpan pos</button></form>`)
}
const okName=v=>v&&v.length<=40&&!/^[=+@-]/.test(v)
function storePot(f,i){
 let name=f.titleText.value.trim(),a=structuredClone(pots())
 if(!okName(name)||a.some((p,j)=>j!==i&&p.name.toLowerCase()===name.toLowerCase()))return alert('Gunakan nama unik tanpa awalan = + @ -')
 if(i<0)a.push({name,log:[]});else {a[i].name=name;a[i].demo=false}
 save({pots:a})
}
function movement(sign=1,i=chosen,j=-1){
 if(!pots().length)return potForm()
 let e=pots()[i]?.log[j]
 modal((j<0?'':'Edit ')+(sign>0?'Setoran':'Penarikan'),`<form onsubmit="event.preventDefault();storeMove(this,${sign},${i},${j})"><label>Pos tabungan<select name=pos>${options(i)}</select></label><label>Jumlah (Rp)${amountField(e?Math.abs(e.value):'')}</label><label>Tanggal<input type=date required name=when max="${today}" value="${e?.date||today}"></label><button class="wide primary">Simpan</button></form>${j<0?'':wide('Hapus catatan','storeMove(null,0,'+i+','+j+')','out')}`)
}
function positive(p){
 let n=0
 return [...p.log].sort((a,b)=>a.date.localeCompare(b.date)||b.value-a.value).every(e=>Number.isSafeInteger(n+=e.value)&&n>=0)
}
function storeMove(f,sign,i,j){
 let a=structuredClone(pots())
 if(!f&&!confirm('Hapus catatan ini?'))return
 if(j>=0)a[i].log.splice(j,1)
 if(f){
 let p=a[+f.pos.value]
 
 p.log.unshift({date:f.when.value,value:sign*Number(f.amount.value)})
 }
 if(!a.every(positive))return alert('Saldo pos tidak cukup pada tanggal tersebut atau setelahnya.')
 chosen=f?+f.pos.value:i
 save({pots:a})
}
function exportSavings(){
 let data=pots().map(p=>p.log.length?p.log.map(e=>[p.name,e.date,e.value]):[[p.name,'',0]]).flat()
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+Papa.unparse([['Pos','Tanggal','Mutasi'],...data])],{type:'text/csv'}));a.download='Tabungan-'+today+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function importSavings(f){
 if(!f)return
 let parsed=Papa.parse(await f.text(),{skipEmptyLines:true}),a=[]
 render()
 if(parsed.errors.length||parsed.data.shift()?.join(',')!=='Pos,Tanggal,Mutasi')return alert('Gunakan format CSV tabungan Saku.')
 for(let row of parsed.data){
 let [name,t,v]=row
 if(row.length!==3||!okName(name.trim())||name.trim()!==name||!(/^-?\d+$/.test(v))||(+v===0?t!=='':!/^\d{4}-\d\d-\d\d$/.test(t)||date(t).toLocaleDateString('sv-SE')!==t||t>today))return alert('Periksa nama, tanggal dan mutasi.')
 let p=a.find(x=>x.name===name)
 if(!p){p={name,log:[]};a.push(p)}
 if(+v)p.log.push({date:t,value:+v})
 }
 if(!a.length||!a.every(positive))return alert('File kosong atau saldo tidak valid.')
 if(confirm('Ganti semua pos dan riwayat tabungan dengan isi CSV?')){chosen=-1;save({pots:a})}
}
