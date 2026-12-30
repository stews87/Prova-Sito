'use strict';
// Editor vettoriale locale: mouse, dito e penna compatibile con Pointer Events.
(function(root){
 const Photo=typeof module!=='undefined'?require('./photo.js'):root.PhotoSketch;
 const W=1000,H=680,NS='http://www.w3.org/2000/svg';
 const colors=['#24313b','#a33432','#236e9b','#298258'];
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clamp=(n,max)=>Math.round(Math.min(max,Math.max(0,Number(n)||0))*10)/10;
 const point=p=>[clamp(p?.[0],W),clamp(p?.[1],H)];
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const validColor=c=>colors.includes(c)?c:colors[0];
 function svgMark(m){
  if(!m||!Array.isArray(m.points)||!m.points.length)return '';
  const pts=m.points.map(point),a=pts[0],b=pts[pts.length-1],c=validColor(m.color),width=Math.max(1,Math.min(14,Number(m.width)||4));
  const attr=' fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"';
  if(m.kind==='pen'){
   if(pts.length<2)return '<circle cx="'+a[0]+'" cy="'+a[1]+'" r="'+width/2+'" fill="'+c+'"/>';
   const d='M'+pts[0].join(' ')+' '+pts.slice(1).map(p=>'L'+p.join(' ')).join(' ');
   return '<path d="'+d+'"'+attr+'/>';
  }
  if(m.kind==='rect')return '<rect x="'+Math.min(a[0],b[0])+'" y="'+Math.min(a[1],b[1])+'" width="'+Math.abs(a[0]-b[0])+'" height="'+Math.abs(a[1]-b[1])+'"'+attr+'/>';
  if(m.kind==='line')return '<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'"'+attr+'/>';
  if(m.kind==='quote'){
   const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,nx=-uy,ny=ux,t=13,h=5;
   const arrow=(x,y,dir)=>'M'+(x+dir*t*ux+h*nx)+' '+(y+dir*t*uy+h*ny)+' L'+x+' '+y+' L'+(x+dir*t*ux-h*nx)+' '+(y+dir*t*uy-h*ny);
   const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2;
   let angle=Math.atan2(dy,dx)*180/Math.PI;if(angle>90)angle-=180;if(angle<-90)angle+=180;
   return '<g stroke="'+c+'" stroke-width="2.3" fill="none" stroke-linejoin="round"><path d="M'+a.join(' ')+' L'+b.join(' ')+' '+arrow(...a,1)+' '+arrow(...b,-1)+'"/></g><text x="'+cx+'" y="'+(cy-10)+'" transform="rotate('+angle+' '+cx+' '+cy+')" text-anchor="middle" font-size="24" font-weight="650" fill="'+c+'" stroke="white" stroke-width="7" paint-order="stroke" stroke-linejoin="round">'+(m.estimated?'≈ ':'')+escape(m.label||'')+' mm</text>';
  }
  return '';
 }
 function printSvg(marks,photo){return '<svg xmlns="'+NS+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Schizzo a mano libera"><rect width="'+W+'" height="'+H+'" fill="white" stroke="#bfc7ca"/>'+Photo.svgImage(photo)+((marks||[]).map(svgMark).join(''))+'</svg>'}
 function segmentDistance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;return distance(p,[a[0]+dx*t,a[1]+dy*t]);}
 function hit(m,p,r){
  const pts=(m.points||[]).map(point);if(!pts.length)return false;
  const a=pts[0],b=pts[pts.length-1];let segments=pts;
  if(m.kind==='rect')segments=[a,[b[0],a[1]],b,[a[0],b[1]],a];
  if(m.kind==='quote'){const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(distance(p,mid)<r+18)return true;}
  if(segments.length===1)return distance(segments[0],p)<=r;
  return segments.slice(1).some((b,i)=>segmentDistance(p,segments[i],b)<=r);
 }
 const icons={
  pen:'<path d="m3 17 4 4 13-13-4-4L3 17ZM3 17l-1 5 5-1M13 7l4 4"/>',
  line:'<path d="M4 20 20 4"/><circle cx="4" cy="20" r="1.5"/><circle cx="20" cy="4" r="1.5"/>',
  rect:'<rect x="4" y="5" width="16" height="14" rx="1"/>',
  quote:'<path d="M4 4v16M20 4v16M4 12h16M8 9l-4 3 4 3M16 9l4 3-4 3"/>',
  erase:'<path d="M5 18 2 15 13 3l9 8-7 8H6zM8 9l9 8M15 19h7"/>',
  undo:'<path d="M8 5 3 10l5 5M3 10h11a6 6 0 0 1 0 12"/>',
  redo:'<path d="m16 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12"/>',
  full:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"/>'
 };
 const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
 function controls(){const tools=[['pen','Penna'],['line','Linea'],['rect','Rettangolo'],['quote','Quota'],['erase','Gomma']];
  return '<section class="panel sketchPanel" id="sketchPanel"><div class="sketchHeading"><div><h2>Foglio di disegno</h2><p class="sub">Scrivi e disegna direttamente sul foglio, con il dito o la penna.</p></div><div class="skHeadActions"><button class="skTool skFullSave" type="button" data-action="saveSketch">Salva rilievo</button><button class="skTool" id="skFull" type="button">'+icon('full')+'<span>Schermo intero</span></button></div></div><div class="skPhotoBar"><div class="skPhotoActions"><label class="skTool skUpload" for="skCamera">📷 Scatta foto</label><input id="skCamera" class="skFile" type="file" accept="image/*" capture="environment"><label class="skTool skUpload" for="skImport">Importa foto</label><input id="skImport" class="skFile" type="file" accept="image/*"><button class="skTool" id="skPhotoHide" type="button" hidden>Nascondi foto</button><button class="skTool skPhotoRemove" id="skPhotoRemove" type="button" hidden>Rimuovi foto</button></div><div id="skPhotoControls" hidden><div class="skPhotoActions"><label class="skOpacity">Opacità foto <input id="skOpacity" type="range" min="15" max="100" step="5" value="75" aria-label="Opacità fotografia"><output id="skOpacityOut">75%</output></label><button class="skTool" id="skCalibrate" type="button">Calibra fotografia</button><button class="skTool" id="skMeasureWidth" type="button">Rileva larghezza</button><button class="skTool" id="skMeasureHeight" type="button">Rileva altezza</button></div><div id="skCalEntry" class="skCalEntry" hidden><label>Misura reale del riferimento (mm) <input id="skCalMM" type="number" min="50" max="6000" inputmode="decimal" placeholder="es. 500"></label><button class="skTool" id="skCalStart" type="button">Seleziona 2 punti</button><button class="skTool" id="skCalCancel" type="button">Annulla</button></div><div class="skPhotoNotice"><span id="skPhotoInfo"></span><span id="skPhotoGuide">Foto frontale, riferimento misurato sullo stesso piano. Quote indicative, da verificare.</span></div><div class="skPhotoStep" id="skPhotoStep" hidden><span id="skPhotoInstruction"></span><button type="button" class="skTool" id="skPhotoCancel">Annulla rilevamento</button></div></div></div><div class="skToolbar" role="toolbar" aria-label="Strumenti disegno">'+tools.map(([k,t])=>'<button class="skTool" type="button" data-sktool="'+k+'" aria-pressed="false">'+icon(k)+'<span>'+t+'</span></button>').join('')+'<span class="skDivider"></span><button class="skTool" type="button" id="skUndo" aria-label="Annulla tratto">'+icon('undo')+'<span>Annulla</span></button><button class="skTool" type="button" id="skRedo" aria-label="Ripeti tratto">'+icon('redo')+'<span>Ripeti</span></button><button class="skTool" type="button" id="skClear">'+icon('trash')+'<span>Pulisci</span></button></div><div class="skOptions"><div class="skColors" role="group" aria-label="Colore penna">'+colors.map((c,i)=>'<button type="button" data-skcolor="'+c+'" aria-label="'+['Nero','Rosso','Blu','Verde'][i]+'" style="--swatch:'+c+'"></button>').join('')+'</div><label class="skInline">Spessore <select id="skWidth"><option value="2">Fine</option><option value="4" selected>Medio</option><option value="8">Grande</option></select></label><label class="skInline"><input type="checkbox" id="skOnlyPen"> Solo penna</label><label class="skInline"><input type="checkbox" id="skGrid" checked> Griglia</label><label class="skInline" id="skQuoteWrap" hidden>Quota (mm) <input id="skQuoteValue" inputmode="decimal" type="number" min="1" max="20000" placeholder="es. 1200"></label></div><div class="skPaper"><svg id="skSurface" class="skSurface" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Foglio per disegno a mano libera"><defs><pattern id="skGridPattern" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="#dce5e8" stroke-width="1"/></pattern></defs><rect width="'+W+'" height="'+H+'" fill="white"/><rect id="skGridLayer" width="'+W+'" height="'+H+'" fill="url(#skGridPattern)"/><g id="skPhotoLayer"></g><g id="skCalLayer"></g><g id="skMarks"></g><g id="skPreview"></g></svg></div><div class="skFooter"><span id="skStatus" role="status">Penna attiva</span><span>Quote manuali o stime fotografiche · Verifica con metro/laser</span></div></section>'
 }
 let retained={id:null,tool:'pen',color:colors[0],width:4,only:false,grid:true,undo:[],redo:[],full:false};
 function mount(holder,drawing,notify=()=>{}){
  if(!holder)return;
  drawing.sketch=Array.isArray(drawing.sketch)?drawing.sketch:[];
  if(retained.id!==drawing.id)retained={id:drawing.id,tool:'pen',color:colors[0],width:4,only:false,grid:true,undo:[],redo:[],full:false};
  const s=retained,$=id=>holder.querySelector('#'+id),surface=$('skSurface'),marks=$('skMarks'),preview=$('skPreview');
  let active=null,photoMode=null,photoPoints=[],calInput=0,photoLoading=false;
  const hasPhoto=()=>Photo.safePhoto(drawing.photo);
  function paintPhoto(){
   const p=drawing.photo,has=hasPhoto(),visible=has&&!p.hidden,cal=has&&p.calibration;
   $('skPhotoLayer').innerHTML=has?Photo.svgImage(p):'';
   $('skPhotoControls').hidden=!has;$('skPhotoHide').hidden=!has;$('skPhotoRemove').hidden=!has;
   $('skPhotoHide').textContent=visible?'Nascondi foto':'Mostra foto';
   $('skCalibrate').disabled=!visible||photoLoading;
   $('skMeasureWidth').disabled=$('skMeasureHeight').disabled=!visible||!cal||photoLoading;
   if(has){$('skOpacity').value=Math.round((p.opacity??.75)*100);$('skOpacityOut').textContent=$('skOpacity').value+'%';$('skPhotoInfo').textContent=cal?'Calibrata · riferimento '+cal.mm+' mm':'Non calibrata';}
   $('skCamera').disabled=$('skImport').disabled=photoLoading;
   $('skPhotoHide').disabled=$('skPhotoRemove').disabled=photoLoading;
   $('skCalibrate').setAttribute('aria-pressed',String(photoMode==='calibration'));
   $('skMeasureWidth').setAttribute('aria-pressed',String(photoMode==='width'));
   $('skMeasureHeight').setAttribute('aria-pressed',String(photoMode==='height'));
   paintCalibration();
  }
  function paintCalibration(){
   const p=drawing.photo;let svg='';
   const line=(a,b,color)=>'<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+color+'" stroke-width="3" stroke-dasharray="8 5"/>';
   const dot=(a,color)=>'<circle cx="'+a[0]+'" cy="'+a[1]+'" r="7" stroke="white" stroke-width="2" fill="'+color+'"/>';
   if(hasPhoto()&&!p.hidden){
    const cal=p.calibration;if(cal&&Array.isArray(cal.points)&&cal.points.length===2){const [a,b]=cal.points;svg+=line(a,b,'#d58b23')+dot(a,'#d58b23')+dot(b,'#d58b23')}
    if(photoPoints.length)svg+=dot(photoPoints[0],'#236e9b');
   }
   $('skCalLayer').innerHTML=svg;
  }
  function cancelPhoto(){photoMode=null;photoPoints=[];$('skCalEntry').hidden=true;$('skPhotoStep').hidden=true;paintPhoto()}
  function dropPhotoQuotes(){drawing.sketch=drawing.sketch.filter(m=>!m.estimated);s.undo=[];s.redo=[];refresh()}
  function beginPhoto(mode){photoMode=mode;photoPoints=[];$('skPhotoStep').hidden=false;holder.querySelectorAll('[data-sktool]').forEach(b=>b.setAttribute('aria-pressed','false'));$('skQuoteWrap').hidden=true;paintPhoto();status(mode==='calibration'?'Tocca il primo estremo del riferimento noto.':mode==='width'?'Tocca il primo estremo della larghezza.':'Tocca il primo estremo dell’altezza.')}
  function photoTap(p){
   if(!Photo.contains(drawing.photo,p)){status('Tocca un punto all’interno della foto.');return}
   if(!photoPoints.length){photoPoints=[p];paintCalibration();status('Ora tocca il secondo estremo.');return}
   const a=photoPoints[0],mode=photoMode;
   try{
    if(mode==='calibration'){
     const cal=Photo.calibration(drawing.photo,a,p,calInput);
     if(drawing.sketch.some(m=>m.estimated)&&!confirm('Ricalibrare? Le stime fotografiche precedenti verranno rimosse; i tratti manuali resteranno.')){setTool('pen');return}
     dropPhotoQuotes();drawing.photo.calibration=cal;setTool('pen');status('Foto calibrata. Ora scegli Rileva larghezza o Rileva altezza.');
    }else{
     const mm=Photo.measurement(drawing.photo,drawing.photo.calibration,a,p,mode);
     if(drawing.sketch.length>=400)throw Error('Foglio pieno: cancella alcuni tratti prima di continuare.');
     snapshot();drawing.sketch.push({kind:'quote',points:[a,p],color:'#236e9b',width:4,label:String(mm),estimated:true,axis:mode});refresh();setTool('pen');status('Stima riportata: ≈ '+mm+' mm. Verifica con metro o laser.');
    }
   }catch(e){photoPoints=[];paintCalibration();status(e.message+' Riprova dal primo punto.')}
  }
  async function loadPhoto(file){
   if(!file||photoLoading)return;
   if(hasPhoto()&&!confirm('Sostituire la fotografia? La calibrazione e le quote fotografiche verranno rimosse. Gli altri tratti resteranno.'))return;
   photoLoading=true;paintPhoto();status('Elaborazione foto in corso…');
   try{
    const p=await Photo.compress(file);
    if(!holder.isConnected)return;
    dropPhotoQuotes();drawing.photo=p;setTool('pen');status('Foto inserita. Disegna sopra oppure calibra per stimare le misure.');
   }catch(e){if(holder.isConnected)status('Impossibile importare la foto. Usa JPG, PNG o WebP. '+(e.message||''))}
   finally{photoLoading=false;if(holder.isConnected)paintPhoto()}
  }
  for(const id of ['skCamera','skImport'])$(id).onchange=e=>{const f=e.target.files?.[0];e.target.value='';loadPhoto(f)};
  $('skPhotoHide').onclick=()=>{if(!hasPhoto())return;drawing.photo.hidden=!drawing.photo.hidden;setTool('pen');status(drawing.photo.hidden?'Foto nascosta, schizzi e quote conservati.':'Foto visibile.')};
  $('skPhotoRemove').onclick=()=>{if(hasPhoto()&&confirm('Rimuovere la foto e le relative quote fotografiche? I tratti manuali resteranno.')){delete drawing.photo;dropPhotoQuotes();setTool('pen');status('Foto rimossa.')}};
  $('skOpacity').oninput=e=>{if(hasPhoto()){drawing.photo.opacity=+e.target.value/100;paintPhoto()}};
  $('skCalibrate').onclick=()=>{if(!hasPhoto()||drawing.photo.hidden)return;setTool('pen');$('skCalMM').value=drawing.photo.calibration?.mm||'';$('skCalEntry').hidden=false;$('skCalMM').focus();status('Misura un riferimento sullo stesso piano dell’infisso e inserisci la sua lunghezza.')};
  $('skCalStart').onclick=()=>{const v=Number($('skCalMM').value);if(!Number.isFinite(v)||v<50||v>6000){status('Scrivi una misura reale tra 50 e 6000 mm.');return}calInput=v;$('skCalEntry').hidden=true;beginPhoto('calibration')};
  $('skCalCancel').onclick=$('skPhotoCancel').onclick=()=>setTool('pen');
  $('skMeasureWidth').onclick=()=>beginPhoto('width');$('skMeasureHeight').onclick=()=>beginPhoto('height');

  function refresh(){marks.innerHTML=drawing.sketch.map(svgMark).join('');$('skUndo').disabled=!s.undo.length;$('skRedo').disabled=!s.redo.length;notify(drawing.sketch.length);}
  function status(text){$('skStatus').textContent=text;if(photoMode)$('skPhotoInstruction').textContent=text}
  function snapshot(){s.undo.push(drawing.sketch.slice());if(s.undo.length>35)s.undo.shift();s.redo=[]}
  function setTool(tool){cancelPhoto();s.tool=tool;holder.querySelectorAll('[data-sktool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sktool===tool)));$('skQuoteWrap').hidden=tool!=='quote';status(({pen:'Penna attiva · traccia liberamente',line:'Trascina per disegnare una linea',rect:'Trascina per disegnare un rettangolo',quote:'Inserisci i millimetri, poi traccia la linea di quota',erase:'Tocca o passa sui tratti da cancellare'})[tool]);}
  function setColor(c){s.color=c;holder.querySelectorAll('[data-skcolor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.skcolor===c)))}
  function coords(e){const matrix=surface.getScreenCTM();if(!matrix)return [0,0];const pt=surface.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(matrix.inverse());return point([p.x,p.y]);}
  function eraseAt(p){let idx=-1;for(let i=drawing.sketch.length-1;i>=0;i--)if(hit(drawing.sketch[i],p,16)){idx=i;break;}if(idx<0)return;if(!active.changed){snapshot();active.changed=true;}drawing.sketch.splice(idx,1);refresh();}
  function start(e){
   if(active||e.button!==0||photoLoading)return;
   if(photoMode){if(e.isPrimary===false)return;e.preventDefault();photoTap(coords(e));return;}
   if(s.only&&e.pointerType!=='pen')return;
   if(s.tool==='quote'&&!(Number($('skQuoteValue').value)>0&&Number($('skQuoteValue').value)<=20000)){status('Scrivi prima una quota valida in millimetri.');$('skQuoteValue').focus();return;}
   e.preventDefault();surface.setPointerCapture(e.pointerId);const p=coords(e);
   active={pointer:e.pointerId,changed:false,mark:{kind:s.tool,points:[p],color:s.color,width:s.width,label:s.tool==='quote'?String(Number($('skQuoteValue').value)):''}};
   if(s.tool==='erase')eraseAt(p);else preview.innerHTML=svgMark(active.mark);
  }
  function move(e){if(!active||active.pointer!==e.pointerId)return;e.preventDefault();const p=coords(e),m=active.mark;
   if(m.kind==='erase'){eraseAt(p);return;}
   if(m.kind==='pen'){
    const events=e.getCoalescedEvents?.()||[];for(const ev of (events.length?events:[e])){const q=coords(ev);if(distance(q,m.points[m.points.length-1])>=1.2&&m.points.length<2200)m.points.push(q);}
   }else m.points[1]=p;
   preview.innerHTML=svgMark(m);
  }
  function finish(e,cancel=false){if(!active||active.pointer!==e.pointerId)return;const m=active.mark;active=null;preview.innerHTML='';
   if(surface.hasPointerCapture(e.pointerId))surface.releasePointerCapture(e.pointerId);
   if(cancel||m.kind==='erase')return;
   const last=coords(e);if(m.kind==='pen'){if(distance(last,m.points[m.points.length-1])>=1.2&&m.points.length<2200)m.points.push(last);}
   else{m.points[1]=last;if(distance(m.points[0],last)<5)return;}
   if(drawing.sketch.length>=400){status('Foglio pieno: salva e crea un nuovo disegno.');return;}
   snapshot();drawing.sketch.push(m);refresh();
  }
  surface.addEventListener('pointerdown',start);surface.addEventListener('pointermove',move);surface.addEventListener('pointerup',e=>finish(e));surface.addEventListener('pointercancel',e=>finish(e,true));surface.addEventListener('lostpointercapture',e=>{if(active&&active.pointer===e.pointerId){active=null;preview.innerHTML=''}});
  holder.querySelectorAll('[data-sktool]').forEach(b=>b.onclick=()=>setTool(b.dataset.sktool));
  holder.querySelectorAll('[data-skcolor]').forEach(b=>b.onclick=()=>setColor(b.dataset.skcolor));
  $('skWidth').value=s.width;$('skWidth').onchange=e=>s.width=+e.target.value;
  $('skOnlyPen').checked=s.only;$('skOnlyPen').onchange=e=>{s.only=e.target.checked;status(s.only?'Solo penna: il tocco non disegna':'Dito e penna abilitati')};
  $('skGrid').checked=s.grid;$('skGridLayer').style.display=s.grid?'':'none';$('skGrid').onchange=e=>{$('skGridLayer').style.display=e.target.checked?'':'none';s.grid=e.target.checked};
  $('skUndo').onclick=()=>{if(s.undo.length){s.redo.push(drawing.sketch.slice());drawing.sketch=s.undo.pop();refresh()}};
  $('skRedo').onclick=()=>{if(s.redo.length){s.undo.push(drawing.sketch.slice());drawing.sketch=s.redo.pop();refresh()}};
  $('skClear').onclick=()=>{if(drawing.sketch.length&&confirm('Cancellare tutti i tratti del foglio? Puoi comunque annullare.')){snapshot();drawing.sketch=[];refresh()}};
  function full(on){s.full=on;holder.classList.toggle('skExpanded',on);document.body.classList.toggle('skFullBody',on);$('skFull').querySelector('span').textContent=on?'Esci da schermo intero':'Schermo intero';}
  $('skFull').onclick=()=>full(!s.full);
  holder.addEventListener('keydown',e=>{if(e.key==='Escape'){if(photoMode)setTool('pen');else if(s.full)full(false)}});
  full(s.full);setTool(s.tool);setColor(s.color);refresh();
 }
 function exitFull(){retained.full=false;if(typeof document!=='undefined')document.body.classList.remove('skFullBody')}
 const api={controls,mount,printSvg,svgMark,hit,exitFull};if(typeof module!=='undefined')module.exports=api;else root.Sketch=api;
})(globalThis);
