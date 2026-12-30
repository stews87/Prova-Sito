'use strict';
(function(root){
 const KEY='randazzo_gestionale_demo_v01';
 const clone=o=>JSON.parse(JSON.stringify(o));
 const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const year=()=>new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',year:'numeric'}).format(new Date());
 const money=n=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(Number(n)||0);
 const round=n=>Math.round((Number(n)+Number.EPSILON)*100)/100;
 const sum=q=>{const net=round(q.items.reduce((a,i)=>a+round(Math.max(0,+i.qty||0)*Math.max(0,+i.price||0)),0)),discount=round(net*Math.min(100,Math.max(0,+q.discount||0))/100),taxable=round(net-discount),vat=round(taxable*Math.min(100,Math.max(0,+q.vat||0))/100);return {net,discount,taxable,vat,total:round(taxable+vat)}};
 const freshDrawing=()=>({id:uid(),name:'Nuovo infisso',mode:'free',sketch:[],calcEnabled:false,type:'Finestra',width:1200,height:1400,qty:1,material:'Alluminio',finish:'Antracite',glass:'Trasparente',panes:2,split:50,transom:0,openings:['Battente SX','Battente DX','Fisso'],profileId:'m1',glassId:'m2',serviceId:'s1',hardwareId:'m4',notes:'',survey:{wTop:'',wMiddle:'',wBottom:'',hLeft:'',hCenter:'',hRight:''}});
 const seed=()=>({version:1,seq:{},clients:[{id:'c1',name:'Cliente dimostrativo',email:'cliente@example.invalid',phone:'',address:'',notes:'Record fittizio di prova.'}],requests:[{id:'r1',number:'R-0001/'+year(),clientId:'c1',date:day(),source:'Sito (simulazione)',subject:'Finestre per ristrutturazione',description:'Richiesta di esempio: due finestre in alluminio, vetro satinato.',status:'Nuova'}],quotes:[],materials:[{id:'m1',code:'PRO-AL',name:'Profilo alluminio',unit:'m',price:25,category:'Profilo'},{id:'m2',code:'VET-TR',name:'Vetro trasparente',unit:'m²',price:55,category:'Vetro'},{id:'m3',code:'VET-SAT',name:'Vetro satinato',unit:'m²',price:75,category:'Vetro'},{id:'m4',code:'FER-01',name:'Ferramenta indicativa',unit:'pz',price:45,category:'Ferramenta'},{id:'m5',code:'PRO-PVC',name:'Profilo PVC',unit:'m',price:20,category:'Profilo'},{id:'m6',code:'PAN-01',name:'Pannello pieno',unit:'m²',price:90,category:'Pannello'}],services:[{id:'s1',code:'POS-01',name:'Posa in opera',unit:'pz',price:100,category:'Installazione'},{id:'s2',code:'RIL-01',name:'Rilievo misure',unit:'pz',price:50,category:'Sopralluogo'}],drawings:[],emails:[],jobs:[]});
 function emptyDatabase(keepCatalog=null){return {version:1,seq:{},clients:[],requests:[],quotes:[],materials:keepCatalog?clone(keepCatalog.materials):[],services:keepCatalog?clone(keepCatalog.services):[],drawings:[],emails:[],jobs:[]}}
 function load(){try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d?.version===1&&['clients','requests','quotes','materials','services','drawings','emails'].every(k=>Array.isArray(d[k]))){d.jobs=Array.isArray(d.jobs)?d.jobs:[];return d;}}catch{}return seed()}
 function save(db){try{localStorage.setItem(KEY,JSON.stringify(db));return true;}catch{return false}}
 function next(db,prefix){const y=year(),key=prefix+y;const existing=(prefix==='R'?db.requests:db.quotes).reduce((n,r)=>{const m=r.number?.match(/^[RP]-(\d+)\/(\d{4})$/);return m&&m[2]===y?Math.max(n,+m[1]):n},0);db.seq??={};const n=Math.max(db.seq[key]||0,existing)+1;db.seq[key]=n;return prefix+'-'+String(n).padStart(4,'0')+'/'+y}
 function newQuote(db,clientId='',requestId=''){return {id:uid(),number:next(db,'P'),date:day(),clientId,requestId,title:'Fornitura e posa infissi',status:'Bozza',vat:22,discount:0,items:[],drawings:[],notes:'',validity:30}}
 function measures(d){const w=+d.width/1000,h=+d.height/1000,p=Math.max(1,+d.panes||1),q=Math.max(1,+d.qty||1),transom=+d.transom>0;return {area:round(w*h*q),profile:round((2*(w+h)+(p-1)*h+(transom?w:0))*q),pieces:q}}
 // Le quote dello strumento Quota sono numeri espliciti, non misure in pixel.
 function validDimension(n){return Number.isFinite(Number(n))&&Number(n)>=200&&Number(n)<=6000}
 function surveyDimensions(d){
  const raw={...(d.calcEnabled?{width:d.width,height:d.height,qty:d.qty}:{width:'',height:'',qty:1}),...d.approx};
  const axes={width:[],height:[]},unclassified=[];
  for(const mark of d.sketch||[]){
   if(mark.kind!=='quote'||!Array.isArray(mark.points)||mark.points.length<2)continue;
   const a=mark.points[0],b=mark.points[mark.points.length-1],v=Number(mark.label);
   if(!Array.isArray(a)||!Array.isArray(b)||!Number.isFinite(v)||v<=0)continue;
   const dx=Math.abs(b[0]-a[0]),dy=Math.abs(b[1]-a[1]);
   if(!validDimension(v)||Math.max(dx,dy)<5){unclassified.push(v);continue}
   if(mark.estimated&&['width','height'].includes(mark.axis))axes[mark.axis].push(v);else if(dx>=1.5*dy)axes.width.push(v);else if(dy>=1.5*dx)axes.height.push(v);else unclassified.push(v);
  }
  for(const key of ['width','height'])axes[key]=[...new Set(axes[key])];
  const value=key=>validDimension(raw[key])?Number(raw[key]):axes[key].length===1?axes[key][0]:'';
  return {width:value('width'),height:value('height'),qty:Math.max(1,Math.min(500,Math.round(Number(raw.qty)||1))),candidates:axes,unclassified,raw};
 }
 // Default per il serramento: solo articoli realmente presenti nel listino.
 const normalized=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function defaultCatalog(d,db){
  const find=(pool,category,units,term,preferred)=>{const eligible=pool.filter(x=>(!category||normalized(x.category)===normalized(category))&&units.includes(x.unit)&&(!term||normalized(x.name).includes(normalized(term))));return (eligible.find(x=>x.id===preferred)||eligible[0])?.id||''};
  const solid=d.glass==='Pannello pieno'||d.type==='Portone';
  return {profileId:find(db.materials,'Profilo',['m'],d.material,d.material==='PVC'?'m5':'m1'),
   glassId:find(db.materials,solid?'Pannello':'Vetro',['m²'],solid?'pieno':d.glass==='A specchio'?'specchio':d.glass,solid?'m6':d.glass==='Satinato'?'m3':'m2'),
   hardwareId:find(db.materials,'Ferramenta',['pz'],'','m4'),
   serviceId:find(db.services,null,['pz','cad.'],'posa','s1')};
 }
 function drawingLines(d,db){if(d.mode==='free'||d.technicalConfirmed===false||!validDimension(d.width)||!validDimension(d.height))return [];const m=measures(d),ref=d.name+' · '+d.width+' × '+d.height+' mm ('+d.qty+' pz)',solid=d.glass==='Pannello pieno'||d.type==='Portone';let result=[];for(const [id,pool,qty,category,units] of [[d.profileId,db.materials,m.profile,'Profilo',['m']],[d.glassId,db.materials,m.area,solid?'Pannello':'Vetro',['m²']],[d.hardwareId,db.materials,m.pieces,'Ferramenta',['pz']],[d.serviceId,db.services,m.pieces,null,['pz','cad.']]]){const item=pool.find(x=>x.id===id&&units.includes(x.unit)&&(!category||x.category.toLowerCase()===category.toLowerCase()));if(item)result.push({id:uid(),description:item.name+' — '+ref,unit:item.unit,qty,price:+item.price||0,drawingId:d.id,catalogId:item.id})}return result}
 function addDrawing(q,d,db){if(d.mode==='free'||d.technicalConfirmed===false||!validDimension(d.width)||!validDimension(d.height))throw new Error('Disegno tecnico da confermare');q.drawings=q.drawings.filter(x=>x.id!==d.id);q.drawings.push(clone(d));q.items=q.items.filter(i=>i.drawingId!==d.id).concat(drawingLines(d,db));return q}
 function newJob(clientId,title,address='',requestId=''){return {id:uid(),clientId,title,address,requestId,date:day(),status:'In lavorazione',notes:'',units:[],documents:[],appointment:null,revision:0}}
 function newUnit(name){return {id:uid(),name,surveyId:'',drawingId:''}}
 function unitDrawing(db,u,kind='technical'){return db.drawings.find(d=>d.id===(kind==='survey'?u.surveyId:u.drawingId))}
 function jobReady(db,j){return j.units.length>0&&j.units.every(u=>{const d=unitDrawing(db,u);return d&&d.mode==='technical'&&d.technicalConfirmed!==false&&validDimension(d.width)&&validDimension(d.height)})}
 function jobEstimate(db,j){return round(j.units.flatMap(u=>{const d=unitDrawing(db,u);return d?drawingLines({...d,technicalConfirmed:true},db):[]}).reduce((a,i)=>a+round(i.qty*i.price),0))}
 function generateJobQuote(db,j){
  if(!jobReady(db,j))throw Error('Completa tutti gli infissi prima di generare il preventivo.');
  if(!db.clients.some(c=>c.id===j.clientId))throw Error('Cliente non disponibile.');
  let q=db.quotes.slice().reverse().find(x=>x.jobId===j.id&&x.status==='Bozza');
  if(!q){q=newQuote(db,j.clientId,j.requestId);q.jobId=j.id;db.quotes.push(q)}
  q.clientId=j.clientId;q.title=j.title;q.jobAddress=j.address;q.jobRevision=j.revision||0;q.drawings=[];q.items=q.items.filter(i=>!i.drawingId);
  for(const u of j.units)addDrawing(q,unitDrawing(db,u),db);
  return q;
 }
 const api={KEY,clone,uid,day,year,money,round,sum,freshDrawing,seed,emptyDatabase,load,save,next,newQuote,measures,validDimension,surveyDimensions,defaultCatalog,drawingLines,addDrawing,newJob,newUnit,unitDrawing,jobReady,jobEstimate,generateJobQuote};
 if(typeof module!=='undefined')module.exports=api;else root.Model=api;
})(globalThis);
