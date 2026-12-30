import {execFileSync} from 'node:child_process'
const ink='181827',paper='F7F1E4',orange='FF5028'
const items=[]
function text(label,x,y,size,weight=true){
 items.push({kind:'T',layerName:label,label,x,y,w:720,h:size*1.2,size,weight,ink,family:'Arial',align:'center'})
}
text('FORMA    /    POSTER SERIES                                      Nº 01',400,58,20)
text('ORBIT',400,206,208)
for(let i=0;i<12;i++){
 const w=570-44*i
 items.push({kind:'O',x:400+i*15,y:592-i*6,w,h:w,layerName:'Orbit '+(i+1),ink:[orange,paper,ink,paper][i%4]})
}
items.push({kind:'R',layerName:'Rule',x:400,y:905,w:690,h:3,ink})
text('SOUND & MOTION                                     24—26 AUG',400,951,23)
const args={title:'Orbit · Poster',boards:[{width:800,height:1000,paper,items}]}
const request={jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'create_forma_design',arguments:args}}
const result=JSON.parse(execFileSync(process.execPath,['bridge.mjs','--stdio'],{input:JSON.stringify(request)+'\n'}))
if(result.error||result.result.isError)throw Error(JSON.stringify(result))
console.log('Orbit',JSON.parse(result.result.content[0].text).id)
