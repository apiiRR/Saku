const $=s=>document.querySelector(s),main=$('main'),d=$('dialog'),I=k=>icons[k],esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),date=t=>new Date(t+'T12:00'),fmt=(t,o)=>date(t).toLocaleDateString('id-ID',o),today=new Date().toLocaleDateString('sv-SE'),month=today.slice(0,7),cats=['Makanan','Transportasi','Belanja','Gaji','Tagihan','Hiburan','Hadiah','Lainnya'],symbols=['utensils','car','shopping-bag','briefcase','zap','coffee','gift','wallet'],colors=['#ffe1b5','#cdeaf4','#e5dafb','#cdecc5','#fff2b5','#ffd7cc'],pages=['Beranda','Riwayat','Tambah','Laporan','Pengaturan','Kalender','Anggaran'],key='saku1'
let state=JSON.parse(localStorage.getItem(key))||{name:'Rafi',limit:4000000,demo:true,rows:['Makan siang','Ojek online','Belanja bulanan','Bayar listrik','Kopi susu','Gaji bulanan'].map((Nama,i)=>({demo:true,Nama,Tanggal:i<2?today:month+'-01',Kategori:cats[[0,1,2,4,5,3][i]],Jenis:i===5?'Pemasukan':'Pengeluaran',Jumlah:[35000,20000,1650000,350000,25000,8500000][i]}))},page=0,m=month,day=today,hide=false,file,last,timer
const rows=()=>state.rows,inc=r=>r.Jenis==='Pemasukan',sum=a=>a.reduce((n,r)=>n+r.Jumlah,0),rp=n=>hide?'••••••':'Rp'+n.toLocaleString('id-ID'),period=()=>rows().filter(r=>r.Tanggal.startsWith(m)),title=()=>fmt(m+'-01',{month:'long',year:'numeric'}),btn=(s,f,c='plain')=>`<button class="${c}" onclick="${f}">${s}</button>`,wide=(s,f,c='')=>btn(s,f,'wide '+c),bar=p=>`<div class=track><div style="width:${Math.min(100,p)}%"></div></div>`,head=(s,t='')=>'<div class=flex><h2>'+s+'</h2>'+t+'</div>',empty='<p>Belum ada transaksi.</p>'
const appVersion=34
let versionChecked=false,versionBusy=false,versionMessage='Memeriksa versi terbaru…'
function versionPanel(){
 const local=['','localhost','127.0.0.1'].includes(location.hostname)
 return `<section class="box versionPanel"><div class=row><div><small>VERSI APLIKASI</small><h3>Saku v${appVersion}</h3></div><span class=versionBadge>v${appVersion}</span></div><p id=versionStatus role=status>${local?'Mode lokal · cek versi terbaru di GitHub Pages.':esc(versionMessage)}</p>${local?'':`<button id=versionCheck class="wide" type=button onclick="checkAppVersion(true)" ${versionBusy?'disabled':''}>Periksa pembaruan</button>`}</section>`
}
async function checkAppVersion(force=false){
 if(versionBusy||(!force&&versionChecked)||['','localhost','127.0.0.1'].includes(location.hostname))return
 versionBusy=true
 const status=$('#versionStatus'),button=$('#versionCheck')
 if(status)status.textContent='Memeriksa versi terbaru…'
 if(button)button.disabled=true
 try{
  const response=await fetch(new URL('sw.js?version_check='+Date.now(),location.href),{cache:'no-store'})
  if(!response.ok)throw Error()
  const match=(await response.text()).match(/nameCache\s*=\s*['"]saku-v(\d+)['"](?:\s|;|$)/)
  if(!match)throw Error()
  const latest=Number(match[1])
  versionMessage=latest>appVersion?`Pembaruan v${latest} tersedia. Selesaikan proses transaksi, lalu tutup dan buka ulang PWA.`:latest===appVersion?'Aplikasi sudah versi terbaru.':`Berkas online v${latest} lebih lama daripada aplikasi ini.`
 }catch{versionMessage='Belum bisa memeriksa versi online. Pastikan internet aktif, lalu coba lagi.'}
 versionBusy=false;versionChecked=true
 if(status)status.textContent=versionMessage
 if(button)button.disabled=false
}
function toast(s){$('#toast').textContent=s;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3500)}
function go(i){if(i!==page)resetLedger();page=i;m=[0,3,6].includes(i)?currentCycle():month;day=today;render();window.scrollTo(0,0)}
function shift(n){if(page===1)resetLedger();let a=date(m+'-01');a.setMonth(a.getMonth()+n);m=a.toLocaleDateString('sv-SE').slice(0,7);day=m===month?today:m+'-01';render()}
function list(a){return '<section class="box list">'+(a.sort((a,b)=>b.Tanggal.localeCompare(a.Tanggal)).map(r=>{let j=cats.indexOf(r.Kategori);if(j<0)j=7;return btn(`<i style="background:${colors[j%6]}">${I(symbols[j])}</i><div>${esc(r.Nama)}<small>${esc(r.Rekening)} · ${esc(r.Kategori)} · ${r.Tanggal===today?'Hari ini':fmt(r.Tanggal,{day:'numeric',month:'short'})}</small></div><b class="${inc(r)?'in':'out'}">${inc(r)?'+':'−'}${rp(r.Jumlah)}</b>`,'edit('+rows().indexOf(r)+')','item')}).join('')||empty)+'</section>'}
const art=[
'<rect x="11" y="23" width="52" height="36" rx="5" fill="#8ee89d"/><circle cx="37" cy="41" r="10" fill="#fff5c3"/><path d="M19 41h1m34 0h1"/><path fill="#fff" d="M32 4h10v12h8L37 30 24 16h8Z"/>',
'<path fill="#a26943" d="M10 26L51 12q5-2 5 6v25H10Z"/><rect x="9" y="25" width="54" height="37" rx="7" fill="#ffb24c"/><rect x="42" y="37" width="24" height="14" rx="5" fill="#fff1bf"/><path d="M49 44h1"/><path fill="white" d="M21 31V18h-8L26 4l13 14h-8v13Z"/>',
'<rect x="12" y="14" width="50" height="50" rx="7" fill="#fff9df"/><path fill="#ff9452" d="M12 31V20q0-6 6-6h38q6 0 6 6v11Z"/><path d="M25 9v11M49 9v11M23 41h2m11 0h2m11 0h2M23 51h2m11 0h2m11 0h2"/>',
'<path fill="#fff4df" d="M17 19h39l9 39q1 6-6 6H12q-6 0-5-6Z"/><path fill="#ff9052" d="M19 18q18-20 35 0l-6 7H25Z"/><circle cx="36" cy="44" r="13" fill="#ffcf45"/><path d="M36 37v14m5-12h-7q-7 4 3 5t-5 5"/>']
pages.push('Tabungan','Kas Harian','Aset','Key','Pemasukan','Pengeluaran')
function render(){
$("nav").hidden=false
if(source&&!live){main.innerHTML='<header><h1>Saku</h1>'+workerControl()+'</header>'+linkPanel();$('nav').hidden=true;updateWorkerUI();return}

let a=period()
let syncNote=live?statusLine():''
let s=page?'<header>'+btn(I('chevron-left'),page===10?'go(4)':'go(0)','')+'<h1>'+pages[page]+'</h1>'+workerControl()+'</header>':''
if([1,3,5,6].includes(page))s+='<div class=flex>'+btn(I('chevron-left'),'shift(-1)','')+'<h3>'+title()+'</h3>'+btn(I('chevron-right'),'shift(1)','')+'</div>'
if(!page)s=`<header class=homeHeader><div><h1>Halo, ${esc(state.name)}!</h1><small>${fmt(today,{dateStyle:'full'})}${live?' · '+esc(lastRead):''}</small></div><div class=headerActions>${workerControl()}<button class=refreshHome type=button aria-label="Perbarui data Google Sheets" title="Perbarui Google Sheets" onclick="homeRefresh()" ${loading?'disabled':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.4 6"/><path d="M20 4v7h-7"/></svg></button></div></header>
<section class="hero homeTotal"><img src=cat.svg alt=""><div>Saldo Kas Harian ${btn(I(hide?'eye-off':'eye'),'hide=!hide;render()').replace('<button ', '<button aria-label="'+(hide?'Tampilkan saldo':'Sembunyikan saldo')+'" ')}</div><div class=money>${rp(cashTotal())}</div>
<small class="cashCount">${I('wallet')} ${cashAccounts().length} rekening kas</small></section>
${homeCash()}
<h2>Menu cepat</h2><div class=grid>${['Pemasukan','Pengeluaran','Kalender','Anggaran'].map((t,i)=>btn(`<span class=tile style="background:${['#a2dfba','#ff9972','#ffd561','#c4adf7'][i]}"><svg viewBox="0 0 72 72" stroke="#39291f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${art[i]}</svg></span>${t}`,['go(11)','go(12)','go(5)','go(6)'][i],'')).join('')}</div>${savingLink()}${errorText?'<small class=syncError>'+esc(errorText)+'</small>':''}${head('Transaksi terbaru',btn('Lihat semua ›','go(1)'))}${entryCards([...rows()].sort((a,b)=>b.Tanggal.localeCompare(a.Tanggal)).slice(0,5))}`
if(page===1)s+=ledger(false)
if(page===5)s+=dailyCalendar(a)
if(page===3)s+=liveReport()
if(page===6)s+=sheetBudget()
if(page===9)s+=savingsOverview()
if(page===10)s+=live?liveKey():keyPage()
if(page===4)s+=versionPanel()
if(page===4&&live)s+=formPanel()+yearPanel()
if(page===4)s+=wide('Key · Daftar acuan','go(10)','primary')+linkPanel()
if(!live&&page===4)s+='<section class=box>Nama panggilan<input maxlength=18 id=nick value="'+esc(state.name)+'">'+wide('Simpan nama','rename()')+'</section><section class=box><h3>Spreadsheet CSV</h3><p>'+(file?'Terhubung ke '+esc(file.name):'Data tersimpan di browser. Impor mengganti seluruh transaksi. Simpan cadangan terlebih dahulu.')+'</p>'+wide('Unduh CSV','download()','primary')+(file?wide('Putuskan koneksi','file=null;render()'):wide('Impor CSV','pick.click()')+'<input hidden style="display:none" type=file id=pick accept=".csv" onchange="readCSV(this.files[0])">'+(window.showSaveFilePicker?wide('Hubungkan CSV untuk simpan otomatis','connect()'):'<small>Gunakan Chrome desktop untuk menyimpan otomatis ke file CSV.</small>'))+'<small>Kolom wajib • Tanggal (YYYY-MM-DD), Nama, Kategori, Jenis (Pemasukan/Pengeluaran), Jumlah (rupiah bulat positif). Kolom Rekening opsional.</small></section>'
if(page===8)s+=live?balancesPage():cashPage()
if(page===7)s+=live?balancesPage():savingPage()
if([11,12].includes(page)&&live)s+=incomePrompt()
if(page>=11)s+=ledger(page===11)
main.innerHTML=s+(state.demo?wide('Data contoh · Hapus contoh','resetDemo()','plain'):'')
if(page===1||page>=11)drawLedger()
if(page===9)drawSavings()
$('nav').innerHTML=['house','history','plus','chart-pie','settings'].map((k,i)=>btn(I(k)+(i===2?'':pages[i]),i===2?'beginTransaction()':'go('+i+')',i===2?'add':page===i?'active':'')).join('')
$('nav .add').hidden=[5,11,12].includes(page)
$('nav .add').ariaLabel=live?'Catat transaksi':[7,9].includes(page)?'Catat tabungan':'Tambah transaksi'
updateWorkerUI()
if(page===4)checkAppVersion()
}
function modal(t,s){d.innerHTML='<div class=row><h3>'+t+'</h3>'+btn(I('x'),'d.close()')+'</div>'+s;d.showModal()}
async function homeRefresh(){if(!source){toast('Hubungkan Google Sheets di Pengaturan.');return}if(loading)return;await refreshSheet();toast(errorText||'Data Google Sheets diperbarui.')}
function rename(){if($('#nick').value.trim())save({name:$('#nick').value.trim()})}
function resetDemo(){if(confirm('Hapus semua transaksi contoh?'))save({moves:state.moves.filter(t=>!t.demo),pots:pots().filter(p=>!p.demo),demo:false,rows:rows().filter(r=>!r.demo)})}
function edit(i=-1,plus=false){
if(live)return showRecord(i)
let r=rows()[i]||{Jenis:plus?'Pemasukan':'Pengeluaran',Kategori:plus?'Gaji':'Makanan',Tanggal:page===5?day:[0,3,6].includes(page)&&m===currentCycle()?today:m===month?today:m+'-01'}
modal(i<0?'Catat transaksi':'Edit transaksi',`<form onsubmit="event.preventDefault();submitRow(this,${i})"><label>Jenis<select name=Jenis onchange="this.form.elements.Kategori.innerHTML=categoryInput({Jenis:this.value,Kategori:this.value==='Pemasukan'?'Gaji':'Makanan'})">${['Pengeluaran','Pemasukan'].map(v=>'<option '+(r.Jenis===v?'selected':'')+'>'+v+'</option>').join('')}</select></label><label>Rekening kas<select name=Rekening>${accountOptions(r.Rekening)}</select></label><label>Jumlah ${rupiahInput('Jumlah',r.Jumlah||'')}</label><label>Keterangan<input name=Nama required maxlength=100 value="${esc(r.Nama||'')}" placeholder="Contoh • Makan siang"></label><label>Sumber atau kategori<select name=Kategori>${categoryInput(r)}</select></label><label>Tanggal<input name=Tanggal type=date min=0001-01-01 max=9999-12-31 required value="${r.Tanggal}"></label><button class="wide primary">Simpan transaksi</button></form>`+(i>=0?wide('Hapus transaksi','removeRow('+i+')','out'):''))
}
function removeRow(i){if(confirm('Hapus transaksi ini?'))save({rows:rows().filter((_,j)=>j!==i)})}
function valid(r){return /^\d{4}-\d\d-\d\d$/.test(r.Tanggal)&&date(r.Tanggal).toLocaleDateString('sv-SE')===r.Tanggal&&['Pengeluaran','Pemasukan'].includes(r.Jenis)&&Number.isSafeInteger(r.Jumlah)&&r.Jumlah>0&&[r.Nama,r.Kategori].every(v=>v?.trim()&&!/^[=+@-]/.test(v.trim()))}
function submitRow(f,i){let r=Object.fromEntries(new FormData(f));r.Jumlah=rupiahValue(r.Jumlah);if(!valid(r))return alert('Periksa isian. Nama dan kategori tidak boleh diawali = + - @');let a=[...rows()];if(i<0)a.unshift(r);else a[i]=r;save({rows:a})}
const columns=['Tanggal','Nama','Kategori','Jenis','Jumlah','Rekening'],csv=cashCSV
async function save(change){
if(source)return
let next={...state,...change}
try{localStorage.setItem(key,JSON.stringify(next))}catch{return alert('Penyimpanan penuh. Data belum tersimpan.')}
state=next;d.close();render();toast('Tersimpan di browser')
if(file&&(change.rows||change.moves||change.accounts))await sync()
}
async function sync(){
try{let actual=await (await file.getFile()).text();if(actual!==last)throw Error();let data=csv(rows()),stream=await file.createWritable();await stream.write(data);await stream.close();last=data.slice(1);toast('CSV tersimpan')}catch{file=null;render();alert('Koneksi dihentikan karena file berubah atau gagal ditulis. Data browser tetap tersedia. Periksa CSV sebelum menghubungkan ulang.')}}
async function connect(){
if(state.demo)return alert('Hapus data contoh terlebih dahulu.')
try{let h=await showSaveFilePicker({suggestedName:'Saku.csv',types:[{description:'CSV',accept:{'text/csv':['.csv']}}]});let old=await (await h.getFile()).text();if(old&&old!==csv(rows()).slice(1))return alert('Pilih nama file baru agar file lama tetap aman.');file=h;last=old;await sync();render()}catch(e){if(e.name!=='AbortError')alert('Gagal membuka file')}}
function download(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv(rows())],{type:'text/csv'}));a.download='Saku-'+today+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
initSavings()
initCash()
setupOverview()
render()
startSource()
resumeJobs()
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js')
