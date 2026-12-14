// 更新来自 Mac。前台自动检查，写入前同时确认版本和表单状态。
const syncBackup='hias.preSync', paired=()=>pref('hias.paired','')==='yes';
let busy=false,syncMessage='等待同步';
function showSyncState(){
  const n=plan?.sync?.pending?.length||0;
  $('conflicts').innerHTML=n?button('conflict',`有 ${n} 处改动需要你选择${icon('right')}`,'soft full'):'';
  if($('syncStatus'))$('syncStatus').textContent=paired()?syncMessage:'未配对';
  if($('syncIcon')){
    $('syncIcon').classList.toggle('spinning',busy);
    $('syncIcon').title=paired()?syncMessage:'配对与同步';
  }
}
function syncMenu(){
  const connected=paired();
  panel('配对与同步',`<div class="syncCard"><h2>${icon('sync')}${connected?'已配对':'连接这台手机'}</h2>
    <p class="hint" id="syncStatus">${connected?esc(syncMessage):'用安装课表的浏览器扫描配对码，或在下方粘贴 Mac 生成的配对链接。'}</p>
    ${connected?button('pull','立即同步','primary full'):`<label>配对链接<input type="password" id="pairUrl" placeholder="粘贴完整配对链接" autocomplete="off"></label>${button('pairNow','确认配对','primary full')}`}</div>
    <p class="hint">打开课表、切回前台或恢复联网时检查。手机上的修改只留在本机。新内容可自动合并，冲突时由你选择。</p>
    ${plan.sync?.pending.length?button('conflict','查看待处理的改动','lineBtn'):''}
    ${pref(syncBackup,null)?button('rollback','恢复上次同步前的备份','lineBtn'):''}
    ${connected?button('disconnect','断开这台设备','lineBtn'):''}`);
}
async function pairNow(){
  const match=$('pairUrl').value.trim().match(/#key=([A-Za-z0-9_-]{43})$/);
  if(!match)throw Error('请粘贴完整配对链接。');
  const key=await Channel.keyFor(match[1]);
  await Channel.pull(key);
  await Channel.deviceKey(key);
  localStorage.setItem('hias.paired','yes');
  closePanel();
  await checkUpdates(true);
}
async function checkUpdates(manual=false){
  if(!paired()||busy||document.hidden||location.protocol==='file:')return;
  if(!manual && ($('panel').open||!$('toast').hidden||gesture))return;
  if(manual && $('syncStatus'))closePanel();
  if(plan.sync?.pending.length){if(manual)conflictPanel();return}
  busy=true;showSyncState();
  try{
    const key=await Channel.deviceKey();
    if(!key)throw Error('找不到配对密钥，请断开后重新配对。');
    const log=await Channel.pull(key);
    if($('panel').open||gesture||!paired()||document.hidden||(!manual&&!$('toast').hidden))return;
    refresh();
    const next=Merge.apply(plan,log);
    syncMessage='上次检查 · '+md(today)+' '+clock();
    if(next!==plan){
      const changed=next.items.filter(e=>JSON.stringify(e)!==JSON.stringify(get(e.id)));
      localStorage.setItem(syncBackup,JSON.stringify({at:now().slice(0,16).replace('T',' '),plan}));
      const n=next.sync.pending.length;
      save(next,n?'已保留手机上的改动，请核对冲突':changed.length===1?'已同步 · '+changed[0].title:'已同步最新日程',null,false);
    }else if(manual)toast('已经是最新日程');
    remember('hias.lastSync',syncMessage);
  }catch(e){
    syncMessage=e.message||'未能同步，稍后重试。';
    if(manual)fail(e);
  }finally{busy=false;showSyncState()}
}
function conflictPanel(){
  const pending=plan.sync?.pending||[];
  if(!pending.length){closePanel();return}
  const {id,field,remote,clash}=pending[0],local=get(id);
  const titles={remove:'电脑上已删除',restore:'手机上已删除',add:'时段重叠',replace:'同一编号有不同内容',time:'时间',date:'日期',title:'名称',location:'地点',priority:'优先级',note:'备注',done:'完成状态'};
  const describe=e=>{
    if(!e)return '无此项';
    if(field==='priority')return priorities[e.priority];
    if(field==='done')return e.done?'已完成':'未完成';
    if(field==='time')return e.date+' '+timeText(e);
    if(['date','title','location','note'].includes(field))return e[field]||'空';
    return [e.title,e.date+' '+timeText(e),e.location,priorities[e.priority],e.note].filter(Boolean).join('\n');
  };
  panel('核对改动 · 剩余 '+pending.length+' 处',`<h2>${esc((remote||local)?.title)} · ${esc(titles[field])}</h2>
    ${clash?`<p class="hint">和「${esc(clash)}」的时间重叠，两项可以同时保留。</p>`:''}
    <div class="syncCard"><h3>手机上</h3><p class="memo">${esc(describe(local))}</p></div>
    <div class="syncCard"><h3>电脑上</h3><p class="memo">${esc(describe(remote))}</p></div>`,
    button('chooseLocal',field==='add'?'跳过这项':'保留手机','soft')+
    button('chooseRemote',field==='add'?'同时保留':field==='remove'?'确认删除':!local?'恢复这项':'采用电脑','primary'));
}
async function syncAction(a){
  switch(a){
    case 'sync':syncMenu();break;
    case 'pairNow':await pairNow();break;
    case 'pull':await checkUpdates(true);break;
    case 'conflict':conflictPanel();break;
    case 'chooseRemote':case 'chooseLocal':
      save(Merge.resolve(plan,a==='chooseRemote'),'已保存选择');
      if(plan.sync.pending.length)conflictPanel();
      else setTimeout(()=>checkUpdates(),6800);
      break;
    case 'rollback':{
      const snapshot=JSON.parse(pref(syncBackup,'null'));
      if(!snapshot)return;
      panel('恢复同步前的日程',`<p>将恢复至 ${esc(snapshot.at)}，这之后手动做的改动也会撤回。已接收的这批更新将跳过。</p>`,button('export','先导出','soft')+button('restoreSync','确认恢复','primary'));break;
    }
    case 'restoreSync':{
      const previous=JSON.parse(pref(syncBackup,'null')).plan;
      if(plan.sync?.head)previous.sync={head:plan.sync.head,pending:[]};
      save(previous,'已恢复同步前的备份');break;
    }
    case 'disconnect':panel('断开同步','<p>本机日程会保留。重新连接需再次扫描配对码。</p>',button('unpair','确认断开','danger'));break;
    case 'unpair':
      await Channel.deviceKey(null);remember('hias.paired','');closePanel();showSyncState();toast('已断开');break;
  }
}
function startSync(){
  syncMessage=pref('hias.lastSync','等待同步');showSyncState();
  checkUpdates();
  setInterval(()=>checkUpdates(),60000);
  window.addEventListener('online',()=>checkUpdates());
  window.addEventListener('pageshow',()=>checkUpdates());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkUpdates()});
  window.addEventListener('storage',ev=>{if(ev.key==='hias.paired'){showSyncState();checkUpdates()}});
}
