'use strict';
const $=id=>document.getElementById(id), money=x=>x.toLocaleString('ru-RU')+' ₽';
let user,token,admin,rows=[],mode='Скупка',items=[],old,ref,receipt;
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
   if(r.error.startsWith('Сеанс')){$('modal').close();$('login').hidden=false;$('app').hidden=$('exit').hidden=true;$('who').textContent='';note(r.error)}
   error.textContent=r.error;return
  }
  error.textContent='';return r
 }catch{error.textContent=action==='order'?'Нет подтверждения. Повтори отправку без изменения заказа.':'Нет ответа. Проверь подключение и адрес сервера.'}
 finally{for(const id of ['app','login','edit','exit'])$(id).inert=false}
}
$('login').onsubmit=async e=>{
 e.preventDefault();const previous=user;user=$('user').value;
 const r=await request('login',{pass:$('pass').value});$('pass').value='';
 if(!r){user=previous;return}
 if(previous!==user){items=[];resetRef();$('client').value='';$('receipt').textContent='';$('copy').hidden=true;receipt=''}
 token=r.token;admin=r.admin;rows=r.rows;
 $('who').textContent=user+(admin?' · Администратор':' · Торговец');
 $('login').hidden=true;$('exit').hidden=$('app').hidden=false;$('add').hidden=!admin;render()
};
$('exit').onclick=async()=>{await request('logout');location.reload()};
function switchTo(next){
 if(mode===next)return;
 if(items.length&&!confirm('Очистить заказ при смене операции?'))return;
 filter='';mode=next;items=[];resetRef();$('search').value='';render()
}
$('buy').onclick=()=>switchTo('Скупка');$('sell').onclick=()=>switchTo('Продажа');
$('search').oninput=catalog;$('client').oninput=resetRef;
const groups={'Скупка':['Артефакты','Части мутантов','Документы'],'Продажа':['Автоматика','Винтовки','Дробовики','Взрывчатка','Снаряжение','Медицина','Разное']};
const group=r=>r[2].match(/^\[([^\]]+)\] /)?.[1]||(r[1]==='Скупка'?'Артефакты':'Разное');
const shortName=n=>n.replace(/^\[[^\]]+\] /,'');
const bar=el('nav',''),category=el('select','');
bar.style.marginBottom='12px';$('search').before(bar);
category.setAttribute('aria-label','Раздел');$('name').parentElement.before(category);
let filter='';
const norm=s=>s.toLowerCase().replaceAll('ё','е');
function catalog(){
 bar.replaceChildren();
 const all=rows.filter(r=>r[1]===mode);
 for(const label of ['',...groups[mode]]){
  const count=label?all.filter(r=>group(r)===label).length:all.length;
  const btn=button((label||'Все')+' · '+count,()=>{filter=label;$('search').value='';catalog();$('list').scrollTop=0});
  btn.className=filter===label?'active':'';btn.style.cssText='font-size:14px;padding:7px 10px';bar.append(btn)
 }
 const list=$('list');list.replaceChildren();
 for(const r of all.filter(r=>(!filter||group(r)===filter)&&norm(r[2]).includes(norm($('search').value.trim())))){
  const line=el('div','','row'),s=el('select','');
  line.append(el('span',shortName(r[2]),'grow'));s.setAttribute('aria-label','Цена · '+r[2]);
  r.slice(3).forEach((v,i)=>{if(v>0)s.add(new Option((r.slice(3).filter(Boolean).length>1?(i+1)+' · ':'')+money(v),i+1))});
  if(s.length)line.append(s,button('+',()=>{
   const q=Number(s.value),x=items.find(a=>a.id===r[0]&&a.q===q);
   if(x)x.qty=Math.min(9999,x.qty+1);
   else if(items.length<100)items.push({id:r[0],name:r[2],q,price:r[q+2],qty:1});
   else return note('До 100 строк в заказе');
   resetRef();cart()
  }));else line.append(el('small','Нет цены'));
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
  line.append(el('span',x.name+' ['+x.q+'] · '+money(x.price),'grow'),qty,button('×',()=>{items=items.filter(a=>a!==x);resetRef();cart()}));c.append(line)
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
  if(!a||!a[x.q+2]){changed=true;return false}
  if(x.price!==a[x.q+2]||x.name!==a[2]){changed=true;x.price=a[x.q+2];x.name=a[2]}
  return true
 });
 if(changed)resetRef();
 note(changed?'Заказ пересчитан. Недоступные позиции убраны. Проверь состав.':'Прайс обновлён');render()
}
$('refresh').onclick=async()=>{const r=await request('list');if(r)update(r)};
$('send').onclick=async()=>{
 const client=$('client').value.trim();
 const r=await request('order',{items,mode,client,ref});if(!r||r.ref!==ref)return;
 receipt=[mode+' · '+user+' · №'+ref.slice(0,8),client,...items.map(x=>x.name+' ['+x.q+'] × '+x.qty+' · '+money(x.price*x.qty)),'Итого '+money(r.total)].filter(Boolean).join('\n');
 $('receipt').textContent='В архиве · №'+ref.slice(0,8)+' · '+money(r.total);
 $('copy').hidden=false;items=[];resetRef();$('client').value='';cart()
};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(receipt);note('Чек скопирован')}catch{alert(receipt)}};
function edit(row){
 category.replaceChildren(...groups[mode].map(g=>new Option(g,g)));category.value=row?group(row):filter||groups[mode][0];old=row;$('title').textContent=mode+' · '+(row?'Изменить':'Добавить');$('name').value=row?shortName(row[2]):'';
 $('fields').replaceChildren();$('err').textContent='';
 for(let i=0;i<6;i++){
  const label=el('label','Цена '+(i+1)),input=el('input','');
  Object.assign(input,{type:'number',min:1,max:1000000000,value:row?row[i+3]:''});
  label.append(input);$('fields').append(label)
 }
 $('modal').showModal()
}
$('add').onclick=()=>edit(null);$('cancel').onclick=()=>$('modal').close();
$('edit').onsubmit=async e=>{
 e.preventDefault();
 const prices=Array.from($('fields').querySelectorAll('input'),i=>i.value===''?'':Number(i.value));
 const raw=$('name').value.trim(),prefix=category.value==='Артефакты'?'':'['+category.value+'] ';
 if(!raw||/^[=+@\[\-]/.test(raw)||raw.length+prefix.length>80){$('err').textContent='Проверь название. До '+(80-prefix.length)+' символов.';return}
 const r=await request('save',{mode,old,id:old?old[0]:'',name:prefix+raw,prices});
 if(r){filter=category.value;$('modal').close();$('search').value='';update(r)}
};
if(!API)note('Ожидается подключение Google Таблиц.');
