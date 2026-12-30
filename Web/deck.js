const nativeDeck=!!window.webkit?.messageHandlers?.slides
function composeDeck(doc){
 const d=doc.deck||{},master=doc.boards.length>1?doc.boards[d.master]:null
 const pages=doc.boards.filter(b=>b!==master)
 return pages.map((b,i)=>{
   const W=sheetW(b),H=sheetH(b),items=[]
   if(master){
     const scale=Math.min(W/sheetW(master),H/sheetH(master))
     for(const a of master.items){
       const q={...a,x:W/2+(a.x-sheetW(master)/2)*scale,y:H/2+(a.y-sheetH(master)/2)*scale}
       for(const k of ['w','h','size','radius','line','tracking','leading','wave','shadowX','shadowY','blur','inner','softness','light','glass','secondShadow'])if(q[k]!=null)q[k]*=scale
       if(q.folder)q.folder='__master__/'+q.folder
       items.push(q)
     }
   }
   items.push(...b.items)
   if(d.numbered||d.caption){
     const color=d.accent||'302562',ink=conceptInk(color,[]),size=Math.min(H*.025,W*.023)
     items.push({kind:'R',x:W/2,y:H*.965,w:W,h:H*.07,ink:color})
     const text=(label,x,w,align)=>items.push({kind:'T',label,x,y:H*.965,w,h:H*.05,size:Math.min(size,w/(label.length*.87)),wrap:true,align,ink,weight:false,tracking:0,family:'Roboto'})
     if(d.caption)text(d.caption,W*.42,W*.76,'left')
     if(d.numbered)text((i+1)+' / '+pages.length,W*.89,W*.14,'right')
   }
   return {...b,paper:d.usePaper&&master?master.paper:b.paper,items}
 })
}
function slideCanvas(b,max,transparent=false,limit=2){
 const old=[canvas,ctx,bounds],target=document.createElement('canvas')
 try{
   canvas=target;ctx=target.getContext('2d')
   paintBoard(b,Math.min(limit,max/Math.max(sheetW(b),sheetH(b))),transparent)
   return target
 }finally{[canvas,ctx,bounds]=old}
}
async function slideReady(b){
 await document.fonts.ready
 for(const q of b.items){
   if(q.kind!=='I'||!q.data||q.hidden)continue
   let im=images.get(q.data)
   if(!im){im=new Image();im.src=photoURL(q.data);images.set(q.data,im)}
   if(!im.naturalWidth)await im.decode()
 }
}
function slideText(rows){
 return rows.map((line,i)=>{
   const [heading,...body]=line.split('|').map(v=>v.trim()),text=body.join(' · ')
   if(!heading||heading.length>90||text.length>230)throw Error('На строке '+(i+1)+' нужен заголовок до 90 символов и текст до 230.')
   const items=[],dark=i===0
   const add=(kind,x,y,w,h,ink,props={})=>items.push({id:uuid(),kind,x,y,w,h,size:48,ink,label:'',...props})
   const ink=dark?'F8F7F0':'202035',accent=dark?'B5F57F':'5C42D4'
   add('R',105,121,48,12,accent)
   for(let j=0;j<5;j++)add('O',1290+j*14,427,480-j*72,480-j*72,j%2?dark?'24213D':'F7F6F2':accent,{folder:'Орбита'})
   add('T',543,text?310:410,910,260,ink,{label:heading,size:Math.min(94,Math.max(30,Math.floor(2400/heading.length))),wrap:true,align:'left',family:'Roboto'})
   if(text)add('T',543,582,910,250,ink,{label:text,size:Math.min(40,Math.floor(6500/text.length)),wrap:true,align:'left',family:'Roboto',weight:false,tracking:0})
   return {width:1600,height:900,paper:dark?'24213D':'F7F6F2',items}
 })
}
async function deckExport(pages,title,format,progress){
 const pdf=format==='pdf'
 const file=pdf?await PDFLib.PDFDocument.create():new PptxGenJS()
 const width=13.33333,height=width*Math.min(3,Math.max(.25,sheetH(pages[0])/sheetW(pages[0])))
 if(pdf)file.setTitle(title)
 else{file.defineLayout({name:'FORMA',width,height});file.layout='FORMA';file.title=title;file.author='Forma Studio'}
 for(const [i,b] of pages.entries()){
   progress('Слайд '+(i+1)+' из '+pages.length)
   await slideReady(b)
   const W=sheetW(b),H=sheetH(b)
   if(pdf){
     const page=file.addPage([W*.75,H*.75]),image=await file.embedPng(slideCanvas(b,2400).toDataURL())
     page.drawImage(image,{x:0,y:0,width:W*.75,height:H*.75})
   }else{
     const slide=file.addSlide(),k=Math.min(width/W,height/H),x=(width-W*k)/2,y=(height-H*k)/2
     slide.background={color:b.paper}
     const layerImage=items=>slide.addImage({data:slideCanvas({...b,items},2400,true).toDataURL(),x,y,w:W*k,h:H*k})
     if(b.items.some(a=>a.blend&&a.blend!=='normal'||a.glass)){
       slide.addImage({data:slideCanvas(b,2400).toDataURL(),x,y,w:W*k,h:H*k})
     }else{
       let pending=[]
       const flush=()=>{if(pending.length)layerImage([...pending,...b.items.filter(q=>q.isMask)]);pending=[]}
       for(const a of b.items){
         if(a.hidden||a.isMask)continue
         const simple=!(a.endInk||a.blur||a.light||a.inner||a.secondShadow||a.grain||a.softness||a.line||a.noFill||a.radius||masks(a,b).length||a.arc||a.wave||a.stretch&&a.stretch!==1||a.runs?.length||a.leading)
         const text=a.kind==='T'
         const size=text?layoutText(a):a
         if(!simple||!['T','R','O'].includes(a.kind)||a.x-size.w/2<-.01||a.y-size.h/2<-.01||a.x+size.w/2>W+.01||a.y+size.h/2>H+.01){pending.push(a);continue}
         flush()
         const box={x:x+(a.x-size.w/2)*k,y:y+(a.y-size.h/2)*k,w:size.w*k,h:size.h*k,rotate:((a.angle||0)+360)%360}
         const transparency=Math.round((1-(a.alpha??1))*100)
         if(text)slide.addText(a.label,{...box,margin:0,align:a.align||'center',valign:'middle',fontFace:familyOf(a),fontSize:Math.max(1,a.size*k*72),bold:a.weight!==false,italic:!!a.italic,color:a.ink,transparency,wrap:!!a.wrap,fit:'shrink',paraSpaceAfter:0,charSpacing:(a.tracking??-a.size*.045)*k*72})
         else slide.addShape(a.kind==='O'?'ellipse':'rect',{...box,fill:{color:a.ink,transparency},line:{transparency:100}})
       }
       flush()
     }
   }
   await new Promise(resolve=>setTimeout(resolve,0))
 }
 const bytes=pdf?await file.save():await file.write({outputType:'arraybuffer',compression:true})
 const blob=new Blob([bytes],{type:pdf?'application/pdf':'application/vnd.openxmlformats-officedocument.presentationml.presentation'})
 if(nativeDeck){
   const reader=new FileReader()
   reader.onload=()=>window.webkit.messageHandlers.slides.postMessage({format,data:reader.result.split(',')[1]})
   reader.readAsDataURL(blob)
 }else{
   const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=title+'.'+format;a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
}
function deckStudio(){
 const source=p,doc={...p,boards:[...p.boards],deck:{numbered:false,caption:'',accent:'302562',master:-1,...p.deck}}
 if(!Number.isInteger(doc.deck.master)||doc.deck.master>=doc.boards.length||doc.boards.length<2)doc.deck.master=-1
 const d=doc.deck,modal=el('dialog',document.body);modal.className='deckStudio'
 modal.setAttribute('aria-label','Презентация')
 let index=0,serial=0,busy=false,show=false,changed=false
 const top=el('div',modal);top.className='deckBar'
 el('h2',top,'Презентация')
 function close(save){
   if(busy)return
   if(nativeDeck){window.webkit.messageHandlers.slides.postMessage(save&&changed?{project:JSON.stringify(doc)}:{cancel:true});return}
   if(save&&changed){
     if(p!==source){msg.textContent='Проект изменился. Закрой окно и открой презентацию заново.';return}
     if(!photoFits(doc)){msg.textContent='Проект слишком большой для сохранения.';return}
     change(()=>{clearSelection();p.boards=doc.boards;p.active=doc.active;p.deck=d});fit()
   }
   modal.close()
 }
 button(top,'Отмена',()=>close(false))
 const body=el('div',modal);body.className='deckBody'
 const stage=el('div',body);stage.className='deckStage'
 const frame=el('div',stage);frame.className='deckFrame'
 const nav=el('div',stage);nav.className='deckBar'
 const prev=button(nav,'←',()=>move(-1));prev.setAttribute('aria-label','Предыдущий слайд')
 const counter=el('strong',nav)
 const next=button(nav,'→',()=>move(1));next.setAttribute('aria-label','Следующий слайд')
 const play=button(nav,'Показ',()=>toggle(!show))
 const tools=el('div',body);tools.className='deckTools'
 el('b',tools,'Мастер-слайд')
 const field=(name,tag='input')=>{const l=el('label',tools,name);return el(tag,l)}
 const master=field('Общая подложка','select')
 const bg=field('Использовать фон мастера');bg.type='checkbox';bg.checked=!!d.usePaper;bg.disabled=d.master<0
 const caption=field('Подпись внизу');caption.value=d.caption;caption.maxLength=60
 const accent=field('Цвет полосы');accent.type='color';accent.value='#'+d.accent
 const num=field('Нумерация');num.type='checkbox';num.checked=d.numbered
 const note=el('small',tools,'Мастер виден под содержимым каждого слайда. В показе он не занимает отдельную страницу. Оставь нижние 7% под подпись и номер.')
 const order=el('div',tools);order.className='deckBar'
 const earlier=button(order,'Раньше',()=>shift(-1)),later=button(order,'Позже',()=>shift(1))
 const add=el('details',tools);el('summary',add,'Добавить по плану')
 el('small',add,'Одна строка на слайд. Раздели заголовок и текст знаком |.')
 const plan=el('textarea',add);plan.rows=4;plan.placeholder='Идея | Какую задачу решаем\nПлан | С чего начнём';plan.setAttribute('aria-label','План презентации')
 button(add,'Добавить слайды',()=>{
   try{
     const rows=plan.value.split(/\n/).map(s=>s.trim()).filter(Boolean)
     if(!rows.length||rows.length+doc.boards.length>100)throw Error('Введи план. В проекте может быть до 100 областей.')
     const slides=slideText(rows)
     if(doc.boards.length===1&&!doc.boards[0].items.length)doc.boards=[]
     index=doc.boards.length-(d.master>=0?1:0)
     doc.active=doc.boards.length;doc.boards.push(...slides);plan.value='';changed=true;refreshMaster();renderSlide()
   }catch(e){msg.textContent=e.message}
 })
 const msg=el('p',modal);msg.setAttribute('role','status')
 const bottom=el('div',modal);bottom.className='deckBar deckBottom'
 const download=async format=>{
   if(busy)return
   busy=true;modal.setAttribute('aria-busy','true')
   try{
     await deckExport(composeDeck(doc),doc.title,format,t=>msg.textContent=t)
     msg.textContent=nativeDeck?'Выбери папку для сохранения.':'Файл подготовлен.'
   }catch(e){msg.textContent='Сбой экспорта. '+e.message}
   finally{busy=false;modal.removeAttribute('aria-busy')}
 }
 button(bottom,'Скачать PDF',()=>download('pdf'))
 button(bottom,'Скачать PowerPoint',()=>download('pptx'))
 button(bottom,'Готово',()=>close(true)).className='primary'
 function refreshMaster(){
   master.replaceChildren(new Option('Без подложки','-1'))
   if(doc.boards.length>1)doc.boards.forEach((b,i)=>master.add(new Option('Область '+(i+1),String(i))))
   master.value=String(d.master)
 }
 function toggle(on){
   show=on;modal.classList.toggle('deckShow',on);play.querySelector('span').textContent=on?'Выйти':'Показ'
   if(!nativeDeck&&on&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{})
   if(!on&&document.fullscreenElement===document.documentElement)document.exitFullscreen().catch(()=>{})
   play.focus()
 }
 function move(dir){if(busy)return;index=Math.min(Math.max(0,index+dir),composeDeck(doc).length-1);renderSlide()}
 function shift(dir){
   const ids=doc.boards.map((_,i)=>i).filter(i=>i!==d.master)
   const a=ids[index],b=ids[index+dir]
   if(b==null)return
   const current=doc.boards[doc.active]
   ;[doc.boards[a],doc.boards[b]]=[doc.boards[b],doc.boards[a]]
   doc.active=doc.boards.indexOf(current);changed=true;move(dir)
 }
 async function renderSlide(){
   const token=++serial,pages=composeDeck(doc),b=pages[index]
   counter.textContent=(index+1)+' / '+pages.length
   prev.disabled=earlier.disabled=index===0;next.disabled=later.disabled=index===pages.length-1
   msg.textContent='PDF сохраняет слайды как изображения. В PowerPoint простой текст и фигуры можно редактировать.'
   try{
     await slideReady(b)
     if(token===serial)frame.replaceChildren(slideCanvas(b,1920))
   }catch{msg.textContent='Не удалось показать изображение на слайде '+(index+1)+'.'}
 }
 for(const input of [num,accent,caption,master,bg])input.oninput=()=>{
   if(input===master)index=0
   bg.disabled=+master.value<0
   Object.assign(d,{usePaper:bg.checked,numbered:num.checked,caption:caption.value,accent:accent.value.slice(1),master:+master.value})
   changed=true;renderSlide()
 }
 frame.onclick=()=>move(1)
 modal.onkeydown=e=>{
   e.stopPropagation()
   if(busy){e.preventDefault();return}
   if(e.key==='Escape'){e.preventDefault();if(show)toggle(false);else close(false);return}
   if(e.target.matches('select,input,textarea'))return
   if(['ArrowRight','ArrowLeft'].includes(e.key)||show&&e.key===' '){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
 }
 modal.oncancel=e=>{e.preventDefault();if(show)toggle(false);else close(false)}
 const fullscreenChanged=()=>{if(show&&!document.fullscreenElement)toggle(false)}
 document.addEventListener('fullscreenchange',fullscreenChanged)
 modal.onclose=()=>{document.removeEventListener('fullscreenchange',fullscreenChanged);modal.remove()}
 refreshMaster();modal.showModal();renderSlide()
}
