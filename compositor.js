'use strict';

window.MomentStudio = (() => {
  const sizes = [[720,1030],[720,900],[1200,720],[750,1080],[750,900],[700,1220]];
  const approved = window.MomentApproved;
  const artwork = ['steam','high-speed','station','engraving','reel','hills','retro-rail-plate',
    'film-scenery-0','film-scenery-1','film-scenery-2',
    ...Object.values(approved).map(layout=>layout.asset)];
  const assets = {};
  const ready = Promise.all(artwork.map(name => new Promise(resolve => {
    const image = new Image();
    image.onload = () => { assets[name] = image; resolve(); };
    image.onerror = () => resolve();
    image.src = 'art/' + name + '.webp' + (name.startsWith('approved-5-')?'?v=18-10':name==='approved-4-0'?'?v=18-09':name==='approved-2-2'?'?v=18-06':name==='approved-2-0'?'?v=18-05':name==='approved-0-2'?'?v=18-04':'');
  })));
  const warm = '#68452e';
  const cream = '#faefdc';
  const palettes = [null,'#5e646b','#903b32','#9c5973','#ad8152','#416a84'];
  const serif = '"Noto Serif TC","Songti TC",serif';
  const hand = '"Moment Hand","Kaiti TC","DFKai-SB",serif';
  const grain = document.createElement('canvas');
  grain.width = grain.height = 192;
  const dots = grain.getContext('2d');
  let seed = 263;
  for (let i = 0; i < 2000; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    dots.fillStyle = i % 3 ? '#65421a22' : '#ffffff38';
    dots.fillRect(seed % 192, (seed >>> 14) % 192, i % 5 ? 1 : 2, 1);
  }

  function drawing(ctx, item, w, h) {
    const center = w / 2;
    const color = original => palettes[item.style] || original;
    const rect = (x,y,width,height,fill) => { ctx.fillStyle=fill; ctx.fillRect(x,y,width,height); };
    const rule = (x,y,x2,y2,stroke,weight=1) => {
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);
      ctx.lineWidth=weight;ctx.strokeStyle=stroke;ctx.stroke();
    };
    const frame = (x,y,width,height,stroke,weight=1) => {
      ctx.lineWidth=weight;ctx.strokeStyle=stroke;ctx.strokeRect(x,y,width,height);
    };
    const circle = (x,y,r,fill,stroke) => {
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.4;ctx.stroke();}
    };
    function text(value,x,y,size,fill,width=w-80,align='left',family=serif) {
      if (!value) return;
      ctx.font='600 '+size+'px '+family;
      ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=fill;
      ctx.fillText(value,x,y,width);
    }
    function letterLines(value,size,width) {
      ctx.font='600 '+size+'px '+hand;
      const lines=[];
      for(const paragraph of value.split('\n')) {
        let line='';
        for(const char of paragraph) {
          if(line && ctx.measureText(line+char).width>width){lines.push(line);line=char;}
          else line+=char;
        }
        lines.push(line);
      }
      return lines;
    }
    function wrap(value,x,y,size,fill,width,max=5) {
      if(!value)return;
      const lines=letterLines(value,size,width);
      const lineHeight=size*1.47;
      lines.slice(0,max).forEach((s,i)=>text(i===max-1&&lines.length>max?s+'…':s,x,y+i*lineHeight,size,fill,width,'left',hand));
    }
    function gradient(x,y,x2,y2,first,last) {
      const g=ctx.createLinearGradient(x,y,x2,y2);
      g.addColorStop(0,first);g.addColorStop(1,last);
      return g;
    }
    function paper(base,shade) {
      rect(0,0,w,h,gradient(0,0,w,h,base,shade));
      rect(0,0,w,h,ctx.createPattern(grain,'repeat'));
    }
    function image(name,x,y,width,height) {
      if(assets[name])ctx.drawImage(assets[name],x,y,width,height);
    }
    function photo(x,y,width,height,{angle=0,paper:mat,fit=item.fit,ambient=false}={}) {
      const source=item.photo;
      ctx.save();
      ctx.translate(x+width/2,y+height/2);
      ctx.rotate(angle);
      if(mat){
        ctx.shadowColor='#1b100a66';ctx.shadowBlur=12;ctx.shadowOffsetY=7;
        rect(-width/2-10,-height/2-10,width+20,height+20,mat);
        ctx.shadowColor='transparent';
      }
      rect(-width/2,-height/2,width,height,ambient?'#223239':'#b4a994');
      ctx.beginPath();ctx.rect(-width/2,-height/2,width,height);ctx.clip();
      if(source) {
        if(ambient && fit==='contain') {
          const fill=Math.max(width/source.width,height/source.height);
          ctx.save();
          ctx.filter='blur(20px) brightness(.62)';
          ctx.drawImage(source,-source.width*fill/2,-source.height*fill/2,source.width*fill,source.height*fill);
          ctx.restore();
        }
        const scale=(fit==='cover'?Math.max:Math.min)(width/source.width,height/source.height)*item.zoom;
        const dw=source.width*scale,dh=source.height*scale;
        ctx.drawImage(source,(width*item.x-dw)/2,(height*item.y-dh)/2,dw,dh);
      } else text('請選擇照片',0,0,30,'#fdf3e3',width*.7,'center',serif);
      ctx.restore();
    }
    function perf(fill) {
      for(let x=17;x<w;x+=26){circle(x,0,7,fill);circle(x,h,7,fill);}
      for(let y=17;y<h;y+=26){circle(0,y,7,fill);circle(w,y,7,fill);}
    }
    function stripes() {
      for(let x=15;x<w-15;x+=35) for(const y of [9,h-17]) {
        ctx.fillStyle=Math.floor(x/35)%2?'#456c83':'#a35349';
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+20,y);ctx.lineTo(x+27,y+8);ctx.lineTo(x+7,y+8);ctx.fill();
      }
    }
    function postmark(x,y,r,ink) {
      ctx.save();ctx.translate(x,y);ctx.rotate(-.14);
      circle(0,0,r,null,ink);circle(0,0,r-5,null,ink);
      text('MOMENT POST',0,-r*.50,r*.19,ink,r*1.6,'center');
      text(item.place||'拾光',0,0,r*.35,ink,r*1.55,'center',hand);
      text(item.date,0,r*.43,r*.20,ink,r*1.55,'center');
      for(let j=0;j<3;j++){
        ctx.beginPath();ctx.moveTo(r-5,j*10-12);
        ctx.bezierCurveTo(r+16,j*10-22,r+39,j*10+2,r+62,j*10-12);
        ctx.strokeStyle=ink;ctx.lineWidth=1.4;ctx.stroke();
      }
      ctx.restore();
    }
    function tape(x,y,width,angle,fill) {
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      rect(0,0,width,25,fill);
      for(let i=4;i<width;i+=10)rule(i,0,i-4,25,'#58412d28');
      ctx.restore();
    }
    function serial(x,y,width,h,color) {
      let pos=x;
      for(const n of '2314231224113231241232124'){
        const bar=Number(n)*width/91;
        rect(pos,y,bar,h,color);pos+=bar+width/91;
      }
    }
    function foliage(x,y,ink) {
      for(let i=0;i<6;i++){
        const ex=x+19+i*15,ey=y-18-i*8;
        rule(x,y,ex,ey,ink);
        ctx.save();ctx.translate(ex,ey);ctx.rotate(-.48);
        ctx.beginPath();ctx.ellipse(0,0,11,4,0,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
        ctx.restore();
      }
    }
    function caption(y,ink,main=47) {
      text(item.title,center,y,main,ink,w-93,'center',hand);
      text(item.note,center,y+47,25,ink,w-98,'center',hand);
    }

    function retroTicket() {
      const ink=color('#462a20');
      paper('#f4e4c7','#bd9465');
      image('retro-rail-plate',0,0,w,h);
      photo(35,126,406,272,{ambient:true});
      text(item.title,54,442,46,color('#673025'),248,'left',hand);
      text(item.note,223,482,19,ink,146,'center');
      const english = { '台北':'Taipei', '臺北':'Taipei', '斗六':'Douliu' };
      for(const [name,x] of [[item.departure,122],[item.arrival,334]]) {
        text(name||'—',x,558,36,ink,158,'center');
        text(english[name],x,590,18,ink,155,'center');
      }
      text(item.date,43,652,20,ink,135);
      text(item.place,201,652,19,ink,130);
      text('紀念票・非乘車憑證',236,718,12,ink,360,'center');
    }
    function ticket(k) {
      if(k===0 && assets['retro-rail-plate'])return retroTicket();
      const ink=color(['#6b3d28','#25465b','#e7c685'][k]);
      const lower=k===2?'#553d2b':ink;
      const base=['#f6e4bd','#e7eff2','#14232d'][k];
      paper(base,['#cfac7c','#a7bfcb','#080c13'][k]);
      frame(19,19,w-38,h-38,ink,2);frame(27,27,w-54,h-54,ink);
      perf(k===2?'#b89754':'#b99468');
      text(['臺灣鐵道旅記','高鐵紀念旅票','臺灣旅行紀念票'][k],center,67,45,ink,w-91,'center');
      text(['TAIWAN RAILWAY','HIGH SPEED RAIL','TRAVEL SOUVENIR'][k],k===1?45:center,110,20,ink,k===1?305:w-100,k===1?'left':'center');
      if(k===1)image('high-speed',384,88,300,61);
      photo(43,155,634,477,{paper:k===2?'#c7a65e':cream});
      if(k===2){rect(45,578,630,141,'#122331');image('station',80,670,560,48);}
      if(k===0)image('steam',494,634,170,84);
      if(k===1)rect(44,528,632,104,gradient(0,528,0,632,'#132a4000','#132a40'));
      if(k===2)rect(99,587,522,70,gradient(99,587,621,657,'#dec081','#f7dfaa'));
      const titleInk=k===1?'#fff6e3':k===2?'#412e24':ink;
      text(item.title,k===0?44:center,k===0?664:k===2?620:582,44,titleInk,k===0?435:567,k===0?'left':'center',hand);
      text(item.note,center,k===0?704:k===2?655:619,23,k===2?'#5b4430':titleInk,517,'center',hand);
      if(k===2)rect(39,727,642,239,'#edd9a8');
      ctx.save();ctx.setLineDash([7,5]);rule(44,724,676,724,ink,1.3);ctx.restore();
      text('出發站',175,758,19,lower,156,'center');
      text('到著站',547,758,19,lower,156,'center');
      text(item.departure||'—',175,812,43,lower,240,'center');
      text('→',center,809,40,lower,75,'center');
      text(item.arrival||'—',547,812,43,lower,240,'center');
      rule(64,851,655,851,lower);
      text(item.date,66,882,25,lower,285);
      text(item.place,402,882,24,lower,252);
      serial(71,921,210,23,lower);
      text('紀念票・非乘車憑證',center,992,20,ink,569,'center');
    }
    function stamp(k) {
      const ink=color(k===0?'#803e33':'#5a3b29');
      paper('#f7ead0',k===1?'#d7c9aa':'#c5a274');
      perf('#936e49');frame(24,24,w-48,h-48,ink,2);
      if(k===2)stripes();
      if(k===0){
        image('engraving',39,39,77,83);
        rect(124,44,475,70,'#803e33');
        text('紀念郵票',center,80,39,cream,441,'center');
      } else {
        text(k===1?'家人的時光':'紀念郵票',49,72,43,ink,430);
        text('COMMEMORATIVE POST',49,119,17,ink,435);
      }
      photo(52,162,616,462,{paper:'#fff3dc'});
      if(k===0)image('engraving',45,690,88,95);
      if(k===2)postmark(560,684,99,ink);
      if(k===1)postmark(543,765,54,ink);
      text(item.title,k===0?305:53,679,43,ink,k===2?394:498,k===0?'center':'left',hand);
      text(item.note,k===0?285:55,735,29,ink,374,k===0?'center':'left',hand);
      if(k===0 && item.postage){
        circle(568,754,70,'#803e33');
        if(item.postage!=='無價')text('NT$',568,727,20,cream,101,'center');
        text(item.postage,568,item.postage==='無價'?754:773,53,cream,110,'center');
      } else if(item.postage) {
        if(item.postage!=='無價')text('NT$',526,80,21,ink,65,'right');
        text(item.postage,659,79,58,ink,126,'right');
      }
      if(k===0)postmark(192,808,47,ink);
      text(item.meta,k===0?277:55,825,20,ink,515);
      text('紀念面額・非郵資憑證',center,871,17,ink,562,'center');
    }
    function postcard(k) {
      const ink=color(k===1?'#315577':warm);
      if(k===1){
        paper('#eaf0ed','#afcadc');
        photo(18,18,895,684,{ambient:true});
        rect(715,18,467,684,gradient(715,18,1060,18,'#d6e7ed00','#d6e7ed'));
        if(assets.hills){
          ctx.save();
          ctx.beginPath();ctx.rect(838,518,344,184);ctx.clip();
          image('hills',838,532,344,170);ctx.restore();
          rect(838,505,344,95,gradient(0,505,0,600,'#d5e6ed','#d5e6ed00'));
        }
        frame(12,12,w-24,h-24,'#faf1dd',6);
        postmark(1047,147,53,ink);
        text(item.title,1153,294,48,ink,370,'right',hand);
        text(item.note,1153,355,28,ink,343,'right',hand);
        text(item.place,1152,457,22,ink,353,'right');
        text(item.date,1152,495,21,ink,320,'right');
        return;
      }
      paper('#f6e8c9','#c7a278');
      frame(21,21,w-42,h-42,ink);
      if(k===0){
        for(let y=47;y<h-45;y+=40)circle(33,y,8,'#987753');
        for(let y=150;y<h-80;y+=35)rule(62,y,1156,y,'#d5b893');
        text('旅行手帳',77,59,38,ink,409,'left',hand);
        photo(74,139,607,449,{angle:-.064,paper:'#fff3df'});
        tape(98,146,101,-.20,'#c8a775');
        tape(529,112,102,.07,'#c8a775');
        postmark(1039,145,55,ink);
        rect(728,267,410,332,'#f6e6bc');
        text(item.title,756,305,37,ink,353,'left',hand);
        wrap(item.letter||item.note,757,359,24,ink,344,5);
        text(item.meta,755,561,21,ink,349);
        foliage(86,653,'#947353');
      } else {
        stripes();
        photo(48,156,452,339,{paper:'#fff4d7'});
        rule(520,126,520,632,'#947658');
        text('POSTCARD',548,75,45,ink,458);
        text(item.title,550,151,41,ink,430,'left',hand);
        wrap(item.letter||item.note,550,229,25,'#3d5970',331,7);
        rule(900,212,900,631,'#ac8a66');
        postmark(1037,159,51,ink);
        for(const [label,value,y] of [['收件人',item.to,281],['寄件人',item.from,381],['日期',item.date,480]]){
          text(label,932,y,18,ink,202);
          text(value,932,y+40,25,'#3d5970',208,'left',hand);
          rule(928,y+62,1152,y+62,'#ae9071');
        }
        text(item.place,72,567,23,ink,435,'left',hand);
        foliage(75,638,'#956348');
      }
    }
    function cinema(k) {
      const ink=color(k===1?'#23443f':'#e8c68a');
      if(k===1){
        paper('#d6e5df','#759187');
        foliage(41,118,'#717e63');foliage(551,92,'#587461');
        const chars=Array.from(item.title);
        if(chars.length>0 && chars.length<=8){
          const split=Math.max(1,Math.floor(chars.length/2));
          chars.forEach((ch,i)=>text(ch,i<split?273:150,167+(i<split?i:i-split)*81,83,ink,110,'center',hand));
        } else text(item.title,56,225,67,ink,631,'left',hand);
        wrap(item.note,381,226,24,ink,298,5);
        photo(0,414,750,564,{ambient:true});
        rect(0,978,w,102,'#233a32');
        text(item.meta,center,1022,22,'#f3e7c4',643,'center');
        return;
      }
      paper(k===0?'#513929':'#553323','#151415');
      frame(18,18,w-36,h-36,ink);
      text(k===0?'拾光映畫  ·  MOMENT PICTURES':'經典劇照  ·  35 MM',center,56,20,ink,661,'center');
      if(k===0){
        photo(19,116,712,650,{ambient:true});
        rect(19,652,712,191,gradient(0,652,0,843,'#21170e00','#1e1712'));
      } else {
        ctx.save();ctx.translate(375,398);ctx.rotate(-.07);ctx.translate(-375,-398);
        rect(24,128,702,555,'#211814');
        photo(47,157,656,493,{ambient:true});
        for(let x=43;x<706;x+=31)for(const y of [138,657])rect(x,y,15,12,'#d2a875');
        ctx.restore();
        image('reel',565,872,170,176);
      }
      caption(k===0?806:788,ink,77);
      rule(151,927,599,927,ink);
      text(item.meta,center,981,25,ink,563,'center');
    }
    function instant(k) {
      const ink=color(['#54473b','#715436','#74505a'][k]);
      paper(['#fff8e9','#e8d3ad','#f7e9e5'][k],['#d8cbb9','#b49471','#d8bebe'][k]);
      frame(31,33,w-62,h-66,ink);
      if(k===1){
        for(let y=92;y<850;y+=35){circle(41,y,7,'#a48b65');rule(72,y,699,y,'#c2a987');}
        rect(78,128,594,614,'#f5e8cb');
      }
      text(['MOMENT PRINT','TRAVEL JOURNAL','FAMILY MOMENT'][k],center,90,25,ink,637,'center');
      photo(k===1?103:75,160,k===1?544:600,449,{angle:k===1?-.045:0,paper:'#fff8e8'});
      if(k===1){
        tape(116,149,118,-.13,'#ba8483');postmark(600,620,47,ink);
        rect(409,740,265,52,'#e7b8ad');
      }
      caption(674,ink,47);
      if(k===2)foliage(561,803,'#a68172');
      text(item.meta,center,807,21,ink,582,'center');
    }
    function receipt(k) {
      const ink=color(['#754133','#5d4634','#7c543f'][k]);
      paper(['#f7e8c6','#f5e4c7','#f8ead4'][k],['#cca778','#cbb089','#d3ae82'][k]);
      frame(25,24,w-50,h-48,ink);
      if(k===0){
        rect(96,63,508,81,'#813a32');
        for(let x=29;x<670;x+=20)rect(x,1162,10,14,'#9f5a49');
      }
      if(k===1){
        foliage(555,130,'#947852');tape(70,161,76,-.11,'#c9ac7e');
        ctx.strokeStyle=ink;ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(74,102);ctx.quadraticCurveTo(80,129,105,123);
        ctx.quadraticCurveTo(124,122,127,102);ctx.closePath();ctx.stroke();
        ctx.beginPath();ctx.arc(128,108,8,-Math.PI/2,Math.PI/2);ctx.stroke();
        rule(71,132,133,132,ink);
      }
      if(k===2){
        foliage(98,137,'#a97a4a');foliage(512,137,'#a97a4a');
        for(let y=26;y<1190;y+=18)for(const x of [26,663])rect(x,y,11,9,'#ab675656');
      }
      text(item.restaurant||['復古食堂','拾光咖啡','歡聚食刻'][k],center,105,47,k===0?cream:ink,444,'center');
      photo(79,176,542,406,{paper:'#fff0d1'});
      caption(632,ink,37);
      for(const y of [740,1100])rule(74,y,w-74,y,ink);
      text('菜色',82,721,18,ink,250);text('數量',439,721,18,ink,90,'center');text('金額 NT$',620,721,18,ink,119,'right');
      for(const [i,row] of item.dishes.entries()){
        const y=783+50*i;
        text(row.name,82,y,23,ink,310);
        text(row.quantity===null?'—':'× '+row.quantity,438,y,20,ink,84,'center');
        text(row.cents===null||row.quantity===null?'—':format(row.cents*row.quantity),620,y,21,ink,131,'right');
      }
      if(item.total!==null){
        rect(75,1115,550,48,ink);
        text('合計',92,1139,24,cream,182);
        text('NT$ '+format(item.total),608,1139,25,cream,325,'right');
      }
      text(item.meta,78,1180,17,ink,330);
      text('紀念小票・非交易憑證',619,1197,13,ink,319,'right');
    }
    function movieScene(layout,x,y,width,height) {
      const angle=layout.angle||0;
      const scenery=assets['film-scenery-'+item.layout];
      ctx.save();
      ctx.translate(x+width/2,y+height/2);
      ctx.rotate(angle);
      const left=-width/2, top=-height/2;
      if(layout.mat)rect(left-11,top-11,width+22,height+22,layout.mat);
      if(scenery){
        const scene=document.createElement('canvas');
        const extend=angle?0:86;
        scene.width=Math.ceil(width);scene.height=Math.ceil(height+extend);
        const layer=scene.getContext('2d');
        layer.drawImage(scenery,0,0,scene.width,scene.height);
        if(extend){
          const veil=layer.createLinearGradient(0,0,0,extend-25);
          veil.addColorStop(0,'#ffffff00');
          veil.addColorStop(1,'#ffffff');
          layer.globalCompositeOperation='destination-in';
          layer.fillStyle=veil;layer.fillRect(0,0,scene.width,scene.height);
        }
        ctx.drawImage(scene,left,top-extend,width,height+extend);
      }
      ctx.beginPath();ctx.rect(left,top,width,height);ctx.clip();
      if(item.subject){
        const source=item.subject;
        const factor=(item.fit==='cover'?Math.max:Math.min)(width/source.width,height/source.height)*item.zoom;
        const sw=source.width*factor;
        const sh=source.height*factor;
        ctx.drawImage(source,(width*item.x-sw)/2,(height*item.y-sh)/2,sw,sh);
      }
      ctx.restore();
    }

    function instantHandwriting(layout) {
      const ink='#362d26';
      const [x,y,,maxWidth]=layout.fields.title;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(-.082);
      if(item.title){
        const letters=Array.from(item.title);
        const jitter=[2,-2,1,-3,2,-1];
        const size=Math.min(55,43+Math.max(0,8-letters.length));
        ctx.font='400 '+size+'px '+hand;
        const widths=letters.map(letter=>ctx.measureText(letter).width+1.2);
        const raw=widths.reduce((sum,width)=>sum+width,0);
        const scale=Math.min(1,(maxWidth-28)/Math.max(1,raw));
        ctx.textBaseline='middle';
        ctx.textAlign='left';
        ctx.fillStyle=ink;
        ctx.save();
        ctx.scale(scale,1);
        let offset=0;
        letters.forEach((letter,i)=>{
          ctx.save();
          ctx.translate(offset,jitter[i%jitter.length]);
          ctx.rotate(jitter[(i+2)%jitter.length]*.017);
          ctx.fillText(letter,0,0);
          ctx.restore();
          offset+=widths[i];
        });
        ctx.restore();
        const end=raw*scale;
        ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.lineCap='round';ctx.lineJoin='round';
        ctx.beginPath();
        ctx.moveTo(end+16,6);
        ctx.bezierCurveTo(end+7,-6,end+9,-21,end+16,-13);
        ctx.bezierCurveTo(end+23,-24,end+31,-14,end+16,6);
        ctx.stroke();
        ctx.lineWidth=1.25;ctx.beginPath();ctx.moveTo(7,32);
        ctx.quadraticCurveTo(end*.43,20,end-5,24);ctx.stroke();
      }
      ctx.font='400 23px '+hand;
      ctx.textBaseline='middle';ctx.textAlign='right';ctx.fillStyle=ink;
      if(item.date)ctx.fillText(item.date,layout.fields.date[0]-x,19,151);
      ctx.restore();
      if(item.note){
        const [nx,ny,,wide]=layout.fields.note;
        ctx.save();ctx.font='400 19px '+hand;
        ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillStyle='#74614f';
        ctx.fillText(item.note,nx,ny+6,wide);
        ctx.restore();
      }
    }

    function approvedPlate(layout) {
      const ink=color(layout.ink);
      image(layout.asset,0,0,w,h);
      const [x,y,pw,ph]=layout.photo;
      if(item.category===3)movieScene(layout,x,y,pw,ph);
      else photo(x,y,pw,ph,{angle:layout.angle||0,paper:layout.mat,ambient:true});
      if(layout.fade==='right') {
        rect(x+pw*.91,y,pw*.09,ph,gradient(x+pw*.91,y,x+pw,y,'#c9dce500','#c9dce5'));
      }
      if(layout.fade==='film'||layout.fade==='bottom'||layout.fade==='soft'){
        const shades={film:'#332419',bottom:'#213447',soft:'#2b4339'};
        const tone=shades[layout.fade];
        const start=y+ph*.76;
        rect(x,start,pw,ph*.24+1,gradient(0,start,0,y+ph,tone+'00',tone));
      }
      if(layout.titlePanel){
        const [tx,ty,tw,th]=layout.titlePanel;
        const gold=gradient(tx,ty,tx+tw,ty+th,'#c39855','#f4db9d');
        ctx.beginPath();ctx.moveTo(tx,ty+8);ctx.quadraticCurveTo(tx+tw/2,ty-18,tx+tw,ty+8);
        ctx.lineTo(tx+tw-13,ty+th);ctx.quadraticCurveTo(tx+tw/2,ty+th-21,tx+13,ty+th);ctx.closePath();
        ctx.fillStyle=gold;ctx.fill();ctx.strokeStyle='#ae803e';ctx.stroke();
      }
      if(layout.filmframe){
        ctx.save();ctx.translate(x+pw/2,y+ph/2);ctx.rotate(layout.angle);
        for(const top of [-ph/2-14,ph/2]){
          rect(-pw/2-7,top,pw+14,14,'#211814');
          for(let hole=-pw/2;hole<pw/2;hole+=23)rect(hole,top+3,10,7,'#c9a370');
        }
        ctx.restore();

      }
      if(layout.tape)tape(...layout.tape,-.12,'#be8d84');
      if(layout.postmark)postmark(...layout.postmark,ink);
      if(layout.valueBadge){
        const [bx,by,r,shade]=layout.valueBadge;
        circle(bx,by,r,shade,'#b87854');circle(bx,by,r-6,null,'#e9c18e');
      }
      if(layout.vertical && item.title){
        const [vx,vy,sz,step]=layout.vertical;
        const chars=Array.from(item.title);
        if(chars.length>8)wrap(item.title,vx-54,vy,sz*.52,ink,248,4);
        else{
          const split=Math.max(1,Math.floor(chars.length/2));
          chars.forEach((ch,i)=>{
            const row=i<split?i:i-split;
            text(ch,i<split?vx+112:vx,vy+row*step,sz,ink,sz+8,'center',hand);
          });
        }
      }
      if(layout.letter){
        const [lx,ly,wide,tall]=layout.letter;
        let size=wide>365?29:28;
        for(;item.letter&&size>17;size--){
          if(letterLines(item.letter,size,wide).length<=Math.floor(tall/(size*1.47)))break;
        }
        const lineHeight=size*1.47;
        const limit=Math.floor(tall/lineHeight);
        if(layout.letterRules){
          for(let i=0;i<limit;i++)rule(lx,ly+i*lineHeight+size*.66,lx+wide,ly+i*lineHeight+size*.66,'#b89964',.8);
        }
        wrap(item.letter,lx,ly,size,ink,wide,limit);
      }
      if(layout.postalAddress){
        for(const [key,label] of [['to','TO / 收件人'],['from','FROM / 寄件人'],['date','DATE / 日期']]){
          const [fx,fy,,width]=layout.fields[key];
          text(label,fx,fy-36,18,'#745c45',width);
          rule(fx,fy+22,fx+width,fy+22,'#b89964',.8);
        }
      }
      const en=station=>({'台北':'TAIPEI','臺北':'TAIPEI','斗六':'DOULIU'})[station];
      const values={...item,departEn:en(item.departure),arriveEn:en(item.arrival),
        currency:item.postage&&item.postage!=='無價'?'NT$':'',restaurant:item.restaurant||['復古食堂','拾光咖啡','歡聚食刻'][item.layout]};
      if(item.category===4&&item.layout===0)instantHandwriting(layout);
      else {
        for(const [key,[fx,fy,sz,width,align='left',font='serif',fixed]] of Object.entries(layout.fields)){
          if(layout.filmframe&&(key==='date'||key==='place'))continue;
          text(values[key],fx,fy,sz,fixed||ink,width,align,font==='hand'?hand:serif);
        }
      }
      if(layout.filmframe){
        const [tx,ty]=layout.fields.place;
        const x0=tx-108, y0=ty-33, x1=tx+105, y1=ty+47;
        ctx.save();
        ctx.shadowColor='#21150db0';
        ctx.shadowBlur=5;
        ctx.shadowOffsetY=2;
        ctx.beginPath();
        ctx.moveTo(x0+3,y0+4);
        for(const [px,py] of [[x0+30,y0+1],[x0+52,y0+3],[x1-15,y0-1],[x1,y0+3],
          [x1-2,y1-6],[x1-10,y1],[x0+11,y1-1],[x0,y1-7]])ctx.lineTo(px,py);
        ctx.closePath();
        ctx.fillStyle=gradient(x0,y0,x1,y1,'#eed3a7','#c9a06d');ctx.fill();
        ctx.shadowColor='transparent';
        ctx.save();
        ctx.clip();
        rect(x0,y0,x1-x0,y1-y0,ctx.createPattern(grain,'repeat'));
        ctx.restore();
        ctx.restore();
        text(item.place,tx,ty-5,23,'#503323',183,'center',hand);
        text(item.date,tx,ty+24,23,'#503323',183,'center',hand);
        if(item.note){
          const [nx,ny,sz,available]=layout.fields.note;
          ctx.font='600 '+sz+'px '+serif;
          const half=Math.min(ctx.measureText(item.note).width,available,268)/2;
          rule(nx-half-48,ny,nx-half-15,ny,'#d0a574',1.7);
          rule(nx+half+15,ny,nx+half+48,ny,'#d0a574',1.7);
        }
      }
      if(layout.menu){
        const [mx,my,mw,spacing,totalY]=layout.menu;
        const headingY=my-20;
        text('菜色',mx,headingY,12,ink,mw*.49);
        text('數量',mx+mw*.65,headingY,12,ink,mw*.15,'center');
        text('金額 NT$',mx+mw,headingY,12,ink,mw*.29,'right');
        ctx.save();ctx.setLineDash([1,2]);
        rule(mx,headingY+9,mx+mw,headingY+9,ink,.7);
        ctx.restore();
        for(const [i,row] of item.dishes.entries()){
          const baseline=my+i*spacing;
          text(row.name,mx,baseline,13,ink,mw*.49);
          text(row.quantity===null?'—':'× '+row.quantity,mx+mw*.65,baseline,13,ink,mw*.15,'center');
          text(row.cents===null||row.quantity===null?'—':format(row.cents*row.quantity),
            mx+mw,baseline,13,ink,mw*.29,'right');
        }
        if(item.total!==null)text('NT$ '+format(item.total),mx+mw,totalY,14,'#fff0d0',mw*.56,'right');
      }
    }
    const format = cents => (cents/100).toLocaleString('zh-TW',{maximumFractionDigits:2});
    return { approvedPlate, fallback: [ticket, stamp, postcard, cinema, instant, receipt] };
  }

  function draw(canvas,item) {
    const candidate=approved[item.category+':'+item.layout];
    const layout=candidate&&assets[candidate.asset]&&
      (item.category!==3||assets['film-scenery-'+item.layout])?candidate:null;
    const [w,h]=layout ? layout.size :
      item.category===0 && item.layout===0 && assets['retro-rail-plate'] ? [472,741] : sizes[item.category];
    const scale=3000/Math.max(w,h);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const renderer=drawing(ctx,item,w,h);
    if(layout)renderer.approvedPlate(layout);
    else renderer.fallback[item.category](item.layout);
    canvas.dataset.artwork=layout?.asset||
      (item.category===0&&item.layout===0&&assets['retro-rail-plate']?'retro-rail-plate':'fallback');
  }
  return { ready, draw };
})();
