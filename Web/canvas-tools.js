let mode='select',space=false,clipboardLayers=[],boardFocus=false,menu,inlineEditor
const tools=['select','rect','oval','text']
const names={select:'Выделение (V)',rect:'Прямоугольник (R)',oval:'Эллипс (O)',text:'Текст (T)'}
const selectBtn=document.createElement('button')
selectBtn.id='select';selectBtn.innerHTML=lineIcon('M5 3l15 10-7 1-4 7z')
$('pen').before(selectBtn)
function setMode(id){
 if(pen)stopPen()
 editing='';mode=id;drawNodes();syncTools()
}
function syncTools(){
 for(const id of tools){
   const on=!pen&&id===mode
   $(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',String(on))
 }
 zone.style.cursor=space?'grab':pen||mode!=='select'?'crosshair':'default'
}
for(const id of tools){
 $(id).title=names[id];$(id).onclick=()=>setMode(id)
}
const penAction=$('pen').onclick
$('pen').onclick=()=>{mode='select';penAction();syncTools()}
syncTools()
const dims=a=>a.kind==='T'?layoutText(a):a
const chosenLayers=()=>board().items.filter(a=>multi.has(a.id))
const editable=()=>chosenLayers().filter(q=>!q.locked)
const deg=Math.PI/180
function extent(a){
 const {w,h}=dims(a),t=(a.angle||0)*deg,c=Math.abs(Math.cos(t)),s=Math.abs(Math.sin(t))
 const dx=(w*c+h*s)/2,dy=(w*s+h*c)/2
 return {l:a.x-dx,r:a.x+dx,t:a.y-dy,b:a.y+dy}
}
function envelope(list){
 if(!list.length)return
 const boxes=list.map(extent)
 const l=Math.min(...boxes.map(v=>v.l)),r=Math.max(...boxes.map(v=>v.r)),t=Math.min(...boxes.map(v=>v.t)),b=Math.max(...boxes.map(v=>v.b))
 return {l,r,t,b,x:(l+r)/2,y:(t+b)/2,w:r-l,h:b-t,angle:0}
}
function selectionFrame(){
 const list=chosenLayers().filter(a=>!a.hidden)
 if(list.length!==1)return envelope(list)
 const a=list[0],{w,h}=dims(a)
 return {x:a.x,y:a.y,w,h,angle:a.angle||0}
}
function showFrame(){
 const box=$('box'),f=selectionFrame()
 box.hidden=!f||!!editing||!!pen
 if(box.hidden)return
 Object.assign(box.style,{width:f.w*k+'px',height:f.h*k+'px',left:(f.x-f.w/2)*k+'px',top:(f.y-f.h/2)*k+'px',transform:'rotate('+f.angle+'deg)'})
 box.classList.toggle('readonly',chosenLayers().some(a=>a.locked))
}
for(const [x,y,c] of [[-1,-1,'nw'],[0,-1,'n'],[1,-1,'ne'],[1,0,'e'],[1,1,'se'],[0,1,'s'],[-1,1,'sw'],[-1,0,'w'],[0,-2,'turn']]){
 const h=el('div',$('box'));h.className='grip '+c;h.dataset.grip=[x,y];h.title=c==='turn'?'Повернуть · Shift — шаг 15°':'Размер · Shift — сохранить пропорции'
 Object.assign(h.style,{left:50+x*50+'%',top:c==='turn'?'-23px':50+y*50+'%',cursor:c==='turn'?'grab':c+'-resize'})
}
const marquee=el('div',$('art'));marquee.id='marquee';marquee.hidden=true
function point(e){
 const r=canvas.getBoundingClientRect()
 return {x:(e.clientX-r.left)/k,y:(e.clientY-r.top)/k}
}
function targetAt(x,y){
 return bounds.slice().reverse().find(({a,w,h})=>{
   if(a.locked||masks(a).some(m=>!ctx.isPointInPath(maskPath(m),x,y)))return false
   const t=(a.angle||0)*deg,c=Math.cos(t),s=Math.sin(t),u=x-a.x,v=y-a.y,X=u*c+v*s,Y=v*c-u*s
   if(a.kind==='V'){const path=shapePath(a);ctx.lineWidth=Math.max(a.line||0,10/k);return (!a.noFill&&ctx.isPointInPath(path,X,Y,'evenodd'))||ctx.isPointInStroke(path,X,Y)}
   if(a.kind==='O')return (2*X/w)**2+(2*Y/h)**2<=1
   return Math.abs(X)<=w/2&&Math.abs(Y)<=h/2
 })?.a
}
function pick(list){
 clearSelection();for(const a of list){multi.add(a.id);selected=a.id}
}
function rotatePoint(x,y,t){return [x*Math.cos(t)-y*Math.sin(t),x*Math.sin(t)+y*Math.cos(t)]}
function reshape(f,snap,sx,sy,dx,dy,ratio){
 const [u,v]=rotatePoint(dx,dy,-f.angle*deg)
 let w=Math.max(1,Math.min(8192,f.w+sx*u)),h=Math.max(1,Math.min(8192,f.h+sy*v))
 if(ratio){
   let scale=Math.min(8192/Math.max(f.w,f.h),Math.max(1/Math.min(f.w,f.h),!sy||sx&&Math.abs(u/f.w)>Math.abs(v/f.h)?w/f.w:h/f.h))
   w=f.w*scale;h=f.h*scale
 }
 const [x,y]=rotatePoint((w-f.w)*sx/2,(h-f.h)*sy/2,f.angle*deg)
 for(const [a,q] of snap){
   a.x=f.x+x+(q.x-f.x)*w/f.w;a.y=f.y+y+(q.y-f.y)*h/f.h
   a.w=Math.min(8192,Math.max(1,q.w*w/f.w));a.h=Math.min(8192,Math.max(1,q.h*h/f.h))
   if(q.kind==='T'){
     if(sx&&!sy&&!ratio){a.wrap=true;a.w=Math.min(8192,Math.max(16,layoutText(q).w*w/f.w))}
     else a.size=Math.min(500,Math.max(1,q.size*h/f.h))
   }
 }
}
function startEdit(a){
 if(!a||a.kind!=='T'||a.locked)return
 const {w,h}=dims(a),field=el('textarea',$('art'))
 inlineEditor=field;field.id='inlineText';field.value=a.label;field.setAttribute('aria-label','Текст на холсте')
 Object.assign(field.style,{left:a.x*k+'px',top:a.y*k+'px',width:Math.max(100,w*k+22)+'px',height:Math.max(42,h*k+22)+'px',fontSize:Math.max(14,a.size*k)+'px',fontFamily:familyOf(a),textAlign:a.align||'center',transform:'translate(-50%,-50%) rotate('+(a.angle||0)+'deg)'})
 field.onpointerdown=e=>e.stopPropagation()
 field.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){field.value=a.label;field.blur()}if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();field.blur()}}
 field.onblur=()=>{
   inlineEditor=null;field.remove()
   if(field.value===a.label)return
   const old=a.label,next=field.value
   change(()=>{remapText(a,old,next);a.label=next})
 }
 field.focus({preventScroll:true});field.select()
}
zone.ondblclick=e=>{if(!pen&&!editing&&!e.target.closest('nav,.grip,textarea,.sheetPreview')){const {x,y}=point(e);startEdit(targetAt(x,y))}}
zone.onpointerdown=e=>{
 if(!p||e.button>1||e.target.closest('nav,.sheetPreview,#hint,textarea'))return
 if(inlineEditor)inlineEditor.blur()
 document.activeElement?.blur();hide();boardFocus=false
 const {x,y}=point(e)
 if(mode==='comment'){setMode('select');addNote(x,y);return}
 if(!space&&vectorDown(e,x,y))return
 const grip=e.target.dataset.grip
 const hit=targetAt(x,y)
 const start={x,y,clientX:e.clientX,clientY:e.clientY}
 if(space||e.button===1)drag={...start,type:'hand',offset:[...pan]}
 else if(mode!=='select')drag={...start,type:'create',mode}
 else if(grip){
   const [sx,sy]=grip.split(',').map(Number)
   drag={...start,type:sy===-2?'turn':'resize',sx,sy,f:selectionFrame(),snap:editable().map(a=>[a,{...a}])}
 }else if(hit){
   if(e.shiftKey){selectLayer(hit,true);return}
   if(!multi.has(hit.id))pick([hit])
   selected=hit.id;drag={...start,type:'move',ox:hit.x,oy:hit.y};render()
 }else{
   if(!e.shiftKey)clearSelection()
   drag={...start,type:'select',prior:chosenLayers()};render()
 }
 zone.setPointerCapture(e.pointerId)
}
function dragBox(d,e){
 const q=point(e);let w=q.x-d.x,h=q.y-d.y
 if(e.shiftKey&&d.type==='create'){const m=Math.max(Math.abs(w),Math.abs(h));w=Math.sign(w||1)*m;h=Math.sign(h||1)*m}
 return {x:d.x+w/2,y:d.y+h/2,w:Math.abs(w),h:Math.abs(h)}
}
zone.onpointermove=e=>{
 if(vectorMove(e)||!drag)return
 const d=drag,dx=e.clientX-d.clientX,dy=e.clientY-d.clientY
 if(!d.changed&&Math.hypot(dx,dy)<2)return
 if(!d.changed&&['move','turn','resize'].includes(d.type))remember()
 d.changed=true
 if(d.type==='hand'){pan=[d.offset[0]+dx,d.offset[1]+dy];layout();return}
 if(['select','create'].includes(d.type)){
   const f=dragBox(d,e)
   marquee.hidden=false
   Object.assign(marquee.style,{left:(f.x-f.w/2)*k+'px',top:(f.y-f.h/2)*k+'px',width:f.w*k+'px',height:f.h*k+'px',borderRadius:d.mode==='oval'?'50%':'0'})
   if(d.type==='select'){
     pick([...d.prior,...bounds.filter(({a})=>{const b=extent(a);return !a.locked&&b.r>=f.x-f.w/2&&b.l<=f.x+f.w/2&&b.b>=f.y-f.h/2&&b.t<=f.y+f.h/2}).map(v=>v.a)])
     showFrame()
   }
   return
 }
 if(d.type==='resize')reshape(d.f,d.snap,d.sx,d.sy,dx/k,dy/k,e.shiftKey)
 if(d.type==='turn'){
   const f=d.f,q=point(e)
   let t=Math.atan2(q.y-f.y,q.x-f.x)-Math.atan2(d.y-f.y,d.x-f.x)
   if(e.shiftKey)t=(Math.round((t/deg+f.angle)/15)*15-f.angle)*deg
   for(const [a,b] of d.snap){
     const [x,y]=rotatePoint(b.x-f.x,b.y-f.y,t)
     a.x=f.x+x;a.y=f.y+y;a.angle=(((b.angle||0)+t/deg+540)%360+360)%360-180
   }
 }
 if(d.type==='move'){
   desk.marks=[]
   const mx=magnet('x',d.ox+dx/k,e.altKey)-item().x,my=magnet('y',d.oy+dy/k,e.altKey)-item().y
   for(const a of editable()){a.x+=mx;a.y+=my}
 }
 draw()
}
zone.onpointerup=e=>{
 if(vectorUp()||!drag)return
 const d=drag;drag=null;marquee.hidden=true
 if(d.type==='create'){
   const f=dragBox(d,e),kind={rect:'R',oval:'O',text:'T'}[d.mode]
   const a={id:uuid(),kind,x:f.x,y:f.y,w:Math.min(8192,f.w||120),h:Math.min(8192,f.h||120),label:kind==='T'?uiText('Текст'):'',ink:kind==='T'?'20232A':'227AF5',size:48,tracking:0}
   if(kind==='T'&&f.w>16)a.wrap=true
   a.w=Math.max(1,a.w);a.h=Math.max(1,a.h)
   setMode('select');change(()=>{board().items.push(a);pick([a])})
   if(kind==='T')startEdit(a)
 }else if(d.type==='select')render()
 else if(d.changed&&d.type!=='hand'){desk.marks=[];arrange(board());render();commit()}
}
zone.onpointercancel=()=>{if(drag?.changed&&['move','resize','turn'].includes(drag.type))$('undo').click();drag=null;gesture=null;marquee.hidden=true}
function copyLayers(){clipboardLayers=structuredClone(chosenLayers());status('Скопировано слоёв: '+clipboardLayers.length)}
function pasteLayers(list=clipboardLayers){
 if(!list.length||board().items.length+list.length>3000)return
 const groupNames=new Map(),used=new Set(board().items.map(a=>a.folder?.split('/')[0]))
 const rows=structuredClone(list)
 for(const a of rows){
   a.id=uuid();a.x+=20;a.y+=20;delete a.locked;delete a.group
   if(a.folder){
     const parts=a.folder.split('/'),key=parts[0]
     if(!groupNames.has(key)){let n=1;while(used.has(key+' '+n))n++;groupNames.set(key,key+' '+n);used.add(key+' '+n)}
     parts[0]=groupNames.get(key);a.folder=parts.join('/')
   }
 }
 if(!photoFits({...p,boards:p.boards.map(b=>b===board()?{...b,items:b.items.concat(rows)}:b)}))return status('Для копии недостаточно места')
 change(()=>{board().items.push(...rows);pick(rows)})
}
function deleteBoard(){
 if(p.boards.length<2)return status('В проекте должна остаться одна область')
 const i=p.active,b=board()
 change(()=>{
   for(const q of p.boards)for(const a of q.items)if(b.screenID&&a.linkTo===b.screenID)delete a.linkTo
   if(p.deck&&p.deck.master>=i)p.deck.master=p.deck.master===i||p.boards.length===2?-1:p.deck.master-1
   p.boards.splice(i,1);p.active=Math.min(i,p.boards.length-1);clearSelection();boardFocus=false
 });fit()
}
function order(front){
 const list=editable(),other=board().items.filter(a=>!list.includes(a))
 change(()=>board().items=front?[...other,...list]:[...list,...other])
}
function popup(e,items){
 e.preventDefault();menu?.remove();menu=el('div',document.body);menu.className='quickMenu'
 for(const [title,fn] of items)button(menu,title,()=>{menu.remove();fn()})
 menu.style.left=Math.min(e.clientX,innerWidth-menu.offsetWidth-6)+'px'
 menu.style.top=Math.max(0,Math.min(e.clientY,innerHeight-menu.offsetHeight-6))+'px'
}
document.addEventListener('pointerdown',e=>{if(!menu?.contains(e.target))menu?.remove()},true)
function context(e,a){
 if(a&&!multi.has(a.id))selectLayer(a,false)
 const options=[]
 if(item())options.push(['Копировать',copyLayers],['Дублировать',()=>pasteLayers(chosenLayers())],['На передний план',()=>order(true)],['На задний план',()=>order(false)])
 if(clipboardLayers.length)options.push(['Вставить',()=>pasteLayers()])
 if(multi.size>1)options.push(['Сгруппировать',groupLayers])
 if(item())options.push(['Удалить',removeLayers])
 if(options.length)popup(e,options)
}
zone.oncontextmenu=e=>{if(!p||inlineEditor)return;const q=point(e);context(e,targetAt(q.x,q.y))}
function isTyping(e){return e.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]')}
window.addEventListener('keydown',e=>{
 if(!p||isTyping(e)||e.isComposing||drag||gesture)return
 const mod=e.ctrlKey||e.metaKey,key=e.code
 let action
 if(key==='Escape'){menu?.remove();setMode('select');return}
 if(key==='Space'&&!mod)action=()=>{space=true;syncTools()}
 else if(!mod&&!e.altKey&&['KeyR','KeyV','KeyO','KeyT'].includes(key))action=()=>setMode(({KeyR:'rect',KeyV:'select',KeyO:'oval',KeyT:'text'})[key])
 else if(pen||editing)return
 else if(mod){
   action=({KeyA:()=>{pick(board().items.filter(a=>!a.locked&&!a.hidden));window.getSelection()?.removeAllRanges();render()},KeyC:copyLayers,KeyV:()=>pasteLayers(),KeyD:()=>pasteLayers(chosenLayers()),KeyG:groupLayers,KeyZ:()=>$(e.shiftKey?'redo':'undo').click()})[key]
 }else if(['Delete','Backspace'].includes(key)&&!e.repeat)action=()=>{if(item())removeLayers();else if(boardFocus)deleteBoard()}
 else if(key.startsWith('Arrow')&&editable().length)action=()=>change(()=>{
   const step=e.shiftKey?10:1
   for(const a of editable()){a.x+=step*((key==='ArrowRight')-(key==='ArrowLeft'));a.y+=step*((key==='ArrowDown')-(key==='ArrowUp'))}
 })
 if(action){e.preventDefault();e.stopImmediatePropagation();action()}
},true)
window.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;syncTools()}})
window.addEventListener('blur',()=>{space=false;syncTools()})
function renameRow(row,value,fn){
 const input=el('input',row.parentElement);input.value=value;row.hidden=true;row.style.display='none'
 input.className='renameRow';input.focus();input.select()
 input.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){input.value=value;input.blur()}if(e.key==='Enter')input.blur()}
 input.onblur=()=>{const s=input.value.trim().slice(0,100);if(s&&s!==value)change(()=>fn(s));else render()}
}
let lastClick={}
function secondClick(id){
 const now=performance.now(),second=lastClick.id===id&&now-lastClick.time<440
 lastClick=second?{}:{id,time:now}
 return second
}
function layerActions(row,a,name){
 const wrapper=el('div',row.parentElement);wrapper.className='layerLine';wrapper.append(row)
 row.onclick=e=>{
   if(!e.shiftKey&&secondClick(a.id))return renameRow(row,name,s=>a.layerName=s)
   selectLayer(a,e.shiftKey);boardFocus=false
 }
 row.oncontextmenu=e=>context(e,a)
 for(const [prop,caption,path] of [['hidden',a.hidden?'Показать':'Скрыть','M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],['locked',a.locked?'Открепить':'Закрепить','M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3']]){
   const icon=button(wrapper,'',()=>change(()=>a[prop]=!a[prop]),!!a[prop])
   icon.innerHTML=lineIcon(path+(a.hidden&&prop==='hidden'?' M3 3l18 18':''));icon.title=caption;icon.setAttribute('aria-label',caption+' · '+name)
 }
 row.draggable=true
 row.ondragstart=e=>{e.dataTransfer.setData('text/forma',a.id);lastClick={}}
 wrapper.ondragover=e=>{e.preventDefault();wrapper.classList.add('over')}
 wrapper.ondragleave=()=>wrapper.classList.remove('over')
 wrapper.ondrop=e=>{
   e.preventDefault();wrapper.classList.remove('over')
   const list=board().items,v=list.find(q=>q.id===e.dataTransfer.getData('text/forma'))
   if(!v||v===a||v.locked)return
   const below=e.clientY>wrapper.getBoundingClientRect().top+wrapper.offsetHeight/2
   change(()=>{list.splice(list.indexOf(v),1);list.splice(list.indexOf(a)+(below?0:1),0,v)})
 }
}
function boardRow(b,i){
 const name=b.screenName||'Область '+(i+1),wrap=el('div',$('boards'));wrap.className='boardLine'
 const row=button(wrap,name,()=>{if(secondClick(b))return renameRow(row,name,s=>b.screenName=s);switchBoard(i);boardFocus=true},i===p.active,'▱')
 if(b.screenName)row.translate=false;row.title=name
 const del=button(wrap,'×',()=>{if(i!==p.active)switchBoard(i);deleteBoard()})
 del.setAttribute('aria-label','Удалить область '+name);del.title='Удалить область';del.disabled=p.boards.length===1
}
function numeric(parent,label,value,set,min=-100000,max=100000){
 const n=el('input',el('label',parent,label));n.type='number';n.min=min;n.max=max;n.step='any';n.value=+value.toFixed(1)
 n.onchange=()=>{const v=Math.max(min,Math.min(max,Number(n.value)));if(Number.isFinite(v))change(()=>set(v))}
 return n
}
function dropChoice(root,label,options,current,run){
 const field=el('select',el('label',root,label))
 for(const [value,name] of options)el('option',field,name).value=value
 field.value=current
 field.onchange=()=>change(()=>run(field.value))
 return field
}
function alignObjects(axis,side){
 const list=editable(),frame=list.length===1?{l:0,t:0,r:canvas.width,b:canvas.height}:envelope(list)
 if(!frame)return
 const [start,end]=axis==='x'?['l','r']:['t','b']
 const pos=f=>side<0?f[start]:side>0?f[end]:(f[start]+f[end])/2
 change(()=>{
   if(side===2){
     list.sort((a,b)=>extent(a)[start]-extent(b)[start])
     const span=q=>extent(q)[end]-extent(q)[start]
     const gap=(frame[end]-frame[start]-list.reduce((s,q)=>s+span(q),0))/(list.length-1)
     let edge=frame[start]
     for(const q of list){q[axis]+=edge-extent(q)[start];edge+=span(q)+gap}
   }else for(const a of list)a[axis]+=pos(frame)-pos(extent(a))
 })
}
function geometryPanel(r,a){
 const f=selectionFrame()||{...a,angle:a.angle||0},all=editable()
 el('b',r,multi.size>1?'Выделено слоёв · '+multi.size:'Положение и размер')
 const bar=el('div',r);bar.className='alignBar'
 for(const [axis,names] of [['x',['Слева','По центру X','Справа','Равные интервалы X']],['y',['Сверху','По центру Y','Снизу','Равные интервалы Y']]]){
   names.forEach((name,i)=>{
     const b=button(bar,'',()=>alignObjects(axis,i-1));b.title=name;b.setAttribute('aria-label',name)
     const x=[4,12,20][i]
     b.innerHTML=lineIcon(i===3?'M3 4v16M21 4v16M9 8v8m6-8v8':'M'+x+' 3v18M'+(x-6*i)+' 8h12M'+(x-3*i)+' 16h6')
     if(axis==='y')b.firstChild.style.transform='rotate(90deg)'
     b.disabled=i===3&&all.length<3
   })
 }
 const grid=el('div',r);grid.className='geoGrid'
 for(const axis of ['x','y'])numeric(grid,axis.toUpperCase(),f[axis],v=>all.forEach(q=>q[axis]+=v-f[axis]))
 for(const [key,label] of [['w','Ш'],['h','В']]){
   const b=numeric(grid,label,f[key],v=>{
     const snapshot=all.map(q=>[q,{...q}])
     const [dx,dy]=rotatePoint(key==='w'?v-f.w:0,key==='h'?v-f.h:0,f.angle*deg)
     reshape(f,snapshot,+(key==='w'),+(key==='h'),dx,dy,false)
     for(const [q] of snapshot){q.x-=dx/2;q.y-=dy/2}
   },1,8192)
   b.setAttribute('aria-label',key==='w'?'Ширина':'Высота')
 }
 numeric(grid,'°',a.angle||0,v=>a.angle=v,-360,360).setAttribute('aria-label','Поворот')
 numeric(grid,'%',(a.alpha??1)*100,v=>all.forEach(q=>q.alpha=v/100),0,100).setAttribute('aria-label','Непрозрачность, %')
 if(a.kind!=='I'&&!a.isMask){
   el('hr',r);el('b',r,'Заливка')
   const colorRow=(ink,alpha,update,remove)=>{
     const row=el('div',r);row.className='fillLine'
     const swatch=el('input',row);swatch.type='color';swatch.value='#'+ink;swatch.setAttribute('aria-label','Цвет')
     const hex=el('input',row);hex.value=ink;hex.setAttribute('aria-label','HEX');hex.maxLength=7
     function apply(value){
       const v=value.trim().replace(/^#/,'').toUpperCase()
       if(!/^[0-9A-F]{6}$/.test(v)){hex.value=ink;status('HEX должен содержать 6 символов, например 107AFF');return}
       change(()=>update(v,alpha))
     }
     hex.onchange=()=>apply(hex.value);swatch.onchange=()=>apply(swatch.value)
     numeric(row,'%',alpha*100,v=>update(ink,v/100),0,100).setAttribute('aria-label','Заливка, %')
     if(remove)button(row,'×',()=>change(remove)).title='Удалить заливку'
   }
   colorRow(a.ink,a.fillAlpha??1,(ink,alpha)=>{for(const q of all)if(q.kind!=='I'){q.ink=ink;q.fillAlpha=alpha}})
   if(isGraphic(a)){
     for(const [i,q] of (a.fills||[]).entries())colorRow(q.ink,q.alpha,(ink,alpha)=>Object.assign(q,{ink,alpha}),()=>a.fills.splice(i,1))
     button(r,'+ Заливка',()=>change(()=>{a.fills??=[];a.fills.push({ink:'FFFFFF',alpha:.3})})).disabled=a.fills?.length>=12
   }
 }
 if(a.kind==='R'){
   numeric(r,'Скругление',a.radius||0,v=>{a.radius=v;delete a.corners},0,4096)
   const details=el('details',r);el('summary',details,'Углы по отдельности');details.open=!!a.corners
   const corners=el('div',details);corners.className='geoGrid'
   ;['↖','↗','↘','↙'].forEach((name,i)=>numeric(corners,name,a.corners?.[i]??a.radius??0,v=>{a.corners??=Array(4).fill(a.radius||0);a.corners[i]=v},0,4096))
 }
}

const versionDB=()=>{
 if(!window.indexedDB)return Promise.reject(Error())
 return new Promise((ok,no)=>{
   const req=indexedDB.open('FormaVersions',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('timeline')
   req.onerror=()=>no(req.error);req.onsuccess=()=>ok(req.result)
 })
}
async function versions(id,store){
 const db=await versionDB()
 return new Promise((ok,no)=>{
   const tx=db.transaction('timeline',store?'readwrite':'readonly'),table=tx.objectStore('timeline')
   const q=table.get(id);let rows
   q.onsuccess=()=>{
     rows=q.result||[]
     if(store){
       rows.unshift({time:Date.now(),doc:store})
       rows.length=Math.min(rows.length,Math.max(1,Math.min(20,Math.floor(25000000/JSON.stringify(store).length))))
       table.put(rows,id)
     }
   }
   tx.oncomplete=()=>{db.close();ok(rows)}
   tx.onabort=()=>{db.close();no(tx.error)}
 })
}
function recordVersion(doc){versions(doc.id,doc).catch(()=>status('История недоступна в этом браузере'))}
async function openHistory(){
 const d=el('dialog',document.body);d.className='formatSheet'
 el('h2',d,'История версий')
 button(d,'Закрыть',()=>d.close());d.onclose=()=>d.remove()
 d.showModal()
 el('p',d,'Последние изменения на этом устройстве. Версия откроется отдельной копией.')
 try{
   const rows=await versions(p.id)
   if(!rows.length)el('p',d,'Пока нет сохранённых изменений.')
   for(const row of rows){
     button(d,new Date(row.time).toLocaleString(formaLocale)+' · '+row.doc.title,()=>{
       if(dirty||saving)return
       p=structuredClone(row.doc);d.close();dlg.close();create(true)
     })
   }
 }catch{el('p',d,'Браузер не разрешил доступ к истории.')}
}
const listBox=$('list'),searchProjects=document.createElement('input')
searchProjects.placeholder='Найти проект';searchProjects.type='search';searchProjects.setAttribute('aria-label',searchProjects.placeholder)
const projectBar=document.createElement('div');projectBar.className='projectBar'
listBox.before(projectBar);projectBar.append(searchProjects)
let showTrash=false,libraryRows=[]
const trash=button(projectBar,'Корзина',()=>{showTrash=!showTrash;trash.firstChild.textContent=showTrash?'К проектам':'Корзина';drawProjects(libraryRows)})
button(projectBar,'История версий',openHistory)
const projectNote=el('small',projectBar);projectNote.setAttribute('role','status')
searchProjects.oninput=()=>drawProjects(libraryRows)
async function archiveProject(entry){
 if(dirty||saving){projectNote.textContent='Дождись сохранения проекта.';return}
 try{
   const data=await (await fetch('/project/'+entry.id)).json()
   if(!data.project||!!data.project.archived!==!!entry.archived||entry.id===p.id&&rev!==data.revision)throw Error()
   data.project.archived=!data.project.archived
   const saved=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   if(!saved.ok)throw Error()
   if(entry.id===p.id&&data.project.archived){
     const next=libraryRows.find(q=>!q.archived&&q.id!==entry.id)
     if(next)await load(next.id);else create(false)
     if(!dlg.open)dlg.showModal()
   }
   listBox.dataset.version='';projectNote.textContent=data.project.archived?'Проект в корзине':'Проект восстановлен'
   await sync()
 }catch{projectNote.textContent='Проект изменился. Обнови список и повтори.'}
}
function drawProjects(rows){
 libraryRows=rows
 listBox.replaceChildren()
 const obs=new IntersectionObserver(entries=>{
   for(const rec of entries)if(rec.isIntersecting){
     const tile=rec.target;obs.unobserve(tile)
     fetch('/project/'+tile.dataset.id).then(r=>r.json()).then(async({project})=>{
       if(!tile.isConnected)return
       const b=project.boards[project.active]
       await slideReady(b);if(tile.isConnected)tile.prepend(slideCanvas(b,240))
     }).catch(()=>{})
   }
 },{root:dlg})
 for(const q of rows.filter(q=>!!q.archived===showTrash&&q.title.toLowerCase().includes(searchProjects.value.toLowerCase()))){
   const card=el('div',listBox);card.className='projectCard'
   const tile=button(card,q.title,()=>showTrash?archiveProject(q):load(q.id),q.id===p.id);tile.translate=false
   tile.dataset.id=q.id;obs.observe(tile)
   el('small',card,new Date(q.time).toLocaleDateString(formaLocale))
   const actions=el('details',card);el('summary',actions,'•••').setAttribute('aria-label','Меню проекта '+q.title)
   button(actions,showTrash?'Восстановить':'Удалить проект',()=>archiveProject(q))
 }
 if(!listBox.children.length)el('p',listBox,showTrash?'Корзина пуста':'Проекты не найдены')
}
function syncList(rows){
 const version=JSON.stringify(rows)
 if(dlg.open&&listBox.dataset.version!==version){listBox.dataset.version=version;drawProjects(rows)}
 return rows.filter(q=>!q.archived)
}
function constraints(r,a){
 const group=el('details',r);el('summary',group,'Привязка к краям')
 for(const [axis,start,end] of [['X','Слева','Справа'],['Y','Сверху','Снизу']]){
   const key='pin'+axis
   dropChoice(group,axis,[['','Масштабировать'],['start',start],['end',end],['both','Оба края'],['center','По центру']],a[key]||'',v=>editable().forEach(q=>{if(v)q[key]=v;else delete q[key]}))
 }
}
function pinObject(q,old,W,H,w,h){
 for(const [axis,key,delta] of [['x','w',w-W],['y','h',h-H]]){
   const mode=old['pin'+axis.toUpperCase()]
   if(!mode)continue
   q[axis]=old[axis]+delta*(mode==='start'?0:mode==='end'?1:.5)
   q[key]=Math.min(8192,Math.max(1,old[key]+(mode==='both'?delta:0)))
   if(old.kind==='T'){q.size=old.size;if(axis==='x'&&mode==='both')q.wrap=true}
 }
}
function flowPlus(r,rows,first){
 numeric(r,'Отступ от края, px',first.padding??0,val=>rows.forEach(q=>q.padding=val),0,4096)
 dropChoice(r,'Поперечная ось',[['center','Центр'],['start','Начало'],['end','Конец'],['stretch','Растянуть']],first.crossAlign||'center',v=>rows.forEach(q=>q.crossAlign=v))
 const seq=el('div',r)
 for(const q of rows){
   const wrap=el('div',seq);wrap.className='flowSeq'
   el('span',wrap,q.layerName||q.label||'Фигура')
   const move=button(wrap,'↑',()=>change(()=>{
     const list=board().items,i=list.indexOf(q),j=list.indexOf(rows[rows.indexOf(q)-1])
     ;[list[j],list[i]]=[list[i],list[j]]
   }));move.disabled=q===first;move.title='Передвинуть в начало на одну позицию'
 }
}
function componentLibrary(r,a,b){
 const catalog=[]
 for(const sheet of p.boards)for(const q of sheet.items)if(q.component&&!catalog.some(v=>v.component===q.component&&v.stateName===q.stateName))catalog.push(q)
 if(!a.component)button(r,'В библиотеку компонентов',()=>change(()=>{a.component=uuid();a.stateName='Основное'}))
 else{
   const state=el('input',el('label',r,'Состояние'));state.value=a.stateName||'Основное';state.maxLength=60
   state.onchange=()=>change(()=>a.stateName=state.value.trim()||'Основное')
   button(r,'Новое состояние',()=>change(()=>{
     const q={...structuredClone(a),id:uuid(),stateName:'Вариант '+(catalog.length+1),x:a.x+32,y:a.y+32}
     b.items.push(q);pick([q])
   }))
 }
 if(catalog.length){
   const select=el('select',el('label',r,'Компоненты проекта'))
   catalog.forEach((q,i)=>el('option',select,(q.layerName||q.label||'Компонент '+(i+1))+' · '+(q.stateName||'Основное')).value=i)
   button(r,'Заменить экземпляр',()=>change(()=>{
     const q={...structuredClone(catalog[select.value]),id:a.id,x:a.x,y:a.y,folder:a.folder,linkTo:a.linkTo}
     b.items[b.items.indexOf(a)]=q
   }))
   button(r,'Вставить экземпляр',()=>change(()=>{
     const q={...structuredClone(catalog[select.value]),id:uuid(),x:canvas.width/2,y:canvas.height/2,folder:'',locked:false,hidden:false}
     b.items.push(q);pick([q])
   }))
 }
}
function arrows(c){
 if(!desk.arrows||!p)return
 const pos=positions(),base=pos.centers[p.active]
 c.save();c.strokeStyle='#006afa';c.fillStyle=c.strokeStyle;c.lineWidth=2
 for(const [i,b] of p.boards.entries())for(const a of b.items){
   if(!a.linkTo||a.hidden)continue
   const j=p.boards.findIndex(q=>q.screenID===a.linkTo)
   if(j<0||j===i)continue
   const sign=j>i?1:-1
   const x=(canvas.width/2+pos.centers[i]-base-sheetW(b)/2+a.x)*k,y=(canvas.height/2-sheetH(b)/2+a.y)*k
   const X=(canvas.width/2+pos.centers[j]-base-sign*sheetW(p.boards[j])/2)*k,Y=canvas.height*k/2
   c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill()
   c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x+sign*90,y,X-sign*90,Y,X,Y);c.stroke()
   c.beginPath();c.moveTo(X,Y);c.lineTo(X-sign*10,Y+5);c.lineTo(X-sign*10,Y-5);c.fill()
 }
 c.restore()
}
function comments(){
 const d=el('dialog',document.body);d.className='formatSheet';d.setAttribute('aria-label','Комментарии')
 const b=board()
 function list(){
   d.replaceChildren()
   el('h2',d,'Комментарии')
   button(d,'Поставить отметку',()=>{d.close();setMode('comment');status('Нажми в нужном месте холста')})
   for(const q of b.notes||[]){
     el('p',d,(q.done?'✓ ':'')+q.text+' · '+new Date(q.time).toLocaleString(formaLocale))
     button(d,q.done?'Открыть снова':'Решено',()=>{change(()=>q.done=!q.done);list()})
   }
   button(d,'Закрыть',()=>d.close())
 }
 list();d.onclose=()=>d.remove();d.showModal()
}
function addNote(x,y){
 const d=el('dialog',document.body);d.className='formatSheet'
 el('h2',d,'Комментарий')
 const field=el('textarea',d);field.placeholder='Что нужно изменить?';field.maxLength=1400
 button(d,'Добавить комментарий',()=>{
   if(!field.value.trim())return
   change(()=>{const b=board();b.notes??=[];b.notes.push({id:uuid(),text:field.value.trim(),x,y,done:false,time:Date.now()})});d.close()
 })
 button(d,'Закрыть',()=>d.close());d.onclose=()=>d.remove();d.showModal()
}
function notePins(){
 $('art').querySelectorAll('.pinNote').forEach(n=>n.remove())
 for(const [i,n] of (board().notes||[]).entries())if(!n.done){
   const btn=button($('art'),String(i+1),comments);btn.title=n.text;btn.className='pinNote'
   btn.onpointerdown=e=>e.stopPropagation()
   Object.assign(btn.style,{left:n.x*k+'px',top:n.y*k+'px'})
 }
}
document.addEventListener('pointerdown',e=>{
 if(e.shiftKey||!e.target.closest('.boardLine,.layerLine'))lastClick={}
 if(!e.target.closest('#boards'))boardFocus=false
},true)
window.addEventListener('keydown',()=>{lastClick={}},true)

function collaboration(){
 const modal=el('dialog',document.body);modal.className='formatSheet'
 el('h2',modal,'Совместная работа')
 el('p',modal,'Ссылка на 24 часа даёт доступ ко всем слоям, фотографиям и правкам одного проекта. Открыть её смогут пользователи с доступом к сайту Forma. Новая ссылка заменит предыдущую.')
 const output=el('textarea',modal);output.readOnly=true;output.hidden=true;output.setAttribute('aria-label','Ссылка для редактора')
 const note=el('p',modal);note.setAttribute('role','status')
 async function share(revoke){
   if(saving||dirty){note.textContent='Сначала сохрани текущий проект.';return}
   try{
     const res=await fetch('/invite',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:p.id,revoke})})
     if(!res.ok)throw Error()
     const d=await res.json()
     output.hidden=revoke
     output.value=revoke?'':location.origin+'/#share='+d.token
     if(!revoke){output.focus();output.select()}
     note.textContent=revoke?'Доступ по ссылке закрыт.':'Скопируй ссылку и передай её редактору лично.'
   }catch{note.textContent='Не удалось изменить доступ.'}
 }
 button(modal,'Создать ссылку для редактирования',()=>share(false))
 button(modal,'Отозвать ссылку',()=>share(true))
 button(modal,'Закрыть',()=>modal.close())
 modal.onclose=()=>modal.remove();modal.showModal()
}
if(location.protocol==='https:'&&!guestToken)button(projectBar,'Пригласить редактора',collaboration)
async function refreshGuest(){
 if(dirty||saving||drag||inlineEditor||document.querySelector('dialog[open]')||document.activeElement.matches('input,textarea,select'))return
 const previous=rev
 const res=await fetch('/shared',{headers:{'X-Forma-Invite':guestToken}})
 if(!res.ok){status('Доступ закрыт или срок ссылки истёк');return}
 const data=await res.json()
 if(previous===data.revision||rev!==previous||dirty||saving||drag||inlineEditor)return
 const fresh=!p
 p=data.project;rev=data.revision;past=[];future=[];clearSelection();render();if(fresh)fit()
 status('Общий проект')
}
if(guestToken){
 $('projects').disabled=true
 $('projects').querySelector('span').textContent='Общий проект'
 $('incoming').hidden=true
}
