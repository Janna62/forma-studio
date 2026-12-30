const {chromium}=require('playwright'),assert=require('assert'),cp=require('child_process'),fs=require('fs'),os=require('os')
;(async()=>{
const dir=fs.mkdtempSync(os.tmpdir()+'/forma07-'),env={...process.env,FORMA_TEST_DIR:dir,FORMA_PORT:'41840'}
const server=cp.spawn(process.execPath,['bridge.mjs'],{env})
let browser
try{
const items=[100,200,300].map((x,i)=>({kind:"T",label:"Test",size:30,typeStyle:"Title",colorStyle:"Brand",layerName:"Card"+i,x,y:200,w:80,h:50,folder:i===1?"Cards/Inner":"Cards",ink:"CC3344"}))
const data={jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'create_forma_design',arguments:{title:'Echo · Ритм',boards:[{width:800,height:1000,paper:'FFFFFF',items},{paper:'FFFFFF',width:800,height:800,items:[items[0],{...items[2],locked:true}]}]}}}
const msg=JSON.parse(cp.execSync('node bridge.mjs --stdio',{input:JSON.stringify(data)+'\n',env}))
const id=JSON.parse(msg.result.content[0].text).id
browser=await chromium.launch({channel:'chrome',headless:true})
const t=await browser.newPage({locale:'ru-RU',viewport:{width:1065,height:682}});t.setDefaultTimeout(3500)
t.on('pageerror',e=>console.error(e));await t.goto('http://127.0.0.1:41840')
const layer=name=>t.locator('#layers').getByText(name,{exact:true})
const click=name=>t.getByText(name,{exact:true}).click()
await layer('Card0').waitFor()
const y=await t.evaluate(()=>{
 const list=board().items
 list.push(...Array.from({length:40},(_,i)=>({...list[0],id:crypto.randomUUID(),folder:'',layerName:'Row'+i})))
 render()
 const l=$('layers');l.scrollTop=310;return l.scrollTop
})
assert(y>0)
for(const n of [80,126,176]){
 const r=await t.locator('#layers').boundingBox()
 await t.mouse.click(r.x+58,r.y+n)
 assert.equal(await t.locator('#layers').evaluate(e=>e.scrollTop),y)
}
console.log('40 layers, 3 clicks, preserved scroll',y)
}finally{server.kill();await browser?.close()}})()
