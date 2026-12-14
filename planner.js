// 课表只使用公历日期字符串。UTC 用于日期运算，界面上的当前时刻按北京时间计算。
const Planner = (() => {
  const {pt, cs} = typeof module !== 'undefined' ? require('./courses.js') : HIAS;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.toISOString().slice(0,10);
  const now = () => new Date(Date.now()+8*3600000).toISOString();
  const days = (date, n) => iso(new Date(Date.parse(date)+86400000*n));
  const weekday = date => new Date(date).getUTCDay() || 7;
  const monday = date => days(date, 1-weekday(date));
  const first = date => date.slice(0,7)+'-01';
  function month(date,n) {
    const d = new Date(first(date));
    d.setUTCMonth(d.getUTCMonth()+n);
    const limit = new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
    return iso(d).slice(0,8)+pad(Math.min(+date.slice(-2),limit));
  }
  function termOn(plan,date) {
    for (const t of plan.terms) {
      const w = Math.floor((Date.parse(date)-Date.parse(t.start))/604800000)+1;
      if (w>=1 && w<=t.weeks) return {...t,week:w};
    }
  }
  function check(ok,msg) { if(!ok) throw new Error(msg); }
  const validDate = d => typeof d==='string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) && isFinite(Date.parse(d)) && days(d,0)===d;
  const time = t => typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  const idOk = id => typeof id==='string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id);
  const short = (s,max) => typeof s==='string' && s.length<=max;
  function validate(plan) {
    check(plan?.version===1 && Array.isArray(plan.terms) && Array.isArray(plan.items),'请选择从本应用导出的日程 JSON。');
    check(plan.terms.length>0 && plan.terms.every(t=>validDate(t?.start)), '备份缺少有效学期。');
    if(plan.sync!==undefined){
      const pending=plan.sync?.pending;
      check(idOk(plan.sync?.head) && Array.isArray(pending) && pending.every(c=>
        idOk(c?.id) && ['remove','restore','add','replace','date','time','location','title','priority','note','done'].includes(c.field)
        && (c.field==='remove'?c.remote===null:c.remote?.id===c.id)
      ),'备份中的同步记录不完整。');
    }
    if(plan.training!==undefined) {
      const f=plan.training;
      check(Array.isArray(f?.days) && f.days.length===7 && f.days.every(d=>Number.isInteger(d.day)&&d.day>0&&d.day<8&&short(d.name,120)&&short(d.text,10000)) && short(f.rules,10000),'训练计划格式有误。');
    }
    const terms=new Set(), ids=new Set();
    let end='';
    for (const t of [...plan.terms].sort((a,b)=>a.start.localeCompare(b.start))) {
      check(idOk(t.id) && !terms.has(t.id) && short(t.name,60) && t.name.trim(),'学期名称或编号有误。');
      check(validDate(t.start) && weekday(t.start)===1,'请选择第一教学周的周一。');
      check(Number.isInteger(t.weeks) && t.weeks>=1 && t.weeks<=52,'学期长度应为 1–52 周。');
      check(t.start>=end,'这个学期与已有学期重叠，请检查起始日期和周数。');
      end=days(t.start,t.weeks*7);
      terms.add(t.id);
    }
    for (const item of plan.items) {
      const {id,title,kind,date,start,end,location,note,priority,done,series,term,catalog}=item;
      check(idOk(id) && !ids.has(id),'日程编号缺失或重复。');
      ids.add(id);
      check(['course','task','event'].includes(kind) && short(title,120) && title.trim(),'请输入标题，最多 120 字。');
      check(validDate(date),'请填写有效的日期。');
      check((kind!=='course' && start==='' && end==='') || (time(start)&&time(end)&&end>start),'结束时间须晚于开始时间，且在同一天。');
      check(short(location,200) && short(note,10000),'地点最多 200 字，备注最多 10000 字。');
      check([0,1,2].includes(priority) && typeof done==='boolean','优先级或完成状态有误。');
      check((series===undefined || idOk(series)) && (term===undefined || terms.has(term)) &&
        (catalog===undefined || (idOk(catalog) && cs.some(c=>c.id===catalog))),'课程或学期编号无效。');
    }
    return plan;
  }
  function weeksOf(input,max) {
    const weeks=new Set();
    for(const part of String(input).replace(/[，、]/g,',').replace(/[–—~至]/g,'-').split(',')){
      const match=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      check(match,'周次可写成 1-8,10,12-16。');
      const a=+match[1], b=+(match[2]||match[1]);
      check(a>=1 && a<=b && b<=max,'周次须在 1–'+max+' 周之间，起始周不能大于结束周。');
      for(let i=a;i<=b;i++) weeks.add(i);
    }
    return [...weeks].sort((a,b)=>a-b);
  }
  const uid = () => globalThis.crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
  const item = data => ({id:uid(), kind:'event', start:'', end:'', location:'', note:'', priority:0, done:false, ...data});
  function addCourse(plan, data) {
    const {term,weekday:wd,weeks,periodFrom,periodTo, ...fields}=data;
    const t=plan.terms.find(v=>v.id===term);
    check(t && Number.isInteger(wd) && wd>=1 && wd<=7,'请选择学期和星期。');
    check(pt[periodFrom] && pt[periodTo] && +periodTo>=+periodFrom,'结束节次不能早于开始节次。');
    const series=fields.series || uid();
    const added=weeksOf(weeks,t.weeks).map(w=>item({
      ...fields, kind:'course', term, series, date:days(t.start,7*(w-1)+wd-1),
      id:series+'-w'+w, start:pt[periodFrom][0], end:pt[periodTo][1]
    }));
    plan.items.push(...added);
    return added;
  }
  function seed() {
    const plan={version:1, terms:[{id:'fall26',name:'2026 秋季学期',start:'2026-08-31',weeks:20}],items:[]};
    for (const c of cs) addCourse(plan,{
      title:c.name, location:c.loc, catalog:c.id, series:c.id+'-'+c.day+'-'+c.start, term:'fall26',
      weekday:c.day || 7, weeks:c.weeks, periodFrom:c.start, periodTo:c.end
    });
    return validate(plan);
  }
  function compare(a,b) {
    return a.date.localeCompare(b.date) || a.start.localeCompare(b.start) || b.priority-a.priority || a.title.localeCompare(b.title,'zh');
  }
  function personalItems(items,filter,today) {
    const list=items.filter(e=>e.kind==='task'||e.kind==='event');
    if(filter==='done')return list.filter(e=>e.done);
    if(filter==='open')return list.filter(e=>!e.done&&(e.kind==='task'||e.priority>0&&e.date>=today))
      .sort((a,b)=>b.priority-a.priority||compare(a,b));
    return list;
  }
  const palette={nlp:'sage',arch:'violet',db:'blue',tennis:'ochre',hpc:'rose',marx:'berry',dialectic:'aqua',startup:'olive'};
  const normalized=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
  const catalogByName=new Map(cs.map(c=>[normalized(c.name),c.id]));
  catalogByName.set('nlp','nlp');
  const swatches=Object.values(palette);
  function courseColor(e){
    // 同名课程跨时段、跨学期保持同色，新增或删除其他课程不影响现有颜色。
    const name=normalized(e.title);
    const key=catalogByName.get(name)||e.catalog;
    if(key&&palette[key])return palette[key];
    let hash=0;
    for(const ch of name)hash=(Math.imul(hash,31)+ch.codePointAt(0))>>>0;
    return swatches[hash%swatches.length];
  }
  function periods(e){
    const from=Object.keys(pt).find(n=>pt[n][0]===e.start);
    const to=Object.keys(pt).find(n=>pt[n][1]===e.end);
    return from && to ? [+from,+to] : null;
  }
  return {pad,now,days,weekday,monday,month,first,termOn,validate,validDate,uid,item,addCourse,seed,compare,personalItems,courseColor,periods};
})();
if(typeof module!=='undefined') module.exports=Planner;
