const sourceKey='saku:sheet:'+location.pathname
let source=localStorage.getItem(sourceKey),live=false,loading=false,errorText='',lastRead='',order='Tanggal',desc=true,offset=0,query='',catFilter='',payFilter='',monthFilter=''
const spreadsheet=()=> 'https://docs.google.com/spreadsheets/d/'+source
const clean=v=>String(v??'').trim()
async function readRange(sheet,range){
 const u=new URL(spreadsheet()+'/gviz/tq')
 u.search=new URLSearchParams({sheet,range,headers:0})
 const res=await fetch(u,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)})
 if(!res.ok)throw Error()
 const t=await res.text(),data=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1))
 return data.table.rows.map(r=>data.table.cols.map((_,j)=>r.c[j]?.v??''))
}
function unpack(raw,plus){
 return raw.filter(r=>r[0]!=='').map(r=>{
 const [_,year,mo,day]=/^Date\((\d+),(\d+),(\d+)/.exec(r[0])||[]
 const jumlah=r[plus?6:4]
 if(!year||typeof jumlah!=='number')throw Error()
 return {Tanggal:[year,String(+mo+1).padStart(2,'0'),day.padStart(2,'0')].join('-'),Nama:clean(r[plus?3:1]),Kategori:clean(r[2])||'Tanpa kategori',Rekening:clean(r[plus?5:3])||'Tanpa metode',Jumlah:jumlah,Jenis:plus?'Pemasukan':'Pengeluaran',Periode:plus?clean(r[1]):'',Extra:clean(r[plus?4:5])}
 })
}
function liveKeys(raw){
 const col=i=>[...new Set(raw.map(r=>clean(r[i])).filter(Boolean))]
 const refs=[col(0),col(8)],keys=[col(2),col(4),col(6)]
 if(!refs[0].length||!keys[0].length)throw Error('Key belum lengkap')
 return {refs,keys}
}
async function refreshSheet(){
 if(loading||!source)return
 loading=true
 if(!live)render()
 try{
 const income='✏️ Pemasukan',expense='✏️ Pengeluaran',saving='✏️ Tabungan'
 const [k,a,b,bankNames,bankAmounts,potNames,potAmounts,savedRows,fxRows,plans,report]=await Promise.all([...[['🔑 Key','B7:J'],[income,'B31:H'],[expense,'B9:G'],[income,'B8:I8'],[income,'B9:I9'],[saving,'B8:G8'],[saving,'B9:G9'],[saving,'B31:H'],['🗄️ Aset','B8:C8']].map(v=>readRange(...v)),readBudgets(),readReport()])
 const {refs,keys}=liveKeys(k)
 const balances=(labels,nums)=>labels[0].flatMap((v,i)=>{
 if(!v)return []
 if(typeof nums[0][i]!=='number')throw Error()
 return [{name:clean(v),current:nums[0][i]}]
 })
 const [sgd,converted]=fxRows[0]||[]
 if(!Number.isFinite(sgd)||!Number.isFinite(converted))throw Error('SGD')
 const savings=balances(potNames,potAmounts).filter(p=>!['emas','sgd','sdg'].includes(channelKey(p.name)))
 savings.push({name:'SGD',foreign:sgd,current:converted})
 const updated={savingEntries:unpack(savedRows,true).filter(r=>channelKey(r.Kategori)!=='emas').map(r=>({...r,Rekening:r.Rekening==='Tanpa metode'?'Sumber tidak tercatat':r.Rekening})),name:state.name,demo:false,keys,refs,accounts:balances(bankNames,bankAmounts),pots:savings.map(p=>({...p,log:[]})),rows:[...unpack(a,true),...unpack(b,false)],moves:[],plans,report,budgetLines:plans.lines,limit:1}
 if(!updated.rows.length)throw Error()
 state=updated;file=null;live=true;checkIncoming();lastRead=new Date().toLocaleTimeString('id-ID');errorText=''
 }catch(e){errorText='Gagal membaca Google Sheets. Periksa koneksi, tautan dan izin baca.'}
 finally{loading=false;if(!d.open&&!document.activeElement.matches('input,select'))redrawLive()}
}
function statusLine(){
 return '<div class="sync row"><small>'+esc(errorText|| (loading?'Memuat Google Sheets…':'Google Sheets · '+lastRead))+(errorText&&live?' Data terakhir '+lastRead:'')+'</small>'+btn('Muat ulang','refreshSheet()')+'</div>'
}
function linkPanel(){
 return '<section class=box><h3>Google Sheets</h3>'+(source?statusLine()+'<p>Pencatatan langsung melalui Saku. Pembaruan otomatis setiap 60 detik saat aplikasi aktif.</p>'+wide('Buka spreadsheet','openBook()')+wide('Kembali ke data lokal','disconnectSheet()'):'<p>Tautan disimpan hanya di browser ini. Fitur ini memerlukan akses baca tanpa login.</p><form onsubmit="event.preventDefault();connectSheet(this.link.value)"><input type=url name=link required placeholder="Tautan Google Sheets"><button class="wide primary">Hubungkan</button></form>')+'</section>'
}
function openBook(){window.open(spreadsheet()+'/edit','_blank','noopener,noreferrer')}
function connectSheet(link){
 const id=link.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/)?.[1]
 if(!id)return alert('Periksa tautan spreadsheet.')
 localStorage.setItem(sourceKey,id);location.reload()
}
function disconnectSheet(){localStorage.removeItem(sourceKey);location.reload()}
function liveKey(){
 return ['Akun bank',...groups].map((t,i)=>head(t)+'<div class=tags>'+[state.refs[0],...state.keys,state.refs[1]][i].map(v=>'<span>'+esc(v)+'</span>').join('')+'</div>').join('')
}
function balancesPage(){
 let cash=page!==7,saving=page!==8
 return '<section class="box summary"><small>'+pages[page]+'</small><h1>'+rp((cash?cashTotal():0)+(saving?totalSaved():0))+'</h1></section>'+(cash?head('Rekening kas')+'<section class="box list">'+metrics(cashAccounts().map(a=>a.name),cashAccounts().map(cashBalance))+'</section>':'')+(saving?head('Saldo tabungan')+'<section class="box list">'+metrics(pots().map(p=>p.name),pots().map(balance))+'</section>':'')
}
async function readReport(){
 const tab='📊 Laporan'
 try{
  const [data,monthCell,yearCell]=await Promise.all(['B17:O100','O2','O3'].map(range=>readRange(tab,range)))
  const monthNumber=Array.from({length:12},(_,i)=>new Date(2026,i,1).toLocaleString('id-ID',{month:'long'})).findIndex(v=>cleanBadge(v)===cleanBadge(clean(monthCell[0][0])))+1
  if(!monthNumber||!Number(yearCell[0][0]))return null
  const entries=data.filter(r=>r[1]&&['Kebutuhan','Keinginan'].includes(clean(r[0]||r[4]))).map(r=>({group:clean(r[0]||r[4]),name:clean(r[1]),limit:Number(r[5])||0,spent:Number(r[7])||0,ratio:typeof r[13]==='number'?r[13]:null}))
  return entries.length?{period:yearCell[0][0]+'-'+String(monthNumber).padStart(2,'0'),entries}:null
 }catch{return null}
}
let reportView=0
function useSheetReport(){return state.report?.period===m}
function reportRows(){
 const amounts=new Map()
 for(const r of rows())if(!inc(r)&&within(r.Tanggal,m)){
  const k=cleanBadge(r.Kategori)
  amounts.set(k,(amounts.get(k)||0)+r.Jumlah)
 }
 const direct=useSheetReport()?new Map(state.report.entries.map(r=>[cleanBadge(r.group)+'|'+cleanBadge(r.name),r])):null
 const categories=live?state.plans?.entries?.[m]||[]:state.keys.slice(1,3).flatMap((a,i)=>a.map(name=>({group:groups[i+1],name,limit:state.budgetLines?.[m]?.get(cleanBadge(name))??null})))
 return categories.map(({name,group,limit})=>{
  const fromReport=direct?.get(cleanBadge(group)+'|'+cleanBadge(name))
  return {name,group,limit,spent:fromReport?.spent??amounts.get(cleanBadge(name))??0}
 })
}
function usageCard({name,limit,spent,ratio}){
 const value=limit>0?(ratio??spent/limit):null
 const label=limit===null?'Tanpa data':value===null?'Tanpa alokasi':(value*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%'
 const style=value===null?'neutral':value>=1?'high':value>=.7?'mid':'low'
 return `<article class="usage ${style}"><div class=row><b>${esc(name)}</b><span>${hide?'•••':label}</span></div>
 <div class=figures><div><small>Alokasi</small><strong>${limit===null?'—':rp(limit)}</strong></div><div><small>Realisasi</small><strong>${rp(spent)}</strong></div></div>
 ${value===null||hide?'':bar(Math.max(0,value*100))}</article>`
}
function liveReport(){
 const entries=reportRows(),direct=useSheetReport()
 const options=['Semua','Kebutuhan','Keinginan']
 let s='<small class=reportDate>'+rangeText(m)+'</small>'
 s+='<div class=reportTabs>'+options.map((v,i)=>'<button aria-pressed="'+(i===reportView)+'" onclick="reportView='+i+';render()">'+v+'</button>').join('')+'</div>'
 s+='<small class=reportSource>'+(direct?'Alokasi Anggaran · realisasi Laporan':'Alokasi Anggaran · realisasi Pengeluaran')+'</small>'
 const grouped=new Map()
 for(const entry of entries){
 const id=cleanBadge(entry.group)
 if(reportView&&id!==cleanBadge(options[reportView]))continue
 if(!grouped.has(id))grouped.set(id,[])
 grouped.get(id).push(entry)
 }
 for(const [id,items] of grouped){
 s+=head(I(id==='kebutuhan'?'house':'heart')+' '+esc(items[0].group||'Lainnya'),'<small>'+items.length+' pos</small>')+'<section class=usageGroup>'+items.map(usageCard).join('')+'</section>'
 }
 return s+(grouped.size?'':empty)+(live?statusLine():'')
}
let kindFilter='',filtersOpen=false,photosOnly=false
const sortNames={Tanggal:'Tanggal',Kategori:'Kategori',Rekening:'Pembayaran',Jumlah:'Nominal'}
const symbol=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>'
const filterIcon=symbol('<path d="M3 6h5m4 0h9M3 18h10m4 0h4"/><circle cx="10" cy="6" r="2.5"/><circle cx="15" cy="18" r="2.5"/>')
const photoIcon=symbol('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="m3 18 5-5 3 3 5-6 5 6"/>')
function receipt(r){
 if(!r||inc(r)||!r.Extra)return ''
 try{
 const url=new URL(r.Extra)
 if(url.origin!=='https://drive.google.com')return ''
 const id=url.pathname.match(/^\/file\/d\/([\w-]+)/)?.[1]||url.searchParams.get('id')||''
 return /^[\w-]+$/.test(id)?id:''
 }catch{return ''}
}
function previewReceipt(i){
 const id=receipt(rows()[i])
 if(!id)return
 const base='https://drive.google.com/file/d/'+id+'/'
 modal('Foto pengeluaran','<iframe title="Pratinjau foto" src="'+base+'preview" referrerpolicy="no-referrer" allowfullscreen></iframe><a class="drive" target="_blank" rel="noopener noreferrer" href="'+base+'view">Buka di Google Drive ↗</a>')
 d.onclose=()=>{d.querySelector('iframe')?.remove();d.onclose=null}
}
function photoButton(i){
 return receipt(rows()[i])?btn(photoIcon+' Foto','previewReceipt('+i+')','photo'):''
}
function resetLedger(){
 kindFilter='';reportView=0;filtersOpen=photosOnly=false;offset=0;query=catFilter=payFilter=monthFilter='';order='Tanggal';desc=true
}
function ledger(plus){
 const a=page===1?period():rows().filter(r=>inc(r)===plus)
 const select=(field,all,v,action)=>'<select aria-label="'+all+'" onchange="'+action+'=this.value;drawLedger(true)"><option value="">'+all+'</option>'+[...new Set(field)].sort((a,b)=>a.localeCompare(b,'id')).map(k=>'<option '+(v===k?'selected':'')+'>'+esc(k)+'</option>').join('')+'</select>'
 return `<div class="row find"><input type=search placeholder="Cari keterangan atau kategori" aria-label="Cari keterangan" value="${esc(query)}" oninput="query=this.value;drawLedger(true)"><button class="filterToggle" aria-expanded="${filtersOpen}" aria-controls="choices" onclick="filtersOpen=!filtersOpen;render()">${filterIcon} Filter<span id="filterCount"></span></button></div>
 <section id=choices ${filtersOpen?'':'hidden'}>
 <div class=row>${select(a.map(r=>r.Kategori),'Semua kategori',catFilter,'catFilter')}${select(a.map(r=>r.Rekening),'Semua metode',payFilter,'payFilter')}</div>
 ${page===1?select(['Pemasukan','Pengeluaran'],'Semua jenis',kindFilter,'kindFilter'):select(a.map(r=>r.Tanggal.slice(0,7)),'Semua bulan',monthFilter,'monthFilter')}
 <div class=row><label for=sortField>Urutkan</label><select id=sortField onchange="order=this.value;desc=order==='Tanggal'||order==='Jumlah';offset=0;render()">${Object.entries(sortNames).map(([v,t])=>'<option value="'+v+'" '+(v===order?'selected':'')+'>'+t+'</option>').join('')}</select><button aria-label="Balik urutan" class=direction onclick="desc=!desc;offset=0;render()">${desc?'↓':'↑'}</button></div>
 ${plus?'':'<label class=check><input type=checkbox '+(photosOnly?'checked':'')+' onchange="photosOnly=this.checked;drawLedger(true)">Hanya yang ada foto</label>'}
 <div class=row>${btn('Atur ulang','resetLedger();filtersOpen=true;render()')}${btn('Tutup filter','filtersOpen=false;render()','primary')}</div></section>
 <div id=ledger></div>${live?statusLine():''}`
}
function entryCards(a){
 const palette=badgePalette()
 return a.map(r=>{
 const i=rows().indexOf(r)
 return `<article class=entry><button class=record onclick="edit(${i})"><span class="line"><b>${esc(r.Nama||r.Kategori)}</b><strong class="${inc(r)?'in':'out'}">${inc(r)?'+':'−'}${rp(r.Jumlah)}</strong></span>${recordBadges(r,palette)}</button><div class="row foot"><small>${fmt(r.Tanggal,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</small>${photoButton(i)}</div></article>`
 }).join('')||'<section class=box>Tidak ada transaksi yang cocok.</section>'
}
function turnLedger(delta){offset+=delta;drawLedger();window.scrollTo(0,0)}
function drawLedger(reset){
 if(reset)offset=0
 const plus=page===11,a=rows().filter(r=>(page===1?(r.Tanggal.startsWith(m)&&(!kindFilter||r.Jenis===kindFilter)):inc(r)===plus)&&(!catFilter||catFilter===r.Kategori)&&(!payFilter||payFilter===r.Rekening)&&r.Tanggal.startsWith(monthFilter)&&(r.Nama+' '+r.Kategori+' '+r.Rekening).toLowerCase().includes(query.toLowerCase())&&(!photosOnly||receipt(r)))
 const cmp=new Intl.Collator('id',{numeric:true,sensitivity:'base'})
 a.sort((x,y)=>(desc?-1:1)*(order==='Jumlah'?x.Jumlah-y.Jumlah:cmp.compare(x[order],y[order]))||y.Tanggal.localeCompare(x.Tanggal))
 if(offset>=a.length)offset=0
 const count=[kindFilter,catFilter,payFilter,monthFilter,photosOnly].filter(Boolean).length
 $('#filterCount').textContent=count?' · '+count:''
 $('#ledger').innerHTML='<div class="row caption"><small>'+a.length.toLocaleString('id-ID')+' transaksi</small><small>'+sortNames[order]+(desc?' ↓':' ↑')+'</small></div>'+entryCards(a.slice(offset,offset+30))+(a.length>30?'<div class=flex><button '+(!offset?'disabled':'')+' onclick="turnLedger(-30)">‹</button><small>'+(offset+1)+'–'+Math.min(a.length,offset+30)+' dari '+a.length+'</small><button '+(offset+30>=a.length?'disabled':'')+' onclick="turnLedger(30)">›</button></div>':'')
}
function dailyCalendar(a){
 const marks=new Map()
 for(const r of a)marks.set(r.Tanggal,(marks.get(r.Tanggal)||0)|(inc(r)?1:2))
 const selected=a.filter(r=>r.Tanggal===day)
 let grid='Sen Sel Rab Kam Jum Sab Min'.split(' ').map(t=>'<small>'+t+'</small>').join('')+'<span></span>'.repeat((date(m+'-01').getDay()+6)%7)
 for(let n=1;n<=new Date(+m.slice(0,4),+m.slice(5),0).getDate();n++){
 const t=m+'-'+String(n).padStart(2,'0'),bits=marks.get(t)||0
 grid+='<button aria-label="'+t+'" aria-pressed="'+(day===t)+'" class="'+(day===t?'sel ':'')+(t===today?'today':'')+'" onclick="day=\''+t+'\';render()">'+n+'<span class=dots>'+((bits&1)?'<i></i>':'')+((bits&2)?'<i class=spent></i>':'')+'</span></button>'
 }
 return '<section class="box"><div class=cal>'+grid+'</div><div class=legend><i></i>Pemasukan <i class=spent></i>Pengeluaran</div></section>'+head(fmt(day,{dateStyle:'medium'}),'<small>'+selected.length+' transaksi</small>')+(selected.length?entryCards(selected):'<section class=box>Tidak ada transaksi pada tanggal ini.</section>')+(live?statusLine():'')
}
function showRecord(i){
 if(i<0)return openBook()
 const r=rows()[i]
 modal(r.Jenis,'<h2>'+rp(r.Jumlah)+'</h2>'+recordBadges(r,badgePalette())+[['Tanggal',fmt(r.Tanggal,{dateStyle:'long'})],['Keterangan',r.Nama],['Lampiran',receipt(r)?'':r.Extra]].filter(x=>x[1]).map(([k,v])=>'<p><small>'+k+'</small>'+esc(v)+'</p>').join('')+photoButton(i))
}
function startSource(){
 if(!source)return
 refreshSheet()
 setInterval(()=>{if(!document.hidden&&!d.open&&!document.activeElement.matches('input,select'))refreshSheet()},60000)
 document.addEventListener('visibilitychange',resumeSync);window.addEventListener('focus',resumeSync);window.addEventListener('pageshow',resumeSync)
}
function redrawLive(){render()}
function parseYears(data){
 const plans={lines:{},entries:{},years:[],issues:[]}
 const first=data[0]||[]
 first.forEach((title,start)=>{
  const yr=clean(title).match(/^anggaran\s+(20\d{2})\b/i)?.[1]
  if(!yr)return
  if(plans.years.includes(yr)){plans.issues.push('Ada dua tabel '+yr+'. Tabel pertama digunakan.');return}
  const section=data.findIndex(r=>clean(r[start]).toLocaleLowerCase('id-ID').includes('daftar anggaran'))
  if(section<0||start+12>=first.length){plans.issues.push('Periksa Daftar Anggaran dan 12 bulan untuk '+yr+'.');return}
  const otherTotals=data.slice(0,section).filter(r=>cleanBadge(clean(r[start]))==='total')
  const budget=[];let group=''
  for(const row of data.slice(section+1)){
   const name=clean(row[start]),label=cleanBadge(name)
   if(label==='sub-total'||label==='sub-total anggaran')break
   if(label==='kebutuhan'||label==='keinginan'){group=name;continue}
   if(!group||!name||label==='total')continue
   budget.push({group,name,values:Array.from({length:12},(_,i)=>{
    const value=row[start+i+1]
    return value===''||value===null||value===undefined?0:Number(value)
   })})
  }
  if(!budget.some(r=>r.group==='Kebutuhan')||!budget.some(r=>r.group==='Keinginan')){plans.issues.push('Periksa kelompok Kebutuhan dan Keinginan untuk '+yr+'.');return}
  plans.years.push(yr)
  for(let i=1;i<=12;i++){
   const key=yr+'-'+String(i).padStart(2,'0')
   const lines=new Map()
   const entries=budget.map(({group,name,values})=>({group,name,limit:values[i-1]}))
   for(const {name,limit} of entries)lines.set(cleanBadge(name),limit)
   plans.entries[key]=entries
   plans.lines[key]=lines
   const sums=group=>entries.filter(r=>r.group===group).reduce((total,r)=>total+r.limit,0)
   plans[key]=[Number(otherTotals[0]?.[start+i])||0,sums('Kebutuhan'),sums('Keinginan'),Number(otherTotals[1]?.[start+i])||0]
   if(!entries.every(r=>Number.isFinite(r.limit)))plans.issues.push('Periksa nominal '+key+'.')
  }
 })
 return plans
}
async function readBudgets(){
 try{
  const data=await readRange('✏️ Anggaran','B6:ZZ100')
  if(data.length)return parseYears(data)
 }catch{}
 try{return parseYears(await readRange('✏️ Anggaran','B6:AB58'))}catch{return parseYears([])}
}
function yearPanel(){
 const {years,issues}=state.plans
 return '<section class=box><h3>Anggaran tahunan</h3><div class=tags style="margin:12px 0">'+years.map(y=>btn(y,"go(6);m='"+y+"-'+m.slice(5);render()",'active')).join('')+'</div><small>'+(years.length?'Ketuk tahun untuk membuka anggaran.':'Belum ada tahun yang terbaca.')+' Salin tabel ke kanan, ubah judul di baris 6 menjadi Anggaran '+(Math.max(...years,Number(currentCycle().slice(0,4)))+1)+', pertahankan 12 bulan dan keempat baris Total.</small>'+issues.map(v=>'<p>'+esc(v)+'</p>').join('')+'</section>'
}
function sheetBudget(){
 const entries=live?state.plans?.entries?.[m]||[]:state.keys.slice(1,3).flatMap((a,i)=>a.map(name=>({group:groups[i+1],name,limit:state.budgetLines?.[m]?.get(cleanBadge(name))||0})))
 let s='<small class=reportDate>'+rangeText(m)+'</small>'
 if(!entries.length)return s+'<section class="box">Daftar anggaran untuk periode ini belum tersedia di tab Anggaran.</section>'+(live?statusLine():'')
 for(const [group,icon] of [['Kebutuhan','house'],['Keinginan','heart']]){
  const items=entries.filter(r=>r.group===group),total=items.reduce((sum,r)=>sum+r.limit,0)
  s+='<section class="box budgetList"><div class="budgetListHeader"><span class="budgetListIcon">'+I(icon)+'</span><div><small>DAFTAR ANGGARAN</small><h2>'+group+'</h2><small>'+items.length+' pos</small></div><strong>'+rp(total)+'</strong></div>'
  s+=items.map(({name,limit})=>'<div class="budgetLine"><span>'+esc(name)+'</span><strong>'+rp(limit)+'</strong></div>').join('')+'</section>'
 }
 return s+(live?statusLine():'')
}
const assetStyles={
 reksadana:['#d2efe3','#185546','chart-pie'],
 saham:['#dbe6ff','#233e83','<path d="M3 20h18M5 16v-4m6 4V9m6 7V5M3 8l6-5 4 2 6-4"/>'],
 emas:['#ffe6a5','#794409','<path d="M6 7h12l4 10H2ZM4 12h16M9 7l-2 5m8-5 2 5"/>'],
 bitcoin:['#ffd6b4','#8b3b09','₿'],
 tabungantunai:['#e9ddff','#56358a','wallet'],
 sgd:['#ffcfd5','#882943','S$']
}
function assetStyle(name,i=0){
 const k=channelKey(name)
 return Object.hasOwn(assetStyles,k)?assetStyles[k]:['hsl('+((i*137+340)%360)+' 75% 91%)','#50392e','briefcase']
}
function assetMark(icon){
 return icon.startsWith('<')?symbol(icon):icon.length<=2?icon:I(icon)
}
function savingsOverview(){
 const total=totalSaved()
 let s='<section class="hero savingHero"><div>Total tabungan '+btn(I(hide?'eye-off':'eye'),'hide=!hide;render()')+'</div><div class=money>'+rp(total)+'</div><div class=allocation>'+pots().map((p,i)=>'<div style="background:'+assetStyle(p.name,i)[1]+';width:'+(total>0&&!hide?Math.max(0,100*balance(p)/total):0)+'%"></div>').join('')+'</div></section>'
 s+=head('Pos tabungan',live?'':btn('Kelola pos','go(7)'))+'<div class="cashGrid">'+pots().map((p,i)=>{
  const [bg,fg,icon]=assetStyle(p.name,i)
  return `<button class="bankCard assetTile" style="background-color:${bg};color:${fg}" onclick="selectPot(${i})"><span class=bankName><span class=brand>${assetMark(icon)}</span>${esc(p.name)}</span><span class="assetAmounts">${p.foreign==null?'':'<b class="foreign">'+(hide?'S$ ••••••':'S$ '+p.foreign.toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}))+'</b>'}<strong>${rp(balance(p))}</strong></span></button>`
 }).join('')+'</div>'
 const data=savingRecords()
 const options=[...new Set([...pots().map(p=>p.name),...data.map(r=>r.Kategori)])]
 return s+head('Riwayat tabungan',live?btn('＋ Catat tabungan','beginSaving()','primary'):'')+`<div class="row savingsSearch"><input aria-label="Cari tabungan" type=search placeholder="Cari transaksi" value="${esc(query)}" oninput="query=this.value;offset=0;drawSavings()"><select aria-label="Filter pos tabungan" onchange="catFilter=this.value;offset=0;drawSavings()"><option value="">Semua pos</option>${options.map(k=>'<option '+(catFilter===k?'selected':'')+'>'+esc(k)+'</option>').join('')}</select></div><div id="savingRows"></div>`+(live?statusLine():'')
}
function savingRecords(){
 return live?state.savingEntries:pots().flatMap(p=>p.log.map(e=>({Kategori:p.name,Nama:e.value<0?'Penarikan':'Setoran',Tanggal:e.date,Jumlah:e.value})))
}
function selectPot(i){
 catFilter=pots()[i].name;query='';offset=0;render()
 $('.savingsSearch').scrollIntoView({block:'start'})
}
function nextSavings(n){offset+=n;drawSavings();$('.savingsSearch').scrollIntoView({block:'start'})}
function drawSavings(){
 const a=savingRecords().filter(r=>(!catFilter||catFilter===r.Kategori)&&[r.Nama,r.Kategori,r.Rekening,r.Periode].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>b.Tanggal.localeCompare(a.Tanggal))
 if(offset>=a.length)offset=0
 $('#savingRows').innerHTML='<small class=caption>'+a.length+' transaksi · Terbaru dahulu</small>'+a.slice(offset,offset+20).map(r=>{
  const [bg,fg,icon]=assetStyle(r.Kategori,Math.max(0,pots().findIndex(p=>p.name===r.Kategori)))
  const channel=channelKey(r.Rekening||''),[, ,brand,mark]=Object.hasOwn(channels,channel)?channels[channel]:[]
  return `<article class="entry savingEntry"><div class=line><span class="chip category" style="background:${bg};color:${fg}">${assetMark(icon)} ${esc(r.Kategori)}</span><strong>${rp(r.Jumlah)}</strong></div><p>${esc(r.Nama||'Tanpa keterangan')}${r.Extra?' · '+esc(r.Extra):''}</p><div class="row foot"><small>${fmt(r.Tanggal,{dateStyle:'medium'})}${r.Periode?'<br>Periode '+esc(r.Periode):''}</small>${r.Rekening?'<span class="bankName"><span class=brand>'+brandMark(brand,mark)+'</span>'+esc(r.Rekening)+'</span>':''}</div></article>`
 }).join('')+(!a.length?empty:a.length>20?`<div class=flex><button ${offset?'':'disabled'} onclick="nextSavings(-20)">‹</button><small>${offset+1}–${Math.min(offset+20,a.length)} dari ${a.length}</small><button ${offset+20<a.length?'':'disabled'} onclick="nextSavings(20)">›</button></div>`:'')
}
