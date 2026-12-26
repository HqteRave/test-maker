const letters='ABCD'
function exam(t,key){
 const accent='#33377b'
 const content=[
  {text:t.school,alignment:'center',margin:[0,0,0,8]},
  {text:key?'КЛЮЧ ДЛЯ УЧИТЕЛЯ':'ЛИСТ УЧЕНИКА',bold:true,fontSize:9,color:accent,characterSpacing:1.4},
  {text:t.title,bold:true,fontSize:20,margin:[0,5]},
  {text:t.subject+'   /   '+t.minutes+' мин   /   Максимум баллов — '+total(t),bold:true},
  {text:t.teacher?'Учитель — '+t.teacher:'',margin:[0,4,0,10]}
 ]
 if(!key)content.push({text:'Фамилия, имя ________________________________________________\nКласс / группа _____________________      Дата ___________________',lineHeight:1.7})
 if(t.instructions)content.push({text:t.instructions,italics:true,margin:[0,8]})
 let n=0
 for(const q of t.items){
  if(q.type===6){
   content.push({text:q.text,bold:true,fontSize:15,margin:[0,16,0,0],headlineLevel:1})
   continue
  }
  const block=[{columns:[{width:'*',text:(++n)+'.  '+(q.type===4?q.text.replace(/_{3,}/g,'________________'):q.text),bold:true},{width:64,text:q.points+' б.',alignment:'right',color:'#545660'}],margin:[0,12,0,4]}]
  if(q.image)block.push({image:q.image,fit:[360,185],margin:[14,5]})
  if(q.type===1)block.push({text:'Выберите все подходящие ответы.',fontSize:10,italics:true})
  if(q.type<3)q.options.forEach((v,i)=>{
   block.push({text:letters[i]+')   '+v,margin:[14,2]})
  })
  if(key){
   const answer=q.type<3?q.correct.map(i=>letters[i]+') '+q.options[i]).join(', '):q.answer
   block.push({text:'Ответ — '+answer,bold:true,color:'#006344',margin:[14,5,0,2]})
   if(q.note)block.push({text:'Пояснение — '+q.note,italics:true,margin:[14,2]})
  }else if(q.type!==4){
   for(let i=0;i<(q.type===5?6:q.type===3?2:1);i++)block.push({canvas:[{type:'line',x1:0,y1:0,x2:q.type<3?110:455,y2:0,lineWidth:0.5,lineColor:'#868996'}],margin:[14,19,0,2]})
  }
  const lines=[q.text,...(q.type<3?q.options:[]),...(key?[q.answer,q.note]:[])].reduce((a,s)=>a+s.split('\n').reduce((b,l)=>b+1+Math.floor(l.length/38),0),0)
  content.push({stack:block,unbreakable:lines< (q.image?16:25)})
 }
 return {pageSize:'A4',pageMargins:[48,45,48,53],content,defaultStyle:{fontSize:11,lineHeight:1.2,color:'#191c29'},
 pageBreakBefore:(node,following)=>node.headlineLevel===1&&!following.length,
 footer:(n,count)=>({text:(key?'Ключ для учителя':'Лист ученика')+'     /     '+n+' из '+count,alignment:'right',margin:[0,14,48,0],fontSize:9,color:'#525463'})}
}
let pdfBlob,renderNumber=0
let pdfReady
function loadPdf(){
 if(!pdfReady)pdfReady=Promise.all(['pdf.min','pdfmake.min','vfs_fonts'].map(name=>new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.async=false
  script.src='vendor/'+name+'.js'
  script.onload=resolve
  script.onerror=reject
  document.head.append(script)
 }))).then(()=>{pdfjsLib.GlobalWorkerOptions.workerSrc='vendor/pdf.worker.min.js'})
 .catch(err=>{pdfReady=null;throw err})
 return pdfReady
}
async function renderExam(t,key){
 const token=++renderNumber
 pdfBlob=null
 const pages=document.querySelector('#pages')
 pages.innerHTML='<p>Подготовка страниц…</p>'
 try{
  await loadPdf()
  if(token!==renderNumber)return
  const blob=await new Promise(resolve=>pdfMake.createPdf(exam(t,key)).getBlob(resolve))
  const doc=await pdfjsLib.getDocument({data:await blob.arrayBuffer(),isEvalSupported:false}).promise
  if(token!==renderNumber)return
  pages.innerHTML=''
  for(let i=1;i<=doc.numPages;i++){
   if(token!==renderNumber)return
   const page=await doc.getPage(i),viewport=page.getViewport({scale:2.5})
   const canvas=document.createElement('canvas')
   canvas.width=viewport.width;canvas.height=viewport.height
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
   pages.append(canvas)
  }
  if(token===renderNumber){
   pdfBlob=blob
   document.querySelectorAll('.printAction').forEach(b=>b.disabled=false)
  }
  await doc.destroy()
 }catch(e){pages.textContent='Не удалось создать PDF. Проверьте изображения и текст.';console.error(e)}
}
