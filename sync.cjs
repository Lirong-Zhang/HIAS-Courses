// Mac 上的单向更新工具。只有 updates.json 可提交，密钥、明文和配对文件留在 .private。
const fs=require('node:fs'),crypto=require('node:crypto');
const P=require('./planner'),Changes=require('./changes'),Merge=require('./merge'),Channel=require('./channel');
const keyFile='.private/device.key',out='updates.json';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function encrypt(text,batches){
  const iv=crypto.randomBytes(12);
  const aes=crypto.createCipheriv('aes-256-gcm',Buffer.from(text,'base64url'),iv);
  aes.setAAD(Channel.aad);
  const data=Buffer.concat([aes.update(JSON.stringify({batches})),aes.final(),aes.getAuthTag()]);
  return {v:1,iv:iv.toString('base64url'),data:data.toString('base64url')};
}
function replay(log){
  const base=P.seed();
  for(const tx of log){
    base.terms.push(...tx.terms);
    for(const {id,to} of tx.entries){
      base.items=base.items.filter(e=>e.id!==id);
      if(to)base.items.push(to);
    }
  }
  return P.validate(base);
}
function create(base,changes){
  if(!Array.isArray(changes)||!changes.length)throw Error('需要非空改动数组');
  let next=structuredClone(base);
  for(const change of changes){
    if(change.op==='remove'){
      if(!next.items.some(e=>e.id===change.id))throw Error('未找到要删除的记录。');
      next.items=next.items.filter(e=>e.id!==change.id);
    }else{
      if(change.op==='training')throw Error('训练计划请通过私人链接导入。');
      next=Changes.preview(next,[change]).plan;
    }
  }
  return Merge.delta(base,P.validate(next));
}
async function main(){
  const [cmd,file]=process.argv.slice(2);
  if(cmd==='init'){
    if(fs.existsSync(out))throw Error('已有更新文件，不可重置密钥。');
    fs.mkdirSync('.private',{recursive:true,mode:0o700});
    const key=crypto.randomBytes(32).toString('base64url');
    fs.writeFileSync(keyFile,key,{flag:'wx',mode:0o600});
    fs.writeFileSync('.private/同步配对.txt','https://lirong-zhang.github.io/HIAS-Courses/pair.html#key='+key,{mode:0o600});
    fs.writeFileSync(out,JSON.stringify(encrypt(key,[]))+'\n',{flag:'wx'});
    return;
  }
  const key=fs.readFileSync(keyFile,'utf8').trim();
  const unlock=await Channel.keyFor(key);
  const log=await Channel.open(unlock,read(out));
  const base=replay(log);
  if(cmd==='list'){
    console.table(base.items.filter(e=>e.date===file||e.title.includes(file)).sort(P.compare));
  }else if(cmd==='push'){
    const tx=create(base,read(file));
    if(!tx)return console.log('相同更新已存在。');
    const updated=[...log,tx],envelope=encrypt(key,updated);
    replay(await Channel.open(unlock,envelope));
    fs.writeFileSync('.private/next-feed',JSON.stringify(envelope)+'\n',{mode:0o600});
    fs.renameSync('.private/next-feed',out);
    console.log('已加密，第 %d 批，共 %d 项，待发布。',updated.length,tx.entries.length);
  }else if(cmd==='check'){
    console.log('校验通过，%d 批，%d 条记录。',log.length,base.items.length);
  }else throw Error('使用 init、list 日期或标题、push 变更文件或 check。');
}
if(require.main===module)main().catch(err=>{console.error(err.message);process.exitCode=1});
module.exports={encrypt,replay,create};
