// Cloud only. A local capability is issued by the Mac after explicit pairing.
;(()=>{
 if(guestToken)return
 const key='forma.device.v1',address='http://127.0.0.1:41837/mac-sync'
 const panel=el('dialog',document.body)
 panel.setAttribute('aria-label','Синхронизация')
 el('h2',panel,'Синхронизация с Mac')
 const info=el('p',panel,'Открой «Синхронизация» в приложении Forma на этом Mac и нажми «Подключить браузер».')
 const code=el('input',panel)
 code.placeholder='Код из приложения';code.setAttribute('aria-label',code.placeholder);code.maxLength=12;code.autocomplete='off'
 const feedback=el('p',panel,'')
 feedback.setAttribute('role','status')
 const connect=button(panel,'Подключить',pair);connect.className='primary'
 const run=button(panel,'Обновить сейчас',tick)
 const stop=button(panel,'Отключить',async()=>{
   try{await local('stop');localStorage.removeItem(key);link=null;show('Синхронизация отключена. Сохранённые проекты остались на месте.')}
   catch{show('Не удалось отключить. Отключи синхронизацию в приложении на Mac.')}
 })
 button(panel,'Закрыть',()=>panel.close())
 const entry=button(dlg,'Синхронизация с Mac',()=>{dlg.close();panel.showModal()})
 $('mac').before(entry)
 const badge=button(document.querySelector('header'),'Mac',()=>panel.showModal())
 badge.id='macBadge';badge.style.cssText='font-size:12px;padding:6px;color:#165da6'
 $('status').after(badge)
 let link=JSON.parse(localStorage.getItem(key)||'null'),busy=false
 function show(message,warning=false){
   feedback.textContent=message
   info.textContent=link?'Все проекты синхронизируются, пока сайт и приложение открыты на одном Mac. При одновременных изменениях появится копия.':'В приложении Forma на этом Mac открой «Синхронизация» и нажми «Подключить браузер». Код разрешает обмен всеми проектами с текущим аккаунтом.'
   code.hidden=connect.hidden=!!link
   badge.hidden=run.hidden=stop.hidden=!link
   badge.textContent=warning?'Mac !':'Mac ↔'
   badge.title=message;entry.title=message
 }
 async function request(url,options){
   const r=await fetch(url,{...options,signal:AbortSignal.timeout(30000)})
   if(!r.ok)throw Object.assign(Error(String(r.status)),{status:r.status})
   return r.json()
 }
 function local(op,body={}){
   return request(address,{method:'POST',headers:{'Content-Type':'application/json',...(link?{Authorization:'Bearer '+link.token}:{})},body:JSON.stringify({op,account:link?.account,...body})})
 }
 function cloud(url,body){
   return request(url,{headers:{'X-Forma-Account':link.account,'Content-Type':'application/json'},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
 }
 async function pair(){
   const value=code.value.trim().toUpperCase()
   if(!/^[A-F0-9]{12}$/.test(value))return show('Нужен код из 12 символов.')
   connect.disabled=true
   try{
     const {account}=await request('/device-account')
     const {token}=await local('pair',{code:value,account})
     localStorage.setItem(key,JSON.stringify({account,token}));link={account,token}
     code.value='';show('Браузер подключён.');await tick()
   }catch(e){show(e.status===403?'Код не подходит или истёк. Запроси новый код на Mac.':'Открой приложение Forma и разреши браузеру доступ к локальной сети.')}
   finally{connect.disabled=false}
 }
 function canonical(project){
   return JSON.stringify(project,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
 }
 async function exchange(){
   const entries=await cloud('/projects')
   const {rows}=await local('list')
   const mac=new Map(rows.map(v=>[v.id,v])),web=new Map(entries.map(v=>[v.id,v]))
   let errors=[],copies=0,transfers=0,pending=false
   for(const id of new Set([...web.keys(),...mac.keys()])){
     const m=mac.get(id),w=web.get(id),base=m?.base,revision=m?.revision??null
     if(!w&&!m||w&&base&&base.local===revision&&base.remote===w.revision)continue
     if(id===p?.id&&(drag||saving||dirty||conflict)){pending=true;continue}
     try{
       const args={id,revision}
       if(!w||base&&base.remote===w.revision){
         const {project}=await local('get',args)
         if(JSON.stringify(project).length>10000000)throw Error('больше 10 МБ')
         const result=await cloud('/save',{project,revision:w?.revision??null})
         await local('ack',{...args,remote:result.revision})
       }else{
         const {project,revision:remote}=await cloud('/project/'+id)
         let split=!!m&&base?.local!==revision
         if(split){
           const current=await local('get',args)
           if(canonical(current.project)===canonical(project)){
             await local('ack',{...args,remote});continue
           }
         }
         await local('put',{...args,project,remote,split})
         if(split)copies++
       }
       transfers++
     }catch(e){
       if(e.status===403)throw e
       errors.push((w?.title||id.slice(0,8))+' — '+(e.status===409?'повторим при следующей проверке':e.message==='больше 10 МБ'?e.message:'ошибка обмена'))
     }
   }
   if(transfers&&!document.hidden)refresh()
   if(copies)localStorage.setItem(key+'.notice','Создано копий с Mac: '+copies+'. Найди их в проектах.')
   const notice=localStorage.getItem(key+'.notice')
   if(!errors.length&&!pending)await local('done')
   show([pending?'Ожидание сохранения проекта':errors.length?'Не синхронизировано: '+errors.join(', '):'Обновлено в '+new Date().toLocaleTimeString('ru-RU'),notice].filter(Boolean).join(' '),!!errors.length||!!notice)
   if(panel.open&&notice)localStorage.removeItem(key+'.notice')
 }
 async function tick(){
   if(busy||!link)return
   busy=true;run.disabled=stop.disabled=true
   try{
     if(navigator.locks)await navigator.locks.request('forma-sync',{ifAvailable:true},lock=>lock&&exchange())
     else await exchange()
   }catch(e){
     if(e.status===403){link=null;localStorage.removeItem(key);show('Доступ изменился. Повтори подключение в нужном аккаунте.')}
     else show('Обмен приостановлен. Проверь сеть, доступ к локальной сети и приложение на Mac.',true)
   }finally{busy=false;run.disabled=stop.disabled=false}
 }
 show(link?'Проверяем подключение…':'Код действует 5 минут.')
 if(new URLSearchParams(location.search).get('connect')==='mac'&&!link)panel.showModal()
 window.addEventListener('storage',e=>{if(e.key===key){link=JSON.parse(e.newValue||'null');show('Подключение изменено.')}})
 window.addEventListener('online',tick)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
 setInterval(tick,12000)
 tick()
})()
