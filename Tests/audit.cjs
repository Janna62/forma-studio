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
const mouse=t.mouse,key=t.keyboard, drag=async(x,y,u,v)=>{await mouse.move(x,y);await mouse.down();await mouse.move(u,v,{steps:6});await mouse.up()}
const select=()=>t.evaluate(()=>[item()?.w,item()?.h,item()?.x,item()?.y])
await key.press('r');await drag(430,292,560,365)
await t.screenshot({path:'Tests/Audit.png'})
for(const scale of [.35,.86]){
 await t.evaluate(scale=>{zoom*=scale/k;layout()},scale)
 const g=await t.locator('.grip.se').boundingBox()
 const before=await select()
 await drag(g.x+5,g.y+5,g.x+35,g.y+25)
 const after=await select()
 console.log(scale,before,after)
 assert(Math.abs(after[0]-before[0]-30/scale)<1)
}
await key.press('Meta+a');assert.equal(await t.evaluate(()=>multi.size),4)
await key.press('Meta+c');await key.press('Meta+v');assert.equal(await t.evaluate(()=>board().items.length),8)
await key.press('Meta+z');assert.equal(await t.evaluate(()=>board().items.length),4)
await key.press('t');await mouse.click(500,301)
await t.fill('#inlineText','Привет');await key.press('Enter')
await mouse.dblclick(500,301);await t.fill('#inlineText','Мир');await key.press('Enter')
assert.equal(await t.evaluate(()=>item().label),'Мир')
console.log('Passed')
}finally{server.kill();await browser?.close()}
})()
