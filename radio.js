'use strict';
const Radio=(()=>{
 const names=['Общая частота','Ганза','Чёрный Рынок','Руководство','Объявления'];
 const nick=$('callsign'),panel=$('radio'),toggle=$('air'),feed=$('feed'),editor=$('draft');
 let room=0,ids=[],opened=false,active=false,seq=0,timer,stamp='',seen={},counts={},messages=[],reply=0,earlier=false,opBusy=false,identity='',audioCtx,sound=false,first=true,drafts={},key='',lastText='',viewVersion=0;
 let pending=null,failed=null,postingName='',pollController;
 function pendingCard(){
  if(!pending)return;
  const card=el('article','','bubble');
  card.id='sendingNow';card.style.borderColor='#b98e49';
  card.append(el('strong',postingName),el('div',pending.text,'words'),el('small','Отправляется…'));
  feed.append(card);feed.scrollTop=feed.scrollHeight
 }
 const failure=el('div','','quote');failure.hidden=true;$('composer').before(failure);
 function failedPost(data){
  failed={...data,room};
  failure.replaceChildren(el('div','Нет подтверждения · '+names[room]+' · '+data.text.slice(0,65)),
   button('Повторить',()=>{
    if(opBusy||!failed)return;
    const packet=failed;
    if(room!==packet.room)select(packet.room);
    sendPacket(packet)
   }),button('Убрать',()=>{failed=null;failure.hidden=true}));
  failure.hidden=false
 }
 function sendPacket(packet){
  if(opBusy)return;
  failed=null;failure.hidden=true;pending=packet;pendingCard();
  sync('post',{key:packet.key,text:packet.text,reply:packet.reply})
 }
 const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
 const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
 const time=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
 function account(){
  const shared=['Ганза','Чёрный Рынок'].includes($('user').value);
  nick.parentNode.hidden=!shared;nick.required=shared;nick.value=shared?(read('nick.'+$('user').value)||''):''
 }
 $('user').addEventListener('change',account);account();
 const label=(u,n)=>u===n?u:u+' · '+n;
 function unlock(){
  if(!sound)return;
  try{audioCtx=audioCtx||new AudioContext();audioCtx.resume().catch(()=>{})}catch{}
 }
 document.addEventListener('pointerdown',unlock);
 function beep(){
  if(!sound||!audioCtx||audioCtx.state!=='running')return;
  const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;
  o.frequency.value=780;g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
  o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.17)
 }
 function soundLabel(){$('beep').textContent=sound?'Звук вкл.':'Звук выкл.'}
 $('beep').onclick=()=>{sound=!sound;write(identity+'.sound',sound?'1':'0');soundLabel();unlock();beep()};
 function stop(){
  pollController?.abort();pending=failed=null;failure.hidden=true;failure.replaceChildren();seq++;editor.disabled=$('transmit').disabled=false;active=false;clearTimeout(timer);opened=false;panel.hidden=toggle.hidden=true;
  document.body.classList.remove('radioOn');feed.replaceChildren();$('pin').replaceChildren();$('online').replaceChildren();
  editor.value='';drafts={};messages=[];seen={};counts={};stamp='';opBusy=false;reply=0;room=0;first=true;sound=false;key='';lastText='';viewVersion++;
  $('replyTo').replaceChildren();$('rooms').replaceChildren();$('signal').textContent=''
 }
 function start(r){
  stop();toggle.hidden=false;toggle.textContent='Связь';toggle.setAttribute('aria-expanded','false');
  if(!r.radio){toggle.onclick=()=>note('Связь появится после обновления Google Apps Script. Торговля доступна.');return}
  postingName=label(user,r.nick);active=true;identity='dc.radio.'+JSON.stringify([user,r.nick]);
  if(!admin)write('nick.'+user,r.nick);
  sound=read(identity+'.sound')==='1';soundLabel();
  ids=admin?[0,1,2,3,4]:[0,user==='Ганза'?1:2,4];
  ids.forEach(i=>{const v=read(identity+'.'+i);if(v!==null)seen[i]=Number(v)});
  $('station').textContent=label(user,r.nick)+' · МСК';toggle.onclick=()=>open(!opened);tabs();sync()
 }
 function tabs(){
  $('rooms').replaceChildren();let total=0;
  ids.forEach(i=>{
   const n=Math.max(0,(counts[i]||0)-(seen[i]||1));total+=n;
   const b=button(names[i]+(n?' • '+n:''),()=>select(i));b.className=i===room?'active':'';b.disabled=opBusy;$('rooms').append(b)
  });
  toggle.textContent='◉ Связь'+(total?' · '+total:'');toggle.classList.toggle('unread',!!total);
  $('composer').hidden=!admin&&room===4;
  $('readOnly').hidden=admin||room!==4
 }
 function open(v){
  opened=v;panel.hidden=!v;document.body.classList.toggle('radioOn',v);toggle.setAttribute('aria-expanded',String(v));
  if(v){stamp='';sync();feed.scrollTop=feed.scrollHeight}
 }
 $('closeAir').onclick=()=>open(false);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened&&!document.querySelector('dialog[open]'))open(false)});
 function select(i){
  if(opBusy||room===i)return;
  drafts[room]=editor.value;editor.value=drafts[i]||'';room=i;stamp='';viewVersion++;messages=[];earlier=false;
  setReply(null);feed.replaceChildren();$('pin').replaceChildren();$('online').replaceChildren();tabs();sync()
 }
 function setReply(m){
  reply=m?m.id:0;$('replyTo').replaceChildren();
  if(m)$('replyTo').append(el('span','↳ '+m.n+' · '+m.body.slice(0,55)),button('×',()=>setReply(null)))
 }
 function render(pin,keep){
  const dist=feed.scrollHeight-feed.scrollTop;
  $('pin').replaceChildren();if(pin&&pin.body){
   $('pin').append(el('strong','Закреплено · '+pin.n),el('div',pin.body));
   if(admin)$('pin').append(button('Открепить',()=>sync('pin',{id:pin.id})))
  }
  feed.replaceChildren();
  if(earlier)feed.append(button('↑ Предыдущие сообщения',()=>sync('poll',{before:messages[0].id})));
  if(!messages.length)feed.append(el('p','На этой частоте пока нет сообщений.'));
  for(const m of messages){
   const card=el('article','','bubble');
   if(!m.body){card.append(el('small','Сообщение удалено'));feed.append(card);continue}
   const head=el('div','','speaker');
   head.dataset.group=m.u;
   if(['Ганза','Чёрный Рынок'].includes(m.u)){
    const img=el('img','');img.src=m.u==='Ганза'?'hansa.webp':'market.webp';img.alt='';head.append(img)
   }
   head.append(el('strong',label(m.u,m.n)),el('time',time.format(m.t)));card.append(head);
   if(m.reply){
    const src=messages.find(x=>x.id===m.reply);
    card.append(el('div',src?'↳ '+(src.body?src.n+' · '+src.body.slice(0,100):'Удалено'):'↳ Ответ на сообщение №'+m.reply,'quote'))
   }
   card.append(el('div',m.body,'words'));
   if(admin||room!==4)card.append(button('Ответить',()=>{setReply(m);editor.focus()}));
   if(admin){
    card.append(button(pin?.id===m.id?'Открепить':'Закрепить',()=>sync('pin',{id:m.id})));
    card.append(button('Удалить',()=>{if(confirm('Удалить сообщение из канала?'))sync('remove',{id:m.id})}))
   }
   feed.append(card)
  }
  feed.scrollTop=keep?feed.scrollHeight-dist:feed.scrollHeight
 }
 function schedule(duration=0){
  clearTimeout(timer);
  if(active)timer=setTimeout(()=>sync(),document.hidden?60000:opened?Math.max(1500,4500-duration):45000)
 }
 function mark(){
  if(!opened||document.hidden||!messages.length||feed.scrollHeight-feed.scrollTop-feed.clientHeight>45)return;
  const last=messages.at(-1).id;
  if(seen[room]!==last){seen[room]=last;write(identity+'.'+room,String(last));tabs()}
 }
 feed.addEventListener('scroll',mark);
 document.addEventListener('visibilitychange',()=>{if(active&&!document.hidden)sync()});
 async function sync(action='poll',data={}){
  if(!active||opBusy)return;
  const started=performance.now();
  pollController?.abort();pollController=new AbortController();
  const mutating=action!=='poll'||!!data.before;
  const id=++seq,oldView=viewVersion,quiet=!opened,prior=stamp;
  clearTimeout(timer);
  if(mutating){opBusy=true;$('transmit').disabled=true;tabs()}
  if(mutating||!stamp)$('signal').textContent=mutating?'Передача…':'Обновление…';
  try{
   const res=await fetch(API,{method:'POST',credentials:'omit',body:JSON.stringify({action,user,token,room,quiet,stamp,...data}),signal:AbortSignal.any?AbortSignal.any([pollController.signal,AbortSignal.timeout(35000)]):AbortSignal.timeout(35000)});
   const r=await res.json();if(id!==seq||!active||oldView!==viewVersion)return;
   if(r.error){
    if(r.error.startsWith('Сеанс')){stop();$('login').hidden=false;$('app').hidden=$('exit').hidden=true;$('who').textContent='';note(r.error);return}
    $('signal').textContent=r.error;return
   }
   if(!r.counts||r.room!==room)throw Error();
   const fresh=ids.some(i=>r.counts[i]>(counts[i]||0));
   if(fresh&&!first&&action!=='post')beep();first=false;counts=r.counts;
   for(const i of ids)if(seen[i]===undefined||seen[i]>counts[i]){
    seen[i]=counts[i];write(identity+'.'+i,String(seen[i]))
   }
   const online=[...new Set(r.online.map(x=>label(...x)))];
   $('online').textContent='● На связи ('+online.length+') · '+online.join(', ');
   if(action==='post'){pending=null;key='';lastText=''}
   if(r.messages){
    const keep=data.before||prior&&action!=='post'&&feed.scrollHeight-feed.scrollTop-feed.clientHeight>45;
    if(data.before){
     messages=[...r.messages,...messages];earlier=r.earlier
    }else{
     const firstId=r.messages[0]?.id;
     const prefix=prior&&firstId&&messages.some(m=>m.id===firstId)&&prior.split('-').slice(1).join('-')===r.stamp.split('-').slice(1).join('-')?messages.filter(m=>m.id<firstId):[];
     messages=[...prefix,...r.messages];if(!prefix.length)earlier=r.earlier;stamp=r.stamp
    }
    render(r.pin,keep);mark()
   }
   tabs();$('signal').textContent=action==='post'?'✓ Отправлено':'● Связь установлена';
   if(opened&&quiet)setTimeout(()=>{if(active&&id===seq)sync()},0)
  }catch{if(id===seq)$('signal').textContent='Связь прервана. Повтори попытку.'}
  finally{if(id===seq){if(action==='post'&&pending){$('sendingNow')?.remove();failedPost(pending);pending=null}opBusy=false;editor.disabled=$('transmit').disabled=false;tabs();schedule(action==='poll'?performance.now()-started:0)}}
 }
 $('retry').onclick=()=>sync();
 $('composer').onsubmit=e=>{
  e.preventDefault();const text=editor.value.trim();if(!text||opBusy)return;
  if(failed){$('signal').textContent='Сначала повтори или убери предыдущее сообщение.';return}
  const packet={text,key:crypto.randomUUID(),reply};
  editor.value='';setReply(null);sendPacket(packet);editor.focus()
 };
 editor.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('composer').requestSubmit()}};
 return {start,stop}
})();
