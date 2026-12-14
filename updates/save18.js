async function sharePhoto18(blob,name){
 try{
  if(!navigator.share||!navigator.canShare)return false
  const files=[new File([blob],name,{type:'image/png'})]
  if(!navigator.canShare({files}))return false
  await navigator.share({files})
  return true
 }catch(e){return e.name==='AbortError'}
}

function saveDevicePhoto(blob,name,status,preview=false){
 const ua=navigator.userAgent
 const embedded=/MicroMessenger|\bLine\//i.test(ua)
 const ios=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)
 if(!embedded&&ios)return false
 const url=URL.createObjectURL(blob)
 const link=document.createElement('a')
 link.href=url
 link.download=name
 link.textContent='下載圖片'
 if(!embedded&&!preview){
   document.body.append(link)
   try{link.click()}catch{}
   link.remove()
   setTimeout(()=>URL.revokeObjectURL(url),60000)
   const fallback=document.createElement('button')
   fallback.type='button'
   fallback.textContent='找不到圖片？開啟預覽'
   fallback.onclick=()=>saveDevicePhoto(blob,name,status,true)
   document.getElementById('saveFallback')?.remove()
   fallback.id='saveFallback'
   const anchor=document.getElementById('png')||document.getElementById('save')
   if(status)status.textContent='請查看「下載」資料夾。'
   anchor.parentElement.after(fallback)
   return true
 }
 const box=document.createElement('dialog')
 box.style.cssText='width:min(88vw,520px);max-height:90vh;padding:14px;border:0;border-radius:16px;background:white;color:#183e33;overflow:auto;text-align:center'
 const hint=document.createElement('p')
 hint.textContent=embedded?'長按下方圖片，選「儲存圖片」或「保存图片」。':'請查看「下載」資料夾。找不到時可長按或右鍵儲存圖片。'
 const img=new Image()
 img.alt='拾光作品'
 img.style.cssText='display:block;width:100%;height:auto;max-height:60vh;object-fit:contain;pointer-events:auto;touch-action:auto;-webkit-touch-callout:default'
 const done=document.createElement('button')
 done.type='button'
 done.textContent='關閉'
 done.style.margin='12px'
 done.onclick=()=>box.close()
 const help=document.createElement('small')
 help.style.display='block'
 help.textContent='沒有儲存選項？可試下載圖片，或先用手機瀏覽器開啟網頁再製作。'
 box.append(hint,img,link,done)
 if(embedded)box.append(help)
 if(navigator.share&&navigator.canShare){
  const files=[new File([blob],name,{type:blob.type})]
  if(navigator.canShare({files})){
   const share=document.createElement('button')
   share.type='button'
   share.textContent='分享作品'
   share.onclick=()=>navigator.share({files}).catch(e=>{if(e.name!=='AbortError')hint.textContent='分享失敗，請先儲存圖片。'})
   box.append(share)
  }
 }
 document.body.append(box)
 const reader=new FileReader()
 reader.onload=()=>{img.src=reader.result}
 reader.onerror=()=>{img.src=url}
 img.onerror=()=>{if(img.src!==url)img.src=url;else hint.textContent='無法顯示預覽，請試下載圖片。'}
 box.onclose=()=>{box.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}
 reader.readAsDataURL(blob)
 if(typeof box.showModal==='function')box.showModal()
 else {box.setAttribute('open','');box.style.position='fixed';box.style.inset='0';box.style.zIndex='9999';done.onclick=box.onclose}
 return true
}
