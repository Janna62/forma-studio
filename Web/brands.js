async function kitRequest(op,value){
 if(nativeDeck)return window.webkit.messageHandlers.brandStore.postMessage({op,value:value??null})
 const res=await fetch('/brands'+(op==='read'?'/'+value:''),op==='save'?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{cache:'no-store'})
 if(!res.ok)throw Error('Не удалось открыть библиотеку или записать бренд. Проверь подключение.')
 return res.json()
}
async function brandStudio(){
 const source=p
 const modal=el('dialog',document.body);modal.className='brandStudio';modal.setAttribute('aria-label','Бренды')
 const top=el('div',modal);top.className='kitRow'
 el('h2',top,'Бренды')
 const pick=fieldPicker()
 function fieldPicker(){
   const wrap=el('label',top,'Библиотека брендов');wrap.className='kitPicker'
   const select=el('select',wrap);select.setAttribute('aria-label','Библиотека брендов')
   return select
 }
 const exit=()=>nativeDeck?window.webkit.messageHandlers.slides.postMessage({cancel:true}):modal.close()
 button(top,'Закрыть',exit)
 modal.oncancel=e=>{e.preventDefault();exit()}
 modal.onclose=()=>modal.remove()
 modal.onkeydown=e=>e.stopPropagation()
 const main=el('div',modal);main.className='kitMain'
 const form=el('div',main);form.className='kitForm'
 const field=(parent,title,tag='input')=>{const l=el('label',parent,title),q=el(tag,l);if(tag==='input')q.maxLength=60;return q}
 const name=field(form,'Бренд'),client=field(form,'Клиент')
 name.placeholder='Название бренда';client.placeholder='Необязательно'
 const uploads=el('div',form);uploads.className='kitRow'
 const colors=el('div',form);colors.className='kitColors'
 const swatches=FormaKits.roles.map(title=>{
   const l=el('label',colors,title),input=el('input',l);input.type='color';input.setAttribute('aria-label',title)
   el('small',l)
   return input
 })
 const faces=['Roboto','Georgia','Arial','Helvetica Neue','Times New Roman','Verdana','Courier New','Palatino','Trebuchet MS']
 const heading=field(form,'Заголовки','select'),body=field(form,'Основной текст','select')
 for(const input of [heading,body])for(const font of faces)input.add(new Option(font,font))
 const logoRow=el('div',form);logoRow.className='kitRow'
 const thumb=el('img',logoRow);thumb.alt='Логотип';thumb.hidden=true
 const remove=button(logoRow,'Убрать логотип',()=>{logo=null;refresh()})
 const info=el('small',form)
 const save=button(form,'Сохранить бренд',async()=>{
   try{
     const k=read();if(!k.name){name.focus();throw Error('Введи название бренда.')}
     save.disabled=true
     if(entries.some(s=>s.name===k.name&&s.client===k.client))throw Error('Такой бренд уже есть у клиента. Укажи другое название для копии.')
     const saved=await kitRequest('save',k)
     entries.unshift(saved);setList(saved.id);save.textContent='Сохранить копию'
     form.scrollTop=0;msg.textContent='Бренд сохранён в библиотеке.'
   }catch(e){msg.textContent=e.message||String(e)}finally{save.disabled=false}
 })
 save.className='kitSave'
 const right=el('div',main),tabs=el('div',right);tabs.className='kitRow kitModes'
 const frame=el('div',right);frame.className='kitFrame'
 const controls=el('div',right);controls.className='kitRow kitNav'
 const prev=button(controls,'←',()=>{index--;refresh()});prev.setAttribute('aria-label','Назад')
 const count=el('strong',controls)
 const next=button(controls,'→',()=>{index++;refresh()});next.setAttribute('aria-label','Вперёд')
 const brief=el('div',right);brief.className='kitBrief'
 const title=field(brief,'Заголовок серии'),detail=field(brief,'Подпись')
 title.maxLength=80;detail.maxLength=140
 const hint=el('small',right)
 const footer=el('div',modal);footer.className='kitRow kitFooter'
 const msg=el('div',footer);msg.setAttribute('role','status')
 const apply=button(footer,'Добавить брендбук',()=>{
   try{
     if(p!==source)throw Error('Проект изменился. Открой бренды заново.')
     if(!name.value.trim()){name.focus();throw Error('Введи название бренда.')}
     const k=read()
     let result
     if(mode==='apply')result=FormaKits.apply(source,k)
     else{
       const pages=make(k)
       const boards=source.boards.length===1&&!source.boards[0].items.length?[]:source.boards
       if(boards.length+pages.length>100)throw Error('В проекте может быть до 100 областей.')
       result={...source,active:boards.length,boards:[...boards,...pages]}
       const additions=FormaKits.library(k)
       result.styles=[...(source.styles||[]).filter(a=>!additions.some(s=>s.role===a.role&&s.name===a.name)),...additions]
     }
     if(!nativeDeck&&!photoFits(result))throw Error('Проект слишком большой. Уменьши логотип или создай новый проект.')
     if(nativeDeck){window.webkit.messageHandlers.slides.postMessage({project:JSON.stringify(result)});return}
     remember();p=result;clearSelection();render();commit();fit();hide();modal.close()
   }catch(e){msg.textContent=e.message}
 })
 apply.className='primary'
 let entries=[],mode='book',index=0,serial=0,logo=null
 function read(){
   return {id:uuid(),name:name.value.trim(),client:client.value.trim(),heading:heading.value,body:body.value,palette:swatches.map(q=>q.value.slice(1).toUpperCase()),...logo}
 }
 function make(k){
   if(mode==='apply')return FormaKits.apply(source,k).boards
   return FormaKits.create({...k,name:k.name||'Название бренда'},mode,title.value.trim()||k.name||'Заголовок',detail.value.trim(),uuid)
 }
 function setList(id){
   pick.replaceChildren(new Option('Новый бренд',''))
   for(const k of entries)pick.add(new Option(k.name+(k.client?' · '+k.client:''),k.id))
   pick.value=id
 }
 function fill(k){
   form.scrollTop=0;name.value=k?.name||'';client.value=k?.client||''
   const palette=k?.palette||['F8F3E9','18293A','E64C2F','64828A']
   swatches.forEach((input,i)=>input.value='#'+palette[i])
   heading.value=k?.heading||'Georgia';body.value=k?.body||'Roboto'
   logo=k?.logo?{logo:k.logo,ratio:k.ratio}:null
   save.textContent=k?'Сохранить копию':'Сохранить бренд'
   index=mode==='apply'?p.active:0
   refresh()
 }
 for(const [key,t] of [['book','Брендбук'],['campaign','Серия'],['apply','Весь проект']]){
   const btn=button(tabs,t,()=>{mode=key;index=mode==='apply'?p.active:0;refresh()});btn.dataset.mode=key
 }
 function upload(parent,label,isLogo){
   const input=el('input',parent);input.type='file';input.hidden=true;input.accept='image/png,image/jpeg,image/webp';input.setAttribute('aria-label',label)
   button(parent,label,()=>input.click())
   input.onchange=async()=>{
     const f=input.files[0];if(!f)return
     input.value=''
     try{
       const im=await createImageBitmap(f)
       const c=document.createElement('canvas'),g=c.getContext('2d'),ratio=im.width/im.height
       const scale=Math.min(1,480/Math.max(im.width,im.height))
       c.width=isLogo?Math.max(1,Math.round(im.width*scale)):32;c.height=isLogo?Math.max(1,Math.round(im.height*scale)):32
       g.drawImage(im,0,0,c.width,c.height);im.close()
       if(isLogo){
         if(ratio<.05||ratio>20)throw Error('Выбери логотип с пропорциями от 1:20 до 20:1.')
         const data=c.toDataURL().split(',')[1]
         if(data.length>1000000)throw Error('Уменьши размер файла логотипа.')
         logo={ratio,logo:data}
       }else{
         const bytes=g.getImageData(0,0,32,32).data,samples=[]
         for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]>127)samples.push(Array.from(bytes.slice(i,i+3)))
         const colors=conceptPalette(samples)
         if(!colors.length)throw Error('В изображении нет видимых цветов.')
         const bg=colors[0],ink=conceptInk(bg,colors.slice(1))
         const other=colors.filter(c=>c!==bg&&c!==ink)
         const palette=[bg,ink,other[0]||ink,other[1]||other[0]||ink]
         swatches.forEach((q,i)=>q.value='#'+palette[i])
         heading.value=conceptLight(bg)>.48?'Georgia':'Roboto';body.value=heading.value==='Georgia'?'Roboto':'Arial'
       }
       refresh()
     }catch(e){msg.textContent=e.message||'Не удалось открыть файл.'}
   }
 }
 upload(uploads,'Стиль из фото',false);upload(uploads,'Загрузить логотип',true)
 function refresh(){
   const k=read(),token=++serial
   for(const input of swatches)input.nextSibling.textContent=input.value.toUpperCase()
   for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode))
   brief.hidden=mode!=='campaign'
   logoRow.hidden=!logo;if(logo)thumb.src=photoURL(logo.logo);thumb.hidden=!logo
   info.textContent=FormaKits.contrast(k.palette[0],k.palette[1])<4.5?'Слабый контраст. Для текста подберём более контрастный цвет.':'Фото задаёт палитру и пару шрифтов. Исходное фото не сохраняется.'
   const pages=make(k),b=pages[index]
   count.textContent=(index+1)+' / '+pages.length+' · '+sheetW(b)+' × '+sheetH(b)
   prev.disabled=index===0;next.disabled=index===pages.length-1
   hint.textContent=mode==='book'?'Четыре редактируемые страницы с названием, логотипом, палитрой и шрифтами.':mode==='campaign'?'Пост, сторис и горизонтальный баннер. Логотип и тексты останутся отдельными слоями.':'Изменятся фоны, базовые цвета и шрифты на всех областях. Закреплённые слои и фото сохранятся.'
   apply.textContent=mode==='book'?'Добавить брендбук':mode==='campaign'?'Добавить три макета':'Применить ко всему проекту'
   msg.textContent='Добавление в проект не сохраняет бренд в библиотеке.'
   apply.disabled=true
   slideReady(b).then(()=>{
     if(token!==serial)return
     frame.replaceChildren(slideCanvas(b,1280));apply.disabled=false
   }).catch(()=>{if(token===serial)msg.textContent='Не удалось загрузить изображение для просмотра.'})
 }
 for(const q of [name,client,heading,body,...swatches,title,detail])q.oninput=refresh
 pick.onchange=async()=>{
   const id=pick.value
   apply.disabled=true;save.disabled=true
   try{const k=id?await kitRequest('read',id):null;if(pick.value===id)fill(k)}
   catch{msg.textContent='Не удалось загрузить бренд.'}finally{if(pick.value===id)save.disabled=false}
 }
 modal.showModal();setList('');fill(null)
 try{entries=await kitRequest('list');setList(pick.value)}catch{msg.textContent='Не удалось загрузить библиотеку брендов.'}
}
