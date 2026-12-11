'use strict';

const el = id => document.getElementById(id);
const canvas = el('canvas');
const names = [
  ['復古鐵道','現代旅票','經典收藏'], ['古典齒孔','極簡攝影','紀念郵戳'],
  ['旅行手帳','全幅攝影','復古郵政'], ['電影敘事','藝術電影','經典劇照'],
  ['經典白框','手帳收藏','極簡相框'], ['復古食堂','精品咖啡','聚餐紀念'],
];
const dishIndexes = [1,2,3,4,5,6];
let photo = null;
let sequence = 0;
let resourcesReady = false;
let frameRequested = false;
let subjectState = null;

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
const journalSample = '一趟充滿溫情的家庭之旅。\n見到大姨媽精神很好，\n心裡也跟著踏實了。';
const postalSample = '親愛的家人：\n今天回斗六探視大姨媽，\n一家人相聚的時光特別珍貴。\n平安、健康、常相見！';
const letters = new Map([[0,journalSample],[2,postalSample]]);
let activeLetter = null;

function syncLetter() {
  const layout=el('layout').selectedIndex;
  if(el('template').selectedIndex!==2||!letters.has(layout)||activeLetter===layout)return;
  if(activeLetter!==null)letters.set(activeLetter,el('letter').value);
  activeLetter=layout;
  el('letter').value=letters.get(layout);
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
    title:value('title')||place,note:value('note'),meta:[place,date].filter(Boolean).join(' · '),
    departure:value('departure'),arrival:value('arrival'),
    postage:el('postage').validity.valid?value('postage'):'',
    letter:value('letter'),to:value('to'),from:value('from'),restaurant:value('restaurant'),
    style:el('style').selectedIndex,fit:value('fit'),zoom:Number(value('zoom'))/100,
    x:Number(value('x'))/100,y:Number(value('y'))/100,
  };
}

function render() {
  frameRequested=false;
  syncLetter();
  syncMenu();
  const item=read();
  el('route-fields').hidden=item.category!==0;
  el('postage-fields').hidden=item.category!==1;
  el('letter-fields').hidden=item.category!==2||item.layout===1;
  el('postal-address').hidden=item.layout!==2;
  el('receipt-fields').hidden=item.category!==5;
  const subject=item.category===3?movieSubject(photo):null;
  item.subject=subject?.cutout;
  MomentStudio.draw(canvas,item);
  canvas.dataset.layout=item.category+':'+item.layout;
  canvas.dataset.subject=subject?(subject.pending?'pending':subject.error?'error':'ready'):'none';
  const missingArtwork=resourcesReady&&canvas.dataset.artwork==='fallback';
  el('png').disabled=el('jpg').disabled=!photo||!resourcesReady||missingArtwork||
    Boolean(subject&&!subject.cutout);
  if(missingArtwork){
    el('status').dataset.artworkError='true';
    el('status').textContent='此款圖冊素材未載入，請重新開啟完整程式包。';
  }else if(subject&&(subject.pending||subject.error)){
    el('status').dataset.subjectStatus='true';
    el('status').textContent=subject.pending?'正在分離人物…':'無法分離人物，請改用人物清楚的照片，或以支援 WebGL 的瀏覽器重試。';
  }else if(el('status').dataset.artworkError||el('status').dataset.subjectStatus){
    delete el('status').dataset.artworkError;
    delete el('status').dataset.subjectStatus;
    el('status').textContent=photo?'照片已載入':'尚未選擇照片';
  }
}

function scheduleRender() {
  el('export-result').hidden=true;
  if(frameRequested)return;
  frameRequested=true;
  requestAnimationFrame(render);
}

function layouts() {
  el('layout').replaceChildren(...names[el('template').selectedIndex].map(name=>new Option(name)));
}
layouts();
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
  photo=null;
  el('png').disabled=el('jpg').disabled=true;
  scheduleRender();
  const image=new Image();
  function settle() {
    cleanup?.();
    return token===sequence;
  }
  image.onload=()=>{if(settle()){photo=image;el('status').textContent='照片已載入';scheduleRender();}};
  image.onerror=()=>{if(settle())el('status').textContent='無法讀取照片，請改用 JPEG 或 PNG。';};
  image.src=src;
}

el('file').onchange=()=>{
  const file=el('file').files[0];
  if(!file)return;
  if(file.size>30*1024*1024){++sequence;el('status').textContent='請選擇 30 MB 以下的照片';return;}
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
  el('zoom').value=100;el('x').value=0;el('y').value=0;el('fit').value='contain';
  scheduleRender();
};

function save(type) {
  if(!photo||!resourcesReady)return;
  render();
  if(el('png').disabled)return;
  const format=type==='image/png'?'png':'jpg';
  const message=el('export-message');
  try {
    const url=canvas.toDataURL(type,.95);
    if(!url.startsWith('data:'+type+';base64,'))throw Error('Image output unavailable');
    el('export-image').src=url;
    const link=el('export-download');
    link.href=url;link.download='MOMENT.'+format;
    link.textContent='下載 '+(format==='png'?'PNG':'JPEG');
    el('export-result').hidden=false;
    message.textContent='';
    el('export-result').scrollIntoView({block:'start'});
  } catch {
    el('export-result').hidden=true;
    message.textContent='成品產生失敗，請試另一種格式或改用手機瀏覽器。';
  }
}
el('png').onclick=()=>save('image/png');
el('jpg').onclick=()=>save('image/jpeg');

const fontReady=document.fonts?.load('24px "Moment Hand"','探視大姨媽');
Promise.allSettled([MomentStudio.ready,fontReady]).then(()=>{
  resourcesReady=true;
  scheduleRender();
});
render();
