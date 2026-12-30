// Three editable artboards. The two original renders are embedded as image layers.
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {randomUUID} from 'node:crypto'
const uuid=()=>randomUUID().toUpperCase()
const dir=process.env.FORMA_TEST_DIR||path.join(os.homedir(),'Library/Application Support/Forma Studio/Projects')
const project={title:'Forma   /   Campaign studies',id:uuid(),active:0,boards:[]}
let items
function artboard(screenName,width,height,paper){
 items=[]
 project.boards.push({screenName,screenID:uuid(),width,height,paper,items})
}
function add(kind,layerName,x,y,w,h,ink,extra={}){
 items.push({id:uuid(),kind,layerName,x,y,w,h,ink,label:'',size:24,...extra})
}
const shape=(name,x,y,w,h,color,radius=0,more={})=>add('R',name,x,y,w,h,color,{radius,...more})
const text=(label,x,y,size,ink,more={})=>add('T',label.length>15?({250:"Festival",68:"Navigation",753:"Subtitle",1028:"Location",507:"Subtitle",493:"Subtitle",1357:"Trail",90:"Collection",132:"Issue",1100:"Workshop"}[y]||label):label,x,y,200,size*1.2,ink,{family:'Arial',label,size,weight:true,...more})
const image=(file,name,x,y,w,h)=>add('I',name,x,y,w,h,'FFFFFF',{data:fs.readFileSync(new URL('./Examples/'+file+'.jpg',import.meta.url),'base64')})
const black='0F0F12',ice='F4F3FA',acid='D3FF3C',mono={family:'Courier New'}
artboard('Flux — Web',1600,1080,black)
image('Flux','Liquid chrome',1127,531,952,952)
for(let i=0;i<5;i++)shape('Pulse',83+11*i,68,7,[20,35,50,35,20][i],acid,4,{folder:'Wordmark'})
text('FLUX',206,69,42,ice,{tracking:-2})
text('Overview         Artists         Venue',796,68,23,ice,{weight:false})
shape('Ticket outline',1425,68,190,58,ice,30,{noFill:true,stroke:ice,line:2})
text('Tickets   ↗',1425,68,22,ice)
shape('Top rule',800,137,1440,1,'505054')
text('01   /   SOUND FESTIVAL',266,250,26,acid,mono)
text('Future',391,397,218,ice,{tracking:-13})
text('Signal',381,593,215,ice,{tracking:-12})
text('Electronic music & digital art',321,753,37,ice,{weight:false})
shape('Pass button',254,869,344,86,acid,43)
text('Get your pass    ↗',254,869,31,black)
shape('Bottom rule',800,978,1440,1,'505054')
text('BERLIN    /    DE',204,1028,24,ice,mono)
text('18—20  SEP  2027',800,1028,24,ice,mono)
text('VOL.  07',1454,1028,24,ice,mono)
artboard('Ridge — Print',1200,1500,'F5E1B9')
image('Ridge','Hazy peaks',600,835,1200,1330)
const ink='202321',cream='FAEACE',serif={family:'Georgia',weight:false}
text('FIELD JOURNAL',219,76,25,ink,{tracking:4})
text('WALKING EDITION',954,76,25,ink,{tracking:4})
shape('Masthead rule',600,128,1040,2,ink)
text('Ridge',583,296,292,ink,{...serif,tracking:-19})
text('An atlas of slow journeys',600,493,43,ink,{...serif,italic:true})
text('01',174,1302,156,cream,serif)
text('THE JAPAN ISSUE',905,1298,34,cream,{tracking:4})
text('Kumano Kodo   /   70 km on foot',872,1357,29,cream,serif)
shape('Footer rule',600,1416,1040,2,cream)
artboard('Phase — Social',1200,1200,'193CFA')
const blue='193CFA',white='FAFAF0'
for(let i=0;i<64;i++){
 const a=i/64*Math.PI*2
 add('O','Contour '+(i+1),600+208*Math.cos(a),601+208*Math.sin(a),418+136*Math.sin(3*a),222,white,{angle:i*360/64+38,noFill:true,line:5,stroke:white,folder:'Kinetic sculpture'})
}
text('Phase®',260,113,117,white,{tracking:-8})
text('FORM IN MOTION',948,90,30,white,mono)
text('STUDY   03 / 12',944,132,30,white,mono)
shape('Badge',597,604,220,86,'FF6734',43,{angle:-14})
text('OPEN LAB',597,604,31,black,{angle:-14})
text('Design workshop',342,1100,65,white,{tracking:-3})
text('06.12    ↗',959,1100,65,white,{tracking:-3})
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(path.join(dir,project.id+'.json'),JSON.stringify(project),{flag:'wx',mode:0o600})
console.log(project.id)
