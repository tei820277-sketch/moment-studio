'use strict';

window.MomentSubjects=(()=>{
  let modelPromise;
  let queue=Promise.resolve();

  function model() {
    if(!modelPromise){
      modelPromise=new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='vendor/selfie/selfie_segmentation.js';
        script.onload=()=>{
          if(!window.SelfieSegmentation){reject(new Error('人物分離元件未載入'));return;}
          const segmenter=new window.SelfieSegmentation({
            locateFile:file=>'vendor/selfie/'+file,
          });
          segmenter.setOptions({modelSelection:0,selfieMode:false});
          resolve(segmenter);
        };
        script.onerror=()=>reject(new Error('人物分離元件未載入'));
        document.head.append(script);
      });
      modelPromise.catch(()=>{modelPromise=null;});
    }
    return modelPromise;
  }

  function segment(photo) {
    const task=queue.then(async()=>{
      const engine=await model();
      // Resize the inference input only. Paint the actual subject from the original image.
      const ratio=Math.min(1,1024/Math.max(photo.width,photo.height));
      const input=document.createElement('canvas');
      input.width=Math.max(1,Math.round(photo.width*ratio));
      input.height=Math.max(1,Math.round(photo.height*ratio));
      input.getContext('2d').drawImage(photo,0,0,input.width,input.height);
      let mask;
      engine.onResults(result=>{
        const layer=document.createElement('canvas');
        layer.width=input.width;layer.height=input.height;
        layer.getContext('2d').drawImage(result.segmentationMask,0,0,layer.width,layer.height);
        mask=layer;
      });
      await engine.send({image:input});
      if(!mask)throw new Error('未取得人物遮罩');
      const mctx=mask.getContext('2d',{willReadFrequently:true});
      const pixels=mctx.getImageData(0,0,mask.width,mask.height);
      const alphaBefore=pixels.data.slice();
      let occupied=0;
      for(let i=3;i<pixels.data.length;i+=4){
        const row=Math.floor((i-3)/4/mask.width);
        const col=(i-3)/4%mask.width;
        const stride=mask.width*4;
        const center=alphaBefore[i];
        const edge=row>0&&row<mask.height-1&&col>0&&col<mask.width-1
          ? Math.min(center,alphaBefore[i-4],alphaBefore[i+4],alphaBefore[i-stride],alphaBefore[i+stride])
          : center;
        const confidence=(edge-123)/112;
        const alpha=Math.min(1,Math.max(0,confidence));
        pixels.data[i]=Math.round(alpha*alpha*(3-2*alpha)*255);
        if(alpha>.45)occupied++;
      }
      if(occupied<mask.width*mask.height*.008)throw new Error('照片中沒有可分離的人物');
      mctx.putImageData(pixels,0,0);
      const result=document.createElement('canvas');
      const outputScale=Math.min(1,3000/Math.max(photo.width,photo.height));
      result.width=Math.max(1,Math.round(photo.width*outputScale));
      result.height=Math.max(1,Math.round(photo.height*outputScale));
      const ctx=result.getContext('2d');
      ctx.drawImage(photo,0,0,result.width,result.height);
      ctx.globalCompositeOperation='destination-in';
      ctx.drawImage(mask,0,0,result.width,result.height);
      ctx.globalCompositeOperation='source-over';
      return result;
    });
    queue=task.catch(()=>{});
    return task;
  }

  return {segment};
})();
