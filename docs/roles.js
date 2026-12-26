let teacherName=''

let user=null,attempt=null,interval,available=[],sending=false
const isTeacher=()=>user?.role==='teacher'
const clean=s=>s.trim().replace(/\s+/g,' ')
function login(){
 clearInterval(interval);user=current=attempt=imageQ=pdfBlob=null
 available=[];tests=[];search=subject='';renderNumber++
 dialog.close();dialog.innerHTML=''
 document.title='Test Maker — Вход'
 app.innerHTML=`<main class="entry"><div class="gate">
 <section class="welcome"><div class="logo"><span>${icon('list-checks')}</span>Test Maker</div>
 <h1>Добро пожаловать!</h1><p>Создавайте и проходите тесты в одном месте.</p></section>
 <form id="login" class="panel" autocomplete="off"><h1>${token?'Вход ученика':'Вход преподавателя'}</h1><p>${token?'Укажите свои данные для прохождения теста.':'Ученикам для входа нужна ссылка на тест.'}</p>
 <label>Ф.И.О.<div class="entryField">${icon('user-round')}<input id="fio" maxlength="150" placeholder="Фамилия Имя Отчество" required></div></label>
 <label><span id="groupTitle">Группа</span><div class="entryField">${icon('users')}<input id="group" maxlength="150" placeholder="Введите группу" required></div></label>
 ${token?'<p>Ф.И.О., группа и ответы будут доступны преподавателю.</p>':''}<div class="error" role="alert"></div><button class="primary wide">Войти ${icon('arrow-right')}</button></form></div></main>`
 paint()
 if(!token){
  $('#group').type='password'
  $('#group').placeholder='Введите пароль'
  $('#groupTitle').textContent='Пароль преподавателя'
 }
 if(!backend.url || !backend.publishableKey){
  $('#login .error').textContent='Идёт подключение базы данных. Вход временно недоступен.'
  for(const field of $('#login').elements)field.disabled=true
  return
 }
 $('#login').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target,name=clean($('#fio').value),group=$('#group').value
  const teacher=!token
  if(!name||!group.trim()){form.querySelector('.error').textContent='Заполните оба поля';return}
  form.querySelector('button').disabled=true
  try{
   if(teacher){
    const session=await api('login',{password:group,name,includeTests:true})
    auth=session.session;teacherName=esc(name)
    tests=session.tests??await api('list')
    user={role:'teacher',name};home()
   }
   else{user={role:'student',name,group:clean(group)};await studentHome()}
  }catch(e){user=null;form.querySelector('.error').textContent=e.message}
  finally{form.querySelector('button').disabled=false}
 }
}
async function account(){
 const results=(await api('results')).filter(r=>r.id.startsWith('attempt:')).sort((a,b)=>b.time-a.time)
 if(!isTeacher())return
 app.innerHTML=`<header><nav>${btn('home','arrow-left','К тестам')}<div class="tools">${btn('logout','log-out','Выйти')}</div></nav></header>
 <main class="work"><section><div class="panel"><h2>Личный кабинет</h2><p>${teacherName} · Преподаватель</p>${btn('password','key-round','Сменить пароль','outline')}</div>
 <div class="panel"><div class="row" style="flex-wrap:wrap;gap:8px"><h2>Работы учеников · ${results.length}</h2>
 ${results.length?btn('eraseAll','trash-2','Удалить все работы','outline danger'):''}</div>
 ${results.map(r=>`<details class="result" data-result="${esc(r.id)}"><summary>${esc(r.name)} · ${esc(r.group)} — ${esc(r.title)}</summary>
 <p>${new Date(r.time).toLocaleString('ru')} · ${esc(r.subject)}</p>
 ${r.answers.map((a,i)=>`<p><strong>${i+1}. ${esc(a.text)} (${a.points} б.)</strong><br>Ответ ученика — ${esc(a.value||'Нет ответа')}<br>Ключ — ${esc(a.key)}</p>`).join('')}
 ${btn('eraseOne','trash-2','Удалить работу','outline danger')}</details>`).join('')||'<p>Нет сохранённых работ.</p>'}</div></section>
 <section class="panel"><h2>Доступ к тестам</h2><p>Нажмите «Опубликовать» и отправьте ссылку ученикам. Черновики видны только вам.</p>${btn('viewAs','eye','Вид ученика','outline')}</section></main>`
 paint()
}
function confirmErase(row){
 const rows=row?[row]:[...app.querySelectorAll('.result[data-result]')]
 const ids=rows.map(el=>el.dataset.result)
 if(!ids.length)return
 modal(row?'Удалить работу?':'Удалить все работы?',
  `<p style="overflow-wrap:anywhere">${row?esc(row.querySelector('summary').textContent):'Работ в списке — '+ids.length}</p>
  <p>Ответы будут удалены без возможности восстановления. Ф.И.О., группа и отметка о попытке останутся. Повторно пройти тест будет нельзя.</p>
  <div class="error" role="alert"></div><div class="tools">${btn('close','','Отмена','outline')}${btn('confirmErase','trash-2','Удалить','danger')}</div>`)
 const confirmButton=dialog.querySelector('[data-act=confirmErase]')
 confirmButton.onclick=async e=>{
  e.stopPropagation()
  if(!isTeacher()||confirmButton.disabled)return
  const message=dialog.querySelector('.error')
  confirmButton.disabled=true
  const buttons=dialog.querySelectorAll('button')
  buttons.forEach(button=>button.disabled=true)
  dialog.oncancel=event=>event.preventDefault()
  try{
   const count=await api('erase_results',{ids})
   if(!confirmButton.isConnected)return
   dialog.close()
   dialog.innerHTML=''
   toast('Удалено работ — '+count)
   if(isTeacher()&&rows[0].isConnected)await account()
  }catch(err){
   if(message.isConnected)message.textContent=err.message
   else toast(err.message)
  }finally{
   dialog.oncancel=null
   buttons.forEach(button=>button.disabled=false)
  }
 }
 dialog.onclose=()=>{dialog.onclose=null;if(confirmButton.isConnected)dialog.innerHTML=''}
}
function passwordDialog(){
 modal('Сменить пароль',`<form class="panel change"><label>Текущий пароль<input type="password" name="old" autocomplete="current-password" required></label>
 <label>Новый пароль · минимум 12 символов<input name="next" type="password" autocomplete="new-password" required maxlength="150"></label>
 <label>Повторите пароль<input name="repeat" type="password" autocomplete="new-password" required></label><div role="alert" class="error"></div>
 <button class="primary wide">Сохранить пароль</button></form>`)
 $('.change').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target,{old,next,repeat}=Object.fromEntries(new FormData(form))
  const error=form.querySelector('.error')
  if(!next.trim()||next!==repeat){error.textContent='Проверьте новый пароль и его повтор';return}
  if([...next.trim()].length<12||new TextEncoder().encode(next).length>72){error.textContent='Нужны минимум 12 символов, максимум 72 байта';return}
  error.textContent=''
  form.querySelector('button').disabled=true
  try{
   auth=(await api('password',{password:old,next})).session
   dialog.close();dialog.innerHTML='';toast('Пароль изменён')
  }catch(err){error.textContent=err.message}
  finally{form.querySelector('button').disabled=false}
 }
}
const viewing=()=>user?.role==='preview'
function resumeKey(){return 'attempt:'+token+':'+[user.name,user.group].map(s=>encodeURIComponent(s.toLowerCase().replace(/ё/g,'е').replace(/\s/g,''))).join(':')}
function resumeId(){try{return sessionStorage.getItem(resumeKey())}catch{return null}}
async function studentHome(message=''){
 clearInterval(interval);attempt=null
 const session=user
 const all=viewing()?tests:token?[await api('open',{token})]:[]
 if(session!==user)return
 available=!viewing()?all:all.filter(t=>!validate(t)).map(({id,title,subject,minutes,instructions,items})=>({
  id,title,subject,minutes,instructions,items:items.map(({type,text,points,image,options})=>({type,text,points,image,options:type<3?options:[]}))
 }))
 document.title='Test Maker — Доступные тесты'
 app.innerHTML=`<header><nav><div class="logo"><span>${icon('list-checks')}</span>Test Maker</div><div class="tools">
 ${viewing()?btn('return','arrow-left','К преподавателю','outline'):btn('logout','log-out','Выйти','outline')}</div></nav></header>
 <main>${message?`<div class="notice" role="status">${message}</div>`:''}
 <section class="hero"><h1>Доступные тесты</h1><p>${viewing()?'Вид ученика · Пробные ответы не сохраняются':esc(user.name)+' · '+esc(user.group)}</p>${btn('reloadTests','refresh-cw','Обновить','outline')}</section>
 <section class="grid catalogue">${available.map((t,i)=>`<article class="panel purple"><div class="subject"><span>${icon('book-open')}</span>${esc(t.subject)}</div>
 <h2>${esc(t.title)}</h2><p>Вопросов — ${questions(t).length} · ${t.minutes} мин · ${total(t)} б.</p>
 ${viewing()?'':'<p>Одна попытка. Отсчёт времени идёт с первого запуска.</p>'}
 ${!viewing()&&resumeId()==='done'?'<strong>Работа сдана</strong>':btn('begin','play',!viewing()&&resumeId()?'Продолжить тест':'Начать тест','primary',`data-n="${i}"`)}</article>`).join('')||'<div class="empty"><h2>Откройте ссылку от преподавателя</h2></div>'}</section></main>`
 paint();scrollTo(0,0)
}

function begin(t,remaining=t.minutes*60000){
 const deadline=Date.now()+remaining
 attempt=t
 let n=0
 app.innerHTML=`<header><nav>${btn('leave','arrow-left','К тестам')}<div class="tools">${icon('timer')}<strong id="time"></strong>${btn('finish','send','Завершить','primary')}</div></nav></header>
 <main class="quiz"><section class="panel"><h2>${esc(t.title)}</h2><p>${esc(t.subject)} · ${t.minutes} мин · ${total(t)} б.</p>${esc(t.instructions)}</section>
 <form id="answers">${t.items.map(q=>{
  if(q.type===6)return `<h2>${esc(q.text)}</h2>`
  const i=n++
  return `<section class="panel item"><p>Вопрос ${n} из ${questions(t).length} · ${q.points} б.</p><h2>${esc(q.text)}</h2>
  ${q.image?`<img src="${q.image}" alt="Иллюстрация">`:''}
  ${q.type===1?'<p>Выберите все подходящие ответы</p>':''}
  ${q.type<3?q.options.map((v,k)=>`<label class="choice"><input type="${q.type===1?'checkbox':'radio'}" name="q${i}" value="${k}">${letters[k]}) ${esc(v)}</label>`).join(''):`<textarea name="q${i}" aria-label="Ответ ${n}" placeholder="Ваш ответ"></textarea>`}</section>`
 }).join('')}${btn('finish','send','Завершить тест','primary wide')}</form></main>`
 paint();scrollTo(0,0)
 const tick=()=>{
  const s=Math.max(0,Math.ceil((deadline-Date.now())/1000))
  $('#time').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  if(!s)submitAttempt()
 }
 interval=setInterval(tick,500);tick()
}
async function submitAttempt(){
 if(!attempt||sending)return
 clearInterval(interval);dialog.close();sending=true
 try{
  if(viewing())return await studentHome('Пробное прохождение завершено. Ответы не записаны.')
  const t=attempt,form=new FormData($('#answers'))
  const answers=questions(t).map((q,i)=>form.getAll('q'+i))
  await api('send',{attempt:ticket,answers})
  try{sessionStorage.setItem(resumeKey(),'done')}catch{}
  await studentHome('Работа отправлена преподавателю.')
 }catch(e){toast(e.message)}
 finally{sending=false}
}
async function handleRole(a,b){
 if(sending)return true
 if(a==='logout'){if(auth){flushSave();await pending.catch(()=>{});await api('logout').catch(()=>{});auth=''}login();return true}
 if(isTeacher()){
  if(a==='eraseOne'||a==='eraseAll'){confirmErase(a==='eraseOne'?b.closest('.result'):null);return true}
  if(a==='account'){await account();return true}
  if(a==='password'){passwordDialog();return true}
  if(a==='viewAs'){user={role:'preview'};await studentHome();return true}
  return false
 }
 if(!user)return true
 if(viewing()&&a==='return'){user={role:'teacher',name:teacherName};home();return true}
 if(a==='reloadTests')await studentHome()
 if(a==='begin'&&!attempt){
  if(viewing())begin(available[Number(b.dataset.n)])
  else{
   b.disabled=true
   try{
    const student=user
    const data=await api('start',{token,name:user.name,group:user.group,resume:resumeId()})
    if(user===student){
     ticket=data.attempt
     try{sessionStorage.setItem(resumeKey(),ticket)}catch{}
     begin(data.test,data.remaining)
    }
   }finally{b.disabled=false}
  }
 }
 if(attempt&&(a==='finish'||a==='leave')){
  const end=a==='finish'
  modal(end?'Завершить тест?':'Выйти из теста?',`<p>${end?(viewing()?'Пробные ответы не сохранятся.':'После отправки изменить ответы будет нельзя.'):'Введённые ответы будут потеряны.'}</p>
  <div class="tools">${btn('close','','Продолжить','outline')}${btn(end?'submitAnswers':'discard','',end?'Завершить':'Выйти','primary')}</div>`)
 }
 if(a==='submitAnswers')await submitAttempt()
 if(a==='discard'){dialog.close();await studentHome()}
 return true
}
