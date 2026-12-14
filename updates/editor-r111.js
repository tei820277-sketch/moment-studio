'use strict';

const el = id => document.getElementById(id);
const canvas = el('canvas');
const names = [
  ['復古鐵道','現代旅票','經典收藏'], ['古典齒孔','極簡攝影','紀念郵戳'],
  ['旅行手帳','全幅攝影','復古郵政'], ['電影敘事','藝術電影','經典劇照'],
  ['經典白框','手帳收藏','極簡相框'], ['復古食堂','精品咖啡','聚餐紀念'],
];
names.push(...MomentTravel.names.map(name=>[name]));
const calendarYear=el('calendar-year');
const calendarMonth=el('calendar-month');
const today=new Date();
calendarYear.value=String(today.getFullYear());
calendarMonth.replaceChildren(...Array.from({length:12},(_,i)=>new Option((i+1)+' 月',String(i+1))));
calendarMonth.value=String(today.getMonth()+1);
const calendarCount=el('calendar-count');
const dishIndexes = [1,2,3,4,5,6];
let photo = null, originalPhoto = null;
window.MomentLight.bind(()=>{if(originalPhoto){photo=window.MomentLight.adjust(originalPhoto);scheduleRender()}});
let sequence = 0, loadingPhoto=false;
let resourcesReady = false;
let frameRequested = false;
let subjectState = null;

let cropState=null;
let cropPoint=null,acceptDetail=false;
let focusPhoto=null;
const focusCanvas=el('crop-focus');
function paintFocus(){
  if(!photo||el('crop-focus-panel').hidden||focusPhoto===photo)return;
  const scale=Math.min(1,480/Math.max(photo.width,photo.height));
  focusCanvas.width=Math.max(1,Math.round(photo.width*scale));
  focusCanvas.height=Math.max(1,Math.round(photo.height*scale));
  focusCanvas.getContext('2d').drawImage(photo,0,0,focusCanvas.width,focusCanvas.height);
  focusPhoto=photo;
}
el('crop-focus-toggle').onclick=()=>{
  const panel=el('crop-focus-panel');
  panel.hidden=!panel.hidden;
  el('crop-focus-toggle').setAttribute('aria-expanded',String(!panel.hidden));
  paintFocus();
};
focusCanvas.addEventListener('click',event=>{
  if(!photo||el('crop-focus-toggle').disabled)return;
  const rect=focusCanvas.getBoundingClientRect();
  cropPoint={x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height};
  scheduleRender();
});
el('crop-suggestion').onclick=()=>{cropPoint=null;acceptDetail=true;scheduleRender();};
el('crop-reset').onclick=()=>{
  cropPoint=null;acceptDetail=false;
  el('zoom').value=100;el('x').value=0;el('y').value=0;
  scheduleRender();
};

function smartCrop(source){
  if(!source)return null;
  if(cropState?.source!==source){
    cropPoint=null;acceptDetail=false;
    const state={source,pending:true};
    cropState=state;
    const timeout=setTimeout(()=>finish(),12000);
    function finish(result){
      if(!state.pending)return;
      clearTimeout(timeout);
      state.pending=false;
      state.result=result;
      if(cropState===state)scheduleRender();
    }
    MomentCrop.analyze(source).then(finish,()=>finish());
  }
  return cropState;
}

function movieSubject(source) {
  if(!source)return null;
  if(subjectState?.source!==source){
    const state={source,cutout:null,pending:true,error:false};
    subjectState=state;
    MomentSubjects.segment(source).then(cutout=>{
      state.cutout=cutout;
    }).catch(()=>{
      state.error=true;
    }).finally(()=>{
      state.pending=false;
      if(subjectState===state)scheduleRender();
    });
  }
  return subjectState;
}
const letters = new Map([[0,''],[2,''],[11,'']]);
let activeLetter = null;
function syncLetter() {
  const category=el('template').selectedIndex;
  const key=category===11?11:category===2?el('layout').selectedIndex:-1;
  if(!letters.has(key)||activeLetter===key)return;
  if(activeLetter!==null)letters.set(activeLetter,el('letter').value);
  activeLetter=key;
  el('letter').value=letters.get(key);
}

for (const index of dishIndexes) {
  const row = document.createElement('div');
  row.className = 'dish';
  row.innerHTML = '<label>菜色 '+index+'<input id="dish'+index+'" maxlength="24"></label>' +
    '<label>數量<input id="quantity'+index+'" type="number" inputmode="numeric" min="1" max="999" step="1" placeholder="1"></label>' +
    '<label>單價 NT$<input id="price'+index+'" type="number" inputmode="decimal" min="0" max="999999" step="0.01"></label>';
  el(index<=3?'first-dishes':'more-dishes').append(row);
}

const menus = [
  [['招牌紅燒肉','2','280'],['清炒時蔬','1','180'],['手工豆腐','1','160'],
    ['白飯','3','15'],['冬瓜茶','2','40'],['季節水果','1','90']],
  [['手沖咖啡','1','150'],['巴斯克乳酪蛋糕','1','140'],['奶油可頌','1','75']],
  [['三杯雞','1','320'],['清炒時蔬','1','140'],['家常豆腐','1','180']],
];
const menuFields=['dish','quantity','price'];
let activeMenu=null;

function loadMenu(rows) {
  for(const [row,index] of dishIndexes.entries()){
    menuFields.forEach((field,col)=>{el(field+index).value=rows[row]?.[col]??'';});
  }
  el('dish-details').open=rows.slice(3).some(row=>row[0]);
}

function syncMenu() {
  if(el('template').selectedIndex!==5)return;
  const layout=el('layout').selectedIndex;
  if(layout===activeMenu)return;
  if(activeMenu!==null){
    menus[activeMenu]=dishIndexes.map(index=>menuFields.map(field=>el(field+index).value));
  }
  activeMenu=layout;
  loadMenu(menus[layout]);
}

el('clear-dishes').onclick=()=>{
  loadMenu([]);
  scheduleRender();
};

function read() {
  const value = id => el(id).value.trim();
  const category = el('template').selectedIndex;
  const layout = el('layout').selectedIndex;
  const place = value('place');
  const date = value('date').replaceAll('-','.');
  const dishes = category===5 ? dishIndexes.map(index => {
    const price=el('price'+index);
    const count=el('quantity'+index);
    return {
      name:value('dish'+index),
      cents:price.value&&price.validity.valid?Math.round(price.valueAsNumber*100):null,
      quantity:count.validity.valid?(count.value?count.valueAsNumber:1):null,
    };
  }).filter(dish=>dish.name) : [];
  const total = dishes.length && dishes.every(dish=>dish.cents!==null&&dish.quantity!==null)
    ? dishes.reduce((sum,dish)=>sum+dish.cents*dish.quantity,0) : null;
  return {
    category,layout,photo,place,date,dishes,total,
    flight:value('flight'),seat:value('seat'),
    calendarYear:calendarYear.valueAsNumber,calendarMonth:Number(calendarMonth.value),
    calendarCount:Number(calendarCount.value),
    title:value('title')||([3,10,12].includes(category)?'':place),note:value('note'),meta:[place,date].filter(Boolean).join(' · '),
    departure:value('departure'),arrival:value('arrival'),
    postage:el('postage').validity.valid?value('postage'):'',
    letter:value('letter'),to:value('to'),from:value('from'),restaurant:value('restaurant'),
    style:el('style').selectedIndex,fit:value('fit'),zoom:Number(value('zoom'))/100,
    x:Number(value('x'))/100,y:Number(value('y'))/100,
  };
}

const offsets={},which=el('which'),tags={stampPlace:'郵戳地點',stampDate:'郵戳日期',letter:'信件內容',postage:'郵資',restaurant:'餐廳名稱',to:'收件人',from:'寄件人',arrival:'到達站',departure:'出發站',flight:'航班',seat:'座位',title:'標題',note:'紀念文字',place:'地點',date:'日期',masthead:'英文刊名',brand:'刊名／影展'};
let active='',drag=null;
const looks={},modes={};
el('movie-mode').addEventListener('input',()=>{modes[active]=el('movie-mode').value;scheduleRender()});
for(const id of ['face','size','color','alpha','shadow','hide']){
 const node=el(id);
 node.oninput=()=>{
   const opts=looks[active][which.value]??={};
   if(id==='hide')opts.hidden=node.checked;
   else if(id==='shadow')opts.shadow=node.checked;
   else opts[id]=['size','alpha'].includes(id)?node.value/100:node.value;
   scheduleRender()
 }
}
function syncText(){
 const boxes=canvas.textBoxes,keys=Object.keys(boxes);
 el('letters').hidden=!keys.length;
 canvas.style.touchAction=keys.length?'none':'auto';
 canvas.style.cursor=keys.length?'grab':'auto';
 if(!keys.length)return;
 if(Array.from(which.options,o=>o.value).join()!==keys.join()){
   const prev=which.value;
   which.replaceChildren(...keys.map(k=>new Option(tags[k]||k,k)));
   if(boxes[prev])which.value=prev;
 }
 const box=boxes[which.value],style=looks[active]?.[which.value]||{};
 el('face').value=style.face||'';
 el('color').value=style.color||(/^#[0-9a-f]{6}$/i.test(box.ink)?box.ink:'#382719');
 el('hide').checked=!!style.hidden;el('shadow').checked=!!style.shadow;
 for(const id of ['size','alpha']){
   el(id).value=Math.round((style[id]??1)*100);el(id+'Val').textContent=el(id).value+'%';
 }
 for(const axis of ['x','y']){
   const input=el('d'+axis),v=box[axis]*100;
   input.min=Math.floor(v-100*box[axis==='x'?'l':'t']);
   input.max=Math.ceil(v+100*(1-box[axis==='x'?'r':'b']));
   input.value=v;el('d'+axis+'Val').textContent=v.toFixed(1)+'%';
 }
}
which.onchange=syncText;
for(const axis of ['dx','dy'])el(axis).oninput=()=>{
 offsets[active][which.value]=[el('dx').value/100,el('dy').value/100];scheduleRender()
};
el('restoreText').onclick=()=>{delete offsets[active][which.value];delete looks[active][which.value];scheduleRender()};
el('restoreAll').onclick=()=>{offsets[active]={};looks[active]={};scheduleRender()};
function point(e){
 const r=canvas.getBoundingClientRect(),s=Math.min(r.width/canvas.width,r.height/canvas.height);
 return [(e.clientX-r.left-r.width/2)/(canvas.width*s)+.5,(e.clientY-r.top-r.height/2)/(canvas.height*s)+.5]
}
canvas.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 const [x,y]=point(e);
 const hit=Object.entries(canvas.textBoxes||{}).reverse().find(([,b])=>!b.hidden&&x>=b.l-.008&&x<=b.r+.008&&y>=b.t-.005&&y<=b.b+.005);
 if(!hit)return;
 which.value=hit[0];syncText();
 drag={id:e.pointerId,key:hit[0],view:active,x:x-hit[1].x,y:y-hit[1].y};
 canvas.setPointerCapture(e.pointerId)
});
canvas.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId||drag.view!==active)return;
 const [x,y]=point(e);offsets[active][drag.key]=[x-drag.x,y-drag.y];scheduleRender()
});
canvas.addEventListener('lostpointercapture',()=>drag=null);

function render() {
  frameRequested=false;
  syncLetter();
  syncMenu();
  const item=read();
  el('route-fields').hidden=![0,6,7].includes(item.category);
  el('boarding-fields').hidden=item.category!==7;
  el('calendar-fields').hidden=item.category!==15;
  el('postage-fields').hidden=![1,8].includes(item.category);
  el('letter-fields').hidden=item.category!==11&&(item.category!==2||item.layout===1);
  el('postal-address').hidden=item.layout!==2;
  el('receipt-fields').hidden=item.category!==5;
  active=item.category+':'+item.layout;
  item.effects=looks[active]??={};
  item.mode=modes[active]||([3,10,12].includes(item.category)?'soft':'original');
  el('movie-fields').hidden=false;
  el('movie-mode').value=item.mode;
  const wantsCutout=!el('movie-fields').hidden&&el('movie-mode').value==='cutout';
  const subject=wantsCutout?movieSubject(photo):null;
  item.subject=subject?.cutout;
  if(!item.subject&&item.mode==='cutout')item.mode='original';
  active=item.category+':'+item.layout;
  item.positions=offsets[active]??={};
  const smart=item.fit==='smart';
  const crop=smart&&!wantsCutout?smartCrop(photo):null;
  item.cropAnalysis=crop?.result;
  item.cropOptions={point:cropPoint,acceptDetail,people:el('crop-people').value,zoom:item.zoom,x:item.x,y:item.y};
  MomentStudio.draw(canvas,item);
  el('crop-controls').hidden=!smart;
  const cropResult=canvas.dataset.crop;
  const cropActive=smart&&Boolean(photo)&&!wantsCutout&&!crop?.pending;
  const missingPeople=el('crop-people').value!=='auto'&&
    (crop?.result?.faces?.length||0)<Number(el('crop-people').value);
  el('crop-focus-toggle').disabled=!cropActive||missingPeople;
  el('crop-suggestion').hidden=!cropActive||!item.cropSuggestion||acceptDetail||missingPeople;
  for(const id of ['zoom','x','y'])el(id).disabled=smart&&(!cropActive||cropResult==='none');
  paintFocus();
  el('crop-status').textContent=!photo?'選擇照片後會分析構圖。':wantsCutout?'人物去背模式保留完整構圖。':
    crop?.pending?'正在分析構圖，暫時顯示完整照片。':
    missingPeople?'偵測到的人數少於指定人數，已保留完整照片。':
    cropResult==='faces'?item.cropZoomLimited?'已限制縮放，保留偵測到的人臉與上半身。':
      '已依辨識到的主體取景，可用滑桿微調。':
    cropResult==='detail'?'已採用細節較集中的區域，可用滑桿微調。':
    cropResult==='point'?'已依點選的重點取景，可用滑桿微調。':
    crop?.result?.faces?.length===1&&el('crop-people').value==='auto'?'只辨識到一張臉。若照片確實只有一人，可選「1 人」後取景。':
    '找不到適合的裁切範圍，已保留完整照片。';
  syncText();
  canvas.dataset.layout=item.category+':'+item.layout;
  canvas.dataset.subject=subject?(subject.pending?'pending':subject.error?'error':'ready'):'none';
  const missingArtwork=resourcesReady&&canvas.dataset.artwork==='fallback';
  const calendarInvalid=item.category===15&&(!calendarYear.validity.valid||
    (item.calendarYear===9999&&item.calendarMonth===12&&item.calendarCount===2));
  el('png').disabled=el('jpg').disabled=loadingPhoto||calendarInvalid||!photo||!resourcesReady||missingArtwork||Boolean(subject?.pending||crop?.pending);
  if(calendarInvalid){
    el('status').dataset.calendarError='true';
    el('status').textContent='請輸入 1900 至 9999 年，雙月須在支援的年份內。';
  }else if(el('status').dataset.calendarError){
    delete el('status').dataset.calendarError;
    el('status').textContent=photo?'照片已載入':'尚未選擇照片';
  }else if(missingArtwork){
    el('status').dataset.artworkError='true';
    el('status').textContent='此款圖冊素材未載入，請重新開啟完整程式包。';
  }else if(subject){
    el('status').dataset.subjectStatus='true';
    el('status').textContent=subject.pending?'正在分離人物，暫以原照預覽…':subject.error?
      '去背失敗，已使用原照，可直接儲存。':
      '請確認每位人物都完整。若有缺漏，請切回「保留原照」。';
  }else if(el('status').dataset.artworkError||el('status').dataset.subjectStatus){
    delete el('status').dataset.artworkError;
    delete el('status').dataset.subjectStatus;
    el('status').textContent=photo?'照片已載入':'尚未選擇照片';
  }
}

function scheduleRender() {
  if(frameRequested)return;
  frameRequested=true;
  exportVersion++;
  preparedPNG=null;
  el('png').disabled=el('jpg').disabled=true;
  requestAnimationFrame(render);
}

function layouts() {
  el('layout').replaceChildren(...names[el('template').selectedIndex].map(name=>new Option(name)));
}
layouts();
el("layout").selectedIndex=2;
el('template').addEventListener('input',layouts);
el('template').addEventListener('change',()=>{
  // iOS and keyboard-driven selects may dispatch only change.
  const first=names[el('template').selectedIndex][0];
  if(el('layout').options[0]?.text!==first)layouts();
});
const section=document.querySelector('main section');
section.addEventListener('input',scheduleRender);
section.addEventListener('change',scheduleRender);

function load(src,cleanup) {
  const token=++sequence;
  loadingPhoto=true;
  el('status').textContent='正在載入照片…';
  scheduleRender();
  const image=new Image();
  function settle() {
    cleanup?.();
    return token===sequence;
  }
  image.onload=()=>{if(settle()){
    loadingPhoto=false;cropPoint=null;acceptDetail=false;
    if(photo){
      el('crop-people').value='auto';
      if(el('fit').value==='smart'){
        el('zoom').value=100;el('x').value=0;el('y').value=0;
      }
    }
originalPhoto=image;photo=window.MomentLight.adjust(originalPhoto);el('status').textContent='照片已載入';scheduleRender();}};
  image.onerror=()=>{if(settle()){loadingPhoto=false;el('status').textContent=photo?'載入失敗，仍使用上一張照片。':'無法讀取照片，請改用 JPEG 或 PNG。';scheduleRender();}};
  image.src=src;
}

el('file').onchange=()=>{
  const file=el('file').files[0];
  if(!file)return;
  if(file.size>30*1024*1024){++sequence;loadingPhoto=false;scheduleRender();el('status').textContent='請選擇 30 MB 以下的照片。'+(photo?'仍使用上一張照片。':'');return;}
  const url=URL.createObjectURL(file);
  load(url,()=>URL.revokeObjectURL(url));
};

el('demo').onclick=()=>{
  const demo=document.createElement('canvas');
  demo.width=1200;demo.height=800;
  const ctx=demo.getContext('2d');
  const sky=ctx.createLinearGradient(0,0,0,800);
  sky.addColorStop(0,'#b5d3db');sky.addColorStop(1,'#f4c78b');
  ctx.fillStyle=sky;ctx.fillRect(0,0,1200,800);
  ctx.fillStyle='#f9e3b3';ctx.beginPath();ctx.arc(900,260,85,0,Math.PI*2);ctx.fill();
  for(const [i,tone] of ['#829a8a','#547b70','#345b50'].entries()){
    ctx.fillStyle=tone;ctx.beginPath();ctx.moveTo(0,800);
    for(let x=0;x<=1200;x+=30)ctx.lineTo(x,430+i*110+Math.sin(x/150+i)*90);
    ctx.lineTo(1200,800);ctx.fill();
  }
  load(demo.toDataURL());
};

el('reset').onclick=()=>{
  cropPoint=null;acceptDetail=false;el('crop-people').value='auto';
  el('zoom').value=100;el('x').value=0;el('y').value=0;el('fit').value='auto';
  scheduleRender();
};

function downloadBlob(blob,ext) {
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='MOMENT.'+ext;
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  el('status').textContent='圖片已下載；請查看瀏覽器下載項目。';
}

// Prepare a PNG after each settled preview render so share() remains in a user gesture.
let exportVersion=0, exportTimer=null, preparedPNG=null;
const drawPreview=render;
render=function() {
  drawPreview();
  const version=++exportVersion;
  preparedPNG=null;
  clearTimeout(exportTimer);
  if(el('png').disabled)return;
  el('png').disabled=true;
  exportTimer=setTimeout(()=>{
    canvas.toBlob(blob=>{
      if(version!==exportVersion)return;
      preparedPNG=blob||null;
      el('png').disabled=!preparedPNG;
      if(!blob)el('status').textContent='圖片準備失敗，請再次調整照片。';
    },'image/png');
  },220);
};

function savePNG() {
  if(!preparedPNG||el('png').disabled)return;
  const blob=preparedPNG;
  if(saveDevicePhoto(blob,'MOMENT.png',el('status')))return;
  const file=new File([blob],'MOMENT.png',{type:'image/png'});
  const mobile=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent||'');
  if(mobile&&navigator.share&&navigator.canShare?.({files:[file]})) {
    // Invoke synchronously from the click to preserve Safari's user activation.
    navigator.share({files:[file],title:'拾光 MOMENT'})
      .then(()=>{el('status').textContent='分享已完成；若要存入相簿，請在分享選單選擇「儲存影像」。';})
      .catch(err=>{
        if(err?.name==='AbortError')return;
        downloadBlob(blob,'png');
      });
  } else downloadBlob(blob,'png');
}
function saveJPEG() {
  if(!photo||!resourcesReady||el('jpg').disabled)return;
  const version=exportVersion;
  canvas.toBlob(blob=>{
    if(version!==exportVersion||loadingPhoto)return;
    if(!blob){el('status').textContent='JPEG 輸出失敗';return;}
    if(!saveDevicePhoto(blob,'MOMENT.jpg',el('status')))downloadBlob(blob,'jpg');
  },'image/jpeg',.95);
}
el('png').onclick=savePNG;
el('jpg').onclick=saveJPEG;

const fontReady=document.fonts?.load('24px "Moment Hand"','拾光');
Promise.allSettled([MomentStudio.ready,fontReady]).then(()=>{
  resourcesReady=true;
  scheduleRender();
});
render();
