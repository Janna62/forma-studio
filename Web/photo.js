// Shared by the browser editor and the native web view.
function photoURL(data){
 return 'data:image/'+(data.startsWith('/9j')?'jpeg':data.startsWith('iVB')?'png':data.startsWith('UklG')?'webp':'svg+xml')+';base64,'+data
}
function cutEdge(c,w,h,tolerance){
 const pixels=c.getImageData(0,0,w,h),rgba=pixels.data
 const corners=[0,w-1,w*(h-1),w*h-1].map(i=>rgba.slice(i*4,i*4+3))
 const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
 const score=color=>corners.filter(q=>near(color,q)<=tolerance).length
 const bg=corners.sort((a,b)=>score(b)-score(a))[0]
 const queue=new Int32Array(w*h),seen=new Uint8Array(w*h)
 let start=0,end=0
 function push(i){
   if(seen[i])return
   seen[i]=1
   const j=i*4
   if(rgba[j+3]&&Math.hypot(rgba[j]-bg[0],rgba[j+1]-bg[1],rgba[j+2]-bg[2])>tolerance)return
   rgba[j+3]=0;queue[end++]=i
 }
 for(let i=0;i<w;i++){push(i);push(w*(h-1)+i)}
 for(let i=0;i<h;i++){push(i*w);push(i*w+w-1)}
 while(start<end){
   const i=queue[start++]
   if(i%w)push(i-1)
   if(i%w<w-1)push(i+1)
   if(i>=w)push(i-w)
   if(i<w*(h-1))push(i+w)
 }
 if(end===w*h)throw Error('Весь кадр стал прозрачным. Уменьши допуск или отключи удаление фона.')
 c.putImageData(pixels,0,0)
}
function photoRender(im,ratio,o,limit){
 const out=document.createElement('canvas'),c=out.getContext('2d')
 const w=im.naturalWidth,h=im.naturalHeight
 const sw=Math.min(w,h*ratio)*100/o.zoom,sh=sw/ratio
 const scale=Math.min(1,limit/Math.max(sw,sh))
 out.width=Math.max(1,Math.round(sw*scale));out.height=Math.max(1,Math.round(sh*scale))
 const W=out.width,H=out.height
 c.drawImage(im,(w-sw)*o.x/100,(h-sh)*o.y/100,sw,sh,0,0,W,H)
 if(o.cut)cutEdge(c,W,H,o.tolerance)
 const pixels=c.getImageData(0,0,W,H),a=pixels.data
 for(let i=0;i<a.length;i+=4){
   const y=.213*a[i]+.715*a[i+1]+.072*a[i+2]
   for(let j=0;j<3;j++){
     const v=y+(a[i+j]-y)*o.saturation/100
     a[i+j]=((v-128)*o.contrast/100+128)*o.brightness/100+(1-j)*o.warmth
   }
 }
 c.putImageData(pixels,0,0)
 if(o.mask!=='Прямоугольник'){
   c.globalCompositeOperation='destination-in';c.beginPath()
   if(o.mask==='Овал')c.ellipse(W/2,H/2,W/2,H/2,0,0,2*Math.PI)
   else c.roundRect(0,0,W,H,Math.min(W,H)*.14)
   c.fill()
 }
 return out
}
function photoStudio(root,data,ratio,saved,finish,cancel){
 const make=(tag,parent,label)=>{
   const node=document.createElement(tag);parent.append(node)
   if(label!=null)node.textContent=label
   return node
 }
 const defaults={zoom:100,x:50,y:50,brightness:100,contrast:100,saturation:100,warmth:0,mask:'Прямоугольник',cut:false,tolerance:36}
 const state={...defaults,...saved}
 const im=new Image(),head=make('div',root);head.className='phBar'
 make('h2',head,'Фотостудия')
 const btn=(parent,label,action)=>{const b=make('button',parent,label);b.onclick=action;return b}
 btn(head,'Отмена',cancel)
 const body=make('div',root);body.className='phBody'
 const preview=make('div',body);preview.className='phPreview'
 const panel=make('div',body);panel.className='phPanel'
 const fields={}
 function range(key,title,min,max){
   const label=make('label',panel,title),val=make('output',label),input=make('input',label)
   input.type='range';input.min=min;input.max=max;input.setAttribute('aria-label',title)
   input.oninput=()=>{state[key]=Number(input.value);update()}
   fields[key]=()=>{
     const aspect=im.naturalWidth/im.naturalHeight
     input.disabled=state.zoom===100&&((key==='x'&&aspect<=ratio+.00001)||(key==='y'&&aspect>=ratio-.00001))
     input.value=state[key];val.value=state[key];label.hidden=key==='tolerance'&&!state.cut}
 }
 make('strong',panel,'Кадрирование')
 make('small',panel,'Увеличь масштаб, чтобы сдвинуть кадр. Ниже — маски и цветокоррекция.')
 range('zoom','Масштаб, %',100,400);range('x','По горизонтали',0,100);range('y','По вертикали',0,100)
 const l=make('label',panel,'Маска'),mask=make('select',l)
 for(const s of ['Прямоугольник','Овал','Скругление'])mask.add(new Option(s,s))
 mask.onchange=()=>{state.mask=mask.value;update()}
 const check=make('label',panel),cut=make('input',check);cut.type='checkbox';check.append(' Убрать однотонный фон')
 cut.onchange=()=>{state.cut=cut.checked;update()}
 range('tolerance','Допуск',1,190)
 make('strong',panel,'Цвет')
 const presets=make('div',panel);presets.className='phBar'
 for(const [name,saturation,warmth,contrast] of [['Ч/б',0,0,110],['Тепло',110,17,98],['Холод',95,-15,108]]){
   btn(presets,name,()=>{Object.assign(state,{saturation,warmth,contrast,brightness:100});update()})
 }
 range('brightness','Яркость',0,200);range('contrast','Контраст',0,200);range('saturation','Насыщенность',0,200);range('warmth','Теплота',-60,60)
 const note=make('p',root,'Кадр заполняет рамку слоя. Оригинал сохраняется в проекте. Длинная сторона результата — до 2400 px.')
 note.setAttribute('role','status')
 const foot=make('div',root);foot.className='phBar'
 btn(foot,'Сбросить',()=>{Object.assign(state,defaults);update()})
 const apply=btn(foot,'Применить',()=>{
   try{const out=photoRender(im,ratio,state,2400);finish(out.toDataURL('image/png').split(',')[1],{...state})}
   catch(e){note.textContent=e.message}
 })
 apply.className='phApply';apply.disabled=true
 let frame
 function update(){
   for(const sync of Object.values(fields))sync()
   mask.value=state.mask;cut.checked=state.cut
   cancelAnimationFrame(frame)
   frame=requestAnimationFrame(()=>{
     if(!im.naturalWidth)return
     try{
       const out=photoRender(im,ratio,state,800)
       preview.replaceChildren(out);apply.disabled=false
       note.textContent='Оригинал сохранится в проекте. Максимальная длина стороны после обработки — 2400 px.'
     }catch(e){note.textContent=e.message;apply.disabled=true}
   })
 }
 im.onload=update;im.onerror=()=>{note.textContent='Не удалось открыть фото. Замени его файлом PNG или JPEG.'}
 im.src=photoURL(data);update()
}
