const $=s=>document.querySelector(s)
const app=$('#app'),dialog=$('dialog')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const icon=name=>`<i data-lucide="${name}"></i>`
const paint=()=>lucide.createIcons()
const btn=(a,name,label='',cls='',attrs='')=>`<button type="button" data-act="${a}" class="${cls}" ${attrs}>${name?icon(name):''}${label}</button>`
const small=(a,name,title)=>btn(a,name,'','small',`title="${title}" aria-label="${title}"`)
const logo=`<button data-act="home" class="logo"><span>${icon('list-checks')}</span>Test Maker</button>`
const date=d=>new Date(d).toLocaleDateString('ru',{day:'numeric',month:'short',year:'numeric'}).replace(' г.','')
let tests=[],current,list=false,search='',subject='',sort='updated',targetId,imageQ,timer,drag,revision=0
function toast(s){$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').textContent='',3800)}
function modal(title,body){
 dialog.innerHTML=`<div class="row"><h2>${title}</h2>${small('close','x','Закрыть')}</div>${body}`
 dialog.showModal();paint()
}
function save(){
 if(!isTeacher())return
 const t=current,rev=++revision
 t.updated=Date.now()
 const status=$('#status')
 if(status)status.textContent='Сохранение…'
 return queueSave(t).then(()=>{
  if(status&&rev===revision)status.textContent='Сохранено'
 }).catch(()=>{if(status)status.textContent='Ошибка записи';toast('Не удалось сохранить. Скачайте копию JSON.')})
}
function download(blob,ext){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=(current.title||'Тест')+ext;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function home(){
 flushSave()
 if(!isTeacher())return
 current=null;renderNumber++
 const subjects=[...new Set(tests.map(t=>t.subject).filter(Boolean))].sort()
 if(!subjects.includes(subject))subject=''
 document.title='Test Maker — Мои тесты'
 app.innerHTML=`<header><nav>${logo}
 <div class="tools adminTools">${btn("viewAs","eye","Вид ученика","outline")}${btn("account","user-round","Личный кабинет","outline")}${small("logout","log-out","Выйти")}</div></nav></header>
 <main><section class="hero"><h1>Мои тесты</h1><p>Создавайте тесты и готовьте материалы к печати.</p><div class="heroActions">${btn('import','upload','Импорт','outline')}${btn('new','plus','Создать тест','primary')}</div></section>
 <div class="toolbar"><label class="search">${icon('search')}<input id="search" value="${esc(search)}" placeholder="Поиск тестов..." aria-label="Поиск тестов"></label>
 <label class="select">${icon('sliders-horizontal')}<select id="subject" aria-label="Предмет"><option value="">Все предметы</option>${subjects.map(s=>`<option ${subject===s?'selected':''} value="${esc(s)}">${esc(s)}</option>`).join('')}</select>${icon('chevron-down')}</label>
 <label class="select sort">${icon('arrow-down-wide-narrow')}<select id="sort" aria-label="Сортировка"><option value="updated">Сначала новые</option><option value="old">Сначала старые</option><option value="title">По названию</option><option value="created">По дате создания</option></select>${icon('chevron-down')}</label>
 <div class="switch">${small('grid','layout-grid','Плитка')}${small('list','list','Список')}</div></div>
 <div id="cards"></div></main>`
 $('#sort').value=sort
 cards()
}
function cards(){
 let visible=[...tests].sort((a,b)=>b.updated-a.updated)

 visible=visible.filter(t=>(!subject||t.subject===subject)&&(t.title+' '+t.subject).toLowerCase().includes(search.toLowerCase().trim()))
 if(sort==='old')visible.reverse()
 if(sort==='created')visible.sort((a,b)=>b.created-a.created)
 if(sort==='title')visible.sort((a,b)=>a.title.localeCompare(b.title,'ru'))
 document.querySelectorAll('.switch button').forEach((b,i)=>b.classList.toggle('active',i===Number(list)))
 $('#cards').className=list?'list':'grid'
 $('#cards').innerHTML=visible.map(t=>{
  const pic='book-open',color='purple'
  const n=questions(t).length
  const word=n%100>=11&&n%100<=14?'вопросов':n%10===1?'вопрос':n%10>=2&&n%10<=4?'вопроса':'вопросов'
  return `<article data-id="${t.id}" class="card ${color}">
   <div class="row"><div class="subject"><span>${icon(pic)}</span>${esc(t.subject||'Без предмета')}</div>${small('menu','ellipsis','Действия')}</div>
   <button class="title" data-act="edit">${esc(t.title||'Без названия')}</button>
   <div class="meta">${icon('files')}${n} ${word}<b></b>${icon('clock')}${t.minutes} мин<b></b>${icon('award')}${total(t)} б.</div>
   <footer>${date(t.created)} · ${btn('publish',t.link?'link':'send',t.link?'Ссылка':'Опубликовать','shareBtn')}</footer>
   <aside hidden>${btn('duplicate','copy','Дублировать')}${btn('export','download','Скачать JSON')}${btn('delete','trash-2','Удалить','danger')}</aside>
  </article>`
 }).join('')||`<div class="empty">${icon('files')}<h2>${tests.length?'Тесты не найдены':'Здесь появятся ваши тесты'}</h2>${tests.length?btn('clear','','Сбросить фильтры','outline'):btn('new','plus','Создать тест','primary')}</div>`
 paint()
}
function field(k,label,obj=current,area=false,placeholder=''){
 const val=esc(obj[k])
 return `<label>${label}${area?`<textarea data-field="${k}" placeholder="${placeholder}">${val}</textarea>`:`<input data-field="${k}" value="${val}" ${typeof obj[k]==='number'?'type="number" min="1"':''} placeholder="${placeholder}">`}</label>`
}
function editor(focus=-1){
 if(!isTeacher())return
 renderNumber++
 document.title=(current.title||'Новый тест')+' — Test Maker'
 let n=0
 app.innerHTML=`<header><nav>${btn('back','arrow-left','К тестам')}<div class="tools"><span id="status">Сохранено</span>${small('export','download','Скачать JSON')}${btn('publish',current.link?'link':'send',current.link?'Ссылка':'Опубликовать','outline')}${btn('preview','eye','Просмотр','primary')}</div></nav></header>
 <main class="work"><div><section class="panel"><h2>Параметры теста</h2>
 ${field('title','Название теста',current,false,'Новый тест')}
 <div class="pair">${field('subject','Предмет')}${field('minutes','Время, мин')}</div>
 <details><summary>Школа, учитель и инструкции</summary>${field('school','Учебное заведение')}${field('teacher','Учитель')}${field('instructions','Инструкции для ученика',current,true)}</details></section>
 <div id="items">${current.items.map((q,i)=>`<section class="panel item" data-i="${i}">
 <div class="row"><span draggable="true" title="Перетащить">${icon('grip-vertical')}</span><strong>${q.type===6?'Раздел':'Вопрос '+(++n)}</strong>
 <div class="tools">${i?small('up','arrow-up','Выше'):''}${i<current.items.length-1?small('down','arrow-down','Ниже'):''}${small('clone','copy','Копировать')}${small('remove','trash-2','Удалить')}</div></div>
 ${q.type===6?field('text','Заголовок',q):questionForm(q,i)}</section>`).join('')}</div>
 ${btn('add','plus','Добавить вопрос','outline wide')}</div>
 <section class="panel side"><h2>Структура теста</h2><div id="stats"></div><div id="links"></div>
 <details><summary>Задать общий балл</summary>
 <p>Баллы будут распределены поровну. Остаток получат первые вопросы.</p>
 <form id="score"><input type="number" aria-label="Общий балл" min="${Math.max(1,questions(current).length)}" required value="${total(current)}"><button class="outline wide">Распределить</button></form></details>
 ${btn('add','plus','Добавить вопрос','primary wide')}${btn('section','heading','Добавить раздел','outline wide')}</section></main>`
 stats();paint()
 if(focus>=0)document.querySelectorAll('.item')[focus]?.scrollIntoView({block:'center'})
}
function questionForm(q,i){
 return `<div class="pair"><label>Тип вопроса<select data-field="type">${types.slice(0,6).map((s,k)=>`<option value="${k}" ${k===q.type?'selected':''}>${s}</option>`).join('')}</select></label>${field('points','Баллы',q)}</div>
 ${field('text','Текст вопроса',q,true,q.type===4?'Обозначьте пропуск так ___':'Введите вопрос')}
 ${q.image?`<img src="${q.image}" alt="Иллюстрация">${btn('unphoto','x','Удалить изображение')}`:btn('photo','image-plus','Добавить изображение')}
 ${q.type<3?`<p>Отметьте правильн${q.type===1?'ые ответы':'ый ответ'}</p>${q.options.map((v,k)=>`<div class="option"><input type="${q.type===1?'checkbox':'radio'}" name="q${i}" data-correct="${k}" aria-label="Правильный ответ ${letters[k]}" ${q.correct.includes(k)?'checked':''}>${letters[k]}<input aria-label="Вариант ${letters[k]}" data-option="${k}" value="${esc(v)}" ${q.type===2?'readonly':''}></div>`).join('')}`:field('answer',q.type===5?'Критерии оценивания':'Ожидаемый ответ',q,true)}
 <details ${q.note?'open':''}><summary>Пояснение для учителя</summary>${field('note','Только в ключе',q,true)}</details>`
}
app.onsubmit=e=>{
 e.preventDefault()
 if(e.target.id!=='score'||!isTeacher())return
 const all=questions(current),score=Number(e.target.querySelector('input').value)
 if(!all.length)return toast('Сначала добавьте вопросы')
 all.forEach((q,i)=>q.points=Math.floor(score/all.length)+Number(i<score%all.length))
 refresh()
}
function stats(){
 $('#stats').textContent='Вопросов — '+questions(current).length+' · Баллов — '+total(current)
 let n=0
 $('#links').innerHTML=current.items.map((q,i)=>btn('jump','',q.type===6?esc(q.text||'Раздел'):++n,'',`data-index="${i}"`)).join('')
}

function preview(key=false){
 if(!isTeacher())return
 const err=validate(current)
 if(err)return toast(err)
 app.innerHTML=`<header><nav>${btn('edit','arrow-left','Редактор')}<div class="tabs">${btn('student','','Лист ученика',key?'':'active')}${btn('teacher','','Ключ учителя',key?'active':'')}</div><div class="tools">${btn('pdf','download','PDF','outline printAction','disabled')}${btn('print','printer','Печать','primary printAction','disabled')}</div></nav></header><main id="pages" data-key="${key}"></main>`
 paint();scrollTo(0,0);renderExam(current,key)
}
function refresh(i){save();editor(i)}
function move(i,j){
 if(i===j)return
 current.items.splice(j,0,current.items.splice(i,1)[0]);refresh(j)
}
function openTest(t){
 current=t;editor();scrollTo(0,0)
}
function insert(t){
 tests.unshift(t);openTest(t);save()
}
function exportTest(t){
 const old=current;current=t
 download(new Blob([JSON.stringify({...t,link:undefined},null,2)],{type:'application/json'}),'.json')
 current=old
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-act]'),a=b?.dataset.act
 if(a==='close'){dialog.close();return}
 try{if(await handleRole(a,b)||!isTeacher())return}catch(err){toast(err.message);return}
 const card=e.target.closest('.card'),t=card?tests.find(t=>t.id===card.dataset.id):current
 const i=Number(e.target.closest('.item')?.dataset.i),items=current?.items,q=items?.[i]
 const menu=card?.querySelector('aside'),shown=menu&&!menu.hidden
 document.querySelectorAll('aside').forEach(m=>m.hidden=true)
 if(['publish','copyLink','unpublish','republish'].includes(a)){
  b.disabled=true
  try{await publishing(a,t)}catch(err){dialog.close();toast(err.message)}finally{b.disabled=false}
  return
 }
 switch(a){
 case 'menu':menu.hidden=shown;break
 case 'home':case 'clear':search=subject='';sort='updated';home();break
 case 'back':home();break
 case 'grid':case 'list':list=a==='list';cards();break
 case 'new':insert({...blank(),items:[question()]});$('[data-field=title]').focus();break
 case 'edit':openTest(t);break
 case 'duplicate':insert({...structuredClone(t),link:undefined,id:uid(),title:(t.title||'Тест')+' (копия)',created:Date.now()});break
 case 'delete':targetId=t.id;modal('Удалить тест?',`<p>«${esc(t.title||'Без названия')}» будет удалён без возможности восстановления.</p><div class="tools">${btn('close','','Отмена','outline')}${btn('confirm','','Удалить','red')}</div>`);break
 case 'confirm':
  try{await pending.catch(()=>{});await api('remove',{id:targetId});tests=tests.filter(t=>t.id!==targetId);dialog.close();home()}catch{toast('Не удалось удалить тест')}break
 case 'close':dialog.close();break
 case 'help':modal('Как пользоваться Test Maker','<p>Создайте тест. Нажмите «Опубликовать» и отправьте ссылку ученикам. Введите вопросы и отметьте ответы. Максимальный балл равен сумме баллов за вопросы.</p><p>В разделе «Просмотр» выберите лист ученика или ключ учителя. Скачайте PDF или распечатайте каждый документ отдельно на A4 без дополнительных полей.</p><p>Тесты сохраняются на сервере. Для переноса скачайте JSON через меню теста и выберите «Импорт». JSON содержит ответы.</p>');break
 case 'import':$('#backup').click();break
 case 'export':exportTest(t);break
 case 'photo':imageQ=q;$('#photo').click();break
 case 'unphoto':q.image='';refresh(i);break
 case 'add':case 'section':items.push(question(a==='section'?6:0));refresh(items.length-1);break
 case 'clone':items.splice(i+1,0,structuredClone(q));refresh(i+1);break
 case 'remove':items.splice(i,1);refresh();break
 case 'up':move(i,i-1);break
 case 'down':move(i,i+1);break
 case 'jump':document.querySelectorAll('.item')[b.dataset.index].scrollIntoView({block:'center'});break
 case 'preview':case 'student':case 'teacher':preview(a==='teacher');break
 case 'print':window.print();break
 case 'pdf':download(pdfBlob,$('#pages').dataset.key==='true'?' — ключ.pdf':' — ученику.pdf');break
 }
})
app.oninput=e=>{
 if(!isTeacher())return
 const el=e.target,v=el.value
 if(el.id==='search'){search=v;cards();return}
 if(el.id==='subject'){subject=v;cards();return}
 if(el.id==='sort'){sort=v;cards();return}
 const {field:k,option,correct}=el.dataset
 const i=Number(el.closest('.item')?.dataset.i),q=current.items[i]
 if(k==='type'){
  const next=question(+v)
  if(q.type<2&&+v<2)next.options=q.options
  Object.assign(q,{type:+v,options:next.options,correct:[]})
  refresh(i);return
 }
 if(k)(q||current)[k]=el.type==='number'?Number(v):v
 if(option!==undefined)q.options[option]=v
 if(correct!==undefined)q.correct=q.type===1?[...el.closest('.item').querySelectorAll(':checked[data-correct]')].map(x=>+x.dataset.correct):[+correct]
 save();stats()
}
app.ondragstart=e=>{drag=Number(e.target.closest('.item')?.dataset.i);e.dataTransfer.setData('text/plain',String(drag))}
app.ondragover=e=>{if(e.target.closest('.item')&&Number.isInteger(drag))e.preventDefault()}
app.ondrop=e=>{
 if(!isTeacher())return
 const dest=e.target.closest('.item')
 if(dest&&Number.isInteger(drag)){e.preventDefault();move(drag,+dest.dataset.i)}
 drag=null
}
app.ondragend=()=>drag=null
$('#backup').onchange=async e=>{
 if(!isTeacher())return
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 try{
  const t=restore(JSON.parse(await f.text()))
  await Promise.all(t.items.filter(q=>q.image).map(q=>{const img=new Image();img.src=q.image;return img.decode()}))
  insert(t)
 }catch{toast('Неверный файл. Выберите JSON из Test Maker.')}
}
$('#photo').onchange=async e=>{
 if(!isTeacher())return
 const f=e.target.files[0],q=imageQ;e.target.value=''
 if(!f)return
 try{
  const pic=await createImageBitmap(f),c=document.createElement('canvas')
  const scale=Math.min(1,1400/Math.max(pic.width,pic.height))
  c.width=pic.width*scale;c.height=pic.height*scale
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(pic,0,0,c.width,c.height)
  pic.close()
  if(current?.items.includes(q)){q.image=c.toDataURL('image/jpeg',0.9);refresh(current.items.indexOf(q))}
 }catch{toast('Выберите изображение PNG, JPEG или WebP')}
}
login()
