// Shared between the browser and JavaScriptCore. No file or network access.
function conceptPalette(samples){
 const bins=new Map()
 for(const rgb of samples){
   const key=rgb.map(v=>v>>5).join('/')
   const row=bins.get(key)||[0,0,0,0]
   rgb.forEach((v,i)=>row[i]+=v);row[3]++;bins.set(key,row)
 }
 const colors=[]
 for(const row of [...bins.values()].sort((a,b)=>b[3]-a[3])){
   const rgb=row.slice(0,3).map(v=>Math.round(v/row[3]))
   if(colors.every(c=>Math.hypot(...c.map((v,i)=>v-rgb[i]))>65))colors.push(rgb)
   if(colors.length===5)break
 }
 return colors.map(rgb=>rgb.map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase())
}
function conceptLight(hex){
 return hex.match(/../g).reduce((n,s,i)=>{
   const v=parseInt(s,16)/255
   return n+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
 },0)
}
function conceptInk(bg,colors){
 const l=conceptLight(bg)
 return [...colors,'111119','FFFFFF','000000'].find(c=>{
   const b=conceptLight(c)
   return (Math.max(l,b)+.05)/(Math.min(l,b)+.05)>=4.5
 })
}
function conceptSheets(prompt,width,height,reference,ids){
 const [brief,...lines]=prompt.trim().split(/\n+/)
 const quoted=brief.match(/[«"“]([^»"”]+)[»"”]/)
 const title=(quoted?quoted[1]:brief.replace(/^(?:(?:сделай|создай|нарисуй)\s+)?(?:постер|афиш[ау]|обложк[ау]|баннер)\s*[:—-]?\s*/i,'')).trim()||brief
 const luxe=/преми|элегант|классик|мод[аы]|галере|lux|fashion/i.test(brief)
 const nature=/эко|природ|зел[её]н|лес|сад|ботани|eco/i.test(brief)
 const cool=/син[ие]|голуб|техно|космос|blue/i.test(brief)
 const warm=/красн|оранж|закат|жар|джаз/i.test(brief)
 const dark=/т[её]мн|ноч|ч[её]рн|dark/i.test(brief)
 const chosen=brief.match(/#[a-f0-9]{6}/ig)
 const base=luxe?['F3EBDD','832E40','292124']:nature?['EAEFDF','44734A','17372C']:cool?['E4EEFF','2455DA','0E214D']:warm?['FFF0DC','E13C1B','321C22']:['EEEAFB','6245D6','231B37']
 const colors=reference.length?reference:base
 const accent=chosen?chosen[0].slice(1).toUpperCase():colors[1]||colors[0]
 let count=0
 const W=width,H=height,m=Math.min(W,H),wide=W/H>1.2
 return [0,1,2].map(n=>{
   const paper=n===2?(dark?'242038':conceptInk(colors[0],colors.slice(1))):dark?'16161D':n===1?accent:colors[0]
   const ink=conceptInk(paper,[...colors].reverse())
   const fill=Math.abs(conceptLight(accent)-conceptLight(paper))<.09?ink:accent
   const items=[]
   function layer(kind,x,y,w,h,color,extra={}){
     items.push({id:ids[count++],kind,x:x*W,y:y*H,w:Math.max(1,w),h:Math.max(1,h),size:36,label:'',ink:color,...extra})
   }
   const face=(luxe||nature||n===1)?'Georgia':'Roboto'
   function text(label,x,y,room,max,heading=false){
     const len=Math.max(1,Array.from(label).length)
     const size=Math.max(1,Math.min(500,m*max,W*room/(len*.79)))
     layer('T',x,y,W*room,size*1.2,ink,{label,size,family:heading?face:face==='Georgia'?'Roboto':'Georgia',weight:heading&&face!=='Georgia',tracking:heading?-size*.025:size*.025})
   }
   const x=wide?.74:.5,y=wide?.5:n===2?.31:.56
   const d=m*(wide?.61:.49)
   if(n===0){
     for(let i=0;i<7;i++){
       const diameter=d*(1-i*.125)
       layer('O',x+i*.009,y,diameter,diameter,i%2?paper:fill,{folder:'Орбита'})
     }
   }else if(n===1){
     for(let i=0;i<9;i++){
       const a=i/8
       layer('R',x+(a-.5)*d/W,y+.065*Math.cos(a*5),d*.085,d*.73,fill,{angle:24,radius:d*.04,folder:'Ритм'})
     }
   }else{
     for(let i=0;i<10;i++){
       const width=d*(1-i*.084)
       layer('R',x,y+i*.009,width,width*.78,i%2?paper:fill,{radius:width*.39,folder:'Арка'})
     }
   }
   const tx=wide?.27:.5
   text(title,tx,wide?.43:n===2?.704:n===1?.19:.18,wide?.44:.9,.172,true)
   text(lines.join(' · ')||['01   /   ORBIT','02   /   PULSE','03   /   ARCH'][n],tx,wide?.63:.91,wide?.43:.86,.046)
   layer('R',tx,wide?.55:.84,W*(wide?.42:.84),m*.0025,ink,{layerName:'Линия'})
   return {width:W,height:H,paper,items}
 })
}
function referenceReport(samples){
 if(samples.length<16)return 'Мало видимых пикселей для анализа.'
 const light=samples.map(([r,g,b])=>(.213*r+.715*g+.072*b)/255)
 const mean=light.reduce((a,b)=>a+b,0)/light.length
 const contrast=Math.sqrt(light.reduce((a,b)=>a+(b-mean)**2,0)/light.length)
 const warmth=samples.reduce((n,c)=>n+c[0]-c[2],0)/samples.length
 const style=[mean>.62?'Светлая гамма':mean<.38?'Тёмная гамма':'Средняя яркость',contrast>.24?'высокий контраст':contrast<.12?'мягкий контраст':'умеренный контраст',Math.abs(warmth)<15?'нейтральные тона':warmth>0?'тёплые тона':'холодные тона']
 if(light.length===1024){
   const energy=[0,0,0]
   for(let i=33;i<1024;i++)if(i%32)energy[Math.floor((i%32)*3/32)]+=Math.abs(light[i]-light[i-1])+Math.abs(light[i]-light[i-32])
   const max=Math.max(...energy)
   style.push(max>energy.reduce((a,b)=>a+b)*.43?'больше деталей '+['слева','в центре','справа'][energy.indexOf(max)]:'детали распределены равномерно')
 }
 return style.join(', ')+'.'
}
