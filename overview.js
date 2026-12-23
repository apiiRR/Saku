const groups=['Sumber penghasilan','Kebutuhan','Keinginan','Tabungan']
function monthStep(k,n){
 const t=date(k+'-01')
 t.setMonth(t.getMonth()+n)
 return t.toLocaleDateString('sv-SE').slice(0,7)
}
const currentCycle=()=>today.slice(-2)>='25'?monthStep(month,1):month
const within=(t,k)=>t>=monthStep(k,-1)+'-25'&&t<=k+'-24'
const rangeText=k=>[monthStep(k,-1)+'-25',k+'-24'].map(t=>fmt(t,{day:'numeric',month:'short',year:'numeric'})).join(' – ')
function setupOverview(){
 state.keys??=[['Gaji','Proyek','Bonus'],['Makanan','Transportasi','Tagihan','Kesehatan'],['Hiburan','Belanja','Hobi']]
 state.plans??={}
 if(state.demo&&!state.sampleApplied){
 state.sampleApplied=true
 if(!localStorage.getItem(key)){
 state.accounts=[{name:'Bank Harian',opening:0},{name:'Tunai',opening:0},{name:'Dompet Digital',opening:0}]
 rows().forEach((r,i)=>{r.Rekening=accounts()[[1,2,0,0,2,0][i]].name;r.Tanggal=today;r.Jumlah=[35000,20000,610000,350000,25000,8500000][i]})
 state.moves=[{demo:true,from:'Bank Harian',to:'Tunai',amount:500000,date:today},{demo:true,from:'Bank Harian',to:'Dompet Digital',amount:250000,date:today}]
 state.pots=[{name:'Reksa Dana',demo:true,log:[{date:today,value:625000}]},{name:'Saham',demo:true,log:[{date:today,value:275000}]},{name:'Dana Darurat',log:[]}]
 state.plans[currentCycle()]=[9000000,2800000,1200000,1500000]
 }
 }
 m=currentCycle()
}
function plan(k){return state.plans[k]||[0,Math.round(state.limit*.7),state.limit-Math.round(state.limit*.7),0]}
function groupOf(r){return inc(r)?0:state.keys[2].includes(r.Kategori)?2:1}
function values(k){
 let v=[0,0,0,0]
 rows().filter(r=>within(r.Tanggal,k)).forEach(r=>v[groupOf(r)]+=r.Jumlah)
 pots().forEach(p=>p.log.forEach(e=>{if(within(e.date,k))v[3]+=e.value}))
 return v
}
function summaryBudget(k){
 let v=values(k),b=plan(k),used=v[1]+v[2],max=b[1]+b[2],pct=Math.round(100*used/max)
 return btn(`<div class=row><h3>Anggaran belanja</h3><b>${pct}%</b></div><small>${rangeText(k)}</small>${bar(pct)}<div class=row><small>${rp(used)} dari ${rp(max)}</small>${I('chevron-right')}</div>`,'go(6)','box budget')
}
function editPlan(){
 modal('Anggaran '+title(),'<form onsubmit="event.preventDefault();storePlan(this)"><p>'+rangeText(m)+'</p>'+groups.map((g,i)=>'<label>'+g+' (Rp)<input type=number required min=0 max=99999999999999 name=target value="'+plan(m)[i]+'"></label>').join('')+'<button class="wide primary">Simpan anggaran</button></form>')
}
function storePlan(f){
 let numbers=new FormData(f).getAll('target').map(Number)
 if(!numbers[1]&&!numbers[2])return alert('Isi batas kebutuhan atau keinginan.')
 save({plans:{...state.plans,[m]:numbers}})
}
function metrics(labels,nums){
 return labels.map((g,i)=>'<div class="row metric"><span>'+esc(g)+'</span><b>'+rp(nums[i])+'</b></div>').join('')
}
function overview(){
 let v=values(m),b=plan(m),spend=v[1]+v[2],budgetMode=page===6,net=v[0]-spend
 let s='<small style="text-align:center">'+rangeText(m)+'</small>'
 s+=`<section class="box summary"><small>${budgetMode?'Sisa anggaran belanja':'Selisih pemasukan dan pengeluaran'}</small><h1>${rp(budgetMode?b[1]+b[2]-spend:net)}</h1>${metrics(budgetMode?['Batas belanja','Terpakai']:['Total pendapatan','Pengeluaran kotor','Tabungan bersih'],budgetMode?[b[1]+b[2],spend]:[v[0],spend,v[3]])}</section>`
 s+=head('Target dan realisasi',btn('Atur target','editPlan()'))+'<section class="box list">'+groups.map((g,i)=>{
 let pct=b[i]?Math.round(v[i]*100/b[i]):0
 return `<div class="target t${i}"><div class=row><b>${g}</b><small>${b[i]?pct+'%':'Tanpa target'}</small></div>${bar(Math.max(0,pct))}<small>${rp(v[i])} dari ${rp(b[i])}</small></div>`
 }).join('')+'</section>'
 if(!budgetMode)s+=wide('Lihat aset','go(9)')
 for(let i=0;i<3;i++){
 let a=rows().filter(r=>within(r.Tanggal,m)&&groupOf(r)===i),keys=[...new Set(a.map(r=>r.Kategori))]
 if(keys.length)s+=head(groups[i])+'<section class="box list">'+metrics(keys,keys.map(k=>sum(a.filter(r=>r.Kategori===k))))+'</section>'
 }
 return s
}
function keyPage(){
 return head('Daftar acuan')+'<small>Key · Pilihan untuk mencatat transaksi</small>'+wide('Akun bank dan dompet','go(8)')+state.keys.map((keys,i)=>head(groups[i],btn('+ Tambah','addKey('+i+')'))+'<section class="box list">'+keys.map((k,j)=>btn(esc(k)+I('pencil'),'addKey('+i+','+j+')','item')).join('')+'</section>').join('')+wide('Pos tabungan','go(7)')
}
function addKey(i,j=-1){
 modal(groups[i],'<form onsubmit="event.preventDefault();storeKey(this,'+i+','+j+')"><label>Nama<input required name=labelText maxlength=40 value="'+esc(state.keys[i][j]||'')+'"></label><button class="wide primary">Simpan</button></form>')
}
function storeKey(f,i,j){
 let keys=structuredClone(state.keys),v=f.labelText.value.trim(),old=keys[i][j]
 if(!okName(v)||keys.some((a,h)=>(!h===!i)&&a.some((k,l)=>(h!==i||l!==j)&&k.toLowerCase()===v.toLowerCase())))return alert('Gunakan nama unik.')
 keys[i][j<0?keys[i].length:j]=v
 save({keys,rows:rows().map(r=>r.Kategori===old&&inc(r)===(i===0)?{...r,Kategori:v}:r)})
}
function categoryInput(r){
 let income=inc(r),keys=state.keys
 let opts=(i)=>'<optgroup label="'+groups[i]+'">'+keys[i].map(k=>'<option '+(r.Kategori===k?'selected':'')+'>'+esc(k)+'</option>').join('')+'</optgroup>'
 return (income?opts(0):opts(1)+opts(2))+((income?keys[0]:keys.slice(1).flat()).includes(r.Kategori)?'':'<option selected>'+esc(r.Kategori)+'</option>')
}
function assetPage(){
 let a=state.units||[0,0,0,0],fx=Math.round(a[0]*a[1]),gold=Math.round(a[2]*a[3])
 return '<section class="box summary"><small>Total aset dalam rupiah</small><h1>'+rp(cashTotal()+totalSaved()+fx+gold)+'</h1>'+metrics(['Kas harian','Tabungan','Valuta asing','Emas'],[cashTotal(),totalSaved(),fx,gold])+'</section>'+head('Aset kas',btn('Kelola','go(8)'))+'<section class="box list">'+metrics(cashAccounts().map(v=>v.name),cashAccounts().map(cashBalance))+'</section>'+head('Saldo tabungan',btn('Kelola','go(7)'))+'<section class="box list">'+metrics(pots().map(p=>p.name),pots().map(balance))+'</section>'+head('Aset tambahan')+'<form class="box" onsubmit="event.preventDefault();save({units:new FormData(this).getAll(\'unit\').map(Number)})"><small>Masukkan hanya aset yang belum tercatat di kas atau tabungan. Kurs dan harga diisi manual.</small>'+['Jumlah SGD','Kurs per SGD (Rp)','Berat emas (gram)','Harga per gram (Rp)'].map((label,i)=>'<label>'+label+'<input required name=unit type=number min=0 max=9999999999 step=any value="'+a[i]+'"></label>').join('')+'<button class="wide primary">Perbarui aset</button></form>'
}
function activity(){
 return '<div class=row><select aria-label="Jenis" id=kind onchange="filterActivity()"><option value="">Semua jenis</option><option>Pemasukan</option><option>Pengeluaran</option></select><select aria-label="Rekening" id=bank onchange="filterActivity()"><option value="">Semua akun</option>'+accountOptions()+'</select></div><input id=query placeholder="Cari keterangan atau kategori" oninput="filterActivity()"><div id=result>'+list(period())+'</div>'
}
function filterActivity(){
 let a=period().filter(r=>(!$('#kind').value||$('#kind').value===r.Jenis)&&(!$('#bank').value||$('#bank').value===r.Rekening)&&(r.Nama+' '+r.Kategori).toLowerCase().includes($('#query').value.toLowerCase()))
 $('#result').innerHTML=list(a)
}
