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
const jobsKey=()=>sourceKey+':jobs:'+source
let jobs=[],activeJobId='',watchTimer=0,pingID='',workerOpen=false
const jobBusy=j=>['preparing','queued','sending'].includes(j.status)
const jobProblem=j=>['failed','uncertain'].includes(j.status)
function persistJobs(){
 const unfinished=jobs.filter(j=>j.status!=='success'),finished=jobs.filter(j=>j.status==='success').slice(-10)
 jobs=[...unfinished,...finished].sort((a,b)=>a.createdAt-b.createdAt)
 localStorage.setItem(jobsKey(),JSON.stringify(jobs))
}
function resumeJobs(){
 try{jobs=JSON.parse(localStorage.getItem(jobsKey()))||[];if(!Array.isArray(jobs))jobs=[]}catch{jobs=[]}
 const legacy=(()=>{try{return JSON.parse(localStorage.getItem(pendingKey()))}catch{return null}})()
 if(legacy?.id&&!jobs.some(j=>j.id===legacy.id))jobs.push({...legacy,status:'uncertain',error:'Kiriman lama belum terkonfirmasi. Periksa Saku - Response sebelum mencoba ulang.',createdAt:Date.now()})
 jobs.forEach(j=>{if(j.status==='sending'){j.status='uncertain';j.error='Aplikasi ditutup saat mengirim. Periksa Saku - Response sebelum mencoba ulang.'}else if(j.status==='preparing'){j.status='failed';j.error='Foto belum selesai disiapkan. Coba lagi.'}})
 try{persistJobs();if(legacy)localStorage.removeItem(pendingKey())}catch{}
 if(jobs.some(jobProblem))workerOpen=true
 updateWorkerUI();processQueue()
}
const workerGlyph='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>'
function workerControl(){
 const busy=jobs.filter(jobBusy).length,problems=jobs.filter(jobProblem).length,latest=jobs.at(-1)
 const state=busy?'working':problems?'problem':latest?.status==='success'?'done':'idle'
 const label=busy?busy+' transaksi diproses':problems?problems+' transaksi perlu diperiksa':latest?.status==='success'?'Transaksi terakhir berhasil':'Belum ada proses transaksi'
 return `<button id="workerControl" class="workerButton ${state}" type=button aria-label="${label}" title="Proses transaksi" onclick="toggleWorker()">${workerGlyph}${busy||problems?'<span class=workerCount>'+Math.min(9,busy+problems)+'</span>':state==='done'?'<span class=workerCheck>✓</span>':''}</button>`
}
const workerStateText=j=>({preparing:'Menyiapkan foto…',queued:'Menunggu giliran',sending:'Mengirim ke Sheets…',uncertain:'Belum terkonfirmasi',failed:'Gagal',success:'Berhasil'})[j.status]||'Perlu diperiksa'
function workerPanelContent(){
 const cards=[...jobs].reverse().map(j=>`<article class="workerJob ${j.status}"><div class=row><b>${esc(j.kind)}</b><span>${workerStateText(j)}</span></div><p>${esc(j.description||'Transaksi')} · ${rp(j.amount||0)}</p><small>${esc(j.date||'')} · ID ${esc(j.id||'tidak tersedia')}</small>${j.error?`<p class=workerError role=alert>${esc(j.error)}</p>`:''}${jobProblem(j)?`<button class="workerRetry" onclick="retryJob('${j.id}')">Coba lagi dengan ID yang sama</button>`:''}</article>`).join('')
 return `<div class="row workerTitle"><h3>Proses transaksi</h3><button aria-label="Tutup proses" onclick="toggleWorker()">${I('x')}</button></div>${cards||'<p>Belum ada transaksi yang dikirim.</p>'}${jobs.some(j=>j.status==='success')?'<button class="workerClear" onclick="clearCompletedJobs()">Bersihkan yang selesai</button>':''}`
}
function updateWorkerUI(){
 const current=document.querySelector('#workerControl')
 if(current)current.outerHTML=workerControl()
 const panel=document.querySelector('#workerPanel')
 if(panel){panel.hidden=!workerOpen;if(workerOpen)panel.innerHTML=workerPanelContent()}
}
function toggleWorker(){workerOpen=!workerOpen;updateWorkerUI()}
function clearCompletedJobs(){jobs=jobs.filter(j=>j.status!=='success');persistJobs();updateWorkerUI()}
function enqueueJob(item){
 const job={...item,status:'queued',error:'',createdAt:Date.now()}
 jobs.push(job)
 try{persistJobs()}catch(error){jobs=jobs.filter(j=>j!==job);throw Error('Penyimpanan browser penuh. Foto atau transaksi belum dikirim.')}
 updateWorkerUI();processQueue()
}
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
 modal('Catat transaksi',wide('↙ Pemasukan','beginIncome()','primary')+wide('↗ Pengeluaran','beginExpense()')+wide('◈ Tabungan','beginSaving()')+wide('⇄ Pemindahan Dana','beginTransfer()'))
}
let keyReadBusy=false
async function beginEntry(kind){
 if(keyReadBusy)return
 keyReadBusy=true
 try{
  toast('Memuat pilihan terbaru dari Key…')
  const current=liveKeys(await readRange('🔑 Key','B7:J'))
  state.keys=current.keys;state.refs=current.refs
 }catch{
  alert('Key terbaru belum dapat dibaca. Periksa koneksi lalu coba lagi agar pilihan input sesuai spreadsheet.')
  return
 }finally{keyReadBusy=false}
 const transfer=kind==='Pemindahan Dana',expense=kind==='Pengeluaran',saving=kind==='Tabungan'
 const banks=state.refs[0].filter(k=>channelKey(k)!=='bri'),methods=expense?[...new Set([...banks,...state.refs[1]])]:transfer?[...new Set([...banks,'Tabungan Tunai'])]:banks
 const opts=a=>a.map(k=>'<option>'+esc(k)+'</option>').join('')
 const category=saving?state.refs[1].filter(k=>!['emas','sgd','sdg'].includes(channelKey(k))):expense?state.keys.slice(1).flat():state.keys[0]
 modal('Catat '+kind.toLowerCase(),`<form id=incomeForm onsubmit="event.preventDefault();sendIncome(this)"><input type=hidden name=kind value="${kind}"><label>Tanggal transaksi<input type=date required name=when max="${today}" value="${today}"></label>${transfer?'':'<label>'+(saving?'Pos tabungan':expense?'Kategori':'Sumber pemasukan')+'<select name=category>'+opts(category)+'</select></label>'}<label>Keterangan<input required name=description maxlength=200 placeholder="${transfer?'Misalnya pindah saldo ke rekening lain':saving?'Misalnya setoran bulanan':expense?'Misalnya makan siang':'Misalnya gaji bulan ini'}"></label><label>${transfer?'Rekening asal':saving?'Sumber dana':expense?'Metode pembayaran':'Lokasi pemasukan'}<select name=account>${opts(methods)}</select></label><label>${transfer?'Nominal keluar':'Nominal'}${rupiahInput('amount')}</label>${transfer?'<label>Rekening tujuan<select name=toAccount>'+opts(banks)+'</select></label><label>Nominal masuk'+rupiahInput('receivedAmount')+'</label><small>Catat jumlah diterima setelah potongan jika ada.</small>':''}${saving?'<small>Catatan tabungan ini tidak otomatis mengurangi saldo kas.</small>':''}${expense?'<label>Foto bukti (opsional)<input type=file name=photo accept="image/*"><small>Foto otomatis dikompresi menjadi JPG sebelum dikirim. Tersimpan di Google Drive milikmu.</small></label>':''}<p id=sendState role=status></p><button class="wide primary">Simpan ${kind.toLowerCase()}</button></form>`)
}
async function encodeReceipt(file){
 if(!file)return ''
 if(!(file.type.startsWith('image/')||/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))||file.size>30*1024*1024)throw Error('Gunakan foto maksimal 30 MB.')
 let image,release=()=>{}
 try{image=await createImageBitmap(file);release=()=>image.close()}
 catch{
  const url=URL.createObjectURL(file)
  try{image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Format foto tidak bisa dibuka di browser ini. Pilih JPG atau PNG.'));img.src=url})}
  catch(error){URL.revokeObjectURL(url);throw error}
  release=()=>URL.revokeObjectURL(url)
 }
 try{
  const width=image.width||image.naturalWidth,height=image.height||image.naturalHeight
  if(!width||!height)throw Error('Foto tidak dapat dibaca. Pilih foto lain.')
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(!ctx)throw Error('Browser tidak dapat menyiapkan foto.')
  for(const maxSide of [1600,1400,1200,1000,800,700,600]){
   const scale=Math.min(1,maxSide/width,maxSide/height)
   canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale))
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height)
   for(const quality of [.82,.72,.62,.5,.4]){
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
    if(blob&&blob.type==='image/jpeg'&&blob.size<=450000){
     return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Foto gagal disiapkan.'));reader.readAsDataURL(blob)})
    }
   }
  }
  throw Error('Foto masih terlalu besar setelah dikompresi. Pilih foto lain.')
 }finally{release()}
}
async function sendIncome(f){
 if(f.dataset.preparing)return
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
 $('#sendState').textContent=f.photo?.files[0]?'Menyiapkan foto…':'Menyiapkan kiriman…'
 item.attachment=await encodeReceipt(f.photo?.files[0])
 enqueueJob(item);d.close();toast('Transaksi sedang diproses di latar.')
 }catch(error){$('#sendState').textContent=error.message||'Gagal menyiapkan kiriman.';delete f.dataset.preparing;f.querySelector('button').disabled=false}
}
function testWriter(){
 const c=writerConfig();if(!c.url||!c.key)return
 if($('#writerCheck'))$('#writerCheck').textContent='Memeriksa koneksi…';pingID=crypto.randomUUID();postWriter({action:'ping',id:pingID});toast('Menguji koneksi penulisan…')
}
function postWriter(item){
 const c=writerConfig()
 document.querySelector('#sakuWriter-'+item.id)?.remove()
 const frame=document.createElement('iframe');frame.id=frame.name='sakuWriter-'+item.id;frame.hidden=true;document.body.append(frame)
 const form=document.createElement('form');form.method='POST';form.action=c.url;form.target=frame.name;form.hidden=true
 for(const [name,value] of [['origin',location.origin],['requestId',item.id],['payload',JSON.stringify({...item,key:c.key,origin:location.origin})]]){
  const input=document.createElement('input');input.name=name;input.value=value;form.append(input)
 }
 document.body.append(form);form.submit();form.remove()
}
function processQueue(){
 if(activeJobId)return
 const job=jobs.find(j=>j.status==='queued')
 if(!job)return
 activeJobId=job.id;job.status='sending';job.error='';persistJobs();updateWorkerUI()
 try{postWriter(job)}catch(error){finishJob(job.id,false,error.message||'Gagal mengirim.');return}
 clearTimeout(watchTimer)
 watchTimer=setTimeout(()=>{
  if(activeJobId!==job.id)return
  activeJobId='';job.status='uncertain';job.error='Apps Script tidak mengirim balasan dalam 45 detik. Periksa status ID ini di Saku - Response sebelum mencoba ulang. Jika halaman Apps Script menampilkan masalah izin Drive, periksa otorisasi proyek Saku.';workerOpen=true;persistJobs();updateWorkerUI();toast('Transaksi belum terkonfirmasi. Buka rincian proses.');processQueue()
 },45000)
}
function finishJob(id,ok,message=''){
 const job=jobs.find(j=>j.id===id)
 if(!job)return
 if(activeJobId===id){activeJobId='';clearTimeout(watchTimer)}
 document.querySelector('#sakuWriter-'+id)?.remove()
 job.status=ok?'success':'failed';job.error=message
 if(ok)delete job.attachment
 if(!ok)workerOpen=true
 persistJobs();updateWorkerUI();toast(ok?(message||'Transaksi berhasil dicatat.'):(message||'Transaksi gagal. Buka ikon proses.'))
 processQueue()
 if(ok){refreshSheet();setTimeout(()=>{if(!document.hidden&&!d.open)refreshSheet()},4000)}
}
async function retryJob(id){
 const job=jobs.find(j=>j.id===id)
 if(!job||!jobProblem(job))return
 if(job.attachment){
  job.status='preparing';job.error='';persistJobs();updateWorkerUI()
  try{job.attachment=await encodeReceipt(await (await fetch(job.attachment)).blob())}
  catch(error){job.status='failed';job.error=error.message||'Foto gagal disiapkan. Masukkan transaksi baru dengan foto lain.';persistJobs();updateWorkerUI();return}
 }
 job.status='queued';job.error='';persistJobs();updateWorkerUI();processQueue()
}
function checkIncoming(){}
function scheduleWatch(){}
window.addEventListener('message',async event=>{
 const data=event.data,validOrigin=/^https:\/\/[-a-z0-9.]+\.googleusercontent\.com$/.test(event.origin)
 if(validOrigin&&data?.type==='saku-income'&&pingID&&data.id===pingID){pingID='';document.querySelector('#sakuWriter-'+data.id)?.remove();const message=data.ok?'Koneksi penulisan berhasil':data.error||'Koneksi gagal';if($('#writerCheck'))$('#writerCheck').textContent=message;toast(message);return}
 if(!validOrigin||!data||data.type!=='saku-income'||!jobs.some(j=>j.id===data.id)||!document.querySelector('#sakuWriter-'+data.id))return
 finishJob(data.id,!!data.ok,data.error||'')
})
function incomePrompt(){
 const expense=page===12,label=expense?'Pengeluaran':'Pemasukan',action=expense?'beginExpense()':'beginIncome()'
 return `<section class="box intake"><div class=row><h3>${I(expense?'arrow-up-right':'arrow-down-left')} ${label}</h3>${btn('＋ '+label,action,'primary')}</div><small>Catat transaksi dan pilih tanggal langsung di Saku.</small></section>`
}
function resumeSync(){if(source&&!document.hidden&&!loading){clearTimeout(resumeSync.timer);resumeSync.timer=setTimeout(()=>{refreshSheet();scheduleWatch()},350)}}
