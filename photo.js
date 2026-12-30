'use strict';
// Misurazione planare su fotografia frontale, con riferimento metrico noto.
// Nessuna inferenza della scala da una foto non calibrata.
(function(root){
 const W=1000,H=680,MAX_DATA=240000;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 function bounds(photo){
  if(!photo||!Number.isFinite(photo.width)||!Number.isFinite(photo.height)||photo.width<=0||photo.height<=0)return null;
  const scale=Math.min(W/photo.width,H/photo.height),w=photo.width*scale,h=photo.height*scale;
  return {x:(W-w)/2,y:(H-h)/2,w,h};
 }
 function contains(photo,p){const b=bounds(photo);return !!b&&validPoint(p)&&p[0]>=b.x-.1&&p[0]<=b.x+b.w+.1&&p[1]>=b.y-.1&&p[1]<=b.y+b.h+.1}
 function calibration(photo,a,b,mm){
  mm=Number(mm);if(!contains(photo,a)||!contains(photo,b)||!Number.isFinite(mm)||mm<50||mm>6000)throw Error('Indica un riferimento reale da 50 a 6000 mm, visibile nella foto.');
  const length=distance(a,b);if(length<60)throw Error('Riferimento troppo corto nella foto: scegli due punti più distanti (almeno 60 unità del foglio).');
  return {points:[a.slice(),b.slice()],mm,ratio:mm/length};
 }
 function measurement(photo,cal,a,b,axis){
  if(!cal||!Array.isArray(cal.points))throw Error('Calibra prima la fotografia.');
  const checked=calibration(photo,cal.points[0],cal.points[1],cal.mm);
  if(!contains(photo,a)||!contains(photo,b))throw Error('Tocca due punti all’interno della fotografia.');
  const dx=Math.abs(a[0]-b[0]),dy=Math.abs(a[1]-b[1]);
  if(distance(a,b)<12)throw Error('Punti troppo vicini.');
  if(axis==='width'&&dx<1.5*dy||axis==='height'&&dy<1.5*dx)throw Error('Scegli una quota orizzontale per la larghezza o verticale per l’altezza.');
  if(!['width','height'].includes(axis))throw Error('Asse non valido.');
  const mm=Math.round(distance(a,b)*checked.ratio/5)*5; // stima, non falsa precisione al millimetro
  if(mm<200||mm>6000)throw Error('La stima è fuori dall’intervallo 200–6000 mm: verifica la calibrazione.');
  return mm;
 }
 function safePhoto(photo){return !!bounds(photo)&&typeof photo.data==='string'&&photo.data.length<=MAX_DATA&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo.data)}
 function svgImage(photo){
  if(!safePhoto(photo)||photo.hidden)return '';
  const b=bounds(photo),opacity=Math.min(1,Math.max(.15,Number(photo.opacity??.7)||.7));
  return '<image href="'+photo.data+'" x="'+b.x+'" y="'+b.y+'" width="'+b.w+'" height="'+b.h+'" opacity="'+opacity+'" preserveAspectRatio="none"/>';
 }
 async function compress(file){
  if(!file||!file.type.startsWith('image/')||file.size>30*1024*1024)throw Error('Scegli una foto fino a 30 MB (JPG, PNG o WebP; HEIC solo se supportato dal browser).');
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();img.src=url;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight)throw Error('Foto non leggibile.');
   let size=Math.min(1400,Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   if(!ctx)throw Error('Elaborazione foto non disponibile.');
   while(size>=400){
    const scale=size/Math.max(img.naturalWidth,img.naturalHeight);
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    for(const quality of [.84,.72,.60,.48]){
     const data=canvas.toDataURL('image/jpeg',quality);
     if(data.length<=MAX_DATA&&data.startsWith('data:image/jpeg;base64,'))return {data,width:canvas.width,height:canvas.height,opacity:.75,hidden:false,calibration:null};
    }
    size=Math.floor(size*.8);
   }
   throw Error('Foto troppo pesante per la memoria locale.');
  }finally{URL.revokeObjectURL(url)}
 }
 const api={bounds,contains,calibration,measurement,safePhoto,svgImage,compress};if(typeof module!=='undefined')module.exports=api;else root.PhotoSketch=api;
})(globalThis);
