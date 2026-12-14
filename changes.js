// 专属链接只携带用户要求的增量。先在副本上校验和预览，确认后持久化。
const Changes = (() => {
  const P=typeof module==='undefined'?Planner:require('./planner.js');
  function preview(source,data){
    const plan=structuredClone(source), touched=[],added=[];
    const fail=s=>{throw Error(s)};
    if(!Array.isArray(data) || !data.length || data.length>500) fail('日程链接无效或过长。');
    for(const change of data){
      const {op,fields={}}=change;
      if (op==='note' || op==='edit') {
        const e=plan.items.find(i=>i.id===change.id);
        if(!e)fail('找不到对应日程，可能已被删除。');
        if(op==='note'){
          if(typeof change.text!=='string'||!change.text.trim())fail('缺少备注内容。');
          if(!e.note.split('\n').includes(change.text) && !e.note.includes(change.text))
            e.note=[e.note,change.text].filter(Boolean).join('\n');
          if(change.priority!==undefined)e.priority=Math.max(e.priority,change.priority);
        }else{
          for(const k of ['title','date','start','end','note','location','priority','done'])
            if(Object.hasOwn(fields,k))e[k]=fields[k];
        }
        touched.push(e);
      }else if(op==='event'||op==='task'){
        if(!fields.id)fail('缺少日程编号。');
        const e=P.item({...fields,kind:op});
        added.push(e);
      }else if(op==='course'){
        if(!fields.series)fail('缺少课程编号。');
        added.push(...P.addCourse({terms:plan.terms,items:[]},fields));
      }else if(op==='term'){
        if(plan.terms.some(t=>t.id===fields.id&&t.start!==fields.start))fail('学期编号已占用。');
        if(!plan.terms.some(t=>t.id===fields.id))plan.terms.push(fields);
      }else if(op==='training'){
        plan.training=fields;
      }else fail('暂不支持这种修改。');
    }
    for(const item of added){
      const found=plan.items.find(e=>e.id===item.id);
      if(found && JSON.stringify(found)!==JSON.stringify(item))fail('相同编号的日程已被修改，请核对后再导入。');
      if(!found)plan.items.push(item);
      touched.push(item);
    }
    P.validate(plan);
    return {plan,touched};
  }
  return {preview};
})();
if(typeof module!=='undefined')module.exports=Changes;
