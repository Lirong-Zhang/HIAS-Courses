const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('./planner');
const {preview}=require('./changes');
const {cs,pt}=require('./courses');
test('个人清单的三个筛选均排除课程，保留普通日程和过期待办',()=>{
  const today='2026-11-02',entry=(kind,fields={})=>P.item({kind,date:today,title:kind,...fields});
  const task=entry('task',{date:'2026-10-30'}),event=entry('event'),urgent=entry('event',{priority:2});
  const done=entry('task',{done:true}),past=entry('event',{done:true});
  const items=Object.freeze([task,P.seed().items[0],event,entry('course',{priority:2}),urgent,
    done,entry('course',{done:true}),past]);
  assert.deepEqual(P.personalItems(items,'all',today),[task,event,urgent,done,past]);
  assert.deepEqual(P.personalItems(items,'open',today),[urgent,task]);
  assert.deepEqual(P.personalItems(items,'done',today),[done,past]);
});
test('周表按课程着色，换教室、改优先级和增加时段不换色',()=>{
  const items=P.seed().items,colors=new Map();
  for(const e of items){
    const tone=P.courseColor(e);
    if(colors.has(e.title))assert.equal(tone,colors.get(e.title));
    colors.set(e.title,tone);
    assert.equal(P.courseColor({title:e.title,priority:2,done:true}),tone);
  }
  assert.equal(new Set(colors.values()).size,colors.size);
  assert.equal(P.courseColor({title:'NLP'}),colors.get('自然语言处理'));
  assert.equal(P.courseColor({title:' 新课 A ',series:'one'}),P.courseColor({title:'新课Ａ',series:'two'}));
});
test('每次课都符合原表，周日为第七天，跨年周连续',()=>{
  const plan=P.seed();
  assert.equal(plan.items.length,cs.reduce((n,c)=>n+c.weeks.length,0));
  assert.equal(P.monday('2027-01-03'),'2026-12-28');
  assert.equal(P.termOn(plan,'2027-01-17').week,20);
  assert.equal(P.termOn(plan,'2027-01-18'),undefined);
  assert.equal(P.month('2028-01-31',1),'2028-02-29');
  for(const e of plan.items){
    const w=P.termOn(plan,e.date).week;
    assert(cs.some(c=>c.id===e.catalog&&c.weeks.includes(w)&&c.day===P.weekday(e.date)%7&&
      e.start===pt[c.start][0]&&e.end===pt[c.end][1]&&e.location===c.loc));
    assert(!e.note);
  }
});
test('单次备注保留手写内容，重复导入不追加，不修改原始存档',()=>{
  const plan=P.seed(),e=plan.items[0];
  e.note='原有文字';e.priority=2;
  const patch=[{op:'note',id:e.id,text:'带书',priority:1}];
  const next=preview(plan,patch).plan;
  assert.equal(next.items[0].note,'原有文字\n带书');
  assert.equal(e.note,'原有文字');
  assert.equal(next.items[0].priority,2);
  assert.deepEqual(preview(next,patch).plan,next);
  assert.deepEqual(next.items.slice(1),plan.items.slice(1));
  assert.throws(()=>preview(plan,[...patch,{op:'note',id:'unknown',text:'x'}]));
});
test('手动与链接共用排课规则，支持新学期、周日和间隔周',()=>{
  const plan=P.seed();
  const changes=[
    {op:'term',fields:{id:'t2',name:'第二学期',start:'2027-03-01',weeks:18}},
    {op:'course',fields:{title:'新课程',series:'lectures',term:'t2',weekday:7,weeks:'1–3, 3，6',periodFrom:4,periodTo:6}},
    {op:'task',fields:{title:'读书',date:'2027-03-03',id:'reading'}}
  ];
  const {plan:next,touched}=preview(plan,changes);
  assert.deepEqual(touched.map(i=>i.date),['2027-03-07','2027-03-14','2027-03-21','2027-04-11','2027-03-03']);
  assert.deepEqual(preview(next,changes).plan,next);
  assert.deepEqual(P.periods(touched[0]),[4,6]);
  assert.throws(()=>P.weeksOf('1,19',18));
  assert.throws(()=>P.weeksOf('5-2',18));
  assert.throws(()=>preview(plan,[{op:'term',fields:{...changes[0].fields,start:'2027-01-04'}}]));
});
test('拒绝坏日期、冲突编号、反向时间及无效导入',()=>{
  const plan=P.seed();
  for(const fields of [{date:'2027-02-29'},{start:'22:00',end:'12:00'},{priority:99},{done:'true'}]){
    assert.throws(()=>preview(plan,[{op:'edit',id:plan.items[0].id,fields}]));
  }
  assert.throws(()=>P.validate({...plan,items:[...plan.items,plan.items[0]]}));
  assert.throws(()=>P.validate({}));
});
