const accounts=()=>state.accounts
function initCash(){
 state.accounts??=[{name:'Kas Utama',opening:0}]
 state.moves??=[]
 rows().forEach(r=>r.Rekening??=accounts()[0].name)
}
function cashBalance(a){
 if(live)return a.current
 return a.opening+rows().reduce((v,r)=>v+(r.Rekening===a.name?(inc(r)?1:-1)*r.Jumlah:0),0)+state.moves.reduce((v,t)=>v+(t.to===a.name?t.amount:t.from===a.name?-t.amount:0),0)
}
const cashAccounts=()=>accounts().filter(a=>channelKey(a.name)!=='bri')
const cashTotal=()=>cashAccounts().reduce((v,a)=>v+cashBalance(a),0)
const accountOptions=name=>accounts().map(a=>'<option '+(name===a.name?'selected':'')+'>'+esc(a.name)+'</option>').join('')
function cashPage(){
 return `<section class="hero savingHero">Saldo kas harian ${btn(I(hide?'eye-off':'eye'),'hide=!hide;render()')}<div class=money>${rp(cashTotal())}</div><div class=row>${btn('+ Rekening','accountForm()','')}${btn('Pindah dana','transferForm()','')}</div></section>
 ${head('Rekening kas')}<section class="box list">${cashAccounts().map((a,i)=>btn(`<i style="background:${colors[i%6]}">${I('wallet')}</i><div>${esc(a.name)}<small>${rows().filter(r=>r.Rekening===a.name).length} transaksi</small></div><b>${rp(cashBalance(a))}</b>${I('chevron-right')}`,'showAccount('+accounts().indexOf(a)+')','item')).join('')}</section>
 <p><small>Saldo kas mencakup semua rekening harian. Pindah dana antar rekening tidak mengubah total kas atau anggaran.</small></p>
 ${head('Riwayat pindah dana')}<section class="box list">${state.moves.map((t,i)=>btn('<div>'+esc(t.from)+' → '+esc(t.to)+'<small>'+fmt(t.date,{dateStyle:'medium'})+'</small></div><b>'+rp(t.amount)+'</b>','undoMove('+i+')','item')).join('')||empty}</section>`
}
function showAccount(i){
 let a=accounts()[i]
 modal(esc(a.name),head(rp(cashBalance(a)),btn('Edit rekening','accountForm('+i+')'))+'<small>Saldo awal '+rp(a.opening)+'</small>'+head('Transaksi rekening')+list(rows().filter(r=>r.Rekening===a.name)))
}
function accountForm(i=-1){
 let a=accounts()[i]
 modal(a?'Edit rekening':'Tambah rekening',`<form onsubmit="event.preventDefault();storeAccount(this,${i})"><label>Nama rekening<input required name=acc maxlength=40 placeholder="Misalnya BCA atau Tunai" value="${esc(a?.name||'')}"></label><label>Saldo awal (Rp)<input type=number required name=initial min=0 max=99999999999999 value="${a?.opening??0}"></label><small>Masukkan saldo sebelum transaksi pertama. Saldo awal tidak dihitung sebagai pemasukan.</small><button class="wide primary">Simpan rekening</button></form>${a?wide('Hapus rekening','dropAccount('+i+')','out'):''}`)
}
function storeAccount(f,i){
 let name=f.acc.value.trim(),opening=Number(f.initial.value),a=[...accounts()],old=a[i]?.name
 if(!okName(name)||a.some((v,j)=>i!==j&&v.name.toLowerCase()===name.toLowerCase()))return alert('Gunakan nama rekening unik tanpa awalan = + @ -')
 a[i<0?a.length:i]={name,opening}
 save({accounts:a,rows:rows().map(r=>r.Rekening===old?{...r,Rekening:name}:r),moves:state.moves.map(t=>({...t,from:t.from===old?name:t.from,to:t.to===old?name:t.to}))})
}
function dropAccount(i){
 let a=accounts()[i]
 if(accounts().length===1||a.opening||rows().some(r=>r.Rekening===a.name)||state.moves.some(t=>[t.from,t.to].includes(a.name)))return alert('Sisakan satu rekening. Hanya rekening kosong tanpa riwayat yang dapat dihapus.')
 if(confirm('Hapus rekening ini?'))save({accounts:accounts().filter(v=>v!==a)})
}
function transferForm(){
 if(accounts().length<2)return modal('Pindah dana','<p>Tambahkan rekening tujuan terlebih dahulu.</p>'+wide('+ Rekening','accountForm()'))
 modal('Pindah dana',`<form onsubmit="event.preventDefault();moveCash(this)"><label>Dari<select name=src>${accountOptions()}</select></label><label>Ke<select name=dest>${accountOptions(accounts()[1].name)}</select></label><label>Jumlah (Rp)${amountField()}</label><button class="wide primary">Pindahkan</button></form>`)
}
function moveCash(f){
 let from=f.src.value,to=f.dest.value,amount=Number(f.amount.value)
 if(from===to||amount>cashBalance(accounts()[f.src.selectedIndex]))return alert('Pilih rekening berbeda dan pastikan saldo cukup.')
 save({moves:[{from,to,amount,date:today},...state.moves]})
}
function undoMove(i){
 if(confirm('Batalkan pemindahan dana ini?'))save({moves:state.moves.filter((_,j)=>i!==j)})
}
function cashCSV(a){
 let data=[...accounts().map(v=>({Jenis:'Saldo awal',Rekening:v.name,Jumlah:v.opening})),...a,...state.moves.map(t=>({Jenis:'Transfer',Tanggal:t.date,Rekening:t.from,Nama:t.to,Jumlah:t.amount}))]
 return '\ufeff'+Papa.unparse({fields:columns,data:data.map(r=>columns.map(c=>r[c]??''))},{escapeFormulae:true})
}
async function readCSV(f){
 if(!f)return
 let p=Papa.parse(await f.text(),{header:true,skipEmptyLines:'greedy',transformHeader:v=>v.trim(),transform:v=>v.trim()})
 render()
 if(p.errors.length||![5,6].includes(p.meta.fields.length)||!columns.slice(0,5).every(k=>p.meta.fields.includes(k))||p.meta.fields.some(k=>!columns.includes(k)))return alert('Periksa format CSV.')
 let map=new Map(),a=[],moves=[]
 function add(name){
 if(!okName(name))throw Error()
 if(!map.has(name))map.set(name,{name})
 return map.get(name)
 }
 for(let [i,r] of p.data.entries()){
 try{
 r.Rekening||='Kas Utama'
 let acc=add(r.Rekening)
 if(!/^\d+$/.test(r.Jumlah)||!Number.isSafeInteger(r.Jumlah=Number(r.Jumlah)))throw Error()
 if(r.Jenis==='Saldo awal'){
 if(acc.opening!==undefined)throw Error()
 acc.opening=r.Jumlah
 }else if(r.Jenis==='Transfer'){
 if(!valid({...r,Jenis:'Pengeluaran',Kategori:'Transfer'})||add(r.Nama)===acc)throw Error()
 moves.push({date:r.Tanggal,from:r.Rekening,to:r.Nama,amount:r.Jumlah})
 }else if(valid(r))a.push(r)
 else throw Error()
 }catch{return alert('Periksa baris '+(i+2))}
 }
 if(map.size&&confirm('Ganti seluruh rekening, saldo awal, transfer dan transaksi kas dengan isi CSV? Tabungan tetap tersimpan.'))save({accounts:[...map.values()].map(v=>({opening:0,...v})),moves,rows:a,demo:false})
}
