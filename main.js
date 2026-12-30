'use strict';
const $=id=>document.getElementById(id), money=x=>x.toLocaleString('ru-RU')+' ₽';
let lastOperator='',user,token,admin,rows=[],mode='Скупка',items=[],old,ref,receipt;
function el(tag,text,cls){
 const e=document.createElement(tag);e.className=cls||'';e.textContent=text;return e
}
function button(text,fn){const b=el('button',text);b.onclick=fn;return b}
function note(s){$('msg').textContent=s}
function resetRef(){ref=crypto.randomUUID()}
async function request(action,data={}){
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API)){
  note('Терминал ещё не подключён к Google Таблицам.');return
 }
 const error=$('modal').open?$('err'):$('msg');
 error.textContent='Подключение…';
 for(const id of ['app','login','edit','exit'])$(id).inert=true;
 try{
  const res=await fetch(API,{method:'POST',credentials:'omit',body:JSON.stringify({action,user,token,...data}),signal:AbortSignal.timeout(45000)});
  const r=await res.json();
  if(r.error){
   if(r.error.startsWith('Сеанс')){Housing.reset();Radio.stop();$('modal').close();$('login').hidden=false;$('app').hidden=$('exit').hidden=true;$('who').textContent='';note(r.error)}
   error.textContent=r.error;return
  }
  error.textContent='';return r
 }catch{error.textContent=action==='order'?'Нет подтверждения. Повтори отправку без изменения заказа.':'Нет ответа. Проверь подключение и адрес сервера.'}
 finally{for(const id of ['app','login','edit','exit'])$(id).inert=false}
}
$('login').onsubmit=async e=>{
 e.preventDefault();const previous=user;user=$('user').value;
 const r=await request('login',{pass:$('pass').value,nick:$('callsign').value.trim()});$('pass').value='';
 if(!r){user=previous;return}
 if(previous!==user||(!r.admin&&r.nick&&r.nick!==lastOperator)){items=[];resetRef();$('client').value='';$('receipt').textContent='';$('copy').hidden=true;receipt=''}
 token=r.token;admin=r.admin;showEmpty=false;rows=r.rows;
 lastOperator=r.nick||user;$('who').textContent=user+(admin?' · Администратор':r.nick?' · '+r.nick:' · Торговец');Radio.start(r);Housing.start(r);
 $('login').hidden=true;$('exit').hidden=$('app').hidden=false;$('add').hidden=!admin;render()
};
$('exit').onclick=async()=>{Radio.stop();await request('logout');location.reload()};
function switchTo(next){
 if(mode===next)return;
 if(items.length&&!confirm('Очистить заказ при смене операции?'))return;
 sub='';filter='';mode=next;items=[];resetRef();$('search').value='';render()
}
$('buy').onclick=()=>switchTo('Скупка');$('sell').onclick=()=>switchTo('Продажа');
$('search').oninput=catalog;$('client').oninput=resetRef;
const groups={'Скупка':['Артефакты','Части мутантов','Документы','Оружие','Броня'],'Продажа':['Автоматика','Винтовки','Дробовики','Взрывчатка','Снаряжение','Медицина','Разное']};
const group=r=>r[2].match(/^\[([^\]]+)\] /)?.[1]||(r[1]==='Скупка'?'Артефакты':'Разное');
const shortName=n=>n.replace(/^\[[^\]]+\] /,'');
const bar=el('nav',''),category=el('select','');
bar.style.marginBottom='12px';$('search').before(bar);
category.setAttribute('aria-label','Раздел');$('name').parentElement.before(category);
let filter='';
let sub='';
const gunTypes=['Глушители','Без обвеса','Полный обвес'];
const endings=[' — глушитель',' — без обвесов',' — полный обвес'];
const subgroups={
 Автоматика:gunTypes,Винтовки:gunTypes,Дробовики:gunTypes,
 Снаряжение:['Экзоскелет','Модули на экзоскелет','Комплекты снаряжения','Шлема','Рюкзаки','Бронежилеты','Рем.системы/разгрузки','Телаги','Шкеры','Подкрадули'],
 Разное:['Обвесы и прицелы','Патроны пачки','Магазины','Противогазы','Детекторы/Контейнеры','Артефакты','Запчасти для авто','Ништяки для теплицы','Разное','Модули на установку для добычи Графитки']
};
const labels={'Модули на экзоскелет':'Экзо','Модули на установку для добычи Графитки':'Графитка'};
function parts(r){
 const g=group(r),n=shortName(r[2]),options=subgroups[g];
 if(!options)return ['',n];
 if(options===gunTypes){
  const i=endings.findIndex(e=>n.endsWith(e));
  return i<0?['Без обвеса',n]:[gunTypes[i],n.slice(0,-endings[i].length)]
 }
 for(const v of options){
  const p=(labels[v]||v)+' · ';
  if(n.startsWith(p))return [v,n.slice(p.length)]
 }
 return [g==='Снаряжение'?'Экзоскелет':/^S6-([4-9]|10)-/.test(r[0])?options[0]:'Разное',n]
}
const qualityNames=["Не изучен","Плохой","Обычный","Хороший","Отличный","Превосходный"];
const subbar=el('nav',''),subselect=el('select',''),qualities=new Map();
bar.after(subbar);category.after(subselect);subselect.setAttribute('aria-label','Подраздел');
subbar.style.cssText='padding:12px 0;border-top:1px solid #46554e;margin-bottom:8px;gap:6px';
function defaultSub(g){return subgroups[g]===gunTypes?'Полный обвес':subgroups[g]?.[0]||''}
function tabset(all){
 subbar.replaceChildren();subbar.hidden=!subgroups[filter];
 if(subbar.hidden)return;
 for(const v of ['Все позиции',...subgroups[filter]]){
  const key=v==='Все позиции'?'':v;
  const btn=button(v,()=>{sub=key;$('search').value='';catalog();$('list').scrollTop=0});
  btn.style.cssText='padding:6px 10px;font-size:14px;'+(key===sub?'background:#29483d;border-color:#84cba8;color:#c3ffe0':'');
  btn.setAttribute('aria-pressed',String(key===sub));subbar.append(btn)
 }
}
function itemLabel(x){
 const r=rows.find(y=>y[0]===x.id);
 return shortName(x.name)+(r&&group(r)==='Артефакты'?' · '+qualityNames[x.q-1]:x.q>1?' ['+x.q+']':'')
}

const norm=s=>s.toLowerCase().replaceAll('ё','е').replace(/[x×]/g,'х').replace(/(\d),(?=\d)/g,'$1.');
const priced=v=>Number.isInteger(v)&&v>0&&v<=1000000000;
const hasPrice=r=>r.slice(3,9).some(priced);
let showEmpty=false;
const toggleEmpty=button('Показать без цены',()=>{showEmpty=!showEmpty;catalog()});
toggleEmpty.hidden=true;
$('add').before(toggleEmpty);
$('search').after(el('div','','tip'));$('search').nextElementSibling.id='tradeTip';
function catalog(){
 bar.replaceChildren();
 const includeEmpty=admin&&showEmpty;
 toggleEmpty.hidden=!admin;
 toggleEmpty.textContent=includeEmpty?'Скрыть без цены':'Показать без цены';
 toggleEmpty.setAttribute('aria-pressed',String(!!includeEmpty));
 const all=rows.filter(r=>r[1]===mode&&(includeEmpty||hasPrice(r)));
 for(const label of ['',...groups[mode]]){
  const count=label?all.filter(r=>group(r)===label).length:all.length;
  const btn=button((label||'Все')+' · '+count,()=>{filter=label;sub=defaultSub(label);$('search').value='';catalog();$('list').scrollTop=0});
  btn.className=filter===label?'active':'';btn.style.cssText='font-size:14px;padding:7px 10px';bar.append(btn)
 }
 tabset(all);const list=$('list');list.replaceChildren();
 $('tradeTip').textContent=filter==='Оружие'?'Семейство СВД — отдельная строка. Обвесы не влияют на цену. Магазины принимаем только с оружием без доплаты.':filter==='Броня'?'Проверь комплектность. Для приводов без брони есть отдельный тариф.':gunTypes===subgroups[filter]?'Полный обвес включает прицел на выбор. При дооснащении каждый обвес и прицел оплачиваются отдельно.':'';
 const visible=all.filter(r=>(!filter||group(r)===filter)&&(!sub||parts(r)[0]===sub)&&norm(r[2]).includes(norm($('search').value.trim())));
 if(subgroups[filter]===gunTypes&&sub)visible.sort((a,b)=>(Number(a[0].split('-')[1])||9999)-(Number(b[0].split('-')[1])||9999));
 for(const r of visible){
  const line=el('div','','row'),s=el('select','');
  const artifact=group(r)==='Артефакты',value=el('b',''),add=button('+',()=>{
   const q=Number(s.value),x=items.find(a=>a.id===r[0]&&a.q===q);
   if(x)x.qty=Math.min(9999,x.qty+1);
   else if(items.length<100)items.push({id:r[0],name:r[2],q,price:r[q+2],qty:1});
   else return note('До 100 строк в заказе');
   resetRef();cart()
  });
  const title=sub?parts(r)[1]:shortName(r[2]);
  line.append(el('span',title,'grow'));
  add.setAttribute('aria-label','Добавить · '+title);
  value.style.minWidth='85px';value.style.textAlign='right';
  s.setAttribute('aria-label',(artifact?'Качество':'Цена')+' · '+title);
  const multi=artifact||r.slice(4).some(Boolean);
  for(let i=1;i<=6;i++){
   if(priced(r[i+2]))s.add(new Option(artifact?qualityNames[i-1]:'Цена '+i,i))
  }
  if(artifact&&priced(r[Number(qualities.get(r[0]))+2]))s.value=qualities.get(r[0]);
  function refreshPrice(){
   const p=s.value?r[Number(s.value)+2]:null;
   value.textContent=priced(p)?money(p):'Нет цены';add.disabled=!priced(p);
   add.title=add.disabled?'Цена не указана':'Добавить в заказ';
   if(artifact)qualities.set(r[0],s.value)
  }
  s.onchange=refreshPrice;refreshPrice();
  if(multi&&s.length)line.append(s);
  line.append(value,add);
  if(admin)line.append(button('Правка',()=>edit(r)));
  list.append(line)
 }
 if(!list.children.length)list.textContent='Нет подходящих позиций'
}
function cart(){
 const c=$('cart');c.replaceChildren();
 if(!items.length)c.append(el('p','Выбери цену в списке и нажми «+».'));
 for(const x of items){
  const line=el('div','','row'),qty=el('input','');
  Object.assign(qty,{type:'number',min:1,max:9999,value:x.qty});
  qty.setAttribute('aria-label','Количество · '+x.name);
  qty.oninput=()=>{x.qty=Number(qty.value);resetRef();total()};
  line.append(el('span',itemLabel(x)+' · '+money(x.price),'grow'),qty,button('×',()=>{items=items.filter(a=>a!==x);resetRef();cart()}));c.append(line)
 }
 total()
}
function total(){
 $('send').disabled=!items.length||items.some(x=>!Number.isInteger(x.qty)||x.qty<1||x.qty>9999);
 $('sum').textContent=money(items.reduce((a,x)=>a+x.qty*x.price,0))
}
function render(){
 $('buy').className=mode==='Скупка'?'active':'';$('sell').className=mode==='Продажа'?'active':'';
 $('heading').textContent=mode+' · Заказ';catalog();cart()
}
function update(r){
 rows=r.rows;let changed=false;
 items=items.filter(x=>{
  const a=rows.find(y=>y[0]===x.id&&y[1]===mode);
  if(!a||!priced(a[x.q+2])){changed=true;return false}
  if(x.price!==a[x.q+2]||x.name!==a[2]){changed=true;x.price=a[x.q+2];x.name=a[2]}
  return true
 });
 if(changed)resetRef();
 note(changed?'Заказ пересчитан. Недоступные позиции убраны. Проверь состав.':'Прайс обновлён');render()
}
$('refresh').onclick=async()=>{const r=await request('list');if(r)update(r)};
function ruleCode(){
 let code=0;
 for(const x of items){
  const row=rows.find(r=>r[0]===x.id);
  if(!row)continue;
  const g=group(row);
  if(mode==='Скупка'){
   if(g==='Оружие')code|=1;
   if(g==='Броня')code|=2;
  }else if(subgroups[g]===gunTypes||(g==='Разное'&&parts(row)[0]==='Обвесы и прицелы'&&row[0]!=='S6-10-0'))code=4;
 }
 return code
}
let pending='';
$('send').onclick=()=>{
 const code=ruleCode();
 if(!code)return submitOrder(0);
 pending=ref;
 const rules=$('rules');rules.replaceChildren();
 function rule(title,body){rules.append(el('h3',title),el('p',body))}
 if(code&1){
  rule('Скупка оружия','Обвесы не меняют цену. СВД, ВСД, СВД-С и другие варианты семейства СВД проходят по отдельному тарифу независимо от калибра.');
  rule('Магазины','Отдельно не принимаем. При сдаче вместе с оружием за магазины не доплачиваем.')
 }
 if(code&2)rule('Комплектность брони','Для полного экзоскелета нужны приводы и полный комплект ТБК. Приводы без брони идут отдельной строкой. Экзо-сева и Титан принимаются только в полном комплекте.');
 if(code===4)rule('Продажа оружия и обвесов','При продаже полного обвеса выдай весь комплект с прицелом на выбор покупателя. При дооснащении оружия посчитай каждый обвес и прицел отдельно.');
 const review=$('review');review.replaceChildren();
 for(const x of items)review.append(el('div',itemLabel(x)+' × '+x.qty+' · '+money(x.qty*x.price)));
 review.append(el('b',mode+' · '+$('sum').textContent));
 $('agree').checked=false;$('approve').disabled=true;$('warning').showModal();$('warning').scrollTop=0
};
$('agree').onchange=()=>{$('approve').disabled=!$('agree').checked};
$('back').onclick=()=>$('warning').close();
$('approve').onclick=()=>{
 if(!$('agree').checked||ref!==pending||!$('warning').open)return;
 $('approve').disabled=true;$('warning').close();submitOrder(ruleCode())
};
async function submitOrder(code){
 if(code!==ruleCode()||(code&&!$('agree').checked))return;
 // UUIDv8 custom field: the archive decodes the UI acknowledgement at positions 15–18.
 ref=ref.slice(0,14)+'8dc'+code+ref.slice(18);
 const client=$('client').value.trim();
 const r=await request('order',{items,mode,client,ref});if(!r||r.ref!==ref)return;
 receipt=[mode+' · '+user+' · №'+ref.slice(0,8),client,...items.map(x=>itemLabel(x)+' × '+x.qty+' · '+money(x.price*x.qty)),'Итого '+money(r.total)].filter(Boolean).join('\n');
 $('receipt').textContent='В архиве · №'+ref.slice(0,8)+' · '+money(r.total);
 $('copy').hidden=false;items=[];resetRef();$('client').value='';cart()
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(receipt);note('Чек скопирован')}catch{alert(receipt)}};
function setSection(preferred){
 const opts=subgroups[category.value]||[];
 subselect.hidden=!opts.length;subselect.replaceChildren(...opts.map(n=>new Option(n,n)));
 subselect.value=preferred||defaultSub(category.value);
 const art=category.value==='Артефакты';
 [...$('fields').children].forEach((label,i)=>{
  label.firstChild.nodeValue=art?qualityNames[i]:'Цена '+(i+1);
  label.hidden=!art&&i>0&&!label.querySelector('input').value
 });
 $('edit').querySelector('p').textContent=art?'Укажи цену за каждое качество. Недоступные оставь пустыми.':'Цена за одну единицу, ₽';
}
category.onchange=()=>setSection('');
function edit(row){
 category.replaceChildren(...groups[mode].map(g=>new Option(g,g)));category.value=row?group(row):filter||groups[mode][0];old=row;$('title').textContent=mode+' · '+(row?'Изменить':'Добавить');$('name').value=row?parts(row)[1]:'';
 $('fields').replaceChildren();$('err').textContent='';
 for(let i=0;i<6;i++){
  const label=el('label','Цена '+(i+1)),input=el('input','');
  Object.assign(input,{type:'number',min:1,max:1000000000,value:row?row[i+3]:''});
  label.append(input);$('fields').append(label)
 }
 setSection(row?parts(row)[0]:sub);$('modal').showModal()
}
$('add').onclick=()=>edit(null);$('cancel').onclick=()=>$('modal').close();
$('edit').onsubmit=async e=>{
 e.preventDefault();
 const prices=Array.from($('fields').querySelectorAll('input'),i=>i.value===''?'':Number(i.value));
 const g=category.value,v=subselect.value,baseName=$('name').value.trim();
 let raw=baseName;
 if(subgroups[g]===gunTypes)raw+=endings[gunTypes.indexOf(v)];
 else if(v&&v!=='Экзоскелет'&&v!=='Разное'&&!(v==='Обвесы и прицелы'&&old&&/^S6-([4-9]|10)-/.test(old[0])))raw=(labels[v]||v)+' · '+baseName;
 else if(v==='Разное'&&old&&/^S6-([4-9]|10)-/.test(old[0]))raw='Разное · '+baseName;
 const prefix=category.value==='Артефакты'?'':'['+category.value+'] ';
 if(!baseName||/^[=+@\[\-]/.test(raw)||raw.length+prefix.length>80){$('err').textContent='Проверь название. До '+(80-prefix.length)+' символов.';return}
 const r=await request('save',{mode,old,id:old?old[0]:'',name:prefix+raw,prices});
 if(r){sub=subselect.value;filter=category.value;$('modal').close();$('search').value='';update(r)}
};
if(!API)note('Ожидается подключение Google Таблиц.');



