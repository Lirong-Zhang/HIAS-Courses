// 每批保存助手改动前后的值。手机只更新未被本地改动的字段。
const Merge=(()=>{
  const P=typeof module==='undefined'?Planner:require('./planner.js');
  const groups={title:['title'],date:['date'],time:['start','end'],location:['location'],note:['note'],priority:['priority'],done:['done']};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const get=(p,id)=>p.items.find(i=>i.id===id);
  const equal=(a,b,keys)=>keys.every(k=>a[k]===b[k]);
  const copy=(a,b,keys)=>{for(const k of keys)a[k]=b[k]};
  function delta(before,after) {
    const entries=[];
    const ids=new Set([...before.items,...after.items].map(e=>e.id));
    for(const id of ids){
      const from=get(before,id)||null,to=get(after,id)||null;
      if(!same(from,to))entries.push({id,from,to});
    }
    const terms=after.terms.filter(t=>!before.terms.some(v=>v.id===t.id));
    if(!entries.length&&!terms.length)return null;
    return {id:P.uid(),entries,terms};
  }
  function overlaps(plan,item){
    return item.start && !item.done && plan.items.find(e=>e.id!==item.id && !e.done && e.date===item.date &&
      e.start && e.start<item.end && item.start<e.end);
  }
  function mergeItem(plan,{from,to,id},pending){
    const local=get(plan,id);
    function ask(field,clash){
      pending.push({id,field,remote:to,clash:clash?.title||''});
    }
    if(!to){
      if(!local)return;
      if(!same(local,from))return ask('remove');
      plan.items=plan.items.filter(e=>e.id!==id);
      return;
    }
    if(!local){
      if(from)return ask('restore');
      const clash=overlaps(plan,to);
      if(clash)return ask('add',clash);
      plan.items.push(structuredClone(to));
      return;
    }
    if(!from){
      if(!same(local,to))ask('replace');
      return;
    }
    const timing=['date','start','end'];
    const candidate={...local};
    for(const [name,keys] of Object.entries(groups)){
      if(equal(from,to,keys)||equal(local,to,keys))continue;
      if(name==='note' && to.note && (!from.note||to.note.startsWith(from.note+'\n'))){
        const extra=to.note.slice(from.note.length).trim();
        if(extra && !local.note.includes(extra)){
          const joined=[local.note,extra].filter(Boolean).join('\n');
          if(joined.length>10000)ask('note');
          else candidate.note=joined;
        }
      }else if(equal(local,from,keys))copy(candidate,to,keys);
      else ask(name);
    }
    if(!equal(candidate,local,timing)){
      const clash=overlaps(plan,candidate);
      if(clash){
        for(const key of ['date','time']){
          if(!equal(local,candidate,groups[key]))ask(key,clash);
        }
        copy(candidate,local,timing);
      }
    }
    Object.assign(local,candidate);
  }
  function apply(source,log){
    const head=source.sync?.head;
    const offset=head?log.findIndex(t=>t.id===head)+1:0;
    if(head&&!offset)throw Error('更新版本与手机记录不一致，已保留本机数据。');
    if(source.sync?.pending.length || offset===log.length)return source;
    const plan=structuredClone(source);
    for(const batch of log.slice(offset)){
      const pending=[];
      for(const term of batch.terms){
        const old=plan.terms.find(t=>t.id===term.id);
        if(old&&!same(old,term))throw Error('已有同编号学期，请先核对学期设置。');
        if(!old)plan.terms.push(structuredClone(term));
      }
      for(const item of batch.entries)mergeItem(plan,item,pending);
      plan.sync={head:batch.id,pending};
      P.validate(plan);
      if(pending.length)break;
    }
    return plan;
  }
  function resolve(source,useRemote){
    const plan=structuredClone(source);
    const {id,remote,field}=plan.sync.pending.shift();
    if(useRemote){
      const local=get(plan,id);
      if(field==='remove')plan.items=plan.items.filter(e=>e.id!==id);
      else if(!local || ['restore','replace','add'].includes(field)){
        if(local)plan.items=plan.items.filter(e=>e.id!==id);
        plan.items.push(remote);
      }else copy(local,remote,groups[field]);
    }
    return P.validate(plan);
  }
  return {delta,apply,resolve,groups};
})();
if(typeof module!=='undefined')module.exports=Merge;
