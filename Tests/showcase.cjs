const {chromium}=require('playwright'),assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),os=require('node:os')
;(async()=>{
const dir=fs.mkdtempSync(os.tmpdir()+'/forma-en-'),env={...process.env,FORMA_TEST_DIR:dir,FORMA_PORT:'41852'}
const id=cp.execSync('node showcase.mjs',{env}).toString().trim()
const server=cp.spawn(process.execPath,['bridge.mjs'],{env})
let browser
try{
 browser=await chromium.launch({channel:'chrome'})
 const t=await browser.newPage({locale:'en-US',viewport:{width:1560,height:1000},deviceScaleFactor:1.5})
 t.setDefaultTimeout(7000)
 t.on('pageerror',e=>console.error(e.message))
 await t.goto('http://127.0.0.1:41852/#'+id)
 await t.waitForFunction(()=>typeof p!=='undefined'&&p?.boards.length===3)
 const click=s=>t.getByText(s,{exact:true}).first().click()
 for(const [i,name] of ['Flux','Ridge','Phase'].entries()){
   await t.evaluate(async i=>{switchBoard(i);await slideReady(board());draw();fit()},i)
   await click(['Pass button','Ridge','Badge'][i])
   await t.mouse.move(5,5)
   if(process.env.CAPTURE)await t.screenshot({path:'docs/'+name+'.png'})
   console.log(name,(await t.locator('body').innerText()).split('\n').filter(s=>/[А-я]/.test(s)))
 }
 const before=await t.evaluate(()=>{board().items.at(-1).layerName='Заливка';render();return JSON.stringify(p)})
 await t.locator('#layers').getByText('Заливка',{exact:true}).waitFor()
 await t.click('#language')
 assert.equal(await t.evaluate(()=>JSON.stringify(p)),before)
 assert.equal(await t.innerText('#export'),'Экспорт')
 await t.reload()
 await t.waitForSelector('.boardLine')
 assert.equal(await t.innerText('#export'),'Экспорт')
 await t.click('#language')
 assert.equal(await t.innerText('#export'),'Export')
 await t.evaluate(()=>switchBoard(0))
 for(const format of ['SVG','JPEG','PNG','PDF']){
   await t.click('#export')
   await t.locator('.formatSheet select').first().selectOption('batch')
   const boxes=t.locator('.batchList input')
   await boxes.first().uncheck()
   assert(await t.locator('.fileActions button').first().isDisabled())
   await boxes.first().check()
   if(format!=='PNG')await boxes.nth(2).uncheck()
   if(format==='PNG'&&process.env.CAPTURE)await t.screenshot({path:'docs/Export.png'})
   const event=t.waitForEvent('download',{timeout:16000})
   await click(format==='PDF'?'PDF':format+' · ZIP')
   const file=await event
   const out=await file.path()
   if(format==='PDF')assert.equal(await t.evaluate(async s=>(await PDFLib.PDFDocument.load(s)).getPageCount(),fs.readFileSync(out).toString('base64')),2)
   else{
     const names=cp.execFileSync('unzip',['-Z1',out]).toString().trim().split('\n')
     assert.equal(names.length,format==='PNG'?3:2)
     assert.deepEqual(names.map(n=>n.slice(0,2)),format==='PNG'?['01','02','03']:['01','03'])
     if(format==='PNG'){
       const bytes=cp.execFileSync('unzip',['-p',out,'01-*'],{maxBuffer:15000000})
       assert.equal(bytes.readUInt32BE(16),1600);assert.equal(bytes.readUInt32BE(20),1080)
     }
     assert(names.every(n=>n.endsWith('.'+format.toLowerCase())))
     cp.execFileSync('unzip',['-t',out])
   }
   console.log(format,'OK')
 }
}finally{server.kill();await browser?.close()}
})()
