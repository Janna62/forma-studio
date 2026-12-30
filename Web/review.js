// Bounds are in document pixels. Glyph bounds omit unused space in wrapped text frames.
function reviewBox(a){
 const t=(a.angle||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 function include(x,y,w,h,angle){
   const cx=a.x+x*c-y*s,cy=a.y+x*s+y*c
   const u=Math.abs(Math.cos(t+angle)),v=Math.abs(Math.sin(t+angle))
   const dx=(w*u+h*v)/2,dy=(w*v+h*u)/2
   left=Math.min(left,cx-dx);right=Math.max(right,cx+dx)
   top=Math.min(top,cy-dy);bottom=Math.max(bottom,cy+dy)
 }
 if(a.kind==='T'&&a.label.trim()){
   const l=layoutText(a)
   for(const g of l.glyphs)if(g.s.trim()){
     const x=g.x*l.stretch
     include(x,g.y,g.w*l.stretch,a.size,g.t)
   }
 }
 if(!Number.isFinite(left))include(0,0,a.w,a.h,0)
 return {a,left,top,right,bottom,w:right-left,h:bottom-top}
}
function reviewContrast(fg,bg,opacity=1){
 const rgb=fg.match(/../g).map((v,i)=>Math.round(parseInt(v,16)*opacity+parseInt(bg.slice(2*i,2*i+2),16)*(1-opacity)).toString(16).padStart(2,'0')).join('')
 const u=conceptLight(rgb),v=conceptLight(bg)
 return (Math.max(u,v)+.05)/(Math.min(u,v)+.05)
}
function reviewBoard(b){
 const W=sheetW(b),H=sheetH(b)
 const boxes=b.items.filter(a=>!a.hidden&&!a.isMask&&a.alpha!==0).map(reviewBox)
 const issues=[]
 const names=q=>String(q.a.layerName||q.a.label||({R:'Прямоугольник',O:'Эллипс',V:'Контур',I:'Фото'}[q.a.kind])||'Слой').slice(0,50)
 const canMove=q=>!q.a.locked&&!q.a.flow&&!q.a.group&&!masks(q.a,b).length
 function add(level,title,detail,targets,patches=[],action=''){
   const fix=patches.length&&patches.every(([q])=>!q.a.locked)?patches.map(([q,values])=>[q.a.id,values]):[]
   issues.push({level,title,detail,boxes:targets,who:targets.slice(0,3).map(names).join(' · '),fix,action})
 }
 if(!boxes.length)add(0,'Пустая область','Добавь содержимое или проверь, не скрыты ли все слои.',[])
 const intersects=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
 const inside=(a,b)=>a.left>=b.left&&a.top>=b.top&&a.right<=b.right&&a.bottom<=b.bottom
 const solid=q=>q.a.kind==='R'&&!q.a.angle&&!q.a.radius&&!q.a.noFill&&!q.a.endInk&&!q.a.grain&&!q.a.glass&&!q.a.softness&&(!q.a.blend||q.a.blend==='normal')&&(q.a.alpha??1)===1&&!masks(q.a,b).length
 const families=new Map()
 for(const [i,q] of boxes.entries()){
   const a=q.a
   if(a.kind==='I'&&!a.data)add(0,'Нет изображения','Замени пустой слой фотографией.',[q])
   if(a.kind==='T'&&!a.label.trim()){add(1,'Пустой текст','Заполни текст или скрой этот слой.',[q]);continue}
   const dx=Math.max(0,-q.left)-Math.max(0,q.right-W),dy=Math.max(0,-q.top)-Math.max(0,q.bottom-H)
   const overflow=Math.max(0,-q.left,-q.top,q.right-W,q.bottom-H)
   const outside=q.left>=W||q.top>=H||q.right<=0||q.bottom<=0
   if(overflow>1&&(a.kind==='T'||outside||a.kind==='I')&&!masks(a,b).length){
     const margin=Math.ceil(Math.min(W,H)*.02)
     const can=canMove(q)&&q.w<=W&&q.h<=H
     add(a.kind==='T'||outside?0:1,outside?'Слой вне области':a.kind==='T'?'Текст выходит за край':'Фото выходит за край',
       'Выступ до '+Math.ceil(overflow)+' px. '+(can?'Можно сдвинуть слой без изменения размера.':'Проверь положение, размер и перенос строк.'),[q],
       can?[[q,{x:a.x+dx+(q.w+margin*2<=W?Math.sign(dx)*margin:0),y:a.y+dy+(q.h+margin*2<=H?Math.sign(dy)*margin:0)}]]:[],'Вместить в область')
   }
   if(a.kind!=='T')continue
   for(const mask of masks(a,b)){
     const box=reviewBox(mask)
     if(!inside(q,box)){add(1,'Маска может обрезать текст','Текст выходит за рамку маски. Проверь видимые буквы.',[q]);break}
   }
   if(overflow<=1&&!a.angle&&!masks(a,b).length&&Math.min(q.left,q.top,W-q.right,H-q.bottom)<Math.min(W,H)*.015){
     add(1,'Текст близко к краю','Отступ меньше 1,5% короткой стороны. Проверь поля в конечном формате.',[q])
   }
   const font=familyOf(a)
   if(!families.has(font))families.set(font,q)
   if(a.size<12)add(1,'Мелкий текст','Размер '+Math.round(a.size*10)/10+' px. Проверь при масштабе публикации. Ориентир для этого макета — от 12 px.',[q],!a.flow?[[q,{size:12}]]:[],'Увеличить до 12 px')
   if((a.leading??0)<-a.size*.15&&(a.wrap||a.label.includes('\n')))add(1,'Тесные строки','Межстрочный интервал меньше размера шрифта. Проверь, не касаются ли буквы друг друга.',[q],!a.flow?[[q,{leading:0}]]:[],'Вернуть обычный интервал')
   let background=b.paper
   for(let j=i-1;j>=0;j--){
     const under=boxes[j]
     if(!intersects(q,under))continue
     background=solid(under)&&inside(q,under)?under.a.ink:null
     break
   }
   if(!background||a.runs?.some(r=>r.ink)||a.endInk||a.blend&&a.blend!=='normal'||a.glass||masks(a,b).length){
     add(1,'Проверь контраст вручную','Для этого сочетания слоёв нельзя надёжно определить один цвет текста и фона.',[q])
   }else{
     const ratio=reviewContrast(a.ink,background,a.alpha??1)
     const target=a.size>=24||a.weight!==false&&a.size>=19?3:4.5
     if(ratio<target){
       const colors=['15151D','FFFFFF','000000'].map(ink=>({ink,r:reviewContrast(ink,background,a.alpha??1)})).sort((a,b)=>b.r-a.r)
       const best=colors[0]
       add(0,'Низкий контраст',ratio.toFixed(2)+' : 1 на фоне #'+background+'. Ориентир — '+target+' : 1.'+(best.r<target?' Увеличь непрозрачность.':''),[q],best.r>=target?[[q,{ink:best.ink}]]:[],'Цвет #'+best.ink+' · '+best.r.toFixed(1)+' : 1')
     }
   }
   for(let j=i+1;j<boxes.length;j++){
     const other=boxes[j]
     if(!intersects(q,other))continue
     if(other.a.kind==='T'&&other.a.label.trim()){
       add(1,'Текстовые блоки пересекаются','Рамки букв пересекаются. Проверь наложение на холсте.',[q,other])
     }else if(solid(other)&&inside(q,other)){
       add(0,'Текст закрыт фигурой','Непрозрачная фигура полностью перекрывает текст. Проверь порядок слоёв.',[q,other]);break
     }else if(other.a.kind==='I'||solid(other)){
       add(1,'Возможное перекрытие','Перед текстом есть фото или фигура. Проверь, читается ли надпись.',[q,other]);break
     }
     if(issues.length>=400)break
   }
   if(issues.length>=400){add(1,'Много замечаний','Показана первая часть результатов. Повтори проверку после правок.',[]);break}
 }
 if(families.size>3)add(1,'Много шрифтов',families.size+' семейств. Проверь, можно ли оставить два или три для заголовков и основного текста.',[...families.values()])
 // Suggest equal spacing only for a row or column of comparable peers.
 for(const horizontal of [true,false]){
   const axis=horizontal?'x':'y',cross=horizontal?'y':'x',lo=horizontal?'left':'top',hi=horizontal?'right':'bottom'
   const groups=new Map()
   for(const q of boxes){
     const a=q.a
     if(a.angle||a.flow||a.group||masks(a,b).length||a.kind==='T'||a.kind==='V')continue
     const key=JSON.stringify([a.folder,a.kind,Math.round(q.w),Math.round(q.h)])
     if(!groups.has(key))groups.set(key,[])
     groups.get(key).push(q)
   }
   for(const peers of groups.values()){
     if(peers.length<3||peers.length>60)continue
     peers.sort((a,b)=>a.a[axis]-b.a[axis])
     if(Math.max(...peers.map(q=>q.a[cross]))-Math.min(...peers.map(q=>q.a[cross]))>2)continue
     const gaps=peers.slice(1).map((q,i)=>q[lo]-peers[i][hi])
     const min=Math.min(...gaps),max=Math.max(...gaps),mean=gaps.reduce((a,b)=>a+b)/gaps.length
     if(min<0||max-min<2||max>Math.max(3*mean,2))continue
     let delta=0
     const patches=[]
     for(let i=1;i<peers.length-1;i++){
       delta+=mean-gaps[i-1]
       if(Math.abs(delta)>.01)patches.push([peers[i],{[axis]:peers[i].a[axis]+delta}])
     }
     add(1,horizontal?'Разные отступы в ряду':'Разные отступы в колонке',
       'От '+Math.round(min)+' до '+Math.round(max)+' px. Крайние элементы останутся на месте.',peers,patches,'Выровнять до '+Math.round(mean*10)/10+' px')
   }
 }
 return issues.sort((a,b)=>a.level-b.level)
}
function smartReview(){
 if(document.querySelector('.reviewStudio'))return
 const source=p,doc={...p,boards:p.boards.slice()},history=[]
 const modal=el('dialog',document.body);modal.className='reviewStudio'
 modal.setAttribute('aria-label','Проверка макета')
 const top=el('div',modal);top.className='rvRow'
 el('h2',top,'Проверка макета')
 const area=el('select',top);area.setAttribute('aria-label','Область для проверки')
 button(top,'Отмена',()=>finish(false))
 const main=el('div',modal);main.className='rvMain'
 const stage=el('div',main);stage.className='rvStage'
 const preview=el('div',stage);preview.className='rvPreview'
 const detail=el('div',stage);detail.className='rvDetail'
 const panel=el('div',main);panel.className='rvPanel'
 const summary=el('div',panel);summary.setAttribute('role','status')
 const list=el('div',panel);list.className='rvList'
 const footer=el('div',modal);footer.className='rvRow'
 const state=el('small',footer,'Исходный макет не изменён.')
 const undo=button(footer,'Отменить правку',()=>{
   const prev=history.pop();doc.boards[prev.index]=prev.board;index=prev.index;update()
 })
 const save=button(footer,'Сохранить правки',()=>finish(true));save.className='primary'
 save.disabled=undo.disabled=true
 let index=p.active,token=0,issues=[],current=0,after=false
 function finish(apply){
   if(apply&&p!==source){state.textContent='Проект изменился. Закрой проверку и открой её заново.';return}
   if(nativeDeck){
     window.webkit.messageHandlers.slides.postMessage(apply?{project:JSON.stringify(doc)}:{cancel:true})
     return
   }
   if(apply){
     remember();p.boards=doc.boards;clearSelection();render();commit()
   }
   modal.close()
 }
 function patched(b,issue){
   const changes=new Map(issue.fix)
   return {...b,items:b.items.map(a=>!a.locked&&changes.has(a.id)?{...a,...changes.get(a.id)}:a)}
 }
 async function paint(){
   const turn=++token,issue=issues[current]
   const b=after&&issue?patched(doc.boards[index],issue):doc.boards[index]
   for(const [i,row] of Array.from(list.children).entries())row.setAttribute('aria-pressed',String(i===current))
   detail.replaceChildren()
   if(issue){
     el('strong',detail,issue.title);el('p',detail,issue.detail)
     const controls=el('div',detail);controls.className='rvRow'
     if(issue.fix.length){
       const compare=button(controls,after?'Показать до':'Как будет',()=>{after=!after;paint()})
       if(!after){
         compare.className='primary'
         el('small',controls,issue.action)
       }else{
         button(controls,'Принять правку',()=>{
           history.push({board:doc.boards[index],index});doc.boards[index]=b;update()
         }).className='primary'
         const remaining=reviewBoard(b)
         const count=remaining.filter(r=>!r.level).length
         el('small',detail,issue.action+'. После правки серьёзных замечаний — '+count+'.')
       }
     }else if(issue.boxes.some(q=>q.a.locked))el('small',detail,'Закреплённые слои не изменяются.')
   }else el('p',detail,'Автоматические проверки пройдены. Проверь содержание и вид макета в нужном размере.')
   const accept=detail.querySelector('.rvRow button:nth-of-type(2)')
   if(accept)accept.disabled=true
   try{
     await slideReady(b)
     if(turn!==token)return
     const target=slideCanvas(b,1600),c=target.getContext('2d'),kx=target.width/sheetW(b),ky=target.height/sheetH(b)
     c.resetTransform()
     const line=Math.max(2,Math.max(target.width,target.height)/380)
     for(const original of issue?.boxes||[]){
       const q=after?reviewBox(b.items.find(a=>a.id===original.a.id)):original
       const x=Math.max(line,Math.min(target.width-line*3,q.left*kx-line)),y=Math.max(line,Math.min(target.height-line*3,q.top*ky-line))
       const w=Math.max(line*2,Math.min(target.width-x-line,q.right*kx+line-x)),h=Math.max(line*2,Math.min(target.height-y-line,q.bottom*ky+line-y))
       c.strokeStyle='white';c.lineWidth=line*1.7;c.strokeRect(x,y,w,h)
       c.strokeStyle=after?'#008060':issue.level?'#9b5700':'#cf184e';c.lineWidth=line;c.strokeRect(x,y,w,h)
     }
     target.setAttribute('aria-label',after?'После правки':'До правки')
     preview.replaceChildren(target)
     if(accept)accept.disabled=false
   }catch{if(turn===token){
     preview.textContent='Не удалось открыть изображение. Проверь исходный файл.'
     summary.replaceChildren();el('strong',summary,'Не все изображения доступны')
     detail.querySelectorAll('button').forEach(btn=>btn.disabled=true)
   }}
 }
 function update(){
   after=false;current=0
   issues=reviewBoard(doc.boards[index])
   const errors=issues.filter(q=>!q.level).length
   area.value=String(index)
   summary.replaceChildren()
   el('strong',summary,errors?'Нужны правки':issues.length?'Проверь вручную':'Замечаний нет')
   el('small',summary,'Важные замечания — '+errors+' · Советы — '+(issues.length-errors))
   list.replaceChildren()
   for(const [i,issue] of issues.entries()){
     const row=el('button',list)
     row.className=issue.level?'rvTip':'rvProblem'
     el('span',row,issue.title)
     el('small',row,issue.who||'Вся область')
     row.onclick=()=>{current=i;after=false;paint()}
   }
   list.scrollTop=0
   state.textContent=history.length?'В черновике правок — '+history.length+'.':'Изменения сохранятся только после подтверждения.'
   save.disabled=undo.disabled=!history.length
   paint()
 }
 doc.boards.forEach((b,i)=>area.add(new Option((b.screenName||'Область '+(i+1))+' · '+sheetW(b)+' × '+sheetH(b),String(i))))
 area.onchange=()=>{index=+area.value;update()}
 modal.onkeydown=e=>e.stopPropagation()
 modal.oncancel=e=>{e.preventDefault();finish(false)}
 modal.onclose=()=>{token++;modal.remove()}
 modal.showModal();update()
}
