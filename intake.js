const writeConfigKey=()=>sourceKey+':write:'+source
const pendingKey=()=>sourceKey+':pending:'+source
function writerConfig(){try{return JSON.parse(localStorage.getItem(writeConfigKey()))||{}}catch{return {}}}
function formPanel(){
 const c=writerConfig()
 return `<section class=box><h3>Input langsung ke Sheets</h3><small>${c.url?'Koneksi penulisan sudah diatur.':'Input tersedia setelah layanan penulisan dihubungkan.'}</small><form onsubmit="event.preventDefault();configureWriter(this)"><label>Alamat layanan<input type=url name=endpoint required value="${esc(c.url||'')}" placeholder="https://script.google.com/macros/s/…/exec"></label><label>Kunci akses<input type=password name=access required autocomplete=off value="${esc(c.key||'')}"></label><button class="wide primary">Simpan koneksi</button></form>${c.url?wide('Uji koneksi','testWriter()')+'<p id=writerCheck role=status></p>':''}</section>`
}
function configureWriter(f){
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(f.endpoint.value)||f.access.value.length<32)return alert('Periksa alamat layanan dan kunci akses.')
 localStorage.setItem(writeConfigKey(),JSON.stringify({url:f.endpoint.value,key:f.access.value}));render();toast('Koneksi penulisan tersimpan')
}
let sending=false,watchTimer=0,pingID=''
function pendingIncome(){try{return JSON.parse(localStorage.getItem(pendingKey()))}catch{return null}}
function beginIncome(){beginEntry('Pemasukan')}
function beginExpense(){beginEntry('Pengeluaran')}
function beginTransfer(){beginEntry('Pemindahan Dana')}
function beginSaving(){beginEntry('Tabungan')}
function beginLocalTransaction(){
 modal('Catat transaksi','<small>Mode lokal · catatan tersimpan hanya di browser ini.</small>'+wide('↙ Pemasukan','edit(-1,true)','primary')+wide('↗ Pengeluaran','edit(-1,false)')+wide('◈ Tabungan','movement()')+wide('⇄ Pemindahan Dana','transferForm()'))
}
const rupiahDigits=value=>String(value||'').replace(/\D/g,'').slice(0,14)
const rupiahValue=value=>Number(rupiahDigits(value))
function formatRupiahInput(input){
 const start=input.selectionStart||0,before=rupiahDigits(input.value.slice(0,start)).length,digits=rupiahDigits(input.value)
 input.value=digits?Number(digits).toLocaleString('id-ID'):''
 let cursor=0,count=0;while(cursor<input.value.length&&count<before){if(/\d/.test(input.value[cursor]))count++;cursor++}
 input.setSelectionRange(cursor,cursor)
}
const rupiahInput=(name,value='',required=true)=>`<span class="currencyInput"><span>Rp</span><input ${required?'required':''} name="${name}" type=text inputmode=numeric autocomplete=off maxlength=18 value="${value===''?'':Number(value).toLocaleString('id-ID')}" placeholder="0" oninput="formatRupiahInput(this)"></span>`
function beginTransaction(){
 if(!live)return beginLocalTransaction()
 if(pendingIncome())return showPending()
 modal('Catat transaksi',wide('↙ Pemasukan','beginIncome()','primary')+wide('↗ Pengeluaran','beginExpense()')+wide('◈ Tabungan','beginSaving()')+wide('⇄ Pemindahan Dana','beginTransfer()'))
}
function beginEntry(kind){
 if(pendingIncome())return showPending()
 const transfer=kind==='Pemindahan Dana',expense=kind==='Pengeluaran',saving=kind==='Tabungan'
 const banks=state.refs[0].filter(k=>channelKey(k)!=='bri'),methods=expense?[...new Set([...banks,...state.refs[1]])]:transfer?[...new Set([...banks,'Tabungan Tunai'])]:banks
 const opts=a=>a.map(k=>'<option>'+esc(k)+'</option>').join('')
 const category=saving?state.refs[1].filter(k=>!['emas','sgd','sdg'].includes(channelKey(k))):expense?state.keys.slice(1).flat():state.keys[0]
 modal('Catat '+kind.toLowerCase(),`<form id=incomeForm onsubmit="event.preventDefault();sendIncome(this)"><input type=hidden name=kind value="${kind}"><label>Tanggal transaksi<input type=date required name=when max="${today}" value="${today}"></label>${transfer?'':'<label>'+(saving?'Pos tabungan':expense?'Kategori':'Sumber pemasukan')+'<select name=category>'+opts(category)+'</select></label>'}<label>Keterangan<input required name=description maxlength=200 placeholder="${transfer?'Misalnya pindah saldo ke rekening lain':saving?'Misalnya setoran bulanan':expense?'Misalnya makan siang':'Misalnya gaji bulan ini'}"></label><label>${transfer?'Rekening asal':saving?'Sumber dana':expense?'Metode pembayaran':'Lokasi pemasukan'}<select name=account>${opts(methods)}</select></label><label>${transfer?'Nominal keluar':'Nominal'}${rupiahInput('amount')}</label>${transfer?'<label>Rekening tujuan<select name=toAccount>'+opts(banks)+'</select></label><label>Nominal masuk'+rupiahInput('receivedAmount')+'</label><small>Catat jumlah diterima setelah potongan jika ada.</small>':''}${saving?'<small>Catatan tabungan ini tidak otomatis mengurangi saldo kas.</small>':''}${expense?'<label>Foto bukti (opsional)<input type=file name=photo accept="image/jpeg,image/png"><small>Foto disesuaikan maksimal 1600 piksel dan 2 MB. Tersimpan di Google Drive milikmu.</small></label>':''}<p id=sendState role=status></p><button class="wide primary">Simpan ${kind.toLowerCase()}</button></form>`)
}
async function encodeReceipt(file){
 if(!file)return ''
 if(!['image/jpeg','image/png'].includes(file.type)||file.size>15*1024*1024)throw Error('Gunakan JPG/PNG maksimal 15 MB.')
 const image=await createImageBitmap(file)
 try{
 const scale=Math.min(1,1600/image.width,1600/image.height),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
 const data=canvas.toDataURL('image/jpeg',.82)
 if(data.length>2800000)throw Error('Foto masih terlalu besar. Pilih foto lain.')
 return data
 }finally{image.close()}
}
async function sendIncome(f){
 if(sending||f.dataset.preparing)return
 const c=writerConfig()
 if(!c.url||!c.key){$('#sendState').textContent='Layanan penulisan belum terhubung. Isian belum dikirim.';return}
 const item={kind:f.kind.value,date:f.when.value,category:f.category?.value||'Pemindahan Dana',description:f.description.value.trim(),account:f.account.value,amount:rupiahValue(f.amount.value),id:crypto.randomUUID()}
 if(!item.description||!Number.isSafeInteger(item.amount)||item.amount<=0||item.date>today)return
 if(item.kind==='Pemindahan Dana'){
 item.toAccount=f.toAccount.value;item.receivedAmount=rupiahValue(f.receivedAmount.value)
 if(item.account===item.toAccount||!Number.isSafeInteger(item.receivedAmount)||item.receivedAmount<=0){$('#sendState').textContent='Pilih rekening tujuan berbeda dan nominal masuk yang valid.';return}
 }
 f.dataset.preparing='1';f.querySelector('button').disabled=true
 try{
 item.attachment=await encodeReceipt(f.photo?.files[0])
 localStorage.setItem(pendingKey(),JSON.stringify(item));transmitIncome(item)
 }catch(error){$('#sendState').textContent=error.message||'Gagal menyiapkan kiriman.';delete f.dataset.preparing;f.querySelector('button').disabled=false}
}
function testWriter(){
 const c=writerConfig();if(!c.url||!c.key)return
 if($('#writerCheck'))$('#writerCheck').textContent='Memeriksa koneksi…';pingID=crypto.randomUUID();postWriter({action:'ping',id:pingID});toast('Menguji koneksi penulisan…')
}
function postWriter(item){
 const c=writerConfig()
 let frame=document.querySelector('#sakuWriter')
 if(frame)frame.remove()
 frame=document.createElement('iframe');frame.id=frame.name='sakuWriter';frame.hidden=true;document.body.append(frame)
 const form=document.createElement('form');form.method='POST';form.action=c.url;form.target=frame.name;form.hidden=true
 const input=document.createElement('input');input.name='payload';input.value=JSON.stringify({...item,key:c.key,origin:location.origin});form.append(input);document.body.append(form);form.submit();form.remove()
}
function transmitIncome(item){
 if(sending)return
 sending=true;showPending()
 postWriter(item)
 clearTimeout(watchTimer)
 watchTimer=setTimeout(()=>{sending=false;showPending('Belum ada konfirmasi. Periksa koneksi sebelum mencoba kiriman yang sama.')},45000)
}
function showPending(message='Kiriman sedang diproses melalui Saku - Response.'){
 modal('Status transaksi','<p role=status>'+esc(message)+'</p>'+(!sending?wide('Coba kiriman yang sama','retryIncome()'):'')+'<small>ID yang sama dipakai untuk mencegah kiriman ganda.</small>')
}
function retryIncome(){const item=pendingIncome();if(item)transmitIncome(item)}
function checkIncoming(){}
function scheduleWatch(){}
window.addEventListener('message',async event=>{
 const data=event.data,pending=pendingIncome()
 if(/^https:\/\/[-a-z0-9.]+\.googleusercontent\.com$/.test(event.origin)&&data?.type==='saku-income'&&pingID&&data.id===pingID){pingID='';const message=data.ok?'Koneksi penulisan berhasil':data.error||'Koneksi gagal';if($('#writerCheck'))$('#writerCheck').textContent=message;toast(message);return}
 if(!/^https:\/\/[-a-z0-9.]+\.googleusercontent\.com$/.test(event.origin)||!data||data.type!=='saku-income'||!pending||data.id!==pending.id||!document.querySelector('#sakuWriter'))return
 sending=false;clearTimeout(watchTimer)
 if(!data.ok){showPending(data.error||'Gagal menyimpan.');return}
 localStorage.removeItem(pendingKey());d.close();toast(data.error||'Transaksi tercatat. Memperbarui data…')
 await refreshSheet()
 setTimeout(()=>{if(!document.hidden&&!d.open)refreshSheet()},4000)
})
function incomePrompt(){
 const expense=page===12,label=expense?'Pengeluaran':'Pemasukan',action=expense?'beginExpense()':'beginIncome()'
 return `<section class="box intake"><div class=row><h3>${I(expense?'arrow-up-right':'arrow-down-left')} ${label}</h3>${btn(pendingIncome()?'Periksa kiriman':'＋ '+label,pendingIncome()?'showPending()':action,'primary')}</div><small>Catat transaksi dan pilih tanggal langsung di Saku.</small></section>`
}
function resumeSync(){if(source&&!document.hidden&&!loading){clearTimeout(resumeSync.timer);resumeSync.timer=setTimeout(()=>{refreshSheet();scheduleWatch()},350)}}
