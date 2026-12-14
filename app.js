'use strict';
const APP_VER='v18';
const $=id=>document.getElementById(id);
const {now,days,weekday,monday,first,month,termOn,periods,pad,courseColor}=Planner;
const W=['','周一','周二','周三','周四','周五','周六','周日'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const md=d=>+d.slice(5,7)+'月'+ +d.slice(8)+'日';
const dow=d=>W[weekday(d)];
const clock=()=>now().slice(11,16);
const timeText=e=>e.start?e.start+'–'+e.end:'全天';
const label={course:'课程',task:'待办',event:'日程'};
const priorities=['普通','重要','紧急'];
const symbols={
  plus:'M12 5v14M5 12h14',left:'m15 6-6 6 6 6',right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2',
  check:'m5 12 4 4 10-10',task:'M20 12v6q0 3-3 3H6q-3 0-3-3V7q0-3 3-3h9M8 11l4 4 9-10',
  book:'M12 6C9 4 5 4 2 5v14q6-2 10 1 4-3 10-1V5c-3-1-7-1-10 1v14',
  settings:'M4 7h7m5 0h4M4 17h4m5 0h7M16 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M13 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  sync:'M4 10a8 8 0 0 1 14-3l2 2M20 4v5h-5M20 14a8 8 0 0 1-14 3l-2-2M4 20v-5h5',
  trash:'M3 6h18M9 6V3h6v3M6 6l1 14h10l1-14M10 10v6m4-6v6',
  x:'M6 6l12 12M6 18 18 6',
  expand:'M9 4H4v5m11-5h5v5M9 20H4v-5m11 5h5v-5',
  edit:'m4 16 12-12q1-1 2 0l2 2q1 1 0 2L8 20l-5 1zM14 6l4 4',
  download:'M4 16v4h16v-4M12 3v12M7 10l5 5 5-5',upload:'M4 16v4h16v-4M12 15V3M7 8l5-5 5 5',
  more:'M5 12h.2m6.8 0h.2m6.8 0h.2',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  list:'M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5',
  activity:'M2 12h5l3-9 4 18 3-9h5'
};
const icon=k=>`<svg class="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k==='more'?3.6:1.8}" stroke-linejoin="round" stroke-linecap="round"><path d="${symbols[k]}"/></svg>`;
const button=(a,s,cls='',value='',attrs='')=>`<button type="button" data-a="${a}" data-v="${esc(value)}" class="${cls}" ${attrs}>${s}</button>`;
const ib=(a,k,title,value='')=>button(a,icon(k),'icon',value,`aria-label="${title}" title="${title}"`);
document.querySelectorAll('[data-i]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.i)));
const storeKey='hias.plan.v1';
function pref(key,fallback){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function remember(key,v){try{localStorage.setItem(key,v)}catch{}}
let today=now().slice(0,10), date=today, view=pref('hiasCalendar','day'), page='calendar';
let plan, items, raw=pref(storeKey,null), draftImport, undoRaw, timer, taskFilter='open', filterTerm;
if(!['day','week','month'].includes(view))view='day';
const get=id=>items.find(e=>e.id===id);
const on=d=>items.filter(e=>e.date===d);
function toast(msg,undo=false){
  clearTimeout(timer);
  $('toast').innerHTML=esc(msg)+(undo?button('undo','撤销'):'');
  $('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,undo?6200:2600);
}
function load(){
  $('notice').hidden=true;
  try{plan=raw===null?Planner.seed():Planner.validate(JSON.parse(raw))}
  catch{plan=Planner.seed();$('notice').textContent='存档异常，当前仅展示初始课表。请到设置导出原始数据后恢复。';$('notice').hidden=false}
}
function fail(e){
  if($('panel').open){$('error').hidden=false;$('error').textContent=e.message}
  else toast(e.message);
}
function save(next,msg,focusDate,undo=true){
  Planner.validate(next);
  if(pref(storeKey,null)!==raw)throw Error('另一窗口已更新日程。请关闭此面板后再试。');
  if(!$('notice').hidden && !draftImport?.recovery)throw Error('请先恢复存档。');
  const nextRaw=JSON.stringify(next);
  try{localStorage.setItem(storeKey,nextRaw)} catch{throw Error('浏览器无法保存，请检查存储权限和剩余空间。')}
  undoRaw=raw||JSON.stringify(plan);
  raw=nextRaw;plan=next;
  $('notice').hidden=true;
  if(focusDate){date=focusDate;page='calendar'}
  closePanel();render();toast(msg,undo);
}
function refresh(){
  if($('panel').open)return;
  const latest=pref(storeKey,null);
  if(latest!==raw){raw=latest;undoRaw=null;$('toast').hidden=true;load();render()}
}
function closePanel(){
  if($('panel').open)$('panel').close();
  if($('body').contains($('forecast'))){$('forecast').hidden=true;document.body.append($('forecast'))}
  draftImport=null;
}
function panel(title,html,buttons=''){
  closePanel();
  $('panelTitle').textContent=title;$('body').innerHTML=html;
  $('actions').innerHTML=buttons;$('error').hidden=true;
  $('panel').showModal();$('body').scrollTop=0;
}
const shortName=e=>{
  if(!e.catalog || HIAS.DETAILS[e.catalog]?.name!==e.title)return e.title;
  return {nlp:'NLP',arch:'体系结构',db:'数据库',tennis:'网球',hpc:'并行计算',marx:'新中特',dialectic:'辩证法',startup:'创业融资'}[e.catalog]||e.title;
};
const tileName=e=>`<span class="compactTitle">${esc(shortName(e))}</span><span class="longTitle">${esc(e.title)}</span>`;
const color=e=>(e.done?'finished':e.priority?'level'+e.priority:'level0');
const priority=e=>e.priority?`<span class="priority">${priorities[e.priority]}</span>`:'';
const relative=d=>d===today?'今天':d===days(today,1)?'明天':d===days(today,-1)?'昨天':md(d);
const termLabel=d=>{const t=termOn(plan,d);return t?'第 '+t.week+' 周':''};
function progress(e){
  if(e.done)return '已完成';
  if(e.date<today && e.kind==='task')return '已逾期';
  if(e.date!==today || !e.start)return '';
  const t=clock();
  return e.start<=t&&t<e.end?'进行中':e.end<=t?'已结束':'';
}
function nav(){
  const options=[['calendar','日程'],['task','待办'],['plus','新建'],['book','课程'],['more','更多']];
  const make=([k,t])=>button(k==='plus'?'new':k==='more'?'settings':'page',icon(k)+`<span>${t}</span>`,k===page?'active':k,k,`aria-label="${t}"`);
  document.querySelector('nav.mobile').innerHTML=options.map(make).join('');
  document.querySelector('nav.desktop').innerHTML=options.filter(([k])=>!['plus','more'].includes(k)).map(make).join('');
}
function render(){
  items=[...plan.items].sort(Planner.compare);
  nav();showSyncState();
  $('toolbar').innerHTML='';
  if(page==='book')return renderBooks();
  if(page==='task')return renderTasks();
  const d=+date.slice(5,7),unit={day:'天',week:'周',month:'月'}[view];
  $('toolbar').innerHTML=`<div class="bar">
    ${button('jump',`<b>${d}月</b><span>${date.slice(0,4)}</span>${icon('down')}`,'monthTitle')}
    <div class="seg">${[['day','日'],['week','周'],['month','月']].map(([k,v])=>button('view',v,view===k?'chosen':'',k,`aria-pressed="${view===k}" aria-label="${v}视图"`)).join('')}</div>
    <div class="controls">${ib('prev','left','上一'+unit)}${button('today',{day:'今天',week:'本周',month:'本月'}[view],'todayBtn')}${ib('next','right','下一'+unit)}</div></div>`;
  let main='',aside='';
  if(view==='day'){
    main=strip()+hero()+agenda(date);
    aside=important()+monthGrid(true);
  }else{
    main=view==='week'?weekGrid():monthGrid(false);
    aside=agenda(date)+important();
  }
  $('content').innerHTML=`<div class="layout ${view}"><div class="main">${main}</div><aside>${aside}</aside></div>`;
  if(view==='week' && pref('wtMode','compact')==='wide'){
    const el=document.querySelector('.gridscroll'),cell=el.querySelector('.selected');
    if(cell)el.scrollLeft=cell.offsetLeft-el.clientWidth/2+cell.clientWidth/2;
  }
}
function dayButton(d,mini=false){
  const list=on(d);
  return button('select',`${mini?'':`<small>${dow(d)}</small>`}<b>${+d.slice(-2)}</b><span class="dots">${list.slice(0,3).map(e=>`<i class="${color(e)}"></i>`).join('')}</span>`,
    `dayKey ${d===date?'selected':''} ${d===today?'today':''} ${mini&&d.slice(0,7)!==date.slice(0,7)?'dim':''}`,d,
    `aria-label="${d} ${dow(d)}，${list.length} 项" aria-pressed="${d===date}"`);
}
function strip(){
  return `<div class="strip surface">${Array.from({length:7},(_,i)=>dayButton(days(monday(date),i))).join('')}</div>`;
}
function hero(){
  let e=items.find(e=>!e.done && e.start && (e.date>date || e.date===date&&(date!==today || e.end>clock())));
  if(date!==today && e?.date!==date)e=null;
  let state='下一项';
  if(e && date===today && e.date===today){
    const at=t=>+t.slice(0,2)*60+ +t.slice(3);
    const diff=at(e.start)-at(clock());
    state=diff<=0?'进行中':`下一项 · ${diff>=60?Math.floor(diff/60)+' 小时 ':''}${diff%60?diff%60+' 分钟':''}后`;
  }else if(e)state=e.date===date?'当日安排':relative(e.date)+' · '+dow(e.date);
  return button(e?'open':'new',`<span class="eyebrow"><i></i>${e?state:'自由时间'}</span>
    <strong>${e?esc(e.title):'暂无定时安排'}</strong>
    <span class="heroMeta">${e?timeText(e)+(e.location?'　'+esc(e.location):''):'点此安排一件事'}</span>`,'hero '+(e?.priority?color(e):''),e?.id||'');
}
function row(e,showDate=false){
  const p=periods(e),status=progress(e);
  const when=showDate?relative(e.date):e.start||'全天';
  const meta=[showDate?timeText(e):'',e.kind==='course'&&p?'第 '+p.join('–')+' 节':'',e.location].filter(Boolean).join(' · ');
  return `<div class="entry ${color(e)} ${e.done?'done':''}">
    <div class="when"><b>${when}</b><small>${showDate?dow(e.date):e.end}</small></div>
    <div class="track"><i></i></div>
    <div class="sweep">
      <span aria-hidden="true" class="swipeAction complete">${icon('check')}${e.done?'取消':'完成'}</span>
      <span aria-hidden="true" class="swipeAction remove">${icon('trash')}删除</span>
      <div class="eventBox">
    ${e.kind==='task'?button('toggle',e.done?icon('check'):'','tick',e.id,`aria-label="${e.done?'取消完成':'完成'}${esc(e.title)}"`):''}
    ${button('open',`<strong>${esc(e.title)}</strong>${priority(e)}${meta?`<small>${esc(meta)}</small>`:''}
      ${e.note?`<span class="note">${esc(e.note)}</span>`:''}${status?`<small class="status">${status}</small>`:''}`,'info',e.id)}
    </div></div></div>`;
}
function agenda(d){
  const list=on(d);
  return `<section class="agenda surface"><div class="heading"><h2>${d===today?'今日安排':md(d)+' '+dow(d)}</h2><span>${[termLabel(d),list.length+' 项'].filter(Boolean).join(' · ')}</span>${ib('new','plus','添加安排')}</div>
  ${list.length?list.map(e=>row(e)).join(''):button('new','这一天还空着，点此添加安排','empty')}
  ${list.length&&!pref('hias.swipes','')?button('gotIt','右滑完成　左滑删除　长按调优先级 '+icon('x'),'tip','', 'aria-label="收起手势提示"'):''}</section>`;
}
function important(){
  const list=items.filter(e=>!e.done && e.date!==date && ((e.date>=today && e.priority)||e.kind==='task')).sort((a,b)=>b.priority-a.priority||Planner.compare(a,b));
  if(!list.length && on(date).some(e=>e.priority||e.kind==='task'))return '';
  return `<section class="surface focus"><div class="heading"><h2>近期关注</h2>${button('page','查看待办'+icon('right'),'link','task')}</div>
  ${list.length?list.slice(0,4).map(e=>row(e,true)).join(''):'<p class="muted">重要日程和未完成的待办会显示在这里。</p>'}</section>`;
}
function monthGrid(mini){
  const start=monday(first(date)),end=month(first(date),1);
  const n=Math.ceil((Date.parse(end)-Date.parse(start))/604800000)*7;
  const cells=Array.from({length:n},(_,i)=>{
    const d=days(start,i),list=on(d);
    if(mini)return dayButton(d,true);
    const lines=list.slice(0,3).map(e=>`<span data-v="${e.id}" class="miniLine ${color(e)} ${e.done?'done':''}">${tileName(e)}</span>`).join('');
    return button('select',`<b>${+d.slice(-2)}</b>${lines}${list.length>3?`<small>+${list.length-3}</small>`:''}`,`monthKey ${d===date?'selected':''} ${d===today?'today':''} ${d.slice(0,7)!==date.slice(0,7)?'dim':''}`,d,`aria-label="${d}，${list.length} 项"`);
  }).join('');
  return `<section class="surface ${mini?'mini':'fullMonth'}">${mini?`<div class="heading"><h2>${date.slice(0,4)} 年 ${+date.slice(5,7)} 月</h2>${ib('view','expand','展开月历','month')}</div>`:''}
  <div class="monthGrid">${W.slice(1).map(d=>`<small>${d}</small>`).join('')}${cells}</div></section>`;
}
function weekSummary(start){
  const end=days(start,6),list=items.filter(e=>e.date>=start&&e.date<=end);
  const count=list.filter(e=>e.kind==='course').length;
  const range=[start,end].map(d=>d.slice(5).replace('-','.')).join(' – ');
  const stats=[count&&count+' 次课',list.length>count&&(list.length-count)+' 项安排'].filter(Boolean).join(' · ');
  return {range,stats:stats||'暂无安排'};
}
function pickWeek(){
  const t=termOn(plan,date);
  if(!t)return jump();
  const rows=Array.from({length:t.weeks},(_,i)=>{
    const start=days(t.start,i*7),{range,stats}=weekSummary(start);
    return button('goWeek',`<b>第 ${i+1} 周</b><span>${range}</span><small>${stats}</small>`,
      'weekChoice',days(start,weekday(date)-1),`aria-pressed="${i+1===t.week}"`);
  });
  panel(t.name+' · 选择周次',rows.join(''));
  $('body').querySelector('[aria-pressed=true]').scrollIntoView({block:'center'});
}
function weekRoom(e,wide){
  if(!e.location)return '';
  const building=e.kind==='course'&&!wide&&e.location.match(/^(.+?(?:号楼|中心))(\d+)(?:楼|层)(多功能厅|报告厅)$/);
  if(!building)return `<small class="room">${esc(e.location)}</small>`;
  const [,name,floor,hall]=building;
  return `<small class="room hall"><span>${esc(name)}</span><wbr>${floor}F<br><span>${hall}</span></small>`;
}
function weekTile(e,wide,p){
  const course=e.kind==='course',single=p&&p[0]===p[1];
  const title=p?tileName(e):esc(shortName(e));
  const roomLabel=weekRoom(e,wide);
  const clockLabel=e.start&&(!p||wide&&!single&&!e.priority);
  const tag=course&&e.priority&&!e.done?`<small class="urgency level${e.priority}">${priorities[e.priority]}</small>`:'';
  const tone=course?courseColor(e):color(e);
  const cls=(p?'block':'miniLine')+' '+tone+(e.done?' done':'')+(single?' onePeriod':'');
  const attrs=p?`style="grid-row:${p[0]} / ${p[1]+1}" `:'';
  const description=[e.date,timeText(e),e.title,e.location,e.done?'已完成':priorities[e.priority]].filter(Boolean).join(' ');
  return button('open',`<b>${title}</b>${roomLabel}${clockLabel?`<small>${e.start}</small>`:''}${tag}`,
    cls,e.id,attrs+`aria-label="${esc(description)}"`);
}
function weekGrid(){
  const wide=pref('wtMode','compact')==='wide';
  const dates=Array.from({length:7},(_,i)=>days(monday(date),i));
  const {range,stats}=weekSummary(dates[0]);
  const columns=dates.map(d=>{
    const taken=new Set(),blocks=[],extra=[];
    for(const e of on(d)){
      const p=periods(e);
      if(!p || Array.from({length:p[1]-p[0]+1},(_,i)=>i+p[0]).some(n=>taken.has(n))){
        extra.push(e);continue;
      }
      for(let n=p[0];n<=p[1];n++)taken.add(n);
      blocks.push(weekTile(e,wide,p));
    }
    const slots=Object.keys(HIAS.pt).filter(n=>!taken.has(+n)).map(n=>button('slot','','slot',d+'|'+n,`style="grid-row:${n}" aria-label="${d} 第 ${n} 节新建"`)).join('');
    return {extra,html:`<div class="periods ${d===date?'selectedCol':''}">${slots}${blocks.join('')}</div>`};
  });
  const extra=columns.some(c=>c.extra.length)?`<div class="corner">其他</div>${columns.map(c=>`<div class="extras">${c.extra.map(e=>weekTile(e,wide)).join('')}</div>`).join('')}`:'';
  const label=termLabel(date)||'选择日期';
  return `<section class="surface timetable"><div class="heading">
    ${button('weeks',`<b>${label}</b>${icon('down')}`,'weekTitle','',`aria-label="${label}，点击跳转"`)}
    <span class="weekRange">${range}</span><span class="weekStats">${stats}</span>
    ${button('zoom',icon('expand')+(wide?'缩小':'放大'),'link zoom')}</div>
  <div class="gridscroll"><div class="schedule ${wide?'wide':''}">
    <div class="corner">节次</div>${dates.map(d=>dayButton(d)).join('')}${extra}
    <div class="periods axis">${Object.entries(HIAS.pt).map(([n,[a,b]])=>`<span><b>${n}</b><small>${a}</small><small>${b}</small></span>`).join('')}</div>
    ${columns.map(c=>c.html).join('')}</div></div></section>`;
}
function rows(list){
  return list.length?list.map(e=>row(e,true)).join(''):'<p class="empty">这里暂时没有安排</p>';
}
function renderTasks(){
  const options={open:'待处理',done:'已完成',all:'全部安排'};
  const list=Planner.personalItems(items,taskFilter,today);
  $('content').innerHTML=`<section class="single surface"><div class="heading"><h2>待办与日程</h2>${ib('new','plus','新建待办','task')}</div>
  <div class="seg">${Object.entries(options).map(([k,v])=>button('filter',v,k===taskFilter?'chosen':'',k)).join('')}</div><div id="results">${rows(list)}</div></section>`;
  if(taskFilter==='all')document.querySelector('#results .entry .info[data-v="'+(list.find(e=>e.date>=today)?.id||'')+'"]')?.scrollIntoView({block:'center'});
}
const termOptions=id=>plan.terms.map(t=>`<option value="${t.id}" ${t.id===id?'selected':''}>${esc(t.name)}</option>`).join('');
function renderBooks(){
  let t=plan.terms.find(t=>t.id===filterTerm)||termOn(plan,date)||plan.terms.at(-1);
  filterTerm=t?.id;
  const list=items.filter(e=>e.kind==='course'&&e.term===filterTerm);
  const groups=[...new Set(list.map(e=>e.title))];
  $('content').innerHTML=`<section class="single surface">
    <div class="heading"><h2>课程与学期</h2>${button('term',icon('plus')+'新学期','link')}</div>
    ${t?`<select aria-label="选择学期" id="termFilter">${termOptions(t.id)}</select>
    <p class="hint">${t.start} 至 ${days(t.start,t.weeks*7-1)} · 共 ${t.weeks} 周</p>`:''}
    ${button('new',icon('plus')+'添加课程','soft full','course')}
    ${groups.map(title=>{
      const group=list.filter(e=>e.title===title),e=group[0],det=HIAS.DETAILS[e.catalog];
      return button('group',`<i class="barMark ${courseColor(e)}"></i><span><strong>${esc(title)}</strong><small>${det?esc(det.teacher)+' · ':''}${[...new Set(group.map(i=>dow(i.date)))].join('、')} · 共 ${group.length} 次</small></span>${icon('right')}`,'bookRow',e.id);
    }).join('')}
    ${groups.length?'':'<p class="empty">选择每周的上课日和节次，一次排好整个学期。</p>'}
  </section>`;
  if(t)$('termFilter').onchange=e=>{filterTerm=e.target.value;renderBooks()};
}
function group(e){
  const list=items.filter(i=>i.term===e.term&&e.title===i.title&&i.kind==='course');
  const next=list.find(i=>i.date>today||i.date===today&&i.end>clock());
  panel(e.title,`${next?`<h3>下次上课</h3>${row(next,true)}`:''}
    ${e.catalog?`<details><summary>教学大纲与教材</summary>${syllabus(e.catalog)}</details>`:''}
    <h3>全部上课时间</h3>${list.map(i=>button('open',`<span>${md(i.date)} ${dow(i.date)}　${timeText(i)}<small>${esc(i.location)} ${esc(i.note)}</small></span>${icon('right')}`,'bookRow',i.id)).join('')}`,
    button('new','添加上课时段','primary','course:'+e.id));
}
function detail(e){
  const p=periods(e),det=HIAS.DETAILS[e.catalog];
  panel(e.title,`<div class="summary ${color(e)}"><b>${e.date}　${dow(e.date)} · ${label[e.kind]}</b> ${priority(e)}
    <p>${icon('clock')} ${timeText(e)} ${p?'　第 '+p.join('–')+' 节':''}</p>
    ${e.location?`<p>${icon('pin')} ${esc(e.location)}</p>`:''}</div>
    <div class="detailLevels">${priorityPicker(e.priority)}</div>
    <div class="heading"><h3>备注</h3>${ib('memo','edit','编辑备注',e.id)}</div>
    ${button('memo',esc(e.note)||'添加备注…','memo',e.id)}
    ${det?`<p class="hint">${esc([det.teacher,det.attr,det.credits+' 学分'].join(' · '))}</p><details><summary>教学大纲与教材</summary>${syllabus(e.catalog)}</details>`:''}
    ${e.kind==='course'?button('group','查看这门课的全部日期'+icon('right'),'lineBtn',e.id):''}
    ${button('ical',icon('download')+'添加到手机日历','lineBtn',e.id)}
    ${button('locate',icon('calendar')+'查看当天安排','lineBtn',e.id)}`,
    button('toggle',e.done?'取消完成':'标记完成','soft',e.id)+button('edit',icon('edit')+'编辑','primary',e.id));
  bindPriority(e);
}
function search(){
  const pool=page==='task'?Planner.personalItems(items,'all',today):items;
  panel(page==='task'?'搜索待办与日程':'搜索日程','<input type="search" placeholder="标题、地点、备注或日期" aria-label="搜索" id="query"><div id="matches"></div>');
  const q=$('query');
  q.oninput=()=>{
    const s=q.value.trim().toLowerCase();
    const list=pool.filter(e=>s?[e.date,e.title,e.location,e.note].some(v=>v.toLowerCase().includes(s)):e.date>=today);
    const start=list.findIndex(e=>e.date>=today);
    $('matches').innerHTML=rows(s?[...list.slice(start<0?0:start),...list.slice(0,start<0?0:start).reverse()]:list.slice(0,8));
  };
  q.oninput();q.focus();
}
function jump(){
  panel('跳转日期',`<label>选择日期<input id="jumpDate" type="date" value="${date}" required></label>`,button('go','查看','primary'));
}
const submit=(name='保存')=>`<button form="form" type="submit" class="primary">${name}</button>`;
function formPanel(title,html,fn,extra='',name){
  panel(title,`<form id="form">${html}</form>`,extra+submit(name));
  $('form').onsubmit=ev=>{
    ev.preventDefault();$('error').hidden=true;
    try{fn(Object.fromEntries(new FormData(ev.currentTarget)))}catch(e){fail(e)}
  };
}
function newTerm(){
  const last=plan.terms.at(-1);
  formPanel('新建学期',`<label>学期名称<input name="name" maxlength="60" required placeholder="例如 2027 春季学期"></label>
    <label>第一周的周一<input type="date" name="start" required></label>
    <label>教学周数<input type="number" inputmode="numeric" name="weeks" min="1" max="52" value="${last?.weeks||18}" required></label>
    <p class="hint">原有学期和日程会保留。创建后就可以按周排课。</p>`,f=>{
      const next=structuredClone(plan),t={...f,name:f.name.trim(),id:Planner.uid(),weeks:+f.weeks};
      next.terms.push(t);Planner.validate(next);filterTerm=t.id;page='book';date=t.start;save(next,'已添加学期');
    });
}
const option=(v,s,selected)=>`<option value="${v}" ${v==selected?'selected':''}>${s}</option>`;
const priorityPicker=value=>`<div class="levels" role="group" aria-label="优先级">${priorities.map((s,i)=>`<label class="level${i}"><input type="radio" name="priority" value="${i}" ${+value===i?'checked':''}><span><i></i>${s}${icon('check')}</span></label>`).join('')}</div>`;
function editor(existing,kind='event',d=date,slot=0,copy){
  const hour=d===today?Math.min(+clock().slice(0,2)+1,22):9;
  const defaults=slot?HIAS.pt[slot]:[pad(hour)+':00',pad(hour+1)+':00'];
  const oldForm=$('panel').open && $('form') && !existing?Object.fromEntries(new FormData($('form'))):{};
  const e=existing||Planner.item({kind,date:d,title:copy?.title||'',location:copy?.location||'',start:slot?defaults[0]:'',end:slot?defaults[1]:''});
  const course=e.kind==='course'&&!existing;
  const t=plan.terms.find(t=>t.id===(copy?.term||(page==='book'?filterTerm:null)))||termOn(plan,d)||plan.terms.at(-1);
  const weekdayOpts=W.slice(1).map((w,i)=>option(i+1,w,weekday(d))).join('');
  const periodsOpts=k=>Object.entries(HIAS.pt).map(([i,a])=>option(+i,'第 '+i+' 节 · '+a[k],slot||k+1)).join('');
  const scope=e.series?items.filter(i=>i.series===e.series):[];
  const all=oldForm.start?!!oldForm.all:!e.start;
  const types=Object.entries(label).reverse().filter(([k])=>page!=='task'||k!=='course');
  const fields=`${existing?'':`<div class="seg kinds">${types.map(([k,v])=>button('kind',v,e.kind===k?'chosen':'',k)).join('')}</div>`}
    <input class="quickTitle" aria-label="${e.kind==='course'?'课程名称':'标题'}" required name="title" enterkeyhint="done" autocomplete="off" maxlength="120" value="${esc(oldForm.title??e.title)}" placeholder="${e.kind==='course'?'输入课程名称':existing?'标题':'写一件事，如「明天下午三点组会」'}">
    ${course?`<label>学期<select name="term" id="term">${termOptions(t?.id)}</select></label>
      <div class="pair coursePair"><label>星期<select name="weekday">${weekdayOpts}</select></label>
      <label>周次<input required name="weeks" value="1-${t?.weeks||1}" placeholder="1-8,10,12-16"></label></div>
      <small>可用逗号分隔不连续的周次，如 1-8,10,12-16。</small>
      <div class="pair"><label>开始节次<select name="from">${periodsOpts(0)}</select></label><label>结束节次<select name="to">${periodsOpts(1)}</select></label></div>`:
    `<details class="whenEdit" ${slot?'open':''}><summary>${icon('calendar')}<span id="schedulePreview"></span>${icon('down')}</summary>
      <div class="datePair"><label>日期<input type="date" name="date" value="${e.date}"></label>
      ${e.kind==='course'?'':`<label class="check"><input type="checkbox" name="all" ${all?'checked':''}>全天</label>`}</div>
      <div class="pair" id="timePair"><label>开始<input type="time" name="start" value="${oldForm.start||e.start||defaults[0]}"></label>
        <label>结束<input type="time" name="end" value="${oldForm.end||e.end||defaults[1]}"></label></div></details>
      <div id="recognized" hidden></div>`}
    ${priorityPicker(oldForm.priority??e.priority)}
    <details class="moreFields" ${course||existing?'open':''}><summary>${icon('edit')}地点和备注${icon('down')}</summary>
      <label>地点<input name="location" maxlength="200" value="${esc(oldForm.location??e.location)}" placeholder="选填"></label>
      <label>备注<textarea name="note" maxlength="10000" placeholder="要带的材料、注意事项…" rows="3">${esc(oldForm.note??e.note)}</textarea></label>
    </details>
    ${scope.length>1?`<label class="check"><input name="batch" type="checkbox">同步修改同一时段的 ${scope.length} 次课</label>
      <small>仅同步本次改过的名称、时间和地点。日期、备注和优先级只修改当天。</small>`:''}`;
  let parsed=null;
  formPanel(existing?'编辑'+label[e.kind]:'记一件事',fields,f=>{
    const next=structuredClone(plan);
    const base={title:parsed?.title??f.title.trim(),location:f.location.trim(),priority:+f.priority,note:f.note.trim()};
    if(parsed?.error)throw Error(parsed.error);
    if(!base.title)throw Error('还差一个标题，请写下要做的事。');
    if(course){
      const added=Planner.addCourse(next,{...base,term:f.term,weekday:+f.weekday,weeks:f.weeks,periodFrom:+f.from,periodTo:+f.to,...(copy?.catalog?{catalog:copy.catalog}:{})});
      const dest=added.find(i=>i.date>=today)?.date||added[0].date;
      filterTerm=f.term;
      save(next,'已排入 '+added.length+' 次课',page==='book'?null:dest);return;
    }
    if(!f.all && (!f.start||!f.end))throw Error('请补全时间，或选择全天。');
    const data={...e,...base,date:f.date,start:f.all?'':f.start,end:f.all?'':f.end};
    if(existing){
      if(f.batch)for(const it of next.items.filter(i=>i.series===e.series)){
        for(const k of ['title','start','end','location'])if(data[k]!==e[k])it[k]=data[k];
      }
      next.items[next.items.findIndex(i=>i.id===e.id)]=data;
    }else next.items.push(data);
    save(next,'已保存',page==='task'?null:data.date);
  },existing?button('delete','删除','danger',e.id):'');
  const form=$('form'),els=form.elements;
  if(course){
    $('term').onchange=()=>els.weeks.value='1-'+plan.terms.find(t=>t.id===$('term').value).weeks;
    els.from.onchange=()=>{if(+els.to.value<+els.from.value)els.to.value=els.from.value};
  }else{
    const allDay=els.all;
    let saved=null;
    function showTime(){
      const when=els.date.value;
      $('timePair').hidden=!!allDay?.checked;
      const prefix=when?.slice(0,4)!==today.slice(0,4)?when?.slice(0,4)+' 年 ':'';
      $('schedulePreview').textContent=when?prefix+relative(when)+' '+dow(when)+'　'+(allDay?.checked?'全天':els.start.value+'–'+els.end.value):'选择日期';
    }
    for(const input of form.querySelectorAll('.whenEdit input')){
      input.oninput=()=>{
        if(parsed){els.title.value=parsed.title;parsed=null;saved=null;$('recognized').hidden=true}
        if(input===els.start&&input.value&&input.value>=els.end.value){
          const h=+input.value.slice(0,2);
          els.end.value=h>=23?'23:59':pad(h+1)+input.value.slice(2);
        }
        showTime();
      };
    }
    if(!existing){
      let literal=false;
      els.title.oninput=()=>{
        if(literal)return;
        const info=Quick.parse(els.title.value,d,today);
        if(saved){
          els.date.value=saved.date;els.start.value=saved.start;els.end.value=saved.end;allDay.checked=saved.all;
        }
        parsed=info.dated||info.start||info.error?info:null;
        const hint=$('recognized');hint.hidden=!parsed;
        if(parsed){
          saved??={date:els.date.value,start:els.start.value,end:els.end.value,all:allDay.checked};
          if(info.dated)els.date.value=info.date;
          if(info.start){allDay.checked=false;els.start.value=info.start;els.end.value=info.end}
          hint.innerHTML=`<span>${esc(info.error||'识别为「'+(info.title||'待填标题')+'」')}</span>${button('literal','保留原文','link')}`;
          hint.querySelector('button').onclick=ev=>{
            ev.stopPropagation();literal=true;
            els.date.value=saved.date;els.start.value=saved.start;els.end.value=saved.end;allDay.checked=saved.all;
            parsed=null;hint.hidden=true;showTime();
          };
        }
        if(!parsed)saved=null;
        showTime();
      };
      els.title.oninput();
    }
    showTime();
  }
  if(!existing){
    for(const b of form.querySelectorAll('[data-a=kind]'))b.onclick=ev=>{
      ev.stopPropagation();if(b.dataset.v!==e.kind)editor(null,b.dataset.v,els.date?.value||d,slot,copy);
    };
    els.title.focus({preventScroll:true});
  }
}
function settings(){
  panel('更多',`<h3>外观</h3><div class="seg">${[['auto','跟随系统'],['light','浅色'],['dark','深色']].map(([k,v])=>button('theme',v,pref('hiasTheme','auto')===k?'chosen':'',k)).join('')}</div>
    ${document.fullscreenEnabled&&matchMedia('(pointer:coarse)').matches?button('fullscreen',icon('expand')+(document.fullscreenElement?'退出全屏':'沉浸全屏'),'lineBtn'):''}
    <h3>常用工具</h3>${button('search',icon('search')+'搜索日程','lineBtn')}
    ${button('weather',icon('activity')+'杭州天气','lineBtn')}
    ${plan.training?button('training',icon('list')+'每周健身计划','lineBtn'):''}
    ${installPrompt?button('install',icon('plus')+'安装到桌面','lineBtn'):''}
    <h3>数据与备份</h3>
    ${button('sync',icon('sync')+'配对与同步　'+(paired()?'已连接':'未连接'),'lineBtn')}
    <p class="hint">日程保存在当前浏览器。清理网站数据、换浏览器或换手机前，请先导出备份。</p>
    ${button('receive',icon('plus')+'粘贴助手发来的链接','lineBtn')}
    ${button('export',icon('download')+'导出备份','lineBtn')}
    <label class="lineBtn file">${icon('upload')}导入备份或增量文件<input type="file" id="file" accept=".json,application/json"></label>
    <p class="hint">HIAS 课表 · ${APP_VER} · 北京时间 · ${navigator.onLine?'在线':'离线'}</p>`);
  $('file').onchange=async ev=>{
    try{const f=ev.target.files[0];if(!f)return;
      if(f.size>5*1024*1024)throw Error('文件超过 5 MB。');
      preview(JSON.parse(await f.text()));
    }catch(e){fail(e)}finally{ev.target.value=''}
  };
}
function training(){
  panel('每周健身计划',plan.training.days.map(d=>`<details ${d.day===weekday(today)?'open':''}><summary>${W[d.day]} · ${esc(d.name)}</summary><p class="memo">${esc(d.text)}</p></details>`).join('')+`<details><summary>训练说明</summary><p class="memo">${esc(plan.training.rules)}</p></details>`);
}
function preview(data){
  const patch=Array.isArray(data);
  const {plan:next,touched}=patch?Changes.preview(plan,data):{plan:Planner.validate(data),touched:[]};
  const same=JSON.stringify(next)===JSON.stringify(plan);
  panel(patch?'确认日程更新':'恢复备份',`
    <p>${same?'这些内容已在当前日程中。':patch?'请核对下方内容，确认后保存到这台设备。':'备份含 '+next.terms.length+' 个学期、'+next.items.length+' 项安排。恢复后将替换当前全部数据，建议先导出。'}</p>
    ${patch?`${next.terms.length>plan.terms.length?'<p>新增学期 · '+esc(next.terms.slice(plan.terms.length).map(t=>t.name).join('、'))+'</p>':''}
    ${data.some(x=>x.op==='training')?'<p>包含每周健身计划</p>':''}
    ${touched.map(e=>`<div class="summary ${color(e)}"><b>${esc(e.title)}</b> ${priority(e)}
      <p>${e.date} ${dow(e.date)}　${timeText(e)}　${esc(e.location)}</p>
      <span class="memo">${esc(e.note)}</span>${e.done?' · 已完成':''}</div>`).join('')}`:''}`,
    (patch?'':button('export','先导出','soft'))+button('accept',same?'查看日程':patch?'确认导入':'替换并恢复','primary'));
  draftImport={next,focus:touched[0]?.date,same,recovery:!patch};
}
async function receive(text){
  const m=text.trim().match(/#(p|z)=([A-Za-z0-9_-]+)$/);
  if(!m||m[2].length>120000)throw Error('请粘贴完整的日程链接。');
  const rawBytes=Uint8Array.from(atob(m[2].replaceAll('-','+').replaceAll('_','/')),v=>v.charCodeAt(0));
  let bytes=rawBytes;
  if(m[1]==='z'){
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    let parts=[],size=0;
    while(true){const {value,done}=await reader.read();if(done)break;
      size+=value.length;if(size>500000){reader.cancel();throw Error('链接内容太长。')}
      parts.push(value);
    }
    bytes=await new Blob(parts).arrayBuffer();
  }
  const data=JSON.parse(new TextDecoder().decode(bytes));
  if(!Array.isArray(data))throw Error('链接格式有误。');
  preview(data);
}
async function hashImport(){
  const h=location.hash;
  if(!h)return;
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  try{await receive(h)}catch(e){fail(e)}
}
function download(name,type,content){
  const el=document.createElement('a');
  const url=URL.createObjectURL(new Blob([content],{type}));
  el.href=url;el.download=name;document.body.append(el);el.click();el.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function calendarFile(e){
  formPanel('添加到手机日历',`<p>下载 .ics 文件，打开并保存到系统日历。提醒由日历应用处理，请核对导入后的提醒时间。</p>
    <label>提前提醒<select name="alarm"><option value="">不提醒</option><option value="PT30M">30 分钟</option><option value="P1D">1 天</option><option value="P2D" selected>2 天</option><option value="P3D">3 天</option></select></label>`,f=>{
    const clean=s=>s.replaceAll('\\','\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&').replaceAll('\r','');
    const stamp=t=>new Date(e.date+'T'+t+':00+08:00').toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HIAS//Schedule//ZH','BEGIN:VEVENT','UID:'+e.id+'@hias.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
      ...(e.start?['DTSTART:'+stamp(e.start),'DTEND:'+stamp(e.end)]:['DTSTART;VALUE=DATE:'+e.date.replaceAll('-',''),'DTEND;VALUE=DATE:'+days(e.date,1).replaceAll('-','')]),
      'SUMMARY:'+clean(e.title),'LOCATION:'+clean(e.location),'DESCRIPTION:'+clean(e.note),
      ...(f.alarm?['BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-'+f.alarm,'DESCRIPTION:'+clean(e.note||e.title),'END:VALARM']:[]),'END:VEVENT','END:VCALENDAR',''];
    download('HIAS-'+e.date+'.ics','text/calendar;charset=utf-8',lines.join('\r\n'));closePanel();
  },'','下载日历文件');
}
function changeDate(d){
  if(!Planner.validDate(d))throw Error('请选有效日期。');
  const prev=date;
  const focused=document.activeElement?.closest('.controls button');
  date=d;render();
  if(page!=='calendar')return;
  if(focused)document.querySelector('.controls [data-a="'+focused.dataset.a+'"]').focus({preventScroll:true});
  const week=view==='week',start=monday(date);
  $('dateStatus').textContent=week?[termLabel(date),md(start)+'至'+md(days(start,6)),weekSummary(start).stats].join(' '):date;
  if(week&&monday(prev)!==start){
    document.querySelector('.timetable').classList.add(date>prev?'forward':'backward');
  }
}
function shift(dir){
  changeDate(view==='month'?month(date,dir):days(date,dir*(view==='day'?1:7)));
  const arrow=document.querySelector(dir>0?'[data-a=next]':'[data-a=prev]');
  arrow?.classList.add('pressed');
}
let installPrompt;
window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();installPrompt=ev});
async function act(a,v){
  const e=get(v);
  switch(a){
    case 'gotIt':remember('hias.swipes','1');render();break;
    case 'sync':case 'pull':case 'conflict':case 'pairNow':case 'chooseRemote':case 'chooseLocal':
    case 'rollback':case 'restoreSync':case 'disconnect':case 'unpair':await syncAction(a);break;
    case 'page':page=v;if(v==='task')taskFilter='open';render();window.scrollTo(0,0);break;
    case 'view':view=v;remember('hiasCalendar',v);render();break;
    case 'select':
      changeDate(v);
      if(view!=='day' && matchMedia('(max-width:859px)').matches){
        panel(md(v)+' '+dow(v),on(v).map(e=>row(e)).join('')||'<p class="empty">还没有安排</p>',
          button('openDay','查看全天','soft')+button('new',icon('plus')+'添加','primary'));
      }
      break;
    case 'openDay':closePanel();view='day';render();window.scrollTo(0,0);break;
    case 'today':changeDate(today);break;
    case 'prev':shift(-1);break;
    case 'next':shift(1);break;
    case 'weeks':pickWeek();break;
    case 'goWeek':closePanel();changeDate(v);break;
    case 'jump':jump();break;
    case 'go':changeDate($('jumpDate').value);closePanel();break;
    case 'new':editor(null,v.startsWith('course')?'course':(v==='task'||page==='task')?'task':'event',page==='task'?today:date,0,get(v.split(':')[1]));break;
    case 'slot':editor(null,'event',v.split('|')[0],+v.split('|')[1]);break;
    case 'edit':editor(e);break;
    case 'memo':editor(e);$('form').elements.note.focus();$('form').elements.note.scrollIntoView({block:'center'});break;
    case 'delete':{
      const n=e.series?items.filter(i=>i.series===e.series).length:1;
      panel('删除安排',`<p>确定删除 ${e.date} 的「${esc(e.title)}」吗？</p>
      ${n>1?`<label class="check"><input type="checkbox" id="removeAll">同时删除同一时段的全部 ${n} 次课及备注</label>`:''}`,
        button('edit','返回','soft',v)+button('remove','确认删除','danger',v));break;
    }
    case 'remove':{
      const all=$('removeAll')?.checked;
      save({...plan,items:plan.items.filter(i=>all?i.series!==e.series:i.id!==v)},'已删除');break;
    }
    case 'toggle':save({...plan,items:plan.items.map(i=>i.id===v?{...i,done:!i.done}:i)},e.done?'已取消完成':'已完成');break;
    case 'undo':if(undoRaw)save(JSON.parse(undoRaw),'已撤销',null,false);break;
    case 'open':detail(e);break;
    case 'locate':closePanel();view='day';page='calendar';changeDate(e.date);window.scrollTo(0,0);break;
    case 'zoom':remember('wtMode',pref('wtMode','compact')==='wide'?'compact':'wide');render();break;
    case 'search':search();break;
    case 'filter':taskFilter=v;renderTasks();break;
    case 'group':group(e);break;
    case 'term':newTerm();break;
    case 'theme':remember('hiasTheme',v);theme(v);settings();break;
    case 'fullscreen':
      closePanel();
      try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({navigationUI:'hide'});
      }catch{toast('当前浏览器无法切换全屏')}
      break;
    case 'settings':settings();break;
    case 'training':training();break;
    case 'weather':panel('杭州天气','');$('body').append($('forecast'));$('forecast').hidden=false;wxLoad();break;
    case 'close':closePanel();refresh();break;
    case 'install':await installPrompt?.prompt();installPrompt=null;closePanel();break;
    case 'ical':calendarFile(e);break;
    case 'export':download('HIAS-'+today+'.json','application/json',raw||JSON.stringify(plan));break;
    case 'receive':formPanel('导入助手的改动','<label>专属链接<textarea name="url" rows="5" required placeholder="粘贴完整链接"></textarea></label><p class="hint">链接包含你的日程信息，请妥善保管。</p>',f=>receive(f.url).catch(fail),'','预览');break;
    case 'accept':{
      const {next,focus,same}=draftImport;
      if(focus)view='day';
      if(same){closePanel();if(focus){page='calendar';changeDate(focus)}}
      else save(next,'已导入',focus);
      window.scrollTo(0,0);break;
    }
  }
}
document.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-a]');
  if(el)act(el.dataset.a,el.dataset.v||'').catch(fail);
});
$('panel').addEventListener('cancel',ev=>{ev.preventDefault();closePanel();refresh()});
$('panel').addEventListener('click',ev=>{
  if(ev.target!==$('panel'))return;
  const r=ev.target.getBoundingClientRect();
  if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom){closePanel();refresh()}
});
// 日程块接管横划。日期条、空白区保留翻页，放大的周表保留浏览器横向滚动。
let gesture=null,skipTap=null;
function bindPriority(e){
  $('body').querySelector('.levels').onchange=ev=>{
    try{save({...plan,items:plan.items.map(i=>i.id===e.id?{...i,priority:+ev.target.value}:i)},'优先级已更新')}
    catch(err){fail(err)}
  };
}
function menuFor(e){
  if(!e)return;
  panel(e.title,`<p class="hint">${md(e.date)} ${dow(e.date)} · ${timeText(e)}</p>
    <h3>优先级</h3>${priorityPicker(e.priority)}
    ${button('toggle',icon('check')+(e.done?'取消完成':'标记完成'),'lineBtn',e.id)}
    ${button('edit',icon('edit')+'编辑','lineBtn',e.id)}
    ${button('delete',icon('trash')+'删除','lineBtn danger',e.id)}`);
  bindPriority(e);
}
function clearGesture(){
  if(!gesture)return;
  clearTimeout(gesture.timer);
  const el=gesture.card;
  if(el){
    el.style.removeProperty('transform');
    el.closest('.sweep')?.classList.remove('right','left','armed');
  }
  gesture=null;
}
function suppressTap(){skipTap=true}
document.addEventListener('click',ev=>{
  if(skipTap&&ev.detail>0){
    ev.preventDefault();ev.stopImmediatePropagation();skipTap=null;
  }
},true);
document.addEventListener('contextmenu',ev=>{
  const target=ev.target.closest('.eventBox,.block,.extras button,.monthKey .miniLine');
  if(!target)return;
  ev.preventDefault();
  if(ev.pointerType==='mouse'||!window.matchMedia('(pointer:coarse)').matches){
    const id=target.dataset.v||target.querySelector('.info')?.dataset.v;
    clearGesture();menuFor(get(id));
  }
});
document.addEventListener('pointerdown',ev=>{
  skipTap=null;
  if(!ev.isPrimary||ev.button!==0){clearGesture();return}
  const el=ev.target.closest('.eventBox,.block,.extras button,.monthKey .miniLine');
  if(!el && (page!=='calendar'||!ev.target.closest('#content')||ev.target.closest('.gridscroll:has(.wide)')))return;
  if(!el&&ev.pointerType==='mouse')return;
  const info=el?.querySelector('.info')||el;
  const g=gesture={target:el||ev.target,card:el?.matches('.eventBox')?el:null,x:ev.clientX,y:ev.clientY,id:info?.dataset.v,p:ev.pointerId};
  if(g.id)g.timer=setTimeout(()=>{
    if(gesture!==g)return;
    clearGesture();suppressTap();menuFor(get(g.id));
  },480);
});
document.addEventListener('pointermove',ev=>{
  const g=gesture;
  if(!g||g.p!==ev.pointerId)return;
  const dx=ev.clientX-g.x,dy=ev.clientY-g.y;
  if(Math.abs(dx)+Math.abs(dy)<9&&!g.moving)return;
  clearTimeout(g.timer);
  if(!g.moving&&Math.abs(dy)>Math.abs(dx)*.72){clearGesture();return}
  if(!g.card&&g.id){clearGesture();return}
  g.moving=true;
  if(!g.card)return;
  if(!g.card.hasPointerCapture(ev.pointerId))g.card.setPointerCapture(ev.pointerId);
  const wrap=g.card.closest('.sweep');
  wrap.classList.toggle('left',dx<0);wrap.classList.toggle('right',dx>=0);
  wrap.classList.toggle('armed',Math.abs(dx)>=72);
  g.card.style.transform='translateX('+Math.min(108,Math.max(-108,dx))+'px)';
});
document.addEventListener('pointercancel',clearGesture);
window.addEventListener('blur',clearGesture);
document.addEventListener('pointerup',ev=>{
  const g=gesture;
  if(!g||g.p!==ev.pointerId)return;
  const dx=ev.clientX-g.x,dy=ev.clientY-g.y;
  clearGesture();
  if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.4)return;
  suppressTap();
  if(g.card&&Math.abs(dx)>=72){
    const e=get(g.id);if(!e)return;
    if(dx>0)act('toggle',g.id).catch(fail);
    else try{save({...plan,items:plan.items.filter(i=>i.id!==g.id)},'已删除本次安排')}catch(err){fail(err)}
  }else if(!g.id&&Math.abs(dx)>65&&page==='calendar')shift(dx<0?1:-1);
});
function tick(){
  refresh();
  const newDay=now().slice(0,10);
  if(today!==newDay){if(date===today)date=newDay;today=newDay;render()}
  if(page==='calendar' && !$('panel').open&&!gesture){
    if(view==='day')document.querySelector('.hero').outerHTML=hero();
    if(date===today && !document.querySelector('.agenda:focus-within'))document.querySelector('.agenda').outerHTML=agenda(date);
  }
}
window.addEventListener('storage',refresh);
window.addEventListener('hashchange',hashImport);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();wxLoad()}});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>theme(pref('hiasTheme','auto')));
document.addEventListener('fullscreenchange',()=>{
  if($('panel').open&&$('body').querySelector('[data-a=fullscreen]'))settings();
});
load();render();hashImport();wxLoad();startSync();
setInterval(tick,30000);setInterval(wxLoad,20*60*1000);
window.addEventListener('online',wxLoad);
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>toast('离线缓存安装失败，请联网后刷新。'));
