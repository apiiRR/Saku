const channels={
 mandiri:['#dbeaff','#123e74','bankmandiri'],
 bri:['#d6f2ff','#004c86','bri'],
 jago:['#fff0bb','#704004','jago'],
 gopay:['#c9f2fa','#005567','gopay'],
 shopeepay:['#ffded0','#952d12','shopeepay'],
 ovo:['#eae1ff','#482794','ovo'],
 dompet:['#c9f1da','#18533d','','wallet'],
 tabungantunai:['#d3ece6','#175755','','wallet'],
 reksadana:['#f7ddf1','#842964','','chart-pie'],
 saham:['#dbdffa','#353677','','briefcase'],
 bitcoin:['#ffe5bf','#8b4700','','₿'],
 emas:['#fff4c2','#745214','','◆'],
 tanpametode:['#edeae6','#584f44','','?']
}
function channelKey(value){
 const k=value.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^bank/,'')
 return ({shopepay:'shopeepay',tunai:'dompet',cash:'dompet'})[k]||k
}
function cleanBadge(v){return v.trim().toLocaleLowerCase('id-ID').replace(/\s+/g,' ')}
function colorsFor(values){
 const map=new Map()
 for(const label of values){
 const k=cleanBadge(label)
 if(map.has(k))continue
 const n=map.size,hue=(26+n*137.508)%360
 map.set(k,['hsl('+hue+' 78% '+(n%2?91:86)+'%)','hsl('+hue+' 64% 24%)'])
 }
 return map
}
function badgePalette(){
 return {cats:colorsFor([...state.keys.flat(),...rows().map(r=>r.Kategori)]),accounts:colorsFor([...accounts().map(a=>a.name),...rows().map(r=>r.Rekening)])}
}
function brandMark(brand,icon){return brand==='ovo'?'<b class=ovo>OVO</b>':brand?'<img src="logos/'+brand+'.png" alt="">':icon?.length===1?'<b>'+icon+'</b>':I(icon||'wallet')}
function recordBadges(r,palette){
 const key=channelKey(r.Rekening)
 const [bg,fg,brand,icon]=(Object.hasOwn(channels,key)?channels[key]:palette.accounts.get(cleanBadge(r.Rekening)))
 const [cb,cf]=palette.cats.get(cleanBadge(r.Kategori))
 const logo=brandMark(brand,icon)
 return `<span class="meta"><span class="chip category" style="background:${cb};color:${cf}">${esc(r.Kategori)}</span><span class="chip method" style="background:${bg};color:${fg}"><span class="brand" aria-hidden="true">${logo}</span><span>${esc(r.Rekening)}</span></span></span>`
}

function homeCash(){
 const a=cashAccounts(),palette=colorsFor(a.map(v=>v.name))
 return head('Rekening kas')+'<section class="cashGrid">'+a.map((account,i)=>{
 const key=channelKey(account.name)
 const [bg,fg,brand,icon]=Object.hasOwn(channels,key)?channels[key]:palette.get(cleanBadge(account.name))
 const label=key==='shopeepay'?'ShopeePay':key==='gopay'?'GoPay':account.name
 const amount=rp(cashBalance(account))
 return btn(`<span class="bankName"><span class="brand" aria-hidden="true">${brandMark(brand,icon)}</span>${esc(label)}</span><strong style="font-size:min(21px,${Math.min(5.4,55/amount.length)}vw)">${amount}</strong>`,'cashDetails('+i+')','bankCard').replace('<button ',`<button style="background-color:${bg};color:${fg}" `)
 }).join('')+'</section>'
}
function cashDetails(i){
 const account=cashAccounts()[i]
 const recent=rows().filter(r=>cleanBadge(r.Rekening)===cleanBadge(account.name)).sort((x,y)=>y.Tanggal.localeCompare(x.Tanggal)).slice(0,5)
 modal(esc(account.name),'<h1>'+rp(cashBalance(account))+'</h1>'+head('Transaksi terbaru')+list(recent))
}
