function remapText(a,x,y){
   const delta=y.length-x.length
   let l=0,r=0
   while(l<Math.min(x.length,y.length)&&x[l]===y[l])l++
   while(r<Math.min(x.length,y.length)-l&&x[x.length-r-1]===y[y.length-r-1])r++
   if(a.runs)a.runs=a.runs.map(v=>{
     if(v.end<=l)return v
     const start=v.start>=x.length-r?v.start+delta:Math.min(v.start,l)
     const end=v.end>=x.length-r?v.end+delta:l
     return {...v,start,end}
   }).filter(v=>v.start<v.end)
}
const library=new Map(),stock=['Roboto','Arial','Georgia','Times New Roman','Helvetica Neue','Verdana','Courier New','Trebuchet MS','Palatino','Avenir Next','Futura','Baskerville','Didot','Menlo']
const textKeys=['family','weight','italic','size','tracking','leading','align','wrap','w','ink','arc','wave','stretch']
const styleStore='formaTypeStyles09'
const readStyles=()=>{try{return JSON.parse(localStorage.getItem(styleStore)||'[]')}catch{return []}}
function addFont(name,weight,bytes,italic=false){
 const parsed=opentype.parse(bytes.slice(0))
 const face=new FontFace(name,bytes,{weight:String(weight),style:italic?'italic':'normal'})
 return face.load().then(f=>{document.fonts.add(f);library.set(name+weight+(italic?'i':''),parsed);if(p)draw()})
}
const fontsReady=Promise.all(Object.entries(builtins).map(([key,bytes])=>addFont('Roboto',parseInt(key),Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer,key.endsWith('i')))).catch(()=>status('Не удалось загрузить Roboto'))
const familyOf=a=>a.family||'Helvetica Neue'
function setupText(a){
 ctx.font=(a.italic?'italic ':'')+(a.weight===false?'400 ':'700 ')+a.size+'px "'+familyOf(a).replace(/["\\]/g,'')+'",Arial,sans-serif'
 ctx.letterSpacing=(a.tracking??0)+'px'
 ctx.textAlign='center';ctx.textBaseline='middle'
}
const segmenter=new Intl.Segmenter('ru',{granularity:'grapheme'})
function layoutText(a){
 ctx.save()
 const stretch=a.stretch??1,curve=a.arc||a.wave,wrap=a.wrap&&!curve
 const lines=[],lh=a.size*1.15+(a.leading||0)
 let line=[],width=0
 function end(){lines.push({line,width});line=[];width=0}
 function append(g){line.push(g);width+=g.w}
 let offset=0
 for(const para of a.label.split('\n')){
 setupText(a)
 if(!wrap&&!curve&&!a.runs?.length){
 append({s:para,w:ctx.measureText(para).width,style:a})
 }else{
 for(const token of para.match(/\s+|\S+/gu)||[]){
 const chunk=[]
 for(const {segment:s,index} of segmenter.segment(token)){
 const span=a.runs?.find(v=>offset+index>=v.start&&offset+index<v.end)
 const style=span?{...a,...span}:a
 setupText(style)
 chunk.push({s,w:ctx.measureText(s).width,style,span})
 }
 offset+=token.length
 if(wrap&&line.length&&width+chunk.reduce((n,g)=>n+g.w,0)>a.w/stretch){
 if(!token.trim())continue
 end()
 }
 for(const g of chunk){if(wrap&&line.length&&width+g.w>a.w/stretch)end();append(g)}
 }
 }
 end();offset++
 }
 const w=wrap?a.w/stretch:Math.max(12,...lines.map(l=>l.width))
 const glyphs=[]
 let x0=-w/2,x1=w/2,y0=-lh*lines.length/2,y1=-y0
 lines.forEach(({line,width},i)=>{
 let dx=0
 for(const g of line){
 const f=(dx+g.w/2)/Math.max(width,1)-.5
 let x=dx+g.w/2-(a.align==='left'?w/2:a.align==='right'?width-w/2:width/2),y=(i-(lines.length-1)/2)*lh,t=0
 if(a.arc){
 const angle=a.arc*Math.PI/180,radius=width/angle
 t=angle*f;x=radius*Math.sin(t);y+=radius*((1+Math.cos(angle/2))/2-Math.cos(t))
 }else if(a.wave){
 y+=a.wave*Math.sin(f*2*Math.PI)
 t=Math.atan2(a.wave*2*Math.PI*Math.cos(f*2*Math.PI),Math.max(1,width))
 }
 if(curve){x0=Math.min(x0,x-a.size/2);x1=Math.max(x1,x+a.size/2);y0=Math.min(y0,y-a.size/2);y1=Math.max(y1,y+a.size/2)}
 glyphs.push({...g,x,y,t});dx+=g.w
 }
 })
 ctx.restore()
 return {glyphs,stretch,w:Math.max(12,Math.max(-x0,x1)*2*stretch),h:Math.max(-y0,y1)*2}
}
function drawText(a){
 const l=layoutText(a);ctx.save();ctx.scale(l.stretch,1)
 for(const g of l.glyphs){
 ctx.save();setupText(g.style);ctx.translate(g.x,g.y);ctx.rotate(g.t)
 if(g.span?.ink)ctx.fillStyle='#'+g.span.ink
 ctx.fillText(g.s,0,0);ctx.restore()
 }
 ctx.restore();return l
}
function textSVG(a){
 const l=layoutText(a)
 return '<g transform="scale('+l.stretch+' 1)">'+l.glyphs.map(({style:q,s,x,y,t,span})=>'<text text-anchor="middle" dominant-baseline="central" transform="translate('+x+' '+y+') rotate('+t*180/Math.PI+')" font-family="'+esc(familyOf(q))+'" font-size="'+q.size+'" letter-spacing="'+(q.tracking??0)+'" font-weight="'+(q.weight===false?400:700)+'" font-style="'+(q.italic?'italic':'normal')+'" '+(span?.ink?'fill="#'+esc(span.ink)+'"':'')+' xml:space="preserve">'+esc(s)+'</text>').join('')+'</g>'
}
function outlineText(a){
 try{
 const l=layoutText(a),parts=new Map()
 for(const g of l.glyphs){
 if(!g.s.trim())continue
 const q=g.style,name=familyOf(q),id=name+(q.weight===false?400:700),f=library.get(id+(q.italic?'i':''))||library.get(id)||library.get(name+400)
 if(!f||Array.from(g.s).some(c=>!f.charToGlyphIndex(c)))throw Error('Выбери Roboto или загрузи файл шрифта с нужными символами.')
 ctx.save();setupText(q);const m=ctx.measureText(g.s);ctx.restore()
 const base=(m.alphabeticBaseline??(-a.size*.35))
 const text=f.getPath(g.s,-g.w/2,Number.isFinite(base)?-base:a.size*.35,q.size,{kerning:true,tracking:(a.tracking??0)*1000/a.size})
 const letters=ps.PathItem.create(text.toPathData(4))
 if(q.italic&&!library.has(id+'i'))letters.shear(-.2,0,new ps.Point(0,0))
 letters.rotate(g.t*180/Math.PI,new ps.Point(0,0));letters.translate(new ps.Point(g.x,g.y))
 const ink=g.span?.ink||a.ink
 if(!parts.has(ink))parts.set(ink,new ps.CompoundPath())
 parts.get(ink).addChildren(letters.children?[...letters.children]:[letters])
 }
 if(!parts.size)throw Error('Введи текст для перевода в кривые.')
 const layers=[...parts].map(([ink,path])=>{
 path.scale(l.stretch,1,new ps.Point(0,0));path.rotate(a.angle||0,new ps.Point(0,0));path.translate(new ps.Point(a.x,a.y))
 return fromPaper(path,{...a,ink,...(ink===a.ink?{}:{endInk:undefined,midInk:undefined}),layerName:'Кривые · '+a.label.slice(0,20),label:'',runs:undefined})
 })
 change(()=>{const b=board();b.items.splice(b.items.indexOf(a),1,...layers);clearSelection();selected=layers[0].id})
 }catch(e){status(e.message)}
}
function fontBrowser(a){
 const modal=el('dialog',document.body);modal.className='fontBrowser'
 const row=el('div',modal);row.className='row';el('b',row,'Библиотека шрифтов');button(row,'Закрыть',()=>modal.close())
 const query=el('input',modal);query.placeholder='Найти шрифт';query.setAttribute('aria-label','Поиск шрифтов')
 const pick=el('input',modal);pick.type='file';pick.accept='.otf,.ttf,.woff';pick.hidden=true
 button(modal,'Загрузить шрифт',()=>pick.click())
 const info=el('p',modal,'Файл останется в этой вкладке. В проекте сохранится только имя шрифта.')
 const list=el('div',modal)
 function select(f){modal.close();change(()=>a.family=f)}
 function fill(){
 list.replaceChildren()
 for(const f of [...new Set([...stock,...[...library.keys()].map(k=>k.replace(/[47]00i?$/,''))])].filter(s=>s.toLowerCase().includes(query.value.toLowerCase()))){
 const b=button(list,f,()=>select(f),f===familyOf(a));const sample=el('strong',b,'Форма · Aa 09')
 sample.style.fontFamily='"'+f+'",sans-serif'
 }
 if(!list.children.length)el('p',list,'Шрифт не найден')
 }
 pick.onchange=async()=>{
 const f=pick.files[0];if(!f)return
 try{
 if(f.size>12000000)throw Error()
 const bytes=await f.arrayBuffer(),font=opentype.parse(bytes.slice(0)),name=font.names.fontFamily.en||Object.values(font.names.fontFamily)[0]
 if(!name)throw Error()
 const weight=(font.tables.os2?.usWeightClass||400)>=600?700:400
 const ital=!!font.tables.post?.italicAngle;await addFont(name,weight,bytes,ital)
 if(item()===a){modal.close();change(()=>{a.family=name;a.weight=weight===700;a.italic=ital})}
 }catch{info.textContent='Выбери корректный TTF, OTF или WOFF до 12 МБ.'}
 }
 query.oninput=fill;fill();modal.onclose=()=>modal.remove();modal.showModal()
}
function typePanel(r,a,field,toggle){
 const t=el('textarea',r);t.value=a.label;t.rows=3;t.setAttribute('aria-label','Текст')
 let recording=false
 t.onblur=()=>recording=false
 t.oninput=()=>{
   if(!recording){remember();recording=true}
   const y=t.value;remapText(a,a.label,y)
   a.label=y;arrange(board());draw();$('undo').disabled=false;$('redo').disabled=true;commit()
 }
 const mark=el('input',el('label',r,'Цвет выделения'));mark.type='color';mark.value='#'+(window.wordInk||'ef5040')
 const tip=el('small',r,'Выдели слова в поле выше и выбери цвет.')
 tip.setAttribute('aria-live','polite')
 mark.onchange=()=>{window.wordInk=mark.value.slice(1);apply({ink:window.wordInk})}
 button(r,'Применить цвет',()=>apply({ink:mark.value.slice(1)}))
 const fonts=button(r,familyOf(a)+'  ▾',()=>fontBrowser(a));fonts.className='family';fonts.style.fontFamily='"'+familyOf(a)+'",sans-serif'
 fonts.title='Библиотека шрифтов'
 field(a,'size','Кегль',60,1,500)
 const row=el('div',r);row.className='typeRow'
 for(const [key,title,sign] of [['weight','Жирный','Ж'],['italic','Курсив','К']]){
 const b=button(row,sign,()=>change(()=>a[key]=!(a[key]??(key==='weight'))),a[key]??(key==='weight'));b.title=title;b.setAttribute('aria-pressed',String(b.classList.contains('active')));b.setAttribute('aria-label',title)
 }
 for(const [v,s,n] of [['left','⇤','Слева'],['center','↔','По центру'],['right','⇥','Справа']]){
 const b=button(row,s,()=>change(()=>a.align=v),(a.align||'center')===v);b.setAttribute('aria-label',n);b.title=n;b.classList.add('alignIcon',v);b.setAttribute('aria-pressed',String(a.align===v||(!a.align&&v==='center')));b.replaceChildren();for(let line=0;line<4;line++)el('div',b)
 }
 toggle('Перенос строк','wrap')
 if(a.wrap)field(a,'w','Ширина блока',450,16,8192)
 const make=(title)=>{const g=el('details',r);el('summary',g,title);g.open=expanded.has(title);g.ontoggle=()=>{if(g.isConnected){if(g.open)expanded.add(title);else expanded.delete(title)}};return g}
 const section=make('Выделенный текст')
 function apply(props){
 const start=t.selectionStart,end=t.selectionEnd
 if(start===end){tip.textContent='Сначала выдели хотя бы одну букву.';t.focus();return}
 const old=a.runs||[],next=[]
 const cuts=[...new Set([start,end,...old.flatMap(v=>[v.start,v.end])])].sort((a,b)=>a-b)
 for(let i=1;i<cuts.length;i++){
   const l=cuts[i-1],r=cuts[i],inside=l>=start&&r<=end
   const base=old.find(v=>v.start<=l&&v.end>=r)
   if(!inside&&!base)continue
   const v={...base,...(inside?props:{}),start:l,end:r},last=next.at(-1)
   if(last?.end===l&&['ink','weight','italic'].every(k=>last[k]===v[k]))last.end=r
   else next.push(v)
 }
 if(next.length>512){tip.textContent='Достигнут предел в 512 фрагментов.';return}
 change(()=>a.runs=next)
 const fresh=document.querySelector('textarea[aria-label="Текст"]')
 if(fresh){fresh.focus({preventScroll:true});fresh.setSelectionRange(start,end)}
 }
 button(section,'Акцент',()=>apply({ink:mark.value.slice(1),weight:true,italic:true}))
 if(a.runs?.length)button(section,'Сбросить',()=>change(()=>delete a.runs))
 const flow=make('Интервалы и изгиб')
 function num(k,n,def,min,max,step=1){
 const f=el('input',el('label',flow,n));f.type='number';Object.assign(f,{min,max,step,value:a[k]??def})
 f.onchange=()=>change(()=>{a[k]=Math.max(min,Math.min(max,+f.value));if(k==='wave')a.arc=0;if(k==='arc')a.wave=0})
 }
 num('tracking','Буквы, px',0,-25,100,.1)
 num('leading','Строки, px',0,0,300)
 num('stretch','По горизонтали',1,.25,4,.05)
 num('arc','Дуга, °',0,-360,360);num('wave','Волна, px',0,-500,500)
 button(flow,'По кругу',()=>change(()=>{a.arc=360;a.wave=0}))
 button(flow,'Прямой текст',()=>change(()=>{a.arc=a.wave=0}))
 el('small',flow,'Изгиб временно отключает перенос строк.')
 const styles=make('Мои стили')
 const name=el('input',styles);name.placeholder='Название стиля';name.setAttribute('aria-label','Название стиля')
 button(styles,'Сохранить стиль',()=>{
 const list=readStyles(),title=name.value.trim()||familyOf(a)+' · '+a.size
 const data=Object.fromEntries(textKeys.map(k=>[k,a[k]]))
 try{localStorage.setItem(styleStore,JSON.stringify([{title,data},...list.filter(v=>v.title!==title)].slice(0,60)));render()}catch{status('Хранилище браузера недоступно')}
 })
 for(const entry of readStyles())button(styles,entry.title,()=>change(()=>{for(const key of textKeys)a[key]=entry.data[key]}))
 el('small',styles,'Стили хранятся в этом браузере.')
 el('small',r,'Для перевода в кривые выбери Roboto или загрузи файл шрифта.')
 button(r,'В кривые',()=>outlineText(a)).title='Для Roboto и загруженных шрифтов. Отмена — ⌘Z'
}
const expanded=new Set()
