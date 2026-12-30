'use strict';
const Housing=(()=>{
 const titles=['Бар 100 Рентген','Скадовск','Бар Бардак'],dlg=$('rentals'),form=$('unitForm'),fields=$('unitFields'),list=$('unitList');
 let state,base,allowed,ready=false,serial=0,filter='',busy=false;
 const date=x=>x?x.split('-').reverse().join('.'):'—';
 const say=t=>$('rentMsg').textContent=t;
 const alerts=el('div','','lockAlerts');alerts.hidden=true;$('app').prepend(alerts);
 const reminder=el('dialog','','lockNotice');document.body.append(reminder);
 const wait='Смена пароля';
 let queue=[];
 function banner(){
  alerts.replaceChildren();alerts.hidden=!admin||!queue.length;
  if(alerts.hidden)return;
  alerts.append(el('strong','⚠ Требуется смена пароля · '+queue.length));
  for(const entry of queue){
   alerts.append(button(titles[entry.base]+' · '+entry.name,async()=>{
    if(!ready||busy)return;
    dlg.showModal();await load(entry.base);
    const unit=state?.units.find(x=>x.name===entry.name&&x.state===wait);
    if(unit)edit('key',unit)
   }))
  }
 }
 function remind(name){
  const title=titles[base]+' · хата '+name;
  const message='Сыч, Валет или Север, аренда завершена. '+title+'. Необходимо сменить пароль хаты.';
  const copy=button('Скопировать сообщение',async()=>{try{await navigator.clipboard.writeText(message);copy.textContent='Скопировано'}catch{window.prompt('Скопируй текст',message)}});
  reminder.replaceChildren(el('h2','⚠ Необходимо сменить пароль'),el('strong',title),el('p',admin?'Смени пароль в игре и внеси новый в карточку хаты.':'Аренда завершена. Обязательно сообщи Сычу, Валету или Северу, что необходимо сменить пароль хаты.'),el('p','До смены пароля новое заселение заблокировано.'));
  if(!admin)reminder.append(copy);
  reminder.append(button('Понятно',()=>reminder.close()));reminder.showModal()
 }
 function clear(){
  state=null;filter='';$('findUnit').value='';list.replaceChildren();fields.replaceChildren();
  $('unitInfo').textContent=$('unitTotal').textContent=$('unitTitle').textContent='';
  $('unitFilter').replaceChildren();$('newUnit').hidden=true;form.hidden=true;$('rentBody').hidden=true;say('')
 }
 function reset(){queue=[];alerts.hidden=true;alerts.replaceChildren();reminder.close();serial++;ready=false;busy=false;dlg.close();clear()}
 function start(r){reset();ready=r.housing===2;allowed=admin?[0,1,2]:user==='Ганза'?[0,1]:[2];base=allowed[0];
  if(admin&&ready){
   queue=r.alerts||[];banner();
   if(r.alerts===null){alerts.hidden=false;alerts.textContent='⚠ Не удалось проверить замки. Открой раздел «Хаты».'}
  }
 }
 dlg.onclose=()=>{serial++;clear();busy=false};
 dlg.oncancel=e=>{if(busy)e.preventDefault()};
 $('rentClose').onclick=()=>{if(!busy)dlg.close()};
 async function api(op,extra={}){
  if(busy)return;
  busy=true;const id=++serial;
  $('rentBody').inert=form.inert=$('baseNav').inert=true;
  say(op==='list'?'Загрузка…':'Обработка…');
  try{
   const res=await fetch(API,{method:'POST',credentials:'omit',body:JSON.stringify({action:'housing',op,base,token,user,...extra}),signal:AbortSignal.timeout(35000)});
   const r=await res.json();if(id!==serial)return;
   if(r.error){
    if(r.error.startsWith('Сеанс')){reset();Radio.stop();$('app').hidden=$('exit').hidden=true;$('login').hidden=false;$('who').textContent='';note(r.error)}
    else say(r.error);
    return
   }
   say('');return r
  }catch{if(id===serial)say('Нет подтверждения. Обнови список перед повторной операцией.')}
  finally{if(id===serial){busy=false;$('rentBody').inert=form.inert=$('baseNav').inert=false}}
 }
 function show(r){
  // Older deployments keep closed units in their response.
  r.units=r.units.filter(x=>x.state!=='Закрыта');
  if(admin){queue=queue.filter(q=>q.base!==r.base).concat(r.units.filter(x=>x.state===wait).map(x=>({base:r.base,name:x.name})));banner()}
  state=r;fields.replaceChildren();form.hidden=true;$('rentBody').hidden=false;$('newUnit').hidden=!admin;
  $('findUnit').placeholder=r.canRent?'Номер хаты или позывной':'Номер хаты';
  render()
 }
 function render(){
  const tabs=$('unitFilter');tabs.replaceChildren();
  const active=state.units;tabs.append(el('span','Доступно для сдачи · '+active.filter(x=>x.state==='Свободна').length+' из '+active.length,'grow'));
  for(const s of ['','Свободна','Активно','Истекает сегодня','Просрочено','Бронь','Проверить',wait]){
   const count=state.units.filter(x=>!s||x.state===s).length;
   if(s&&!count&&s!==filter)continue;
   const b=button((s||'Все')+' · '+count,()=>{filter=s;render()});
   b.className=filter===s?'active':'';tabs.append(b)
  }
  list.replaceChildren();let q=norm($('findUnit').value.trim());
  for(const x of state.units){
   if(filter&&x.state!==filter||!norm(x.name+' '+(x.who||'')).includes(q))continue;
   const c=el('article','');
   c.append(el('strong',x.name),el('span',x.state,'badge '+({'Смена пароля':'late','Свободна':'free','Просрочено':'late','Истекает сегодня':'soon','Проверить':'late'}[x.state]||'')),el('b',(x.rate?money(x.rate)+' / нед.':'По договорённости')));
   if(state.canRent){
    if(x.who)c.append(el('div',x.who+' · до '+date(x.to)),el('div','Оплачено '+money(Number(x.paid||0))));
    if(x.details)c.append(el('div',x.details));
    c.append(button('Управление',()=>detail(x)))
   }
   list.append(c)
  }
  if(!list.children.length)list.textContent=state.units.length?'Нет подходящих хат.':'На этой базе ещё нет хат.'
 }
 async function load(i){
  if(busy)return;
  base=i;clear();
  $('baseNav').replaceChildren();
  for(const j of allowed){const b=button(titles[j],()=>load(j));b.className=i===j?'active':'';$('baseNav').append(b)}
  const r=await api('list');if(r)show(r)
 }
 $('homes').onclick=()=>{
  if(!ready){note('Хаты станут доступны после обновления Apps Script и повторного входа.');return}
  dlg.showModal();load(base)
 };
 $('findUnit').oninput=render;$('unitReload').onclick=()=>load(base);$('newUnit').onclick=()=>edit('add');
 function page(title,info){
  say('');$('rentBody').hidden=true;form.hidden=false;fields.replaceChildren();
  $('unitTitle').textContent=title;$('unitInfo').textContent=info;$('unitTotal').textContent='';dlg.scrollTop=0
 }
 function detail(x){
  page(x.name,x.state+' · '+(x.rate?money(x.rate)+' / нед.':'По договорённости'));
  $('unitSave').hidden=true;$('unitBack').onclick=()=>show(state);
  function opt(op,title){const b=button(title,()=>edit(op,x));b.type='button';fields.append(b)}
  if(x.state===wait){
   fields.append(el('p',admin?'Сначала смени пароль замка в игре, затем обнови его здесь.':'Хата недоступна до смены пароля. Сообщи Сычу, Валету или Северу.'));
   if(admin)opt('key','Записать новый пароль');return
  }

  if(x.state==='Свободна'){opt('rent','Заселить');if(admin)opt('delete','Удалить хату')}
  else{
   fields.append(el('p',(x.who||'Без позывного')+' · '+date(x.from)+' — '+date(x.to)+' · '+money(Number(x.paid||0))));
   if(x.who&&x.to)opt('extend','Продлить аренду');
   opt('end','Освободить хату')
  }
  if(x.details)fields.append(el('div',x.details));
  opt('note','Изменить подробности');
  if(admin)opt('rate','Изменить цену');
  if(x.hasKey){
   const b=button('Показать пароль хаты',async()=>{
    const r=await api('show',{name:x.name,version:x.version});
    if(r)b.replaceWith(el('output',r.secret))
   });b.type='button';fields.append(b)
  }
  if(admin)opt('key',x.hasKey?'Изменить пароль':'Записать пароль хаты')
 }
 function edit(op,x){
  page(({note:'Подробности',delete:'Удалить хату',rent:'Заселить',extend:'Продлить',end:'Освободить',add:'Добавить хату',rate:'Новый тариф',key:'Пароль хаты'})[op],x?x.name+' · '+(x.rate?money(x.rate)+' / нед.':'По договорённости'):titles[base]);
  const rid=crypto.randomUUID(),controls={};
  function field(key,title,type='text',value='',required=true){
   const label=el('label',title),input=el('input','');
   Object.assign(input,{type,value,required,maxLength:80,autocomplete:'off'});
   if(type==='number'){input.min=1;input.max=key==='weeks'?520:1000000000}
   label.append(input);fields.append(label);controls[key]=input;return input
  }
  if(op==='add')field('name','Номер или название хаты');
  if(op==='add'||op==='rate')field('rate',op==='add'?'Цена за неделю, ₽ · можно оставить пустой':'Цена за неделю, ₽','number',x?.rate||'',op==='rate');
  if(op==='rent'){field('tenant','Позывной арендатора');field('start','Начало аренды · МСК','date',state.today)}
  if(op==='rent'||op==='extend'){
   if(!x.rate){
    field('until','До какого числа · МСК','date');
    field('amount','Получено за этот срок, ₽','number')
   }else{
   field('weeks','Число оплаченных недель','number',1);
   const preview=()=>{
    const start=op==='rent'?controls.start.value:(x.to<state.today?state.today:x.to);
    const n=Number(controls.weeks.value);
    $('unitTotal').textContent=start&&n>=1&&n<=520&&Number.isInteger(n)?money(n*x.rate)+' · '+date(start)+' — '+date(new Date(Date.parse(start+'T00:00:00Z')+n*604800000).toISOString().slice(0,10)):''
   };
   controls.weeks.oninput=preview;if(controls.start)controls.start.oninput=preview;preview()
   }
  }
  if(['note','rent','extend'].includes(op))field('details','Подробности · необязательно','text',x.details||'',false).maxLength=500;
  if(admin&&(op==='key'||op==='rent'))field('secret',op==='rent'?'Игровой пароль хаты · необязательно':'Новый игровой пароль хаты','password','',op==='key');
  if(op==='delete'){
   fields.append(el('p',titles[base]+' · '+x.name+' исчезнет из списка для всех. Архив завершённых аренд сохранится.'));
   if(!state.canDelete)fields.append(el('p','Старая версия сервера скроет хату из списка, но оставит строку в таблице.'));
  }
  if(op==='end')fields.append(el('p','Запись об аренде останется в журнале. Из карточки удалятся сведения об арендаторе и пароль. До смены пароля администратором заселение будет заблокировано.'));
  if(op==='key')fields.append(el('p','Пароль меняется только в журнале. Установи его и в игре.'));
  $('unitSave').hidden=false;$('unitSave').textContent=op==='delete'?'Подтвердить удаление':op==='end'?'Подтвердить освобождение':'Сохранить';
  $('unitBack').onclick=()=>x?detail(x):show(state);
  form.onsubmit=async e=>{
   e.preventDefault();if(busy||$('unitSave').hidden)return;
   const data={rid,name:x?.name,version:x?.version};
   for(const [k,v] of Object.entries(controls))data[k]=v.type==='number'?v.value===''?'':Number(v.value):v.value.trim();
   const r=await api(op==='delete'&&!state.canDelete?'pause':op,data);if(r){filter='';$('findUnit').value='';show(r);say(op==='delete'?'Хата убрана из списка':'Сохранено');if(op==='end')remind(x.name)}
  }
 }
 return {start,reset}
})();
