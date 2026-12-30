async function exportArtwork(b,format,n,transparent=false){
 await Promise.all([fontsReady,slideReady(b)])
 if(format==='svg')return exportSVG(b,transparent,true)
 if(sheetW(b)*sheetH(b)*n*n>68000000||Math.max(sheetW(b),sheetH(b))*n>16384)throw Error()
 const result=slideCanvas(b,Math.max(sheetW(b),sheetH(b))*n,transparent&&format==='png',n)
 try{
   const blob=await new Promise(resolve=>result.toBlob(resolve,'image/'+format,.94))
   if(!blob)throw Error()
   return blob
 }finally{result.width=result.height=1}
}
function designExport(){
 const box=el('dialog',document.body)
 box.className='formatSheet'
 el('h2',box,'Экспорт дизайна')
 const note=el('p',box,'')
 note.setAttribute('role','status')
 const scope=el('select',el('label',box,'Что экспортировать'))
 scope.setAttribute('aria-label','Что экспортировать')
 el('option',scope,'Вся область').value='board'
 if(multi.size)el('option',scope,'Выделение').value='selection'
 const pages=p.boards.slice()
 if(pages.length>1)el('option',scope,'Несколько областей').value='batch'
 const group=el('div',box);group.className='batchList'
 function checkRow(label,checked){
   const row=el('label',group)
   const input=el('input',row);input.type='checkbox';input.checked=checked
   el('span',row,label)
   return input
 }
 const all=checkRow('Выбрать все',true)
 const checks=pages.map((b,i)=>{
   const input=checkRow(b.screenName||'Область '+(i+1),true)
   if(b.screenName)input.nextSibling.translate=false
   el('small',input.parentNode,sheetW(b)+' × '+sheetH(b))
   return input
 })
 const selected=()=>pages.filter((b,i)=>checks[i].checked)
 const scale=el('select',el('label',box,'Масштаб PNG и JPEG'))
 for(const n of [1,2,3])el('option',scale,n+'×').value=n
 const actions=el('div',box);actions.className='fileActions'
 let busy=false
 function refresh(){
   const batch=scope.value==='batch',count=selected().length
   group.hidden=!batch
   all.checked=count===pages.length
   all.indeterminate=count>0&&!all.checked
   note.textContent=batch?(uiText('Выбрано')+' '+count+' / '+pages.length+' · ZIP / PDF'):scope.value==='selection'?uiText('Выделение'):'Текущая область · '+sheetW(board())+' × '+sheetH(board())+' пикс.'
   actions.replaceChildren()
   for(const format of ['svg','png','jpeg','pdf']){
     const label=format==='pdf'?(batch?'PDF':'PDF · текущая область'):format.toUpperCase()+(batch?' · ZIP':'')
     button(actions,label,()=>run(format)).disabled=batch&&!count
   }
   if(!batch&&pages.length>1)button(actions,'PDF · все области',()=>run('pdf',true))
 }
 all.onchange=()=>{for(const c of checks)c.checked=all.checked;refresh()}
 checks.forEach(c=>c.onchange=refresh)
 scope.onchange=refresh
 async function run(format,whole=false){
   if(busy)return
   busy=true
   const name=p.title,batch=!whole&&scope.value==='batch',layer=!whole&&scope.value==='selection'
   const controls=[...box.querySelectorAll('input,select,button')].filter(q=>!q.disabled)
   controls.forEach(q=>q.disabled=true)
   try{
     const list=whole?pages:batch?selected():[layer?assetFromSelection(board(),[...multi]):board()]
     if(!list.length)throw Error()
     if(format==='pdf')await deckExport(list,name,format,t=>note.textContent=t.replace('Слайд','Страница').replace(' из ',' / '))
     else if(batch){
       const zip=new JSZip()
       for(const [i,b] of list.entries()){
         note.textContent=format.toUpperCase()+' · '+(i+1)+' / '+list.length
         const stem=(b.screenName||uiText('Область')).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,75)
         const prefix=String(pages.indexOf(b)+1).padStart(2,'0')
         zip.file(prefix+'-'+stem+'.'+format,await exportArtwork(b,format,+scale.value))
       }
       deliverFile(await zip.generateAsync({type:'blob'}),name,'zip')
     }else deliverFile(await exportArtwork(list[0],format,+scale.value,layer),name,format)
     box.close()
   }catch{note.textContent='Не удалось создать файл. Проверь изображения и размер макета.'}
   finally{busy=false;controls.forEach(q=>q.disabled=false)}
 }
 box.oncancel=e=>{if(busy)e.preventDefault()}
 refresh()
 figmaExportButtons(box)
 button(box,'Закрыть',()=>box.close())
 box.onclose=()=>box.remove();box.showModal()
}
function deliverFile(blob,name,format){
 if(nativeDeck){
   const reader=new FileReader()
   reader.onload=()=>window.webkit.messageHandlers.slides.postMessage({format,data:reader.result.split(',')[1]})
   reader.readAsDataURL(blob)
 }else{
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob);a.download=name+'.'+format;a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
}
function websiteExample(){
 const ids=[uuid(),uuid(),uuid()]
 return ['Главная','Коллекция','Контакты'].map((screenName,i)=>{
   const items=[],ink='232D26',white='FAF9F3',dark=i===2
   function shape(kind,layerName,x,y,w,h,ink,more={}){
     items.push({id:uuid(),kind,layerName,x,y,w,h,ink,label:'',size:24,...more})
   }
   const text=(label,x,y,size,more={})=>shape('T',uiText(label),x,y,420,60,dark?white:ink,{size,label:uiText(label),weight:false,...more})
   const link=(label,x,to)=>text(label,x,68,22,to===i?{}:{linkTo:ids[to]})
   text('ORBE',128,68,38,{weight:true,tracking:2})
   link('Главная',910,0);link('Коллекция',1100,1);link('Контакты',1300,2)
   shape('R','Разделитель',720,128,1300,2,dark?'56665A':'D4D7CD')
   const art=['C8D3B6','E6AD80','D4C4AF'][i]
   shape('R','Панно',1030,510,680,680,art,{radius:22})
   shape('O','Свет',1030,495,520,520,'FFF2CA',{endInk:art,radial:true})
   for(let n=0;n<7;n++)shape('O','Керамика '+(n+1),1030,727-n*64,Math.round(235+185*Math.sin(n*.79)),128,['3E5137','9C462E','504136'][i],{endInk:['BDCEA1','FFD4AE','F2E7D8'][i],angle:(i-1)*5})
   text('СТУДИЯ КЕРАМИКИ    /    0'+(i+1),249,245,20,{tracking:2})
   text(['Тихие','Новая','Будем'][i],336,370,113,{family:'Georgia'})
   text(['формы','серия','на связи'][i],336,494,112,{family:'Georgia',italic:true})
   text(['Предметы из глины для дома','Серия 01   ·   Шесть предметов','studio@example.com'][i],324,624,28)
   const linkTo=ids[(i+1)%3]
   shape('R','Кнопка',247,757,342,82,dark?white:ink,{radius:41,linkTo})
   text(['Смотреть коллекцию →','Связаться с нами →','На главную →'][i],247,757,23,{ink:dark?ink:white,linkTo})
   return {screenID:ids[i],screenName:uiText(screenName),width:1440,height:920,paper:dark?ink:white,items}
 })
}
// This function also runs in the self-contained client file. No external dependencies.
function showPrototype(root,data,exit){
 const local=key=>data.labels?.[key]||key
 function make(tag,parent,text){
   const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n
 }
 function action(parent,label,fn){const a=make('button',parent,label);a.onclick=fn;return a}
 root.replaceChildren();root.className='formaClient'
 make('style',root,`
 .formaClient{font:14px -apple-system,BlinkMacSystemFont,Arial,sans-serif;background:#eef1f5;color:#19202b;display:flex;flex-direction:column;height:100%;overflow:hidden}
 .formaClient .controls{background:white;display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:12px;box-shadow:0 2px 12px #1524410d;z-index:1}
 .formaClient .controls strong{margin-right:auto;overflow-wrap:anywhere}
 .formaClient button{cursor:pointer;border:0;background:#eef2f7;color:#203045;padding:10px 14px;border-radius:22px;font:inherit}
 .formaClient .approve{background:#0866cf;color:white}
 .formaClient .viewport{overflow:auto;flex:1;padding:12px}
 .formaClient .page{position:relative;margin:auto;overflow:hidden}
 .formaClient img{display:block;width:100%}
 .formaClient .page button{position:absolute;padding:0;border-radius:4px;background:transparent}
 .formaClient .page button:hover,.formaClient .page button:focus-visible,.formaClient .marked button{outline:2px solid #0276f5;outline-offset:-2px;background:#1383ff22}
 .formaClient dialog{color:#202633;border:none;border-radius:20px;padding:22px;width:min(420px,82vw);font:inherit}
 .formaClient textarea{width:100%;box-sizing:border-box;padding:12px;font:inherit;border-radius:10px;resize:vertical;margin:12px 0}
 .formaClient dialog button{margin:4px}
 .formaClient dialog::backdrop{background:#13203666}`)
 const top=make('div',root);top.className='controls'
 const title=make('strong',top)
 let index=0,trail=[]
 const back=action(top,local('← Назад'),()=>{if(trail.length)open(trail.pop())})
 action(top,local('В начало'),()=>{trail=[];open(0)})
 const hint=action(top,local('Где нажать?'),()=>{hint.textContent=stage.classList.toggle('marked')?local('Скрыть подсказки'):local('Где нажать?')})
 if(exit)action(top,local('К настройкам'),exit)
 else{
   const form=make('dialog',root),heading=make('h2',form),caption=make('p',form)
   const comment=make('textarea',form);comment.rows=5;comment.placeholder=local('Комментарий');comment.setAttribute('aria-label',local('Комментарий'))
   const info=make('p',form,local('Передай ответ автору в переписке. Автоматической отправки нет.'))
   function decision(label){
     info.textContent=local('Передай ответ автору в переписке. Автоматической отправки нет.')
     heading.textContent=label
     caption.textContent=data.title+' · '+data.pages[index].name+' · '+data.version
     form.showModal()
   }
   action(top,local('Нужны правки'),()=>decision(local('Нужны правки')))
   action(top,local('Утвердить макет'),()=>decision(local('Макет утверждён'))).className='approve'
   function result(){return heading.textContent+'\n'+caption.textContent+'\n'+comment.value.trim()+'\n'+new Date().toLocaleString(data.locale)}
   action(form,local('Скопировать ответ'),async()=>{
     try{await navigator.clipboard.writeText(result());info.textContent=local('Ответ скопирован. Отправь его автору.')}
     catch{info.textContent=local('Браузер не разрешил копирование. Скачай ответ и отправь автору.')}
   })
   action(form,local('Скачать ответ'),()=>{
     const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([result()],{type:'text/plain;charset=utf-8'}))
     a.download='Forma-feedback.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   })
   action(form,local('Закрыть'),()=>form.close())
 }
 const view=make('div',root);view.className='viewport'
 const stage=make('div',view);stage.className='page'
 function open(n){
   index=n;const page=data.pages[n];back.disabled=!trail.length
   title.textContent=page.name;hint.hidden=!page.links.length;stage.replaceChildren();stage.style.maxWidth=page.width+'px'
   const img=make('img',stage);img.alt=page.name;img.src=page.image
   for(const link of page.links){
     const btn=action(stage,'',()=>{trail.push(index);open(link.to)
       if(link.transition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)stage.animate([{opacity:0,transform:link.transition==='slide'?'translateX(60px)':'none'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})})
     btn.setAttribute('aria-label',local('Перейти на экран «')+data.pages[link.to].name+'»')
     Object.assign(btn.style,{left:link.x+'%',top:link.y+'%',width:link.w+'%',height:link.h+'%',transform:'rotate('+link.angle+'deg)'})
   }
   view.scrollTop=0
 }
 open(0)
}
function siteStudio(ids=[]){
 const source=p,doc=structuredClone(p),pages=doc.boards,seen=new Set()
 let index=doc.active,current=ids[0],busy=false,serial=0
 for(const b of pages){
   if(!b.screenID||seen.has(b.screenID))b.screenID=uuid()
   seen.add(b.screenID)
 }
 const modal=el('dialog',document.body);modal.className='webStudio'
 modal.setAttribute('aria-label','Сайт и прототип')
 function close(save){
   if(busy)return
   if(save)doc.active=index
   if(nativeDeck){window.webkit.messageHandlers.slides.postMessage(save?{project:JSON.stringify(doc)}:{cancel:true});return}
   if(save){
     if(p!==source||conflict){report('Проект изменился. Открой его заново.');return}
     if(!photoFits(doc)){report('Проект слишком большой для сохранения.');return}
     change(()=>{clearSelection();p.boards=pages;p.active=index});fit()
   }
   modal.close()
 }
 modal.oncancel=e=>{e.preventDefault();close(false)}
 modal.onclose=()=>modal.remove()
 const title=(b,i=pages.indexOf(b))=>b.screenName||'Область '+(i+1)
 const layers=b=>b.items.filter(a=>!a.hidden&&!a.isMask)
 function reachable(){
   const list=[pages[index]]
   for(const b of list)for(const a of layers(b)){
     const next=pages.find(q=>q.screenID===a.linkTo)
     if(next&&!list.includes(next))list.push(next)
   }
   return list
 }
 function report(text){modal.querySelector('[role=status]').textContent=text}
 async function share(preview){
   if(busy)return
   busy=true
   const list=reachable(),data={title:doc.title,version:new Date().toISOString(),pages:[]}
   const ui=modal.querySelector('.siteGrid');ui.inert=true
   try{
     for(const [i,b] of list.entries()){
       report('Подготовка экрана '+(i+1)+' из '+list.length)
       await Promise.all([fontsReady,slideReady(b)])
       const W=sheetW(b),H=sheetH(b),links=[]
       for(const a of layers(b)){
         if(!a.linkTo)continue
         const to=list.findIndex(q=>q.screenID===a.linkTo)
         if(to<0)throw Error('Экран перехода удалён. Исправь связь на экране «'+title(b)+'».')
         const {w,h}=a.kind==='T'?layoutText(a):a
         links.push({to,transition:a.transitionName,x:100*(a.x-w/2)/W,y:100*(a.y-h/2)/H,w:100*w/W,h:100*h/H,angle:a.angle||0})
       }
       const c=slideCanvas(b,Math.max(W,H))
       const image=c.toDataURL('image/png')
       if(image==='data:,')throw Error('Уменьши размер экрана.')
       data.pages.push({name:title(b),width:W,image,links})
       c.width=0
     }
     if(preview){
       modal.replaceChildren()
       showPrototype(el('div',modal),data,render)
     }else{
       data.locale=formaLocale
       data.labels=Object.fromEntries(['← Назад', 'В начало', 'Где нажать?', 'Скрыть подсказки', 'Где нажать?', 'К настройкам', 'Комментарий', 'Комментарий', 'Передай ответ автору в переписке. Автоматической отправки нет.', 'Передай ответ автору в переписке. Автоматической отправки нет.', 'Нужны правки', 'Нужны правки', 'Утвердить макет', 'Макет утверждён', 'Скопировать ответ', 'Ответ скопирован. Отправь его автору.', 'Браузер не разрешил копирование. Скачай ответ и отправь автору.', 'Скачать ответ', 'Закрыть', 'Перейти на экран «'].map(key=>[key,uiText(key)]))
       const safe=JSON.stringify(data).replaceAll('<','\\u003c')
       const html='<!doctype html><html lang="'+formaLocale+'" ><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+uiText('Forma · Согласование')+'</title><body style="margin:0;height:100dvh"><main></main><script>('+showPrototype.toString()+')(document.querySelector("main"),'+safe+')</script></body></html>'
       deliverFile(new Blob([html],{type:'text/html;charset=utf-8'}),doc.title+' — согласование','html')
       report('Передай HTML-файл клиенту. Ответ клиент отправляет вручную.')
     }
   }catch(e){report('Не удалось подготовить макет. '+e.message)}
   finally{busy=false;ui.inert=false}
 }
 function render(){
   const ticket=++serial,b=pages[index],all=layers(b).reverse()
   let a=all.find(q=>q.id===current)||all[0]
   current=a?.id
   modal.replaceChildren()
   const grid=el('div',modal);grid.className='siteGrid'
   const side=el('div',grid);side.className='sitePanel'
   el('h2',side,'Сайт и прототип')
   function select(caption,values,value,run){
     const sel=el('select',el('label',side,caption))
     for(const [id,name] of values)el('option',sel,name).value=id
     sel.value=value;sel.onchange=()=>run(sel.value)
   }
   const screens=pages.map((q,i)=>[q.screenID,(i+1)+' · '+title(q)])
   select('Начальный экран',screens,b.screenID,id=>{index=pages.findIndex(q=>q.screenID===id);current=null;render()})
   const name=el('input',el('label',side,'Название экрана'))
   name.value=title(b);name.maxLength=80
   name.oninput=()=>{b.screenName=name.value.trim();side.querySelector('select').selectedOptions[0].textContent=(index+1)+' · '+title(b)}
   const add=el('div',side)
   function append(more){
     if(pages.length+more.length>100){report('Можно добавить до 100 экранов.');return}
     index=pages.length;pages.push(...more);current=null;render()
   }
   for(const [label,width,height] of [['+ Веб',1440,1024],['+ Телефон',390,844]])button(add,label,()=>append([{screenID:uuid(),screenName:(width===390?'Телефон ':'Веб ')+(pages.length+1),paper:'FFFFFF',width,height,items:[]}]))
   button(side,'Добавить пример сайта',()=>append(websiteExample()))
   el('hr',side)
   el('strong',side,'Переход по нажатию')
   if(a){
     select('Слой или кнопка',all.map((q,i)=>[q.id,q.layerName||q.label.slice(0,40)||'Слой '+(all.length-i)]),current,id=>{current=id;render()})
     select('Открыть экран',[['','Без перехода'],...screens.filter(([id])=>id!==b.screenID)],a.linkTo||'',id=>{if(id)a.linkTo=id;else delete a.linkTo;render()})
     if(a.linkTo)select('Переход',[['','Без анимации'],['fade','Плавное появление'],['slide','Сдвиг']],a.transitionName||'',id=>{a.transitionName=id})
   }else el('p',side,'Нажми «Сохранить и рисовать», чтобы добавить текст, изображения и кнопки.')
   const list=reachable()
   const summary=el('p',side);summary.className='siteSummary'
   function describe(){
     summary.textContent='Показ начнётся с «'+title(b)+'». Всего экранов для клиента — '+list.length+'.'
     if(list.length>1)summary.textContent+=' Включены также '+list.slice(1).map(q=>'«'+title(q)+'»').join(', ')+'.'
   }
   describe()
   name.addEventListener('input',describe)
   if(list.length===1)el('small',side,'Для перехода добавь второй экран и свяжи его со слоем.')
   const stage=el('div',grid);stage.className='siteStage'
   const frame=el('div',stage);frame.className='siteScreen'
   frame.style.maxWidth=sheetW(b)+'px'
   const bar=el('div',grid);bar.className='siteActions'
   button(bar,'Отмена',()=>close(false))
   button(bar,'Предпросмотр',()=>share(true))
   button(bar,'Файл для клиента',()=>share(false))
   button(bar,'Сохранить и рисовать',()=>close(true)).className='primary'
   el('p',side,'Файл HTML открывается в браузере. Клиент может утвердить макет или прислать замечания.').setAttribute('role','status')
   Promise.all([fontsReady,slideReady(b)]).then(()=>{
     if(ticket!==serial||!frame.isConnected)return
     frame.append(slideCanvas(b,Math.max(sheetW(b),sheetH(b))))
     for(const q of [...all].reverse()){
       const {w,h}=q.kind==='T'?layoutText(q):q
       const hit=button(frame,'',()=>{current=q.id;render()})
       hit.title=q.layerName||q.label||'Выбрать слой';hit.setAttribute('aria-label',hit.title)
       hit.className=q===a?'picked':q.linkTo?'linked':''
       Object.assign(hit.style,{left:(q.x-w/2)*100/sheetW(b)+'%',top:(q.y-h/2)*100/sheetH(b)+'%',width:w*100/sheetW(b)+'%',height:h*100/sheetH(b)+'%',transform:'rotate('+(q.angle||0)+'deg)'})
     }
   }).catch(()=>report('Не удалось загрузить изображения.'))
 }
 modal.showModal();render()
}
function figmaExportButtons(box){
 el('h3',box,'Обмен с Figma')
 button(box,'Для Figma · все области',()=>{
   deliverFile(new Blob([JSON.stringify(p)],{type:'application/json'}),p.title,'forma.json')
   box.close()
 })
 el('p',box,'Открой .forma.json через Forma Studio Bridge. Для первой установки распакуй ZIP и выбери manifest.json в меню Plugins → Development настольной Figma.')
 button(box,'Скачать плагин для Figma',()=>{
   const binary=atob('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')
   deliverFile(new Blob([Uint8Array.from(binary,c=>c.charCodeAt(0))],{type:'application/zip'}),'Forma Studio Bridge','zip')
 })
}
function registerFigmaImport(){
 const file=el('input',dlg);file.type='file';file.accept='.json,application/json';file.hidden=true
 file.setAttribute('aria-label','Проект Forma из Figma')
 const entry=button(dlg,'Импорт из Figma',()=>file.click())
 const notice=el('p',dlg,'Для импорта выбери .forma.json из плагина Forma Studio Bridge.');notice.setAttribute('role','status')
 $('list').before(entry,notice)
 file.onchange=async()=>{
   const f=file.files[0];file.value=''
   if(!f)return
   if(dirty||saving||drag){notice.textContent='Сначала сохрани текущий проект.';return}
   entry.disabled=true
   try{
     const max=location.hostname==='127.0.0.1'?127000000:9900000
     if(f.size>max){notice.textContent='Файл слишком большой. Экспортируй меньше фреймов за один раз.';return}
     const doc=JSON.parse(await f.text())
     if(!Array.isArray(doc.boards)||!doc.boards.length||doc.boards.length>100||!doc.boards.every(b=>Array.isArray(b.items)&&b.items.every(a=>['T','R','V','O','I'].includes(a.kind)&&typeof a.label==='string'&&typeof a.id==='string')))throw Error()
     doc.id=uuid()
     if(!Number.isInteger(doc.active)||!doc.boards[doc.active])doc.active=0
     notice.textContent='Создаём копию…'
     const resp=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({project:doc,revision:null})})
     if(!resp.ok)throw Error()
     notice.textContent=''
     await load(doc.id)
   }catch{notice.textContent='Не удалось создать проект. Выбери .forma.json из плагина Forma Studio Bridge и проверь подключение.'}
   finally{entry.disabled=false}
 }
}
if(!nativeDeck)registerFigmaImport()
