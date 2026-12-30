figma.showUI(__html__,{width:390,height:394,themeColors:true})
const warnings=new Set()
const warn=s=>warnings.add(s)
const uuid=()=>'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>(c==='x'?Math.random()*16|0:Math.random()*4|8).toString(16).toUpperCase())
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n))
function check(ok,msg){if(!ok)throw Error(msg)}
function rgb(s){
 check(/^[0-9a-f]{6}$/i.test(s),'Некорректный цвет слоя')
 const n=parseInt(s,16);return {r:(n>>16)/255,g:((n>>8)&255)/255,b:(n&255)/255}
}
function hex(c){return [c.r,c.g,c.b].map(v=>('0'+Math.round(v*255).toString(16)).slice(-2)).join('').toUpperCase()}
const solid=color=>({type:'SOLID',color:rgb(color)})
function fills(a){
 if(a.noFill)return []
 if(a.kind==='I')return [{type:'IMAGE',imageHash:figma.createImage(figma.base64Decode(a.data)).hash,scaleMode:'FILL'}]
 if(!a.endInk)return [solid(a.ink)]
 const stops=a.midInk?[a.ink,a.midInk,a.endInk]:[a.ink,a.endInk]
 return [{type:a.radial?'GRADIENT_RADIAL':'GRADIENT_LINEAR',gradientTransform:a.radial?[[1,0,-.5],[0,1,0]]:[[.5,.5,0],[-.5,.5,.5]],gradientStops:stops.map((s,i)=>({position:i/(stops.length-1),color:Object.assign(rgb(s),{a:1})}))}]
}
function effects(a){
 const fx=[]
 function shadow(type,r,x,y,ink,alpha){
   if(r>0)fx.push({type,radius:r,offset:{x,y},color:Object.assign(rgb(ink),{a:alpha}),visible:true,blendMode:'NORMAL'})
 }
 shadow('DROP_SHADOW',a.blur,a.shadowX||0,a.shadowY==null?a.blur/2:a.shadowY,a.shadowInk||'000000',a.shadowOpacity==null ? 0.32 :a.shadowOpacity)
 shadow('INNER_SHADOW',a.inner,0,0,'000000',.55)
 shadow('DROP_SHADOW',a.light,0,0,a.glow||a.ink,.8)
 for(const pair of [['LAYER_BLUR',a.softness],['BACKGROUND_BLUR',a.glass]])if(pair[1]>0)fx.push({type:pair[0],radius:pair[1],visible:true})
 return fx
}
function pathData(points,a){
 const point=(p,j)=>[(p[0]+(j?p[j]:0))*a.w,(p[1]+(j?p[j+1]:0))*a.h].map(n=>Number(n.toFixed(5))).join(' ')
 let d='M '+point(points[0])
 for(let i=1;i<points.length+(a.openPath?0:1);i++){
   const v=points[i%points.length]
   d+=' C '+point(points[i-1],4)+' '+point(v,2)+' '+point(v)
 }
 return d+(a.openPath?'':' Z')
}
let fonts,loaded
async function fontFor(family,bold,italic){
 const match=f=>f.family.toLowerCase()===family.toLowerCase()
 const style=f=>/bold|black|heavy/i.test(f.style)===bold&&/italic|oblique/i.test(f.style)===italic
 let f=fonts.find(f=>match(f)&&style(f))||fonts.find(match)
 if(!f){warn('Недоступные шрифты заменены.');f=fonts.find(f=>f.family==='Inter'&&style(f))||{family:'Inter',style:'Regular'}}
 const id=f.family+'#'+f.style
 if(!loaded.has(id)){await figma.loadFontAsync(f);loaded.add(id)}
 return f
}
async function layer(parent,a){
 check(['T','O','V','R','I'].includes(a.kind),'Неизвестный тип слоя')
 const n=a.kind==='T'?figma.createText():a.kind==='O'?figma.createEllipse():a.kind==='V'?figma.createVector():figma.createRectangle()
 parent.appendChild(n)
 n.name=a.layerName||a.label||({O:'Эллипс',R:'Прямоугольник',I:'Фото',V:'Контур',T:'Текст'})[a.kind]
 if(a.kind==='V')n.vectorPaths=[{windingRule:'EVENODD',data:a.curves.map(q=>pathData(q,a)).join(' ')}]
 n.strokes=[]
 if(a.kind==='T'){
   const family=a.family||'Helvetica Neue',bold=a.weight!==false,italic=!!a.italic
   n.fontName=await fontFor(family,bold,italic);n.fontSize=a.size;n.characters=a.label
   n.textAlignHorizontal=(a.align||'center').toUpperCase()
   n.letterSpacing={unit:'PIXELS',value:a.tracking==null?-a.size*.045:a.tracking}
   n.lineHeight={unit:'PIXELS',value:Math.max(1,a.size*1.15+(a.leading||0))}
   if(a.wrap){n.textAutoResize='HEIGHT';n.resize(a.w,Math.max(1,n.height))}
   else n.textAutoResize='WIDTH_AND_HEIGHT'
 }else n.resize(a.w,a.h)
 n.fills=fills(a)
 if(a.kind==='T')for(const r of a.runs||[]){
   if(r.ink)n.setRangeFills(r.start,r.end,[solid(r.ink)])
   if(r.weight!=null||r.italic!=null)n.setRangeFontName(r.start,r.end,await fontFor(a.family||'Helvetica Neue',r.weight==null?bold:r.weight,r.italic==null?italic:r.italic))
 }
 if(a.line){n.strokes=[solid(a.stroke||'212323')];n.strokeWeight=a.line;n.strokeAlign='CENTER'}
 if(a.radius&&'cornerRadius' in n)n.cornerRadius=a.radius
 if(a.grain||a.isMask||a.arc||a.wave||a.secondShadow||a.stretch)warn('Маски, фактуры, изгибы текста и дополнительные эффекты требуют проверки.')
 if(a.blend&&['screen','multiply','overlay','difference'].includes(a.blend))n.blendMode=a.blend.toUpperCase()
 n.effects=effects(a)
 n.opacity=a.alpha==null?1:a.alpha
 n.visible=!a.hidden
 const t=(a.angle||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
 n.relativeTransform=[[c,-s,a.x-c*n.width/2+s*n.height/2],[s,c,a.y-s*n.width/2-c*n.height/2]]
 n.locked=!!a.locked
 return n
}
async function incoming(doc){
 check(doc&&Array.isArray(doc.boards)&&doc.boards.length&&doc.boards.length<=100,'Выбери проект .forma.json')
 fonts=(await figma.listAvailableFontsAsync()).map(x=>x.fontName);loaded=new Set()
 const frames=[],center=figma.viewport.center
 let x=center.x+100
 try{
   for(const [i,b] of doc.boards.entries()){
     check(Array.isArray(b.items)&&b.items.length<=3000,'Слишком много слоёв')
     const f=figma.createFrame();frames.push(f)
     f.resize(b.width||1080,b.height||1350);f.x=x;f.y=center.y-f.height/2;x+=f.width+100
     f.name=b.screenName||doc.title+' · '+(i+1);f.fills=[solid(b.paper)]
     const groups=new Map()
     for(const a of b.items){
       const n=await layer(f,a)
       const path=(a.folder||(a.group?'Группа '+a.group.slice(0,6):'')).split('/').filter(Boolean)
       let key=''
       for(const part of path){
         key+='/'+part
         if(!groups.has(key))groups.set(key,[])
         groups.get(key).push(n)
       }
     }
     for(const key of Array.from(groups.keys()).reverse()){
       const roots=new Set()
       for(let node of groups.get(key)){while(node.parent!==f)node=node.parent;roots.add(node)}
       const group=figma.group(Array.from(roots),f);group.name=key.split('/').pop()
     }
   }
   figma.currentPage.selection=frames;figma.viewport.scrollAndZoomIntoView(frames)
   return 'Добавлено фреймов: '+frames.length+'.'
 }catch(e){for(const f of frames)if(!f.removed)f.remove();throw e}
}
function contours(n){
 const net=n.vectorNetwork,edges=net.segments.slice(),parts=[]
 let open
 while(edges.length){
   const first=edges.shift(),start=first.start
   let edge=first
   const point=i=>[net.vertices[i].x/n.width,net.vertices[i].y/n.height,0,0,0,0]
   const points=[point(start)]
   while(edge){
     const last=points[points.length-1],end=edge.end===start?points[0]:point(edge.end)
     if(edge.tangentStart){last[4]=edge.tangentStart.x/n.width;last[5]=edge.tangentStart.y/n.height}
     if(edge.tangentEnd){end[2]=edge.tangentEnd.x/n.width;end[3]=edge.tangentEnd.y/n.height}
     if(edge.end===start)break
     points.push(end)
     const next=edges.findIndex(q=>q.start===edge.end)
     if(next<0)break
     edge=edges.splice(next,1)[0]
   }
   const unclosed=edge.end!==start
   if(open!=null&&open!==unclosed||points.length<2||points.length>4096||points.some(p=>p.some(v=>!Number.isFinite(v)||Math.abs(v)>100)))return null
   open=unclosed;parts.push(points)
 }
 return parts.length&&parts.length<=512?{curves:parts,openPath:open}:null
}
function visiblePaint(v){return Array.isArray(v)?v.filter(f=>f.visible!==false):[]}
function translateEffects(a,n){
 for(const fx of n.effects||[]){
   if(!fx.visible)continue
   const r=clamp(fx.radius||0,0,200)
   if(fx.type==='LAYER_BLUR')a.softness=r
   else if(fx.type==='BACKGROUND_BLUR')a.glass=r
   else if(fx.type==='INNER_SHADOW')a.inner=r
   else if(fx.type==='DROP_SHADOW'&&!a.blur){
     a.blur=r;a.shadowX=clamp(fx.offset.x,-8192,8192);a.shadowY=clamp(fx.offset.y,-8192,8192);a.shadowInk=hex(fx.color);a.shadowOpacity=fx.color.a
   }else warn('Часть эффектов упрощена.')
 }
}
async function outgoing(nodes,title){
 check(nodes.length&&nodes.length<=100,'Выдели от 1 до 100 фреймов или слоёв.')
 const doc={id:uuid(),title:title.slice(0,200),active:0,boards:[]}
 const frames=nodes.every(n=>n.type==='FRAME'||n.type==='COMPONENT')
 for(const root of frames?nodes:[null]){
   const list=root?root.children:nodes
   const boxes=list.map(n=>n.absoluteBoundingBox).filter(Boolean)
   check(root||boxes.length,'Не удалось определить размер выделения')
   const left=root?0:Math.min(...boxes.map(b=>b.x)),top=root?0:Math.min(...boxes.map(b=>b.y))
   const W=root?root.width:Math.max(...boxes.map(b=>b.x+b.width))-left
   const H=root?root.height:Math.max(...boxes.map(b=>b.y+b.height))-top
   check(W<=8192&&H<=8192,'Максимальный размер экрана Forma — 8192 пикс.')
   const bg=root&&visiblePaint(root.fills)[0]
   const b={screenName:root?root.name:'Выделение',width:Math.max(16,Math.round(W)),height:Math.max(16,Math.round(H)),paper:bg&&bg.type==='SOLID'?hex(bg.color):'FFFFFF',items:[]}
   doc.boards.push(b)
   const base=root?root.absoluteTransform:[[1,0,left],[0,1,top]]
   function relative(x,y){
     const dx=x-base[0][2],dy=y-base[1][2]
     return [dx*base[0][0]+dy*base[1][0],dx*base[0][1]+dy*base[1][1]]
   }
   async function visit(n,folder,hidden,locked){
     const isContainer=['INSTANCE','FRAME','GROUP','COMPONENT','COMPONENT_SET','SECTION'].includes(n.type)
     const paints=visiblePaint(n.fills),fill=paints[0],stroke=visiblePaint(n.strokes)[0]
     if(paints.length>1)warn('На слоях с несколькими заливками сохранена одна.')
     const t=n.absoluteTransform
     const pos=relative(t[0][2]+(t[0][0]*n.width+t[0][1]*n.height)/2,t[1][2]+(t[1][0]*n.width+t[1][1]*n.height)/2)
     const ang=Math.atan2(t[1][0],t[0][0])-Math.atan2(base[1][0],base[0][0])
     const a={id:uuid(),layerName:n.name||'Слой',kind:'R',label:'',x:pos[0],y:pos[1],angle:ang*180/Math.PI,w:clamp(n.width,1,8192),h:clamp(n.height,1,8192),size:48,ink:'000000',alpha:n.opacity==null?1:n.opacity,hidden:hidden||!n.visible,locked:locked||!!n.locked}
     if(folder)a.folder=folder
     if(['SCREEN','MULTIPLY','OVERLAY','DIFFERENCE'].includes(n.blendMode))a.blend=n.blendMode.toLowerCase()
     if(n.isMask||n.layoutMode&&n.layoutMode!=='NONE'||n.type==='INSTANCE')warn('Компоненты, маски и Auto Layout перенесены как обычные слои.')
     if(isContainer){
       const path=(folder?folder+'/':'')+(n.name.trim().replace(/\//g,'–')||'Группа')
       const next=path.split('/').slice(0,8).join('/')
       if(fill||stroke){a.folder=next;a.layerName+=' · фон'}
       if(!fill&&!stroke){for(const c of n.children)await visit(c,next,a.hidden,a.locked);return}
     }
     let raster=false
     if(n.type==='TEXT'){
       a.kind='T';a.label=n.characters
       const runs=n.getStyledTextSegments(['fontName','fontSize','fills'])
       const first=runs[0]
       if(first){
         a.family=first.fontName.family;a.size=clamp(first.fontSize,1,500)
         a.runs=runs.map(r=>{
           const paint=visiblePaint(r.fills)[0]
           const span={start:r.start,end:r.end,weight:/bold|heavy|black/i.test(r.fontName.style),italic:/italic|oblique/i.test(r.fontName.style)}
           if(paint&&paint.type==='SOLID')span.ink=hex(paint.color)
           if(r.fontSize!==first.fontSize||r.fontName.family!==a.family)warn('Для каждого текстового блока сохранён один шрифт и кегль.')
           return span
         })
         a.weight=a.runs[0].weight;a.italic=a.runs[0].italic
         if(a.runs[0].ink)a.ink=a.runs[0].ink
         if(a.runs.length===1)delete a.runs
         else check(a.runs.length<=512,'Раздели текст с более чем 512 фрагментами.')
       }
       a.align=n.textAlignHorizontal==='RIGHT'?'right':n.textAlignHorizontal==='CENTER'?'center':'left'
       a.wrap=n.textAutoResize!=='WIDTH_AND_HEIGHT'
       a.tracking=n.letterSpacing.unit==='PIXELS'?n.letterSpacing.value:0
       if(n.lineHeight.unit==='PIXELS')a.leading=n.lineHeight.value-a.size*1.15
     }else if(n.type==='ELLIPSE')a.kind='O'
     else if(n.type==='VECTOR'){
       const v=contours(n)
       if(v){Object.assign(a,v);a.kind='V'}else raster=true
     }else if(!isContainer&&n.type!=='RECTANGLE')raster=true
     if(!fill&&a.kind!=='T')a.noFill=true
     if(fill){
       if(fill.type==='SOLID')a.ink=hex(fill.color)
       else if(fill.type==='GRADIENT_LINEAR'||fill.type==='GRADIENT_RADIAL'){
         const stops=fill.gradientStops
         a.ink=hex(stops[0].color);a.endInk=hex(stops[stops.length-1].color);a.radial=fill.type==='GRADIENT_RADIAL'
         if(stops.length>2)a.midInk=hex(stops[Math.floor(stops.length/2)].color)
         warn('Проверь направление и оттенки градиентов.')
       }else if(!isContainer&&a.kind!=='T')raster=true
       else warn('Сложная заливка контейнера или текста упрощена.')
       if(fill.opacity!=null)a.alpha*=fill.opacity
     }
     if(typeof n.cornerRadius==='number')a.radius=n.cornerRadius
     if(stroke&&stroke.type==='SOLID'){a.stroke=hex(stroke.color);a.line=clamp(typeof n.strokeWeight==='number'?n.strokeWeight:1,0,200)}
     if(raster){
       const box=n.absoluteRenderBounds||n.absoluteBoundingBox
       if(box){
         const xy=relative(box.x+box.width/2,box.y+box.height/2)
         a.x=xy[0];a.y=xy[1];a.w=clamp(box.width,1,8192);a.h=clamp(box.height,1,8192)
       }
       a.angle=0;a.alpha=1;a.kind='I';a.data=figma.base64Encode(await n.exportAsync({format:'PNG'}))
       for(const k of ['curves','openPath','line','stroke','radius','noFill'])delete a[k]
       warn('Изображения и сложные объекты перенесены отдельными PNG-слоями.')
     }else translateEffects(a,n)
     b.items.push(a)
     if(isContainer)for(const child of n.children)await visit(child,a.folder,a.hidden,a.locked)
   }
   for(const n of list)await visit(n,'',false,false)
   check(b.items.length<=3000,'Не более 3000 слоёв на экран.')
   if(bg&&bg.type!=='SOLID')warn('Сложный фон корневого фрейма заменён белым.')
 }
 return doc
}
figma.ui.onmessage=async msg=>{
 warnings.clear()
 try{
   const result=msg.op==='import'?{message:await incoming(msg.doc)}:{doc:await outgoing(figma.currentPage.selection,figma.currentPage.selection.length===1?figma.currentPage.selection[0].name:figma.root.name)}
   figma.ui.postMessage(Object.assign(result,{notes:Array.from(warnings)}))
 }catch(e){figma.ui.postMessage({error:String(e.message||e)})}
}
