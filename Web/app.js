const guestToken=location.protocol==='https:'&&location.hash.startsWith('#share=')?location.hash.slice(7):''
let canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
const $=id=>document.getElementById(id),dlg=document.querySelector('dialog'),uuid=()=>crypto.randomUUID().toUpperCase(),status=t=>{$('status').textContent=t;$('status').classList.toggle('warning',conflict||/Сбой|Нет связи|Не удалось/.test(t))}
let p,rev=null,selected=null,past=[],future=[],zoom=1,k=1,pan=[0,0],drag=null,dirty=false,saving=false,conflict=false,images=new Map(),bounds=[],latest=''
const board=()=>p.boards[p.active],item=()=>board().items.find(a=>a.id===selected)
const folded=new Set(),multi=new Set()
let folderSelected=''
const belongs=(a,path)=>!!path&&(a.folder===path||a.folder?.startsWith(path+'/'))
const masks=(a,b=board())=>b.items.filter(m=>m.isMask&&!m.hidden&&belongs(a,m.folder))
function maskPath(m){
 const path=new Path2D()
 if(m.kind==='O')path.ellipse(0,0,m.w/2,m.h/2,0,0,Math.PI*2)
 else path.roundRect(-m.w/2,-m.h/2,m.w,m.h,Math.max(m.radius||0,0))
 const out=new Path2D()
 out.addPath(path,new DOMMatrix().translate(m.x,m.y).rotate(m.angle||0))
 return out
}
function clearSelection(){multi.clear();folderSelected='';selected=null}
function selectLayer(q,extend){
 if(!extend)clearSelection()
 if(extend&&multi.has(q.id))multi.delete(q.id);else multi.add(q.id)
 selected=multi.has(q.id)?q.id:[...multi].pop()
 folderSelected='';render()
}
function groupLayers(){
 const items=board().items.filter(a=>multi.has(a.id))
 if(items.length<2||items.some(a=>a.locked))return
 if(items.some(a=>a.folder?.split('/').length>=8))return status('Можно вложить до 8 групп')
 let i=1;while(board().items.some(a=>belongs(a,'Группа '+i)))i++
 change(()=>{folderSelected='Группа '+i;for(const a of items){a.folder=folderSelected+(a.folder?'/'+a.folder:'');delete a.group}})
}
function tree(){
 const list=$('layers'),find=$('find').value.trim().toLowerCase()
 list.replaceChildren()
 const done=new Set(),all=board().items.slice().reverse()
 for(const a of all){
 const name=a.layerName||a.label||({V:'Контур',R:'Прямоугольник',O:'Эллипс',I:'Фото',T:'Текст'})[a.kind]
 if(find&&!((a.layerName||a.label?name:uiText(name))+' '+(a.folder||'')).toLowerCase().includes(find))continue
 const parts=a.folder?a.folder.split('/'):[]
 let closed=false
 for(let n=0;n<parts.length;n++){
 const path=parts.slice(0,n+1).join('/')
 if(!done.has(path)){
 done.add(path)
 const row=el('div',list);row.className='branch';row.style.paddingLeft=Math.min(n,4)*9+'px'
 const toggle=button(row,folded.has(path)?'▸':'▾',()=>{if(folded.has(path))folded.delete(path);else folded.add(path);tree()})
 toggle.setAttribute('aria-expanded',String(!folded.has(path)));toggle.setAttribute('aria-label',(folded.has(path)?'Раскрыть ':'Свернуть ')+path)
 button(row,parts[n],()=>{clearSelection();folderSelected=path;for(const q of all)if(belongs(q,path)){multi.add(q.id);selected??=q.id}render()},folderSelected===path).translate=false
 }
 if(folded.has(path)&&!find){closed=true;break}
 }
 if(closed)continue
 const row=button(list,name,()=>{},a.id===selected||multi.has(a.id),a.hidden?'◌':a.locked?'▣':a.isMask?'◩':{V:'◇',T:'T',R:'□',O:'○',I:'▧'}[a.kind])
 if(a.layerName||a.label)row.translate=false;row.style.paddingLeft=8+Math.min(5,parts.length)*9+'px'
 row.title=(a.hidden?'Скрыт · ':'')+(a.locked?'Закреплён · ':'')+name
 layerActions(row,a,name)
 }
 if(!list.children.length)el('p',list,find?'Нет совпадений':'Добавь текст или фигуру')
 $('group').disabled=multi.size<2||all.some(a=>multi.has(a.id)&&a.locked)
}
$('find').oninput=tree
$('group').onclick=groupLayers
function fit(){zoom=1;pan=[0,0];layout()}
function layout(){
 if(!p)return
 const z=$('zone'),w=z.clientWidth,h=z.clientHeight
 if(w<48||h<125)return
 k=Math.min((w-40)/canvas.width,(h-120)/canvas.height)*zoom
 Object.assign($('art').style,{width:canvas.width*k+'px',height:canvas.height*k+'px',left:(w-canvas.width*k)/2+pan[0]+'px',top:(h-58-canvas.height*k)/2+pan[1]+'px'})
 $('zoom').textContent=Math.round(k*100)+'%'
 outline();drawNodes();placeSheets();drawDesk()
}
function outline(){showFrame();syncTools()}
function draw(){
 paintBoard(board(),1)
 layout()
}
function paintBoard(b,scale,transparent=false){
 canvas.width=Math.max(1,Math.round(sheetW(b)*scale));canvas.height=Math.max(1,Math.round(sheetH(b)*scale))
 if(!transparent){ctx.fillStyle='#'+b.paper;ctx.fillRect(0,0,canvas.width,canvas.height)}
 ctx.scale(scale,scale)
 bounds=[]
 for(const a of b.items){
 if(a.hidden||a.isMask)continue
 ctx.save();for(const m of masks(a,b))ctx.clip(maskPath(m));ctx.translate(a.x,a.y);ctx.rotate((a.angle||0)*Math.PI/180);ctx.globalAlpha=a.alpha??1
 let {w,h}=a
 ctx.globalCompositeOperation=a.blend||'source-over'
 const filters=[]
 if(a.softness)filters.push('blur('+a.softness*scale+'px)')
 if(a.light)filters.push('drop-shadow(0 0 '+a.light*scale+'px #'+(a.glow||a.ink)+')')
 if(a.secondShadow)filters.push('drop-shadow('+a.secondShadow*scale/2+'px '+a.secondShadow*scale+'px '+a.secondShadow*scale+'px #0005)')
 if(filters.length)ctx.filter=filters.join(' ')
 if(a.blur){
   ctx.shadowBlur=a.blur*scale
   ctx.shadowColor='#'+(a.shadowInk||'000000')+Math.round((a.shadowOpacity??.32)*255).toString(16).padStart(2,'0')
   ctx.shadowOffsetX=(a.shadowX??0)*scale
   ctx.shadowOffsetY=(a.shadowY??a.blur/2)*scale
 }
 ctx.fillStyle='#'+a.ink
 if(a.endInk){let g=a.radial?ctx.createRadialGradient(0,0,0,0,0,Math.max(w,h)/2):ctx.createLinearGradient(-w/2,-h/2,w/2,h/2);if(a.midInk)g.addColorStop(.5,'#'+a.midInk);g.addColorStop(0,'#'+a.ink);g.addColorStop(1,'#'+a.endInk);ctx.fillStyle=g}
 if(a.kind==='T'){
 ctx.globalAlpha*=a.fillAlpha??1;const layout=drawText(a);w=layout.w;h=layout.h
 }else if(a.kind==='I'){
 let im=images.get(a.data)
 if(!im){im=new Image();images.set(a.data,im);im.onload=()=>{resetPreviews();draw()};im.onerror=()=>status('Не удалось показать изображение');im.src='data:image/'+(a.data.startsWith('/9j')?'jpeg':a.data.startsWith('iVB')?'png':a.data.startsWith('UklG')?'webp':'svg+xml')+';base64,'+a.data}
 if(im.naturalWidth)ctx.drawImage(im,-w/2,-h/2,w,h)
 }else{
 paintShape(a)
 }
 ctx.restore();bounds.push({a,w,h})
 }
}
function resetPreviews(){for(const node of previews.values())node.remove();previews.clear()}
function remember(){past.push(structuredClone(p));if(!guestToken)recordVersion(past.at(-1));if(past.length>60)past.shift();future=[]}
function change(fn){remember();fn();arrange(board());render();commit()}
function commit(){dirty=true;if(!conflict){status('Сохранение…');save()}}
async function save(){
 if(!dirty||saving||conflict)return
 saving=true;dirty=false
 try{
 const r=await fetch(guestToken?'/shared':'/save',{method:'POST',headers:{'Content-Type':'application/json',...(guestToken?{'X-Forma-Invite':guestToken}:{})},body:JSON.stringify({project:p,revision:rev})})
 if(!r.ok){conflict=r.status===409;throw Error()}
 rev=(await r.json()).revision;status('Сохранено на Mac')
 }catch{dirty=true;status(conflict?(guestToken?'Конфликт. Экспортируй копию и обнови страницу':'Версии разошлись. Forma → Сохранить копию'):'Сбой сохранения. Проверь сервер');saving=false;return}
 saving=false;if(dirty)save()
}
function el(type,parent,text){const e=document.createElement(type);if(text!=null)e.textContent=text;parent.append(e);return e}
function button(parent,text,run,active=false,icon=''){
 const e=el('button',parent);if(['Закрыть','Отмена'].includes(text))e.classList.add('dismiss');if(icon)el('em',e,icon);el('span',e,text);e.classList.toggle('active',active);e.onclick=run;return e
}
function lineIcon(d){
 return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+d+'"/></svg>'
}
for(const [id,d] of Object.entries({
 text:'M4 7V4h16v3M12 4v16m-4 0h8',rect:'M4 4h16v16H4z',oval:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
 photo:'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M16 8h.5v.5H16z',
 undo:'M8 5l-5 5 5 5M3 10h11q7 0 7 8',redo:'M16 5l5 5-5 5M21 10H10q-7 0-7 8',
 less:'M5 12h14',more:'M5 12h14M12 5v14'
})){
 const target=$(id);target.innerHTML=lineIcon(d);target.title=target.getAttribute('aria-label')
}
function render(){
 const scroll=['left','right','layers','boards'].map(id=>[$(id),$(id).scrollTop])
 const last=$('right').dataset.layer
 renderBody()
 for(const [node,y] of scroll)node.scrollTop=node.id==='right'&&last!==node.dataset.layer?0:y
 showFrame()
}
function renderBody(){
 resetPreviews()
 if(typeof resetDrawing==='function')resetDrawing();draw();$('undo').disabled=!past.length;$('redo').disabled=!future.length;$('title').value=p.title
 const b=board(),a=item(),r=$('right')
 for(const e of [r,$('boards'),$('layers')])e.replaceChildren()
 p.boards.forEach(boardRow)
 if(!multi.has(selected)){multi.clear();folderSelected='';if(a)multi.add(a.id)}
 tree()
 function field(o,key,name,def,min=1,max=8192){
 const label=el('label',r,name),i=el('input',label),color=typeof def==='string'
 i.type=color?'color':'number';i.value=(color?'#':'')+(o[key]??def)
 if(!color&&key==='shadowOpacity'){label.firstChild.textContent='Непрозрачность тени, %';i.value=Math.round((o[key]??def)*100);i.min=0;i.max=100;i.onchange=()=>change(()=>o[key]=Math.max(0,Math.min(1,+i.value/100)));return}
 if(!color){i.value=+Number(i.value).toFixed(1);i.min=min;i.max=max;i.step=key==='shadowOpacity'?1:0.1}
 i.onchange=()=>change(()=>{
   const W=sheetW(b),H=sheetH(b)
   o[key]=color?i.value.slice(1).toUpperCase():Math.min(max,Math.max(min,['width','height'].includes(key)?Math.round(+i.value):+i.value))
   if(o===b&&['width','height'].includes(key))for(const q of b.items)pinObject(q,{...q},W,H,sheetW(b),sheetH(b))
 })
 }
 if(a&&b.items.some(q=>multi.has(q.id)&&!q.locked)){
   const bar=el('div',r);bar.className='layerTools'
   if(!folderSelected&&!a.locked&&!a.isMask)button(bar,'К эффектам',()=>r.querySelector('.fxHeading')?.scrollIntoView({block:'start'}))
   const del=button(bar,multi.size>1?'Удалить выделенные':'Удалить',removeLayers)
   del.title='Delete · закреплённые слои останутся'
   del.style.color='var(--danger, #b23432)'
 }
 if(!$('studioLinks')){
   const tools=el('div',$('left'));tools.id='studioLinks';$('left').prepend(tools)
   for(const [name,run,d] of [
     ['Комментарии',comments,'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 12h6'],
     ['Сайт и прототип',()=>siteStudio([...multi]),'M3 4h18v16H3z M3 9h18M6 6.5h1M9 6.5h1M11 12l6 3-3 1-1 3z'],
     ['Студия эскизов',sketchStudio,'M10 3l2.5 6.5L19 12l-6.5 2.5L10 21l-2.5-6.5L1 12l6.5-2.5Z M19 2v6m-3-3h6'],
     ['Элементы',()=>assetStudio(),'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M17.5 14v7M14 17.5h7'],
     ['Бренды',brandStudio,'M3 3h6v15a3 3 0 0 1-6 0z M9 10l7-7 4 4-11 11 M14 14h7v7H6 M6 17v1'],
     ['Презентация',deckStudio,'M2 4h20M4 4v12h16V4M12 16v5m-4 0h8 M10 8l4 2-4 2z'],
     ['Проверить макет',smartReview,'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9 M8 12l3 3 5-6']
   ]){const icon=button(tools,name,()=>{hide();run()});icon.title=name;icon.setAttribute('aria-label',name);icon.insertAdjacentHTML('afterbegin',lineIcon(d))}
 }
 if(r.dataset.layer!==(a?.id||'')){r.scrollTop=0;r.dataset.layer=a?.id||''}
 function boardOptions(){
   el('b',r,'Монтажная область')
   field(b,'width','Ширина',1080,16);field(b,'height','Высота',1350,16);field(b,'paper','Фон','FFFFFF')
   deskPanel(r);projectPhotos(r)
 }
 if(!a){boardOptions();el('hr',r)}
 if(a&&!a.locked)geometryPanel(r,a)
 if(multi.size===2)booleanPanel(r)
 if(folderSelected&&a){
 commandPanel(r);deskPanel(r)
 const path=folderSelected
 el('b',r,'Слоёв в группе: '+multi.size)
 el('p',r,path)
 const edit=el('input',r);edit.disabled=b.items.some(q=>belongs(q,path)&&q.locked);edit.value=path.split('/').pop();edit.setAttribute('aria-label','Название группы')
 edit.onchange=()=>{const name=edit.value.replaceAll('/','').trim();if(!name)return
 const next=path.split('/').slice(0,-1).concat(name).join('/')
 if(next!==path&&b.items.some(q=>belongs(q,next)))return status('Это имя уже занято')
 change(()=>{for(const q of b.items)if(belongs(q,path))q.folder=next+q.folder.slice(path.length);folderSelected=next})}
 button(r,'Разгруппировать',()=>change(()=>{for(const q of b.items)if(belongs(q,path)){
 const parts=q.folder.split('/');parts.splice(path.split('/').length-1,1);q.folder=parts.join('/');if(!q.folder)q.isMask=false
 }clearSelection()})).disabled=b.items.some(q=>belongs(q,path)&&q.locked)
 button(r,'Связанная копия группы',()=>copyFamily(path,true)).disabled=edit.disabled
 button(r,'Новый вариант группы',()=>copyFamily(path,false)).disabled=edit.disabled
 el('small',r,'Вариант сохраняет вложенность и стили проекта. Его слои можно менять отдельно.')
 flowPanel(r,b.items.filter(q=>belongs(q,path)))
 el('p',r,'Перетащи любой видимый слой группы на холсте, чтобы переместить её целиком.')
 return
 }
 if(!a){el('b' ,r,'Свойства слоя');el('p',r,'Выбери объект на холсте или в списке слоёв.');return}
 function toggle(label,key){
 const l=el('label',r,label),t=el('input',l);t.type='checkbox';t.checked=!!a[key];t.onchange=()=>change(()=>a[key]=t.checked)
 }
 const flags=el('div',r);flags.className='visibility'
 toggle('Скрыть','hidden');toggle('Закрепить','locked')
 flags.append(...Array.from(r.children).slice(-2))
 if(a.locked)return
 function input(label,value,apply){const l=el('label',r,label),t=el('input',l);l.className='longField';t.value=value||'';t.onchange=()=>change(()=>apply(t.value.trim()))}
 const meta=el('div',r);meta.className='layerMeta'
 input('Имя',a.layerName,v=>a.layerName=v)
 input('Группа',a.folder,v=>{a.folder=v.split('/').map(s=>s.trim()).filter(Boolean).slice(0,8).join('/');delete a.group;if(!a.folder)a.isMask=false})
 meta.append(...Array.from(r.children).slice(-2))
 if(a.kind==='O'||a.kind==='R'){
 if(a.folder){toggle('Маска группы','isMask');if(a.isMask)el('small',r,'Фигура ограничивает видимую часть группы. Её заливка не выводится.')}

 }
 if(a.kind==='I')photoOptions(r,a)

 if(!a.isMask)vectorPanel(r,a,field,toggle)
 r.append(flags,meta)



 const j=b.items.indexOf(a)
 for(const [n,label] of [[1,'Выше'],[-1,'Ниже']])button(r,label,()=>change(()=>b.items.splice(j+n,0,b.items.splice(j,1)[0]))).disabled=!b.items[j+n]
 button(r,'Дублировать',()=>change(()=>{const c={...structuredClone(a),component:undefined,isMask:false,id:uuid(),x:a.x+30,y:a.y+30};b.items.push(c);selected=c.id}))
 brandPanel(r,a)
 constraints(r,a)
 componentPanel(r,a,b)
 commandPanel(r);deskPanel(r)
 el('hr',r)

}
function hide(){for(const id of ['left','right'])$(id).classList.remove('visible')}
for(const name of ['Left','Right'])$('show'+name).onclick=()=>{let e=$(name.toLowerCase()),show=!e.classList.contains('visible');hide();if(show)e.classList.add('visible')}
function add(kind,data,label=''){
 const x=canvas.width/2,y=canvas.height/2
 change(()=>{selected=uuid();board().items.push({id:selected,kind,x,y,w:x,h:x,size:Math.min(80,x/3),ink:'6749FF',label,data})})
}
$('text').onclick=()=>add('T',undefined,'Текст');$('oval').onclick=()=>add('O');$('rect').onclick=()=>add('R')
$('photo').onclick=()=>$('image').click()
$('image').onchange=e=>{let f=e.target.files[0];if(!f)return;e.target.value='';if(f.name.toLowerCase().endsWith('.svg'))return importSVG(f);let reader=new FileReader();reader.onload=()=>insertPhoto(reader.result.split(',')[1],f.name);reader.readAsDataURL(f)}
$('board').onclick=()=>change(()=>{p.active=p.boards.push({width:canvas.width,height:canvas.height,paper:'FFFFFF',items:[]})-1;selected=null;fit()})
$('title').onchange=e=>change(()=>p.title=e.target.value.trim()||'Без названия')
$('export').onclick=()=>designExport()
for(const [id,d] of [['less',.8],['more',1.25]])$(id).onclick=()=>{zoom=Math.min(15,Math.max(.1,zoom*d));layout()}
$('zoom').onclick=fit
function historyStep(from,to){if(from.length){to.push(p);const old=p;p=from.pop();clearSelection();render();if(old.active!==p.active||old.boards.length!==p.boards.length)fit();commit()}}
$('undo').onclick=()=>historyStep(past,future);$('redo').onclick=()=>historyStep(future,past)
const zone=$('zone')
function removeLayers(){
 if(!p||!board().items.some(q=>multi.has(q.id)&&!q.locked))return
 change(()=>{board().items=board().items.filter(q=>!multi.has(q.id)||q.locked);clearSelection()})
}
function zoomAt(e,factor){
 const rect=canvas.getBoundingClientRect(),before=zoom
 zoom=Math.max(.1,Math.min(15,zoom*factor))
 pan[0]+=(e.clientX-rect.left-rect.width/2)*(1-zoom/before)
 pan[1]+=(e.clientY-rect.top-rect.height/2)*(1-zoom/before)
}
let pinch=0
zone.addEventListener('wheel',e=>{
 if(!p||drag||gesture)return
 e.preventDefault()
 if(pinch)return
 const f=e.deltaMode===1?16:e.deltaMode===2?zone.clientHeight:1
 if(e.ctrlKey)zoomAt(e,Math.exp(-e.deltaY*f*.01))
 else {
   const sideways=e.shiftKey&&!e.deltaX
   pan[0]-=(sideways?e.deltaY:e.deltaX)*f
   if(!sideways)pan[1]-=e.deltaY*f
 }
 layout()
},{passive:false})
zone.addEventListener('gesturestart',e=>{if(p){e.preventDefault();pinch=e.scale||1}})
zone.addEventListener('gesturechange',e=>{if(pinch){e.preventDefault();zoomAt(e,e.scale/pinch);pinch=e.scale;layout()}})
zone.addEventListener('gestureend',()=>{pinch=0})
async function load(id){
 if(dirty||saving||drag)return
 const data=await (await fetch('/project/'+id)).json()
 if(data.project?.archived){status('Проект в корзине');return}
 if(!data.project||dirty||saving||drag)return
 $('incoming').hidden=true;p=data.project;rev=data.revision;selected=null;past=[];future=[];location.hash=id;dlg.close();render();fit();status('Сохранено на Mac')
}
function create(copy){
 if(saving||dirty&&!copy)return
 p=copy?{...p,title:p.title+' · копия',id:uuid()}:{id:uuid(),title:uiText('Новый проект'),active:0,boards:[{width:1080,height:1350,paper:'FFFFFF',items:[]}]}
 conflict=false;rev=null;past=[];future=[];selected=null;location.hash=p.id;dlg.close();render();fit();commit()
}
$('copy').onclick=()=>create(true);$('new').onclick=()=>create(false)
$('close').onclick=()=>dlg.close()
const brandKeys={colorStyle:['ink'],typeStyle:['family','size','weight','italic','tracking','leading','stretch','align']}
function captureStyle(a,role,name){
 const style={role,name}
 for(const k of brandKeys[role])if(a[k]!=null)style[k]=a[k]
 return style
}
function applyBrand(a,style){
 a[style.role]=style.name
 for(const k of brandKeys[style.role]){
   if(style[k]==null)delete a[k];else a[k]=style[k]
 }
}
function seedBrand(p){
 const styles=new Map()
 for(const b of p.boards)for(const q of b.items)for(const role of Object.keys(brandKeys)){
   if(!q[role])continue
   const id=role+':'+q[role]
   if(!styles.has(id))styles.set(id,captureStyle(q,role,q[role]))
   else if(!q.locked)applyBrand(q,styles.get(id))
 }
 p.styles=[...styles.values()]
}
function brandPanel(r,a){
 if(a.isMask||a.kind==='I')return
 el('hr',r);el('b',r,'Стили проекта')
 for(const role of Object.keys(brandKeys)){
   if(role==='typeStyle'&&a.kind!=='T')continue
   const color=role==='colorStyle',title=color?'Цвет':'Стиль текста'
   const section=el('div',r);section.className='brandSection'
   const label=el('label',section,color?'Цвет проекта':title)
   const select=el('select',label)
   const styles=(p.styles||[]).filter(s=>s.role===role)
   select.add(new Option('Без связи',''))
   for(const s of styles)select.add(new Option(s.name,s.name))
   select.value=a[role]||''
   const current=styles.find(s=>s.name===select.value)
   select.onchange=()=>change(()=>{
     if(!select.value)delete a[role]
     else applyBrand(a,styles.find(s=>s.name===select.value))
   })
   if(color&&styles.length){
     const palette=el('div',section);palette.className='brandPalette'
     for(const s of styles){
       const swatch=button(palette,s.name,()=>change(()=>applyBrand(a,s)))
       const chip=el('i',swatch);chip.style.background='#'+s.ink;swatch.prepend(chip)
       swatch.title=s.name+' · #'+s.ink
       swatch.setAttribute('aria-pressed',String(s===current))
     }
   }
   if(current){
     const preview=el('small',section,color?'#'+current.ink:(current.family||'Системный')+' · '+current.size+' px')
     if(color){const chip=el('i',preview);chip.style.background='#'+current.ink;preview.prepend(chip)}
     const count=p.boards.reduce((n,b)=>n+b.items.filter(q=>q[role]===current.name&&!q.locked).length,0)
     button(section,'Обновить во всём проекте · слоёв '+count,()=>change(()=>{
       const next=captureStyle(a,role,current.name)
       p.styles[p.styles.indexOf(current)]=next
       for(const b of p.boards){
         let edited=false
         for(const q of b.items)if(q[role]===next.name&&!q.locked){applyBrand(q,next);edited=true}
         if(edited&&!color&&b!==board())arrange(b)
       }
     }))
   }
   const box=el('details',section)
   el('summary',box,color?'Добавить цвет':'Добавить стиль текста')
   const input=el('input',box);input.maxLength=60;input.placeholder=color?'Например, Акцент':'Например, Заголовок'
   input.setAttribute('aria-label',color?'Название цвета':'Название стиля текста')
   const error=el('small',box);error.setAttribute('role','alert')
   const save=button(box,'Сохранить стиль',()=>{
     const name=input.value.trim()
     if(!name||styles.some(s=>s.name===name)){error.textContent=name?'Имя занято. Выбери другое.':'Введи название.';input.focus();return}
     change(()=>{(p.styles??=[]).push(captureStyle(a,role,name));a[role]=name})
   })
   input.onkeydown=e=>{if(e.key==='Enter')save.click()}
 }
 el('small',r,'Измени цвет или текст на слое и обнови соответствующий стиль. Закреплённые слои сохранят прежний вид.')
}
function copyFamily(path,linked){
 const b=board(),members=b.items.filter(q=>belongs(q,path))
 if(members.some(q=>q.locked)||members.length+b.items.length>3000)return status('Проверь блокировки и лимит в 3000 слоёв.')
 change(()=>{
   let n=1,name
   do{name=path+(linked?' · Копия ':' · Вариант ')+n++}while(b.items.some(q=>belongs(q,name)))
   clearSelection();folderSelected=name
   for(const q of members){
     if(linked&&!q.isMask)q.component??=uuid()
     const copy={...structuredClone(q),id:uuid(),folder:name+q.folder.slice(path.length),x:q.x+36,y:q.y+36}
     delete copy.group
     if(!linked)delete copy.component
     b.items.push(copy);multi.add(copy.id);selected??=copy.id
   }
 })
}

function arrange(b){
 const groups=new Map()
 for(const q of b.items)if(q.folder){
   if(!groups.has(q.folder))groups.set(q.folder,[])
   groups.get(q.folder).push(q)
 }
 for(const list of groups.values()){
   const root=list[0]
   if(!root.flow||list.some(q=>q.locked||q.isMask||q.flow!==root.flow))continue
   const row=root.flow==='row',axis=row?'x':'y',cross=row?'y':'x'
   const size=row?'h':'w',breadth=Math.max(...list.map(q=>dims(q)[size]))
   const start=root.padding==null?null:root.padding
   const direction=root.crossAlign==="start"?-1:root.crossAlign==="end"?1:0
   const center=root[cross]-direction*(breadth-dims(root)[size])/2
   let edge=start??undefined
   for(const q of list){
     if(q.hidden)continue
     const {w,h}=q.kind==='T'?layoutText(q):q
     const angle=(q.angle||0)*Math.PI/180
     const half=(Math.abs(Math.cos(angle))*(row?w:h)+Math.abs(Math.sin(angle))*(row?h:w))/2
     q[axis]=edge===undefined?root[axis]:edge+half
     const offset=(breadth-dims(q)[size])/2
     if(root.crossAlign==='stretch'&&q.kind!=='T')q[size]=Math.min(8192,breadth)
     q[cross]=center+direction*offset
     edge=q[axis]+half+(root.gap??16)
   }
 }
}
function flowPanel(r,list){
 if(list.length<2||list.some(q=>q.locked||q.isMask||q.folder!==folderSelected))return
 const first=list[0],mode=list.every(q=>q.flow===first.flow)?first.flow:null
 el('hr',r);el('b',r,'Автораскладка')
 const line=el('div',r);line.className='flowLine'
 for(const [value,title] of [['row','В ряд'],['column','В столбец']]){
   button(line,title,()=>change(()=>list.forEach(q=>{q.flow=value;q.gap=first.gap??16})),mode===value).setAttribute("aria-pressed",String(mode===value))
 }
 if(mode){
   const label=el('label',r,'Интервал, px'),input=el('input',label)
   input.type='number';input.min=0;input.max=8192;input.value=first.gap??16
   input.onchange=()=>change(()=>list.forEach(q=>q.gap=Math.min(8192,Math.max(0,+input.value))))
   flowPlus(r,list,first)
   button(r,'Отключить раскладку',()=>change(()=>list.forEach(q=>{delete q.flow;delete q.gap;delete q.padding;delete q.crossAlign})))
 }

}
function componentPanel(r,a,b){
 if(a.isMask)return
 el('hr',r);el('b',r,'Компонент')
 componentLibrary(r,a,b)
 const peers=b.items.filter(q=>q.stateName===a.stateName&&a.component&&q.component===a.component&&q!==a&&!q.locked&&!q.isMask&&q.kind===a.kind)
 button(r,'Создать связанную копию',()=>change(()=>{
   a.component??=uuid()
   const copy={...structuredClone(a),id:uuid(),x:a.x+30,y:a.y+30}
   b.items.push(copy);clearSelection();selected=copy.id
 }))
 if(a.component){
   el('p',r,'Копии на этой области получат содержимое, размер и оформление слоя. Закреплённые копии не изменятся.')
   button(r,'Применить к другим ('+peers.length+')',()=>change(()=>{
     for(const q of peers){
       const next=structuredClone(a)
       for(const key of ['id','folder','group','x','y','layerName','hidden','locked','flow','gap'])next[key]=q[key]
       b.items[b.items.indexOf(q)]=next
     }
   })).disabled=!peers.length
   button(r,'Отвязать слой',()=>change(()=>delete a.component))
 }
}

const desk={grid:'none',step:32,columns:12,rulers:false,snap:true,open:false,marks:[]}
const previews=new Map()
const sheetW=b=>b.width??1080,sheetH=b=>b.height??1350
function positions(){
 let width=-180,height=0
 const centers=p.boards.map(b=>{
   width+=180+sheetW(b);height=Math.max(height,sheetH(b))
   return width-sheetW(b)/2
 })
 return {width,height,centers}
}
function overview(){
 const {width,height,centers}=positions()
 const base=Math.min((zone.clientWidth-40)/canvas.width,(zone.clientHeight-120)/canvas.height)
 const ratio=Math.min((zone.clientWidth-72)/width,(zone.clientHeight-146)/height)
 zoom=ratio/base;pan=[(centers[p.active]-width/2)*ratio,0];layout()
}
function switchBoard(i){
 clearSelection();p.active=i;render();fit();hide()
}
function previewSheet(b,target){
 const old=[canvas,ctx,bounds]
 try{
   canvas=target;ctx=canvas.getContext('2d')
   paintBoard(b,Math.min(1,960/Math.max(sheetW(b),sheetH(b))))
 }finally{[canvas,ctx,bounds]=old}
}
function placeSheets(){
 const art=$('art')
 art.classList.toggle('currentSheet',p.boards.length>1)
 art.dataset.name=board().screenName||'Область '+(p.active+1)
 art.classList.toggle('insideLabel',desk.rulers&&art.offsetTop<40)
 const {centers}=positions(),x=zone.clientWidth/2+pan[0],y=(zone.clientHeight-58)/2+pan[1]
 for(const [b,node] of previews)if(!p.boards.includes(b)||b===board()){node.remove();previews.delete(b)}
 p.boards.forEach((b,i)=>{
   if(i===p.active)return
   const w=sheetW(b)*k,h=sheetH(b)*k,left=x+(centers[i]-centers[p.active])*k-w/2
   let node=previews.get(b)
   if(left+w<0||left>zone.clientWidth||y+h/2<0||y-h/2>zone.clientHeight){
     if(node){node.remove();previews.delete(b)}return
   }
   if(!node){
     node=el('button',zone);node.className='sheetPreview'
     const target=el('canvas',node);previewSheet(b,target)
     previews.set(b,node)
   }
   node.dataset.name=b.screenName||'Область '+(i+1);node.setAttribute('aria-label','Открыть область '+(i+1))
   node.onclick=()=>switchBoard(i)
   Object.assign(node.style,{left:left+'px',top:y-h/2+'px',width:w+'px',height:h+'px'})
 })
}
function drawDesk(){
 if(!p||k<=0)return
 let overlay=$('deskOverlay')
 if(!overlay){overlay=el('canvas',zone);overlay.id='deskOverlay'}
 const w=zone.clientWidth,h=zone.clientHeight,dpr=Math.min(2,devicePixelRatio)
 overlay.width=w*dpr;overlay.height=h*dpr
 const c=overlay.getContext('2d'),x=(w-canvas.width*k)/2+pan[0],y=(h-58-canvas.height*k)/2+pan[1]
 c.scale(dpr,dpr);c.translate(x,y);arrows(c);notePins()
 const W=canvas.width*k,H=canvas.height*k
 function line(x1,y1,x2,y2){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
 c.strokeStyle='#5135cc55';c.fillStyle='#683af51c'
 if(desk.grid==='columns'){
   const col=W/desk.columns
   for(let i=0;i<desk.columns;i++)c.fillRect(i*col+col*.06,0,col*.88,H)
 }else if(desk.grid==='square'){
   const step=desk.step*k
   if(step>=4){
     for(let i=step;i<W;i+=step)line(i,0,i,H)
     for(let i=step;i<H;i+=step)line(0,i,W,i)
   }
 }
 c.strokeStyle='#e12579'
 for(const [axis,n] of desk.marks)axis==='x'?line(n*k,0,n*k,H):line(0,n*k,W,n*k)
 if(desk.rulers){
   c.fillStyle='#fffffff5';c.fillRect(-x,-y,w,19);c.fillRect(-x,-y,19,h)
   c.fillStyle='#3f465b';c.strokeStyle='#9a9fb1';c.font='10px monospace'
   const unit=10**Math.floor(Math.log10(55/k)),tick=[1,2,5,10].find(v=>v*unit*k>=55)*unit
   for(let i=0;i<=canvas.width;i+=tick){line(i*k,14-y,i*k,19-y);c.fillText(Math.round(i)+'',i*k+2,11-y)}
   c.rotate(-Math.PI/2)
   for(let i=0;i<=canvas.height;i+=tick){line(-i*k,14-x,-i*k,19-x);c.fillText(Math.round(i)+'',-i*k+2,11-x)}
 }
}
function extents({a,w,h}){
 const t=(a.angle||0)*Math.PI/180,s=Math.abs(Math.sin(t)),c=Math.abs(Math.cos(t))
 return {x:(w*c+h*s)/2,y:(h*c+w*s)/2}
}
function magnet(axis,value,skip){
 const moving=bounds.find(b=>b.a===item())
 if(!desk.snap||skip||!moving)return value
 const half=extents(moving)[axis],end=axis==='x'?canvas.width:canvas.height
 const points=[0,end/2,end]
 for(const b of bounds)if(!multi.has(b.a.id)){
   const m=b.a[axis],d=extents(b)[axis];points.push(m-d,m,m+d)
 }
 const step=desk.grid==='square'?desk.step:desk.grid==='columns'&&axis==='x'?end/desk.columns:0
 let delta=6/k,offset=0,mark
 for(const v of [value,value-half,value+half]){
   const tryPoint=n=>{if(Math.abs(n-v)<delta){offset=n-v;delta=Math.abs(offset);mark=n}}
   for(const point of points)tryPoint(point)
   if(step)tryPoint(Math.round(v/step)*step)
 }
 if(mark!=null)desk.marks.push([axis,mark])
 return value+offset
}
function adaptSheet(w,h){
 if(p.boards.length>=100)return status('В проекте уже 100 областей')
 const b=structuredClone(board()),W=sheetW(b),H=sheetH(b),s=Math.min(w/W,h/H)
 for(const a of b.items){
   const full=a.kind==='R'&&!a.angle&&a.w===W&&a.h===H&&a.x===W/2&&a.y===H/2
   const old={...a};a.id=uuid();a.x=w/2+(a.x-W/2)*s;a.y=h/2+(a.y-H/2)*s
   a.w=full?w:Math.min(8192,Math.max(1,a.w*s));a.h=full?h:Math.min(8192,Math.max(1,a.h*s))
   a.size=Math.min(500,Math.max(1,a.size*s));pinObject(a,old,W,H,w,h)
   for(const key of ['radius','gap','tracking','leading','wave','line','shadowX','shadowY','blur','light','softness','inner','secondShadow','glass']){
     if(a[key]!=null)a[key]=Math.min(['line','light','softness','inner','secondShadow','glass'].includes(key)?200:key==='wave'?500:8192,Math.max(key==='wave'?-500:-8192,a[key]*s))
   }
 }
 b.width=w;b.height=h;b.screenID=uuid();if(b.screenName)b.screenName+=' · '+w
 change(()=>{clearSelection();p.active=p.boards.push(b)-1});fit();hide()
}
function deskPanel(r){
 if(p.boards.length>1)button(r,desk.arrows?'Скрыть связи':'Связи прототипа',()=>{desk.arrows=!desk.arrows;render();if(desk.arrows)overview()})
 if(p.boards.length>1)button(r,'Показать все области',()=>{overview();hide()})
 const box=el('details',r);box.open=desk.open;box.className='deskPanel'
 box.ontoggle=()=>{if(box.isConnected)desk.open=box.open}
 el('summary',box,'Сетка и направляющие')
 for(const [key,name] of [['rulers','Линейки'],['snap','Умная привязка']]){
   const l=el('label',box,name),q=el('input',l);q.type='checkbox';q.checked=desk[key];q.onchange=()=>{desk[key]=q.checked;layout()}
 }
 const l=el('label',box,'Сетка'),sel=el('select',l)
 for(const [v,n] of [['none','Нет'],['square','Модульная'],['columns','Колонки']])sel.add(new Option(n,v))
 sel.value=desk.grid;sel.onchange=()=>{desk.grid=sel.value;desk.open=true;render()}
 if(desk.grid!=='none'){
   const square=desk.grid==='square',key=square?'step':'columns',label=el('label',box,square?'Шаг, px':'Колонок'),q=el('input',label)
   q.type='number';q.min=square?4:1;q.max=square?512:48;q.value=desk[key]
   q.onchange=()=>{desk[key]=Math.max(+q.min,Math.min(+q.max,Math.round(+q.value)));q.value=desk[key];drawDesk()}
 }
 if(multi.size===2){
   const pair=bounds.filter(b=>multi.has(b.a.id))
   if(pair.length===2){
     const [a,b]=pair,dist=axis=>Math.round(Math.max(0,Math.abs(a.a[axis]-b.a[axis])-extents(a)[axis]-extents(b)[axis]))
     el('p',box,'Зазор по X '+dist('x')+' px · по Y '+dist('y')+' px')
   }
 }else el('small',box,'Выбери два слоя с Shift, чтобы измерить зазор. Для перемещения без привязки удерживай Option.')
 const copy=el('details',r);copy.className='deskPanel';el('summary',copy,'Копия под другой экран')
 el('small',copy,'Макет впишется целиком с сохранением пропорций.')
 for(const [name,w,h] of [['Телефон',390,844],['Планшет',768,1024],['Компьютер',1440,900]])button(copy,name+' · '+w+' × '+h,()=>adaptSheet(w,h))
}

function sketchStudio(){
 const modal=el('dialog',document.body);modal.className='sketchStudio'
 modal.setAttribute('aria-label','Студия эскизов')
 modal.onclose=()=>modal.remove()
 modal.onkeydown=e=>e.stopPropagation()
 const header=el('div',modal);header.className='row'
 el('h2',header,'Студия эскизов')
 button(header,'Закрыть',()=>modal.close())
 el('p',modal,'Три локальных шаблона без ИИ. Укажи название в кавычках, например «Джаз». Добавь подзаголовок со второй строки. Фото анализируется на устройстве. Шаблоны используют его палитру.')
 const brief=el('textarea',modal);brief.rows=2;brief.maxLength=300;brief.placeholder='Афиша «Джаз» в тёмных тонах\nВечер живой музыки'
 brief.setAttribute('aria-label','Описание макета')
 const controls=el('div',modal);controls.className='sketchTools'
 const file=el('input',controls);file.type='file';file.accept='image/png,image/jpeg,image/webp';file.hidden=true
 button(controls,'Цвета из фото',()=>file.click())
 const colors=el('div',controls);colors.className='sketchTools'
 const report=el('p',modal)
 const error=el('p',modal);error.setAttribute('role','alert')
 const gallery=el('div',modal);gallery.className='sketchGallery'
 const footer=el('div',modal);footer.className='sketchTools'
 let drafts=[],palette=[],active=0
 function reset(){gallery.replaceChildren();footer.replaceChildren();drafts=[];error.textContent=''}
 brief.oninput=reset
 file.onchange=async()=>{
   const f=file.files[0];if(!f)return
   file.value='';reset();go.disabled=true
   try{
     const im=await createImageBitmap(f,{resizeWidth:32,resizeHeight:32})
     const temp=document.createElement('canvas');temp.width=temp.height=32
     const c=temp.getContext('2d');c.drawImage(im,0,0,32,32);im.close()
     const bytes=c.getImageData(0,0,32,32).data,samples=[]
     for(let i=0;i<bytes.length;i+=4)if(bytes[i+3]>127)samples.push(Array.from(bytes.slice(i,i+3)))
     const result=conceptPalette(samples)
     if(!result.length)throw Error()
     palette=result;colors.replaceChildren();report.textContent=referenceReport(samples)
     for(const hex of palette){
       const chip=el('span',colors);chip.title='#'+hex;chip.style.background='#'+hex
       chip.setAttribute('aria-label','#'+hex);chip.setAttribute('role','img')
     }
     button(colors,'Убрать',()=>{palette=[];colors.replaceChildren();report.textContent='';reset()})
   }catch{error.textContent='Не удалось извлечь цвета. Выбери другое изображение.'}
   finally{go.disabled=false}
 }
 function insert(all){
   const pages=all?drafts:[drafts[active]]
   if(p.boards.length+pages.length>100){error.textContent='В проекте можно сохранить до 100 областей.';return}
   change(()=>{clearSelection();p.active=p.boards.length;p.boards.push(...pages)})
   modal.close();hide();all?overview():fit()
 }
 const go=button(controls,'Создать три эскиза',()=>{
   reset()
   if(!brief.value.trim()){error.textContent='Введи название или описание макета.';brief.focus();return}
   drafts=conceptSheets(brief.value,sheetW(board()),sheetH(board()),palette,Array.from({length:60},()=>uuid()))
   active=0
   drafts.forEach((b,i)=>{
     const card=el('button',gallery)
     const thumb=el('canvas',card);previewSheet(b,thumb)
     const face=b.items.filter(q=>q.kind==='T').map(q=>q.family)
     el('strong',card,['Орбита','Ритм','Арка'][i])
     el('small',card,face.join(' + '))
     card.setAttribute('aria-pressed',String(i===0))
     card.onclick=()=>{active=i;for(const option of gallery.children)option.setAttribute('aria-pressed',String(option===card))}
   })
   button(footer,'Добавить выбранный',()=>insert(false)).className='primary'
   button(footer,'Добавить все три',()=>insert(true))
 })
 go.className='primary'
 modal.showModal();brief.focus()
}
function commandPanel(r){
 const targets=board().items.filter(q=>multi.has(q.id))
 if(!targets.length||targets.some(q=>q.locked))return
 const box=el('details',r);box.className='deskPanel'
 el('summary',box,'Команда для выделения')
 const field=el('input',box);field.placeholder='Цвет #2455DA';field.setAttribute('aria-label','Команда')
 el('small',box,'Цвет #2455DA · Поворот 15 · По центру · Размер 48 · Замени текст Лето')
 const msg=el('small',box);msg.setAttribute('role','alert')
 const run=button(box,'Выполнить',()=>{
   const line=field.value.trim(),hex=line.match(/^(?:цвет|color)\s+#?([\da-f]{6})$/i),turn=line.match(/^(?:поворот|rotate)\s+(-?\d+)$/i),size=line.match(/^(?:размер|size)\s+(\d+)$/i),label=line.match(/^(?:замени текст|replace text)\s+(.+)$/i),center=/^(?:по центру|center)$/i.test(line)
   if(!(hex||turn&&Math.abs(+turn[1])<=180||size&&+size[1]>=1&&+size[1]<=500||label||center)){
     msg.textContent='Проверь команду. Угол от −180 до 180°, размер от 1 до 500 px.';return
   }
   if((size||label)&&targets.some(q=>q.kind!=='T')){msg.textContent='Выбери только текстовые слои.';return}
   if(hex&&targets.some(q=>q.kind==='I'||q.isMask)){msg.textContent='Выбери текст или фигуру без маски.';return}
   const middle=axis=>(Math.min(...targets.map(q=>q[axis]))+Math.max(...targets.map(q=>q[axis])))/2
   const dx=canvas.width/2-middle('x'),dy=canvas.height/2-middle('y')
   change(()=>{for(const a of targets){
     if(hex)a.ink=hex[1].toUpperCase()
     if(turn)a.angle=+turn[1]
     if(size)a.size=+size[1]
     if(label){a.label=label[1];delete a.runs}
     if(center){a.x+=dx;a.y+=dy}
   }})
 })
 field.onkeydown=e=>{if(e.key==='Enter')run.click()}
}

function photoFits(next){
 const max=location.hostname==='127.0.0.1'?127000000:9900000
 return new Blob([JSON.stringify(next)]).size<max
}
function openPhoto(a,replacement){
 const data=replacement?.data||a.originalPhoto||a.data
 const dialog=el('dialog',document.body);dialog.className='photoRoot'
 dialog.setAttribute('aria-label','Фотостудия')
 dialog.onkeydown=e=>e.stopPropagation()
 dialog.onclose=()=>dialog.remove()
 const id=a.id,source=board()
 photoStudio(dialog,data,a.w/a.h,replacement?null:a.photoSettings,(result,settings)=>{
   if(board()!==source||!source.items.includes(a)||a.locked){dialog.close();return status('Слой изменился. Открой фото заново.')}
   const next={...a,data:result,originalPhoto:data,photoSettings:settings,label:replacement?.name||a.label}
   if(!photoFits({...p,boards:p.boards.map(b=>b!==source?b:{...b,items:b.items.map(q=>q.id===id?next:q)})})){
     dialog.querySelector('p').textContent='Для проекта не хватает места. Выбери фото меньшего размера.';return
   }
   change(()=>Object.assign(a,next));dialog.close()
 },()=>dialog.close())
 dialog.showModal()
}
function photoOptions(r,a){
 const input=el('input',r);input.type='file';input.hidden=true;input.accept='image/jpeg,image/png,image/webp'
 input.onchange=async()=>{
   const file=input.files[0];if(!file)return
   const reader=new FileReader()
   reader.onload=()=>openPhoto(a,{name:file.name,data:reader.result.split(',')[1]})
   reader.readAsDataURL(file);input.value=''
 }
 button(r,'Фотостудия',()=>openPhoto(a))
 button(r,'Заменить фото',()=>input.click())
 if(a.originalPhoto)button(r,'Вернуть оригинал',()=>change(()=>{a.data=a.originalPhoto;delete a.originalPhoto;delete a.photoSettings}))
}
function projectPhotos(r){
 const unique=new Map()
 for(const b of p.boards)for(const a of b.items)if(a.kind==='I'&&a.data)unique.set(a.originalPhoto||a.data,a)
 if(!unique.size)return
 const box=el('details',r);box.className='deskPanel'
 el('summary',box,'Фото проекта · '+unique.size)
 el('small',box,'Выбери оригинал, чтобы добавить его на эту область.')
 const grid=el('div',box);grid.className='photoShelf'
 for(const [data,a] of unique){
   const b=el('button',grid),im=el('img',b);im.loading='lazy';im.alt=a.label||'Фото';im.src=photoURL(data)
   b.title=im.alt
   b.onclick=()=>insertPhoto(data,im.alt)
 }
}
function insertPhoto(data,label){
 const im=new Image()
 im.onerror=()=>status('Не удалось открыть фото')
 const target=board()
 im.onload=()=>{
   if(target!==board())return
   const scale=.75*Math.min(canvas.width/im.naturalWidth,canvas.height/im.naturalHeight)
   const a={id:uuid(),kind:'I',label,x:canvas.width/2,y:canvas.height/2,w:Math.max(1,im.naturalWidth*scale),h:Math.max(1,im.naturalHeight*scale),ink:'212323',size:48,data}
   if(target.items.length>=3000||!photoFits({...p,boards:[...p.boards,{items:[a]}]}))return status('Не удалось добавить фото. Выбери файл меньшего размера.')
   change(()=>{clearSelection();selected=a.id;target.items.push(a)})
 }
 im.src=photoURL(data)
}

async function sync(){
 if(document.querySelector('.formatSheet,.webStudio,.deckStudio,.reviewStudio,.brandStudio,.assetStudio'))return
 const entries=syncList(await(await fetch('/projects')).json())
 if(!p){if(entries.length)await load(entries.find(x=>x.id===location.hash.slice(1))?.id||entries[0].id);else create(false)}
 if(latest&&entries[0]&&latest!==entries[0].id&&entries[0].id!==p.id){const id=entries[0].id;$('incoming').hidden=false;$('incoming').onclick=()=>load(id)}
 latest=entries[0]?.id
 if(!dirty&&!saving&&!drag&&!inlineEditor&&!document.activeElement.matches('input,textarea')){
 const id=p.id,old=rev
 if(entries.find(e=>e.id===id)?.time!==window.lastTime){
 window.lastTime=entries.find(e=>e.id===id)?.time
 const d=await(await fetch('/project/'+id)).json()
 if(d.revision&&d.revision!==old&&rev===old&&p.id===id&&!dirty&&!saving&&!drag)await load(id)
 }
 }
}
$('projects').onclick=()=>{dlg.showModal();sync()}
onbeforeunload=e=>{if(dirty||saving){e.preventDefault();e.returnValue=true}}
onresize=layout
onhashchange=()=>{if(location.hash.slice(1)!==p?.id)load(location.hash.slice(1))}
function refresh(){sync().catch(()=>status('Нет связи с Forma на Mac'))}
if(!window.webkit?.messageHandlers?.slides){window.addEventListener('DOMContentLoaded',()=>refresh());setInterval(refresh,2400)}

