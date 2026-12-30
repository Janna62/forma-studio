$('importArt').onclick=()=>{dlg.close();$('image').click()}
const ps=new paper.PaperScope()
ps.setup(new ps.Size(1,1))
ps.settings.insertItems=false
const isGraphic=a=>['V','R','O'].includes(a.kind)
let pen=false,dots=[],gesture=null,editing='',activeNode=null
function dText(paths,open,w,h){
 const at=(v,j=0)=>[(v[0]-.5+(j?v[j]:0))*w,(v[1]-.5+(j?v[j+1]:0))*h].join(' ')
 return paths.map(c=>{
 if(!c.length)return ''
 let s='M'+at(c[0])
 for(let n=1;n<c.length+(open?0:1);n++){
 const v=c[n%c.length]
 s+='C'+at(c[n-1],4)+' '+at(v,2)+' '+at(v)
 }
 return s+(open?'':'Z')
 }).join('')
}
function shapePath(a){
 if(a.kind==='V')return new Path2D(dText(a.curves,a.openPath,a.w,a.h))
 const path=new Path2D()
 if(a.kind==='O')path.ellipse(0,0,a.w/2,a.h/2,0,0,Math.PI*2)
 else path.roundRect(-a.w/2,-a.h/2,a.w,a.h,a.corners||Math.max(a.radius||0,0))
 return path
}
function paintShape(a){
 const path=shapePath(a)
 if(a.glass){
 ctx.save();ctx.clip(path,'evenodd');const scale=Math.hypot(ctx.getTransform().a,ctx.getTransform().b);ctx.resetTransform();ctx.filter='blur('+a.glass*scale+'px)';ctx.drawImage(canvas,0,0);ctx.restore()
 }
 if(!a.noFill){ctx.save();if(a.glass)ctx.globalAlpha*=.24
 const opacity=ctx.globalAlpha
 ctx.globalAlpha=opacity*(a.fillAlpha??1);ctx.fill(path,'evenodd')
 for(const fill of a.fills||[]){ctx.shadowColor='transparent';ctx.globalAlpha=opacity*fill.alpha;ctx.fillStyle='#'+fill.ink;ctx.fill(path,'evenodd')}
 ctx.restore()}
 ctx.save();ctx.clip(path,'evenodd');ctx.shadowColor='transparent';ctx.filter='none'
 if(a.inner){ctx.lineWidth=a.inner;ctx.strokeStyle='#0008';ctx.filter='blur('+a.inner/2+'px)';ctx.stroke(path);ctx.filter='none'}
 if(a.grain){
 let seed=13
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
 ctx.fillStyle='rgba(255,255,255,'+a.grain+')'
 for(let n=0;n<Math.min(12000,a.w*a.h/18);n++)ctx.fillRect((rand()-.5)*a.w,(rand()-.5)*a.h,2,2)
 }
 ctx.restore()
 if(a.line>0){
 ctx.strokeStyle='#'+(a.stroke||'212323');ctx.lineWidth=a.line;ctx.lineCap='round';ctx.lineJoin='round'
 if(a.dashed)ctx.setLineDash([3*a.line,2*a.line])
 ctx.stroke(path)
 }
}
function makePath(a){
 const rect=new ps.Rectangle(-a.w/2,-a.h/2,a.w,a.h)
 let path=a.kind==='V'?ps.PathItem.create(dText(a.curves,a.openPath,a.w,a.h)):a.kind==='O'?new ps.Path.Ellipse(rect):new ps.Path.Rectangle(rect,Math.min(a.radius||0,a.w/2,a.h/2))
 path.rotate(a.angle||0,new ps.Point(0,0));path.translate(new ps.Point(a.x,a.y));return path
}
function fromPaper(path,style={}){
 const box=path.bounds,w=Math.max(1,box.width),h=Math.max(1,box.height)
 const curves=(path.children||[path]).filter(t=>t.segments.length>=2).map(t=>t.segments.map(s=>[(s.point.x-box.left)/w,(s.point.y-box.top)/h,s.handleIn.x/w,s.handleIn.y/h,s.handleOut.x/w,s.handleOut.y/h]))
 if(!curves.length||w>8192||h>8192||curves.length>512||curves.some(c=>c.length>4096||c.some(t=>t.some(n=>!Number.isFinite(n)||Math.abs(n)>100))))throw Error('Контур пуст или слишком сложен')
 return {ink:'6146E7',label:'',size:48,...style,id:uuid(),kind:'V',curves,x:box.center.x,y:box.center.y,w,h,angle:0,openPath:!path.children&&!path.closed}
}
function booleanPanel(r){
 const pair=board().items.filter(q=>multi.has(q.id)&&isGraphic(q)&&!q.openPath&&!q.hidden&&!q.locked&&!q.isMask)
 if(pair.length!==2)return
 const [a,b]=pair
 el('b',r,'Две фигуры')
 for(const [op,title] of [['unite','Объединить'],['subtract','Вычесть верхнюю'],['intersect','Пересечение'],['exclude','Исключить']]){
 button(r,title,()=>{
 try{
 const out=fromPaper(makePath(a)[op](makePath(b)),{...a,layerName:title})
 change(()=>{board().items=board().items.filter(q=>q!==a).map(q=>q===b?out:q);clearSelection();selected=out.id})
 }catch{status('Нет результата. Проверь пересечение фигур.')}
 })
 }
 el('hr',r)
}
function vectorPanel(r,a,field,toggle){
 if(a.kind==='V'){
 button(r,editing===a.id?'Завершить правку':'Редактировать узлы',()=>{editing=editing===a.id?'':a.id;activeNode=null;hide();render()})
 if(editing===a.id){
 el('p',r,'Перетащи узел или оранжевую точку. Двойной клик по узлу меняет изгиб.')
 button(r,'Добавить узел',()=>editNode(true))
 button(r,'Удалить узел',()=>editNode(false))
 }
 toggle('Открытый контур','openPath')
 }
 const group=el('details',r)
 group.open=true
 el('summary',group,'Оформление')
 const start=r.children.length
 if(a.kind!=='I'){
 const gradient=el('label',r,'Градиент'),box=el('input',gradient);box.type='checkbox';box.checked=!!a.endInk
 box.onchange=()=>change(()=>{if(box.checked)a.endInk='FF896C';else{delete a.endInk;delete a.midInk}})
 if(a.endInk){
 field(a,'endInk','Второй цвет','FF896C');toggle('Радиальный','radial')
 if(a.midInk){field(a,'midInk','Середина','FFB600');button(r,'Убрать середину',()=>change(()=>delete a.midInk))}
 else button(r,'Третий цвет',()=>change(()=>a.midInk='FFC541'))
 }
 }
 if(isGraphic(a)){
 field(a,'line','Обводка, px',0,0,200)
 if(a.line){field(a,'stroke','Цвет линии','212323');toggle('Пунктир','dashed')};if(a.line||a.noFill)toggle('Без заливки','noFill')
 }
 Array.from(r.children).slice(start).forEach(e=>group.append(e))
 if(a.kind==='T')typePanel(r,a,field,toggle)
 el('hr',r);el('b',r,'Эффекты').className='fxHeading'
 field(a,'softness','Размытие слоя',0,0,50)
 if(isGraphic(a))field(a,'glass','Размытие фона',0,0,60)
 field(a,'blur','Тень · радиус',0,0,100)
 if(a.blur){
   field(a,'shadowInk','Цвет тени','000000')
   field(a,'shadowOpacity','Непрозрачность тени',.32,0,1)
   field(a,'shadowX','Смещение X',0,-500,500)
   field(a,'shadowY','Смещение Y',a.blur/2,-500,500)
 }
 const effects=el('details',r);effects.open=window.fxOpen||false
 effects.ontoggle=()=>{if(effects.isConnected)window.fxOpen=effects.open}
 el('summary',effects,'Свет и эффекты')
 const base=r.children.length
 const mode=el('select',el('label',r,'Наложение'))
 for(const [value,label] of Object.entries({normal:'Обычный',multiply:'Умножение',screen:'Экран',overlay:'Перекрытие',difference:'Разница'}))el('option',mode,label).value=value
 mode.value=a.blend||'normal';mode.onchange=()=>change(()=>a.blend=mode.value)
 field(a,'secondShadow','Вторая тень',0,0,100)
 field(a,'light','Свечение',0,0,100)
 if(a.light)field(a,'glow','Цвет свечения',a.ink)
 if(isGraphic(a)){field(a,'inner','Внутренняя тень',0,0,100);field(a,'grain','Зерно',0,0,1)}
 Array.from(r.children).slice(base).forEach(e=>effects.append(e))
}
function resetDrawing(){
 if(editing!==selected||item()?.locked||item()?.hidden||item()?.kind!=='V'){editing='';activeNode=null}
 if(pen&&!gesture)stopPen()
}
function stopPen(){pen=false;dots=[];gesture=null;$('pen').classList.remove('active');$('hint').hidden=true}
function finishPen(closed=false){
 if(dots.length<2){status('Поставь минимум два узла');return}
 const q=new ps.Path({segments:dots.map(([x,y,u,v,r,s])=>new ps.Segment([x,y],[u,v],[r,s])),closed})
 try{
 const a=fromPaper(q,{line:closed?0:7,noFill:!closed,stroke:'6146E7'})
 stopPen()
 change(()=>{clearSelection();board().items.push(a);selected=editing=a.id})
 }catch(e){status(e.message)}
}
$('pen').onclick=()=>{
 if(pen){finishPen();return}
 clearSelection();editing='';render();pen=true;$('hint').hidden=false;$('pen').classList.add('active')
}
$('finish').onclick=()=>finishPen()
$('cancel').onclick=()=>{stopPen();draw()}
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||e.target.matches('input,textarea,select'))return
 if(e.key==='Escape'){stopPen();editing='';render()}
 if(pen&&e.key==='Enter'){e.preventDefault();finishPen()}
 if(e.key.toLowerCase()==='p'&&!e.metaKey&&!e.ctrlKey)$('pen').click()
})
function local(a,x,y){
 const t=-(a.angle||0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
 return [((x-a.x)*c-(y-a.y)*s)/a.w+.5,((x-a.x)*s+(y-a.y)*c)/a.h+.5]
}
function editNode(add){
 const a=item(),[i,j]=activeNode||[0,0],c=a?.curves?.[i]
 if(!c?.[j])return status('Выбери узел')
 if(!add&&c.length<=2)return status('Оставь минимум два узла')
 change(()=>{
 if(add){
 const n=a.openPath&&j===c.length-1?j-1:j,v=c[n],w=c[(n+1)%c.length]
 const mid=[0,0,0,0,0,0]
 for(let d=0;d<2;d++){
 const l=v[d],r=w[d],u=l+v[4+d],z=r+w[2+d]
 mid[d]=(l+3*u+3*z+r)/8;mid[d+2]=(l+2*u+z)/4-mid[d];mid[d+4]=(u+2*z+r)/4-mid[d]
 v[d+4]/=2;w[d+2]/=2
 }
 c.splice(n+1,0,mid);activeNode=[i,n+1]
 }else{c.splice(j,1);activeNode=null}
 })
}
function drawNodes(){
 const svg=$('nodes');svg.replaceChildren()
 const a=item()
 if(!pen&&(!a||editing!==a.id||a.kind!=='V'))return
 svg.setAttribute('viewBox','0 0 '+canvas.width+' '+canvas.height)
 const add=(tag,attrs,parent=svg)=>{
 const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const key in attrs)e.setAttribute(key,attrs[key])
 parent.append(e);return e
 }
 const g=add('g',{transform:pen?'':'translate('+a.x+' '+a.y+') rotate('+(a.angle||0)+')'})
 const w=pen?1:a.w,h=pen?1:a.h,paths=pen?[dots.map(([x,y,...r])=>[x+.5,y+.5,...r])]:a.curves
 add('path',{d:dText(paths,pen||a.openPath,w,h),stroke:'#5B3CFF','stroke-width':1.5/k,fill:'none'},g)
 paths.forEach((c,i)=>c.forEach((v,j)=>{
 const x=(v[0]-.5)*w,y=(v[1]-.5)*h,active=activeNode?.[0]===i&&activeNode?.[1]===j
 for(const t of [2,4,0]){
 const cx=x+(t?v[t]*w:0),cy=y+(t?v[t+1]*h:0)
 if(t){if(cx===x&&cy===y)continue;add('line',{x1:x,y1:y,x2:cx,y2:cy,stroke:'#6B5AFF','stroke-width':1/k},g)}
 add('circle',{cx,cy,r:(t?4:5)/k,fill:t?'#F59334':active?'#6041FF':'white',stroke:'#5032D5','stroke-width':1.5/k,'data-node':[i,j,t].join(',')},g)
 }
 }))
}
let lastPoint=null
function vectorDown(e,x,y){
 const node=e.target.dataset.node?.split(',').map(Number)
 if(pen){
 if(node&&node[1]===0&&dots.length>=3){finishPen(true);return true}
 if(x<0||x>canvas.width||y<0||y>canvas.height)return true
 dots.push([x,y,0,0,0,0]);gesture={pen:true};zone.setPointerCapture(e.pointerId);drawNodes();return true
 }
 if(!node||editing!==selected)return false
 const [i,j,t]=node;activeNode=[i,j]
 const now=performance.now(),a=item(),v=a.curves[i][j]
 if(!t&&lastPoint&&now-lastPoint.when<380&&lastPoint.id===a.id&&lastPoint.j===j&&lastPoint.i===i){
 lastPoint=null;change(()=>{const length=v[2]||v[3]||v[4]||v[5]?0:.14;v.splice(2,4,-length,0,length,0)});return true
 }
 lastPoint={when:now,id:a.id,i,j}
 gesture={i,j,t};zone.setPointerCapture(e.pointerId);drawNodes();return true
}
function vectorMove(e){
 if(!gesture)return false
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/k,y=(e.clientY-r.top)/k
 if(gesture.pen){const v=dots.at(-1);v.splice(2,4,v[0]-x,v[1]-y,x-v[0],y-v[1]);drawNodes();return true}
 if(!gesture.changed)remember()
 gesture.changed=true
 const {i,j,t}=gesture,a=item(),v=a.curves[i][j],[u,z]=local(a,x,y)
 v[t]=Math.min(100,Math.max(-100,u-(t?v[0]:0)));v[t+1]=Math.min(100,Math.max(-100,z-(t?v[1]:0)))
 draw();return true
}
function vectorUp(){
 if(!gesture)return false
 const changed=gesture.changed;gesture=null
 if(changed){render();commit()}
 return true
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function svgShape(a,style=''){
 const {w,h}=a
 if(a.kind==='V')return '<path fill-rule="evenodd" d="'+dText(a.curves,a.openPath,w,h)+'" '+style+'/>'
 if(a.kind==='O')return '<ellipse rx="'+w/2+'" ry="'+h/2+'" '+style+'/>'
 return '<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="'+(a.radius||0)+'" '+style+'/>'
}
function transform(a){return 'transform="translate('+a.x+' '+a.y+') rotate('+(a.angle||0)+')"'}
function exportSVG(b=board(),transparent=false,asBlob=false){
 let defs='',body=transparent?'':'<rect width="'+sheetW(b)+'" height="'+sheetH(b)+'" fill="#'+b.paper+'"/>'
 for(const [i,a] of b.items.entries()){
 if(a.hidden)continue
 if(a.isMask){defs+='<clipPath id="c'+i+'">'+svgShape(a,transform(a))+'</clipPath>';continue}
 let fill='#'+a.ink
 if(a.endInk){
 const tag=a.radial?'radialGradient':'linearGradient'
 defs+='<'+tag+' id="g'+i+'" '+(a.radial?'':'x2="100%" y2="100%"')+'><stop stop-color="'+fill+'"/>'+(a.midInk?'<stop offset=".5" stop-color="#'+a.midInk+'"/>':'')+'<stop offset="1" stop-color="#'+a.endInk+'"/></'+tag+'>'
 fill='url(#g'+i+')'
 }
 let part='<g '+transform(a)+' opacity="'+(a.alpha??1)+'" fill="'+(a.noFill?'none':fill)+'" style="mix-blend-mode:'+esc(a.blend||'normal')+'"><title>'+esc(a.layerName||a.label||'Фигура')+'</title>'
 if(a.kind==='T'){
 part+=textSVG(a)
 }else if(a.kind==='I'){
 const im=images.get(a.data);if(im?.naturalWidth){const tmp=document.createElement('canvas');tmp.width=im.naturalWidth;tmp.height=im.naturalHeight;tmp.getContext('2d').drawImage(im,0,0);part+='<image x="'+(-a.w/2)+'" y="'+(-a.h/2)+'" width="'+a.w+'" height="'+a.h+'" preserveAspectRatio="none" href="'+tmp.toDataURL()+'"/>'}
 }else part+=svgShape(a,a.line?'stroke="#'+(a.stroke||'212323')+'" stroke-width="'+a.line+'" stroke-linecap="round" stroke-linejoin="round" '+(a.dashed?'stroke-dasharray="'+a.line*3+' '+a.line*2+'"':''):'')
 part+='</g>'
 for(const m of masks(a,b))part='<g clip-path="url(#c'+b.items.indexOf(m)+')">'+part+'</g>'
 body+=part
 }
 const s='<svg xmlns="http://www.w3.org/2000/svg" width="'+sheetW(b)+'" height="'+sheetH(b)+'" viewBox="0 0 '+sheetW(b)+' '+sheetH(b)+'"><defs>'+defs+'</defs>'+body+'</svg>'
 if(asBlob)return new Blob([s],{type:'image/svg+xml'})
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'image/svg+xml'}));a.download=p.title+'.svg';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 if(b.items.some(a=>a.glass||a.grain||a.blur||a.inner||a.softness||a.light||a.secondShadow))status('SVG без растровых эффектов. Для точного вида выбери PNG.')
}
$('svgOut').onclick=()=>exportSVG()
async function importSVG(file){
 try{
 if(file.size>3e6)throw Error()
 const xml=new DOMParser().parseFromString(await file.text(),'image/svg+xml'),root=xml.documentElement
 if(root.localName!=='svg'||xml.querySelector('parsererror,script,foreignObject'))throw Error()
 const list=[]
 for(const e of root.querySelectorAll('rect,path,ellipse,circle,polygon,polyline,line')){
 if(e.closest('defs,clipPath,mask,symbol'))continue
 const num=k=>Number.parseFloat(e.getAttribute(k))||0
 let path
 if(e.localName==='path')path=ps.PathItem.create(e.getAttribute('d'))
 else if(e.localName==='rect')path=new ps.Path.Rectangle(new ps.Rectangle(num('x'),num('y'),num('width'),num('height')),num('rx'))
 else if(e.localName==='line')path=new ps.Path.Line([num('x1'),num('y1')],[num('x2'),num('y2')])
 else if(e.localName.startsWith('poly')){const coords=e.getAttribute('points').trim().split(/[ ,\s]+/).map(Number);path=new ps.Path({segments:coords.filter((_,n)=>n%2===0).map((x,n)=>[x,coords[n*2+1]]),closed:e.localName==='polygon'})}
 else path=new ps.Path.Ellipse({center:[num('cx'),num('cy')],radius:[num('r')||num('rx'),num('r')||num('ry')]})
 for(let n=e;n&&n!==root;n=n.parentElement){
 const m=n.transform?.baseVal?.consolidate()?.matrix
 if(m)path.transform(new ps.Matrix(m.a,m.b,m.c,m.d,m.e,m.f))
 }
 const attr=k=>e.closest('['+k+']')?.getAttribute(k)
 const fill=attr('fill')||'#000000',line=attr('stroke'),alpha=Number(attr('opacity')??1)
 const color=value=>{const c=document.createElement('canvas').getContext('2d');c.fillStyle=value;return /^#[0-9a-f]{6}$/i.test(c.fillStyle)?c.fillStyle.slice(1):'212323'}
 const gradient=/^url\(#([\w-]+)\)$/.exec(fill),g=gradient&&xml.getElementById(gradient[1])
 const colors=g?[...g.querySelectorAll('stop')].map(s=>color(s.getAttribute('stop-color'))):[]
 list.push({path,style:{layerName:e.id||'Контур '+(list.length+1),ink:colors[0]||color(fill),endInk:colors.at(-1),midInk:colors.length>2?colors[1]:undefined,radial:g?.localName==='radialGradient',noFill:fill==='none',line:line&&line!=='none'?Math.min(200,num('stroke-width')||1):0,stroke:color(line||'#000'),dashed:!!attr('stroke-dasharray'),alpha:Number.isFinite(alpha)?alpha:1}})
 if(list.length>500)throw Error()
 }
 if(!list.length||list.length+board().items.length>3000)throw Error()
 let box=list[0].path.bounds;for(const {path} of list)box=box.unite(path.bounds)
 const scale=Math.min(canvas.width*.85/Math.max(1,box.width),canvas.height*.85/Math.max(1,box.height)),center=box.center.clone()
 const layers=list.map(({path,style})=>{path.scale(scale,center);path.translate(new ps.Point(canvas.width/2,canvas.height/2).subtract(center));return fromPaper(path,style)})
 change(()=>{clearSelection();board().items.push(...layers);selected=layers.at(-1).id})
 if(root.querySelector('text,image,clipPath,filter,use,mask,style'))status('Импортированы только векторные фигуры. Проверь оформление.')
 }catch{status('Не удалось открыть SVG. Выбери файл до 3 МБ с простыми контурами.')}
}
