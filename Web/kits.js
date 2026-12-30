// Shared by the browser, the local MCP server and the private worker.
globalThis.FormaKits=(()=>{
 function valid(k){
   const string=(s,n)=>typeof s==='string'&&s.length<=n
   return !!k&&string(k.id,36)&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(k.id)&&
     string(k.name,60)&&!!k.name.trim()&&string(k.client,60)&&string(k.heading,64)&&string(k.body,64)&&k.heading&&k.body&&
     Array.isArray(k.palette)&&k.palette.length===4&&k.palette.every(c=>typeof c==='string'&&/^[0-9a-f]{6}$/i.test(c))&&
     (!k.logo||string(k.logo,1000000)&&/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(k.logo)&&Number.isFinite(k.ratio)&&k.ratio>=.05&&k.ratio<=20)&&
     Object.keys(k).every(key=>['id','name','client','palette','heading','body','logo','ratio'].includes(key))
 }
 const roles=['Фон','Текст','Акцент','Дополнительный']
 function lum(hex){
   return hex.match(/../g).reduce((n,s,i)=>{
     const v=parseInt(s,16)/255
     return n+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
   },0)
 }
 function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 function ink(bg,k){
   return [k.palette[1],k.palette[0],'FFFFFF','000000'].find(c=>contrast(c,bg)>=4.5)
 }
 function library(k){
   return roles.map((name,i)=>({name:'Бренд · '+name,role:'colorStyle',ink:k.palette[i]})).concat([
     {name:'Бренд · Заголовок',role:'typeStyle',family:k.heading,size:82,weight:true},
     {name:'Бренд · Текст',role:'typeStyle',family:k.body,size:36,weight:false}
   ])
 }
 function apply(doc,k){
   const [paper,type,accent,second]=k.palette
   const styles=library(k)
   const boards=doc.boards.map(b=>{
     const sizes=b.items.filter(a=>a.kind==='T'&&!a.hidden&&!a.locked).map(a=>a.size)
     const largest=Math.max(0,...sizes)
     const fills=new Map()
     const items=b.items.map(a=>{
       if(a.locked||a.hidden||a.isMask||a.kind==='I')return a
       const q={...a}
       if(q.kind==='T'){
         q.family=a.size>=largest*.78?k.heading:k.body
         q.ink=type;q.colorStyle=styles[1].name
         delete q.typeStyle
       }else{
         if(!fills.has(q.ink))fills.set(q.ink,fills.size%2+2)
         const full=a.kind==='R'&&a.w>=(b.width??1080)&&a.h>=(b.height??1350)
         const index=full||a.ink===b.paper?0:fills.get(a.ink)
         q.ink=k.palette[index];q.colorStyle=styles[index].name
         if(q.endInk)q.endInk=index===2?second:accent
       }
       return q
     })
     for(let i=0;i<items.length;i++){
       const q=items[i]
       if(q.kind!=='T'||q.locked||q.hidden)continue
       let bg=paper
       for(let j=i-1;j>=0;j--){
         const a=items[j]
         if(a.hidden||a.isMask||a.kind==='T'||a.noFill)continue
         if(Math.abs(q.x-a.x)<a.w/2&&Math.abs(q.y-a.y)<a.h/2){if(!a.angle&&['R','O'].includes(a.kind))bg=a.ink;break}
       }
       q.ink=ink(bg,k)
       if(q.ink!==type)delete q.colorStyle
     }
     return {...b,paper,items}
   })
   return {...doc,boards,styles:[...(doc.styles||[]).filter(s=>!styles.some(q=>s.role===q.role&&s.name===q.name)),...styles]}
 }
 function create(k,mode,title,detail,uuid){
   if(!valid(k))throw Error('Проверь параметры бренда.')
   const [paper,type,accent,second]=k.palette
   const book=mode==='book',boards=[]
   const formats=book?[[1600,900],[1600,900],[1600,900],[1600,900]]:[[1080,1350],[1080,1920],[1600,900]]
   for(const [i,[W,H]] of formats.entries()){
     const bg=book?[paper,type,paper,paper][i]:[paper,type,accent][i],fg=ink(bg,k)
     const items=[],m=Math.min(W,H),wide=W>H
     const add=(kind,x,y,w,h,color,extra={})=>items.push({id:uuid(),kind,x,y,w,h,size:48,label:'',ink:color,...extra})
     const rect=(x,y,w,h,color)=>add('R',x+w/2,y+h/2,w,h,color)
     const label=(s,x,y,w,size,color=fg,head=false)=>{
       if(!s)return
       const px=Math.max(1,Math.min(size,w/(Math.max(1,Array.from(s).length)*.83)))
       add('T',x+w/2,y,w,px*1.25,color,{label:s,family:head?k.heading:k.body,size:px,weight:head,align:'left',wrap:true,tracking:0})
     }
     const logo=(x,y,w,h)=>{
       if(!k.logo)return label(k.name,x,y,w,Math.min(h*.6,55),book?ink(paper,k):fg,true)
       const width=Math.min(w,h*k.ratio)
       add('I',x+width/2,y,width,width/k.ratio,'000000',{data:k.logo,label:'Логотип '+k.name})
     }
     if(book){
       const captions=['Фирменный стиль',k.logo?'Логотип':'Написание названия','Палитра','Типографика']
       label(captions[i],86,77,1000,38);label('0'+(i+1)+'   /   04',1340,77,215,28)
       rect(86,133,1428,3,fg)
       if(i===0){
         label(k.name,86,403,1010,142,fg,true)
         label(k.client,90,571,950,48)
         for(let n=0;n<6;n++)add('O',1300,450+n*10,415-60*n,415-60*n,n%2?bg:accent,{folder:'Графика'})
         rect(86,755,714,45,accent);rect(800,755,714,45,second)
       }else if(i===1){
         rect(86,205,1428,455,paper);logo(260,433,1080,310)
         label(k.logo?'Сохраняйте пропорции логотипа при изменении размера.':'Для названия используйте гарнитуру '+k.heading+'.',86,765,1410,36)
       }else if(i===2){
         k.palette.forEach((c,j)=>{
           const x=86+j*360
           rect(x,224,343,377,c)
           if(c===paper){rect(x,224,343,2,type);rect(x,599,343,2,type)}
           label(roles[j],x,676,332,31);label('#'+c,x,739,331,42,fg,true)
         })
       }else{
         label('Заголовки',86,236,850,34);label(k.heading,86,356,1380,105,fg,true)
         rect(86,493,1428,3,accent)
         label('Основной текст',86,578,880,34)
         label(k.body+'   /   Аа Бб Вв   0123456789',86,712,1410,56)
       }
     }else{
       if(k.logo)rect(W*.065,H*.059,W*.26,m*.116,paper)
       logo(W*.08,H*.059+m*.058,W*.23,m*.09)
       const cx=wide?W*.774:W*.5,cy=wide?H*.50:H*.66,d=m*(wide?.61:.60)
       const paint=contrast(bg,accent)>1.6?accent:fg
       for(let n=0;n<7;n++){
         const z=d*(1-n*.12)
         if(i===1)add('R',cx+(n-3)*d*.14,cy,d*.093,d*(.5+Math.sin(n*.56)*.46),n%2?second:paint,{radius:d*.045,folder:'Графика'})
         else add('O',cx+n*m*.006,cy,z,z,n%2?bg:paint,{folder:'Графика'})
       }
       const width=W*(wide?.49:.84)
       label(title,W*.08,H*(wide?.405:.281),width,m*.13,fg,true)
       label(detail,W*.08,H*(wide?.60:.386),width,m*.047)
       rect(W*.08,H*.92,W*.84,3,fg)
     }
     boards.push({width:W,height:H,paper:bg,items})
   }
   return boards
 }
 return {valid,roles,contrast,ink,library,apply,create}
})()
