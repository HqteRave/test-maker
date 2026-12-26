const types=['Один ответ (A–D)','Несколько ответов','Верно / неверно','Краткий ответ','Заполнить пропуски','Развёрнутый ответ','Раздел']
const uid=()=>crypto.randomUUID()
const question=(type=0)=>({type,text:'',points:1,options:type===2?['Верно','Неверно']:['','','',''],correct:[],answer:'',note:'',image:''})
const blank=()=>({id:uid(),created:Date.now(),updated:Date.now(),title:'',subject:'',school:'',teacher:'',minutes:45,instructions:'',items:[]})
const questions=t=>t.items.filter(q=>q.type!==6)
const total=t=>questions(t).reduce((s,q)=>s+Number(q.points),0)
function validate(t){
 if(!t.title.trim()||!t.subject.trim())return 'Заполните название и предмет'
 if(!Number.isInteger(t.minutes)||t.minutes<1)return 'Укажите длительность в минутах'
 if(!questions(t).length)return 'Добавьте хотя бы один вопрос'
 let n=0
 for(const q of t.items){
  if(q.type===6){if(!q.text.trim())return 'Введите заголовок раздела';continue}
  const prefix='Вопрос '+(++n)+'. '
  if(!q.text.trim())return prefix+'Введите текст'
  if(!Number.isInteger(q.points)||q.points<1)return prefix+'Укажите целое число баллов от 1'
  if(q.type<3){
   if(q.options.some(v=>!v.trim()))return prefix+'Заполните варианты ответа'
   if(new Set(q.options.map(v=>v.trim().toLowerCase())).size!==q.options.length)return prefix+'Варианты совпадают'
   if(!q.correct.length)return prefix+'Отметьте правильный ответ'
  }else if(!q.answer.trim())return prefix+'Укажите ожидаемый ответ или критерии'
  if(q.type===4&&!/_{3}/.test(q.text))return prefix+'Обозначьте пропуск тремя подчёркиваниями ___'
 }
}
function restore(raw){
 if(!raw||!Array.isArray(raw.items)||raw.items.length>2000)throw Error()
 const t=blank()
 for(const k of ['title','subject','school','teacher','instructions']){
  if(typeof raw[k]!=='string')throw Error()
  t[k]=raw[k]
 }
 if(!Number.isFinite(raw.minutes))throw Error()
 t.minutes=raw.minutes
 t.items=raw.items.map(r=>{
  if(!Number.isInteger(r.type)||!types[r.type]||!Number.isFinite(r.points))throw Error()
  const q=question(r.type)
  for(const k of ['text','answer','note','image']){
   if(typeof r[k]!=='string')throw Error()
   q[k]=r[k]
  }
  if(q.image&&!/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(q.image))throw Error()
  q.points=r.points
  if(q.type<3){
   if(!Array.isArray(r.options)||r.options.length!==q.options.length||r.options.some(s=>typeof s!=='string'))throw Error()
   if(q.type!==2)q.options=r.options
   if(!Array.isArray(r.correct)||r.correct.some(i=>!Number.isInteger(i)||i<0||i>=q.options.length)||(q.type!==1&&r.correct.length>1))throw Error()
   q.correct=[...new Set(r.correct)]
  }
  return q
 })
 return t
}

let auth='',ticket='',pending=Promise.resolve()
const token=location.hash.slice(1)
window.addEventListener('hashchange',()=>location.reload())
async function api(action,body={}){
 if(!backend.url||!backend.publishableKey.startsWith('sb_publishable_'))throw Error('База Supabase ещё не подключена')
 const response=await fetch(backend.url+'/rest/v1/rpc/test_maker',{
  method:'POST',credentials:'omit',cache:'no-store',
  headers:{'Content-Type':'application/json',apikey:backend.publishableKey},
  body:JSON.stringify({action,body,session_key:auth||null})
 })
 const data=await response.json()
 if(!response.ok||data?.error)throw Error(data?.error||'Сервер недоступен')
 return data
}
let batch,dirty=0
function flushSave(){
 if(batch)batch.release()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushSave()})
window.addEventListener('beforeunload',e=>{
 if(!dirty)return
 flushSave()
 e.preventDefault()
 e.returnValue=true
})
function queueSave(t,immediate=false){
 if(batch&&batch.test.id!==t.id)flushSave()
 if(!batch){
  const job=batch={test:t}
  dirty++
  const ready=new Promise(resolve=>{
   job.release=()=>{
    clearTimeout(job.timer)
    clearTimeout(job.limit)
    batch=null
    resolve(structuredClone(job.test))
   }
   job.limit=setTimeout(job.release,1800)
  })
  pending=Promise.all([pending.catch(()=>{}),ready])
   .then(([,test])=>api('save',{id:test.id,test}))
   .finally(()=>{dirty--})
 }
 batch.test=t
 clearTimeout(batch.timer)
 if(immediate)flushSave()
 else batch.timer=setTimeout(batch.release,450)
 return pending
}
function showLink(t){
 const url=location.origin+location.pathname+'#'+t.link
 modal('Тест опубликован',`<p>Любой, у кого есть ссылка, сможет указать Ф.И.О. и группу и пройти этот тест.</p>
 <input id="share" readonly value="${esc(url)}" style="padding:12px;width:100%">
 ${btn('copyLink','copy','Скопировать ссылку','primary wide')}
 <p>Изменения черновика не видны ученикам до повторной публикации.</p>
 ${btn('republish','refresh-cw','Обновить публикацию','outline wide')}
 ${btn('unpublish','link-2-off','Закрыть доступ по ссылке','danger wide')}`)
 $('#share').select()
}
let sharing
async function publishing(a,t){
 if(a==='copyLink'){
  $('#share').select()
  try{await navigator.clipboard.writeText($('#share').value);$('[data-act=copyLink]').textContent='Ссылка скопирована'}
  catch{$('[data-act=copyLink]').textContent='Нажмите Ctrl+C для копирования'}
  return
 }
 if(a==='publish')sharing=t
 const item=sharing
 if(a==='publish'&&item.link)return showLink(item)
 if(a==='unpublish'){
  if(!confirm('Закрыть доступ? Ученики с открытым тестом не смогут отправить ответы.'))return
  await api('unpublish',{id:item.id});delete item.link;dialog.close()
 }else{
  const err=validate(item)
  if(err){dialog.close();return toast(err)}
  await queueSave(item,true)
  item.link=await api('publish',{id:item.id})
  showLink(item)
 }
 if(current)editor();else cards()
}

