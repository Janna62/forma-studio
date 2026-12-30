const assetNames={star:'Звезда',flower:'Цветок',rays:'Лучи',wave:'Волна',arch:'Арка',ribbon:'Лента',spark:'Искра',tiles:'Мозаика',dots:'Горошек',cross:'Крест',ring:'Кольца',grid:'Сетка',sun:'Солнце',petals:'Лепестки',grain:'Бумага',weave:'Плетение',stripes:'Полосы',gradient:'Градиент',heart:'Сердце',arrow:'Стрелка',plus:'Плюс',play:'Пуск',check:'Галочка'}
function designAsset(style){
 const {motif:m,count:n,colors:[paper,ink,c,d],angle}=style
 const items=[]
 const shape=(kind,x,y,w,h,color,extra={})=>items.push({kind,x,y,w,h,ink:color,id:uuid(),size:40,label:'',...extra})
 const rect=(x,y,w,h,color,a=0,radius=0)=>shape('R',x,y,w,h,color,{angle:a,radius})
 const oval=(x,y,w,h,color,a=0)=>shape('O',x,y,w,h,color,{angle:a})
 const path=pts=>shape('V',500,500,900,900,c,{curves:[pts.map(([x,y])=>[x,y,0,0,0,0])]})
 const repeat=(count,fn)=>{for(let i=0;i<count;i++)fn(i,i/count*Math.PI*2)}
 if(['flower','petals','rays','sun'].includes(m)){
   repeat(n,(i,t)=>{
     if(m==='rays'||m==='sun')rect(500+310*Math.cos(t),500+310*Math.sin(t),258,Math.min(60,650/n),i%2?d:c,360*i/n,25)
     else oval(500+226*Math.cos(t),500+226*Math.sin(t),430,Math.min(320,1900/n),m==='petals'&&i%2?d:c,360*i/n)
   })
   if(m!=='rays')oval(500,500,315,315,m==='sun'?c:d)
 }else if(['star','spark'].includes(m)){
   const pts=[];repeat(2*n,(i,t)=>{const r=i%2?(m==='star'?.27:.095):.5;pts.push([.5+Math.sin(t)*r,.5-Math.cos(t)*r])});path(pts)
 }else if(['tiles','dots','weave'].includes(m)){
   const side=Math.min(14,n),u=880/side
   for(let i=0;i<side;i++)for(let j=0;j<side;j++){
     const x=60+(i+.5)*u,y=60+(j+.5)*u
     if(m==='dots')oval(x,y,.55*u,.55*u,(i+j)%3?c:d)
     else if(m==='tiles'){if((i+j)%3!==0)rect(x,y,u,u,(i*j)%3?c:d)}
     else rect(x,y,.38*u,u*1.15,(i+j)%2?c:d,(i+j)%2?45:-45)
   }
 }else if(m==='arch'||m==='ring'){
   repeat(n,i=>{const w=886-i*790/n
     shape('O',500,m==='arch'?500+i*345/n:500,w,w,c,{noFill:true,stroke:i%2?d:c,line:Math.max(5,325/n)})})
 }else if(m==='wave'||m==='ribbon'){
   repeat(n,i=>rect(70+(i+.5)*860/n,500+Math.cos(i/(n-1)*Math.PI*2)*185,690/n,m==='wave'?350:105,i%3?c:d,m==='wave'?0:26,48))
 }else if(m==='grid'||m==='stripes'){
   repeat(n,i=>{rect(60+(i+.5)*880/n,500,(m==='grid'?65:510)/n,880,c);if(m==='grid')rect(500,60+(i+.5)*880/n,880,65/n,d)})
 }else if(m==='heart'){
   const pts=[];repeat(60,(_,t)=>pts.push([.5+.028*Math.sin(t)**3*16,.44-.028*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))]));path(pts)
 }else if(m==='arrow')path([[0,.4],[.59,.4],[.36,.17],[.5,.03],[.97,.5],[.5,.97],[.36,.83],[.59,.6],[0,.6]])
 else if(m==='play')path([[.19,.04],[.95,.5],[.19,.96]])
 else if(m==='check')path([[.04,.54],[.17,.41],[.39,.64],[.84,.15],[.98,.28],[.39,.91]])
 else if(m==='cross'||m==='plus'){for(const a of [0,90])rect(500,500,850,170,c,a+(m==='cross'?45:0),50)}
 else shape('R',500,500,1000,1000,c,{endInk:d,midInk:style.mid||paper,radial:!!style.radial,grain:m==='grain'?.42:0})
 const t=angle*Math.PI/180
 for(const a of items){
   const x=a.x-500,y=a.y-500
   a.x=500+x*Math.cos(t)-y*Math.sin(t);a.y=500+x*Math.sin(t)+y*Math.cos(t);a.angle=((a.angle||0)+angle)%360
 }
 return {width:1000,height:1000,paper,items}
}
function assetScale(b,w,h,x,y,scale){
 return b.items.map(a=>{
   const q={...a,id:uuid(),x:x+(a.x-w/2)*scale,y:y+(a.y-h/2)*scale}
   delete q.group;delete q.component;delete q.flow;delete q.gap
   for(const k of ['w','h','size','radius','line','tracking','leading','wave','shadowX','shadowY','blur','inner','softness','light','glass','secondShadow'])if(q[k]!=null)q[k]*=scale
   q.w=Math.min(8192,Math.max(1,q.w));q.h=Math.min(8192,Math.max(1,q.h));q.size=Math.min(500,Math.max(1,q.size))
   for(const key of ['line','light','softness','inner','secondShadow','glass'])if(q[key]!=null)q[key]=Math.min(200,q[key])
   if(q.wave)q.wave=Math.min(500,Math.max(-500,q.wave))
   return q
 })
}
function trendLayout(s,format='Пост'){
 const [W,H]=format==='Слайд'?[1600,900]:format==='Баннер'?[1200,628]:[1080,1350]
 const wide=W>H,[paper,ink,accent]=s.colors,m=Math.min(W,H)
 const t=s.layout,center=t==='center'
 const [cx,cy,size]=wide?[.76,.52,.65]:({offset:[.636,.64,.67],center:[.5,.34,.63],split:[.34,.56,.57],bottom:[.5,.314,.62]})[t]
 const items=assetScale(designAsset(s),1000,1000,W*cx,H*cy,size*m/1000)
 for(const a of items)a.folder='Графика'
 const glyph=(x,y,w,h,a=0)=>items.push({kind:'R',id:uuid(),x:x*W,y:y*H,w:w*m,h:h*m,angle:a,size:36,ink:s.colors[3],label:'',folder:'Детали'})
 if(!wide&&t==='offset'){
   for(let j=0;j<8;j++)for(const angle of [45,-45])glyph(.092+j*.044,.885,.032,.006,angle)
   glyph(.49,.065,.83,.003)
 }else if(!wide&&t==='center'){
   for(let j=0;j<4;j++){
     const x=j%2?.916:.084,y=j<2?.07:.93
     glyph(x,y,.053,.004);glyph(x,y,.004,.053)
   }
 }else if(!wide){glyph(.495,.889,.84,.003);glyph(.895,.813,.042,.042)}
 const text=(label,left,y,width,sz,heading)=>items.push({kind:'T',id:uuid(),x:(left+width/2)*W,y:y*H,w:width*W,h:sz*1.4,ink:FormaKits.ink(paper,{palette:s.colors}),label,size:sz,wrap:true,align:center&&!wide?'center':'left',weight:heading,tracking:0,family:s.fonts[heading?0:1]})
 const left=wide?.06:.075,top=wide?.38:t==='offset'?.18:t==='center'?.72:t==='split'?.14:.70
 text(s.title,left,top,wide?.48:.85,Math.min(m*.116,(wide?.48:.85)*W/(s.title.length*.72)),true)
 text(format==='Баннер'?'Смотреть коллекцию':format==='Слайд'?'Идея и визуальный язык':'Новая коллекция',left,top+.111,wide?.43:.85,m*.032,false)
 return {width:W,height:H,paper,items}
}
function assetFromSelection(b,ids){
 const rows=b.items.filter(a=>ids.includes(a.id)&&!a.hidden)
 if(!rows.length||rows.length>300)throw Error('Выдели от 1 до 300 видимых слоёв.')
 const boxes=rows.map(reviewBox)
 const x=Math.min(...boxes.map(q=>q.left)),y=Math.min(...boxes.map(q=>q.top))
 const width=Math.max(16,Math.ceil(Math.max(...boxes.map(q=>q.right))-x)),height=Math.max(16,Math.ceil(Math.max(...boxes.map(q=>q.bottom))-y))
 if(Math.max(width,height)>8192)throw Error('Уменьши выделение до 8192 px.')
 return {width,height,paper:b.paper,items:rows.map(a=>{
   const q={...a,x:a.x-x,y:a.y-y,locked:false}
   for(const key of ['originalPhoto','photoSettings','typeStyle','colorStyle','group','component','flow','gap'])delete q[key]
   return q
 })}
}
async function imageElement(data,title){
 const im=new Image();im.src=photoURL(data);await im.decode()
 const scale=Math.min(1,4096/Math.max(im.naturalWidth,im.naturalHeight))
 const w=Math.max(1,Math.round(im.naturalWidth*scale)),h=Math.max(1,Math.round(im.naturalHeight*scale))
 const width=Math.max(16,w),height=Math.max(16,h)
 return {width,height,paper:'FFFFFF',items:[{id:uuid(),kind:'I',data,x:width/2,y:height/2,w,h,ink:'000000',size:36,label:title}]}
}
async function assetStudio(ids=[...multi]){
 const source=p
 const hosted=!nativeDeck&&location.protocol==='https:'
 const api=async value=>{
   if(nativeDeck)return window.webkit.messageHandlers.brandStore.postMessage({op:value?'save':'list',value:value??null})
   const res=await fetch('/assets',value?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{cache:'no-store'})
   if(!res.ok)throw Error('Библиотека недоступна или файл слишком большой.')
   return res.json()
 }
 const modal=el('dialog',document.body);modal.className='assetStudio';modal.setAttribute('aria-label','Элементы')
 const top=el('div',modal);top.className='asRow'
 el('h2',top,'Элементы')
 const exit=()=>nativeDeck?window.webkit.messageHandlers.slides.postMessage({cancel:true}):modal.close()
 button(top,'Закрыть',exit)
 modal.oncancel=e=>{e.preventDefault();exit()};modal.onclose=()=>modal.remove();modal.onkeydown=e=>e.stopPropagation()
 const tabs=el('div',modal);tabs.className='asRow asTabs'
 const body=el('div',modal);body.className='asBody'
 const panel=el('div',body),side=el('div',body);panel.className='asPanel';side.className='asSide'
 const foot=el('div',modal);foot.className='asRow asFoot'
 const msg=el('small',foot);msg.setAttribute('role','status')
 const action=button(foot,'На холст',()=>insert());action.className='primary';action.disabled=true
 let activeLib='*',loadingLibraries=true
 const libraries=[]
 const entries=[],editions=new Map([[FormaFirstEdition.quarter,FormaFirstEdition]])
 let tab='Тренды',serial=0,selection=null,quarter='',format='Пост',full=false,style=null
 const basic={colors:['F2EFE7','222345','5735C9','F4784C'],count:10,angle:0}
 const field=(parent,title,tag='input')=>{const label=el('label',parent,title),control=el(tag,label);control.setAttribute('aria-label',title);return control}
 const fail=e=>{msg.textContent=e.message||String(e)}
 function insert(){
   if(!selection||source!==p)return
   const b=source.boards[source.active],boards=source.boards.slice()
   let active=source.active
   if(full){
     if(boards.length>=100)return fail(Error('В проекте уже 100 областей.'))
     active=boards.push(selection)-1
   }else{
     const w=sheetW(selection),h=sheetH(selection),W=sheetW(b),H=sheetH(b)
     const scale=Math.min(W/w,H/h)*(style&&['grain','gradient','grid','dots','stripes','weave'].includes(style.motif)?1:.55)
     const layers=assetScale(selection,w,h,W/2,H/2,scale)
     if(b.items.length+layers.length>3000)return fail(Error('На области не может быть больше 3000 слоёв.'))
     if(layers.length>1){
       let n=1
       while(b.items.some(a=>belongs(a,'Элемент '+n)))n++
       if(layers.some(a=>a.folder?.split('/').length>=8))return fail(Error('Слишком много уровней вложенности.'))
       for(const q of layers)q.folder='Элемент '+n+(q.folder?'/'+q.folder:'')
     }
     boards[active]={...b,items:b.items.concat(layers)}
   }
   const next={...source,boards,active}
   if(nativeDeck)return window.webkit.messageHandlers.slides.postMessage({project:JSON.stringify(next)})
   if(!photoFits(next))return fail(Error('Недостаточно места в проекте. Уменьши изображение.'))
   remember();p=next;clearSelection();modal.close();hide();render();fit();commit()
 }
 async function preview(board,title,extra){
   const ticket=++serial;selection=null;action.disabled=true;side.replaceChildren()
   const stage=el('div',side);stage.className='asStage'
   el('h3',side,title)
   try{
     const b=await board
     await slideReady(b)
     if(ticket!==serial)return
     side.scrollTop=0
     const picture=slideCanvas(b,840,!full);stage.append(picture)
     selection=b;action.disabled=false;action.textContent=full?'Добавить макет':'Добавить на холст'
     extra?.()
   }catch(e){if(ticket===serial)fail(e)}
 }
 function card(grid,title,board,choose,clear=false){
   const btn=el('button',grid);btn.type='button'
   const image=el('div',btn);el('span',btn,title)
   Promise.resolve(board).then(async b=>{await slideReady(b);if(btn.isConnected)image.append(slideCanvas(b,220,clear))}).catch(()=>image.textContent='Нет превью')
   btn.onclick=()=>{for(const q of grid.children)q.setAttribute('aria-pressed',String(q===btn));choose()}
   return btn
 }
 async function saveBoard(title,b){
   if(!title.trim())throw Error('Укажи название элемента.')
   const row={id:uuid(),title:title.trim().slice(0,100),board:b}
   if(activeLib&&activeLib!=='*')row.libraryId=activeLib
   if(JSON.stringify(row).length>5900000)throw Error('Выбери файл меньше 4 МБ.')
   const result=await api(row);row.id=result.id
   entries.unshift(row);tab='Мои';render();msg.textContent='Элемент сохранён в личной библиотеке.'
 }
 function libraryPicker(parent,label,value,includeAll){
   const picker=field(parent,label,'select')
   if(includeAll)el('option',picker,'Все элементы · '+entries.length).value='*'
   for(const lib of [{id:'',title:'Без библиотеки'},...libraries]){
     const count=entries.filter(q=>(q.libraryId||'')===lib.id).length
     el('option',picker,lib.title+(includeAll?' · '+count:'')).value=lib.id
   }
   picker.value=value
   return picker
 }
 function libraryControls(){
   const box=el('div',panel);box.className='libControls'
   const picker=libraryPicker(box,'Библиотека по стилю',activeLib,true)
   picker.onchange=()=>{activeLib=picker.value;render()}
   const row=el('div',box);row.className='asRow'
   const current=libraries.find(q=>q.id===activeLib)
   const editor=el('div',box)
   function edit(rename){
     editor.replaceChildren()
     const name=field(editor,'Название стиля')
     name.placeholder='Например, Матовое стекло';name.maxLength=80
     if(rename)name.value=current.title
     const controls=el('div',editor);controls.className='asRow'
     const apply=button(controls,rename?'Сохранить название':'Создать',async()=>{
       const title=name.value.trim().replace(/\s+/g,' ')
       if(!title||title.length>80||['все элементы','без библиотеки'].includes(title.toLowerCase())||libraries.some(q=>(!rename||q.id!==current.id)&&q.title.toLowerCase()===title.toLowerCase())){
         msg.textContent='Укажи уникальное название стиля до 80 символов.';name.focus();return
       }
       apply.disabled=true
       try{
         panel.inert=true
         const result=await api({manage:rename?'rename_forma_library':'create_forma_library',id:uuid(),libraryId:rename?current.id:'',title})
         if(rename)current.title=title
         else libraries.push({id:result.id,title,library:true})
         activeLib=result.id;render();msg.textContent='Библиотека «'+title+'» сохранена.'
       }catch(e){fail(e);apply.disabled=false}finally{panel.inert=false}
     });apply.className='primary'
     button(controls,'Отмена',()=>editor.replaceChildren())
     name.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)apply.click()}
     name.focus();name.select()
   }
   button(row,'Новая библиотека',()=>edit(false))
   if(current)button(row,'Переименовать',()=>edit(true))
   if(!libraries.length)el('small',box,'Назови библиотеку по стилю рисунков, например «Акварельная ботаника».')
   el('small',box,current?'Новые элементы попадут в «'+current.title+'».':'Новые элементы сохранятся без библиотеки.')
 }
 function moveControls(entry){
   const picker=libraryPicker(side,'Библиотека элемента',entry.libraryId||'',false)
   const move=button(side,'Переместить',async()=>{
     const libraryId=picker.value
     move.disabled=true
     try{
       await api({manage:'move_forma_element',id:uuid(),elementId:entry.id,libraryId})
       entry.libraryId=libraryId;activeLib=libraryId;render()
       msg.textContent='Элемент «'+entry.title+'» перемещён.'
     }catch(e){fail(e);move.disabled=false}
   })
   move.disabled=true;picker.onchange=()=>move.disabled=picker.value===(entry.libraryId||'')
 }
 function personal(){
   if(loadingLibraries){el('p',panel,'Загрузка библиотек…');return}
   libraryControls()
   const title=field(panel,'Название элемента');title.placeholder='Например, Бумажный цветок';title.maxLength=100
   const actions=el('div',panel);actions.className='asRow'
   const input=el('input',actions);input.type='file';input.hidden=true;input.accept='image/png,image/jpeg,image/webp'
   button(actions,'Загрузить рисунок',()=>input.click())
   input.onchange=async()=>{
     const f=input.files[0];if(!f)return
     try{
       if(f.size>4200000)throw Error('Выбери рисунок до 4,2 МБ.')
       const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(f)})
       const name=title.value.trim()||f.name
       await saveBoard(name,await imageElement(data,name))
     }catch(e){fail(e)}
   }
   const save=button(actions,'Сохранить выделение',async()=>{try{await saveBoard(title.value,assetFromSelection(source.boards[source.active],ids))}catch(e){fail(e)}})
   save.disabled=!ids.length
   el('small',panel,'PNG, JPEG или WebP до 4,2 МБ. Для векторов выдели слои на холсте до открытия библиотеки.')
   const visible=entries.filter(q=>activeLib==='*'||(q.libraryId||'')===activeLib)
   if(!visible.length){el('p',side,'Здесь пока нет элементов. Загрузи рисунок, сохрани выделение или перенеси элемент из раздела «Все элементы».');return}
   const search=field(panel,'Поиск');search.type='search'
   const grid=el('div',panel);grid.className='asGrid'
   function filter(){
     grid.replaceChildren();side.replaceChildren();selection=null;action.disabled=true;serial++
     for(const entry of visible.filter(a=>a.title.toLowerCase().includes(search.value.toLowerCase()))){
       const b=entry.board||imageElement(entry.data,entry.title)
       card(grid,entry.title,b,()=>preview(b,entry.title,()=>moveControls(entry)),true)
     }
     grid.firstChild?.click()
     if(!grid.children.length)el('p',side,'Нет совпадений.')
   }
   search.oninput=filter;filter()
 }
 function catalog(){
   const grid=el('div',panel);grid.className='asGrid'
   const groups={'Иконки':['heart','arrow','play','plus','check','sun','spark'],'Фигуры':['flower','star','ribbon','petals','cross','arch','ring','rays','wave'],'Фоны':['gradient','grain','tiles','dots','grid','weave','stripes']}
   for(const motif of groups[tab]){
     const s={...basic,motif,count:motif==='star'?5:motif==='spark'?4:10}
     const label=assetNames[motif]
     card(grid,label,designAsset(s),()=>{
       style={...s,colors:[...s.colors]}
       preview(designAsset(style),label,()=>{
         const controls=el('div',side);controls.className='asAdjust'
         const update=()=>{
           selection=designAsset(style)
           side.querySelector('.asStage').replaceChildren(slideCanvas(selection,840,true))
         }
         for(const i of (['gradient','grain'].includes(motif)?[2,0,3]:[2,3])){
           if(i===3&&['star','spark','heart','arrow','play','cross','plus','check','wave','stripes'].includes(motif))continue
           const color=field(controls,i===0?'Середина':i===2?'Основной':'Второй');color.type='color';color.value='#'+s.colors[i]
           color.oninput=()=>{style.colors[i]=color.value.slice(1);update()}
         }
         if(['gradient','grain'].includes(motif)){
           const radial=field(controls,'Радиальный');radial.type='checkbox';radial.onchange=()=>{style.radial=radial.checked;update()}
         }else{
           if(!['heart','arrow','play','plus','check','cross'].includes(motif)){
             const count=field(controls,'Повторы');count.type='range';count.min=4;count.max=['tiles','dots','weave'].includes(motif)?14:32;count.value=style.count
             count.oninput=()=>{style.count=+count.value;update()}
           }
           const angle=field(controls,'Поворот');angle.type='range';angle.min=-180;angle.max=180;angle.value=0
           angle.oninput=()=>{style.angle=+angle.value;update()}
         }
         button(side,'Сохранить в мои',()=>saveBoard(label,selection).catch(fail))
       })
     },true)
   }
   grid.firstChild.click()
 }
 function trends(){
   const menu=el('div',panel);menu.className='asRow'
   const quarters=field(menu,'Выпуск','select')
   for(const key of [...editions.keys()].sort().reverse())quarters.add(new Option(key.replace('-Q',' · квартал '),key))
   quarters.value=quarter||quarters.options[0].value
   quarters.onchange=()=>{quarter=quarters.value;render()}
   const sizes=field(menu,'Формат','select')
   for(const size of ['Пост','Слайд','Баннер'])sizes.add(new Option(size,size))
   sizes.value=format;sizes.onchange=()=>{format=sizes.value;render()}
   const edition=editions.get(quarters.value)
   const grid=el('div',panel);grid.className='asGrid asTrends'
   for(const s of edition.styles){
     const b=trendLayout(s,format)
     card(grid,s.title,b,()=>{
       style=s;full=true
       const open=()=>preview(full?b:designAsset(s),s.title,()=>{
         const row=el('div',side);row.className='asRow'
         button(row,'Макет',()=>{full=true;open()},full)
         button(row,'Элемент',()=>{full=false;open()},!full)
         const chips=el('div',side);chips.className='asChips'
         for(const color of s.colors){const chip=el('span',chips,'#'+color);chip.style.borderTop='17px solid #'+color}
         el('strong',side,s.fonts.join(' + '))
         el('p',side,s.signal)
         el('b',side,'Как использовать в Forma')
         for(const line of [s.placement,s.colorNote,s.typography])el('p',side,line)
         el('b',side,'Источники')
         const links=el('div',side);links.className='asRow'
         for(const url of s.sources){
           const link=el('a',links,new URL(url).hostname.replace(/^www\./,''));link.href=url;link.rel='noopener noreferrer';link.target='_blank'
         }
       })
       open()
     })
   }
   grid.firstChild?.click()
   el('small',panel,'Прокрути описание под образцом, чтобы увидеть схему размещения и источники.')
   el('small',panel,'Наблюдения взяты из открытых публикаций. Элементы, компоновка, коды цветов и пары шрифтов — варианты Forma.')
   if(hosted)button(panel,'Скачать выпуск для Mac',()=>{
     const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(edition)],{type:'application/json'}));a.download='Forma-'+edition.quarter+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   })
   else{
     const file=el('input',panel);file.type='file';file.accept='.json';file.hidden=true
     button(panel,'Открыть выпуск из облака',()=>file.click())
     file.onchange=async()=>{
       try{
         if(!file.files[0]||file.files[0].size>100000)throw Error()
         const d=JSON.parse(await file.files[0].text())
         if(!FormaTrends.valid(d)||editions.has(d.quarter))throw Error()
         await api({id:uuid(),edition:d});editions.set(d.quarter,d);quarter=d.quarter;render()
       }catch{msg.textContent='Выбери новый JSON-выпуск Forma. Этот файл уже есть или не подходит.'}
     }
   }
 }
 for(const title of ['Тренды','Мои','Иконки','Фигуры','Фоны']){
   const b=button(tabs,title,()=>{tab=title;render()});b.dataset.tab=title
 }
 function render(){
   serial++;action.disabled=true;selection=null;full=false;style=null;panel.replaceChildren();side.replaceChildren();side.scrollTop=panel.scrollTop=0
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tab===tab))
   msg.textContent=tab==='Мои'?(hosted?'Личная облачная библиотека':'Личная библиотека на Mac'):'Вставка не меняет существующие слои.'
   if(tab==='Тренды')trends();else if(tab==='Мои')personal();else catalog()
 }
 modal.showModal();render()
 try{
   const rows=await api().catch(()=>{msg.textContent="Личная библиотека сейчас недоступна.";return []})
   loadingLibraries=false
   for(const r of rows)if(r.edition){if(FormaTrends.valid(r.edition))editions.set(r.edition.quarter,r.edition)}else if(r.library)libraries.push(r);else entries.push(r)
   if(tab==='Мои')render()
   if(hosted){
     const result=await (await fetch('/trend-editions')).json()
     for(const d of result.editions)if(FormaTrends.valid(d))editions.set(d.quarter,d)
   }
   if(tab==='Тренды'&&!quarter&&editions.size>1)render()
 }catch{msg.textContent='Не удалось загрузить все коллекции. Встроенные элементы доступны.'}
}
