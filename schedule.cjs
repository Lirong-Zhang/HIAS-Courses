// node schedule.cjs list YYYY-MM-DD
// node schedule.cjs link .private/changes.json [来自手机的备份.json]
const fs=require('node:fs');
const {deflateSync}=require('node:zlib');
const P=require('./planner'),{preview}=require('./changes');
const [cmd,file,backup]=process.argv.slice(2);
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'));
const plan=backup?P.validate(read(backup)):P.seed();
if(cmd==='list') {
  console.table(plan.items.filter(e=>e.date===file || e.title.includes(file)).sort(P.compare).map(({id,date,title,start,end,location,note})=>({id,date,title,start,end,location,note})));
} else if(cmd==='link') {
  const changes=read(file);
  preview(plan,changes);
  const bytes=Buffer.from(JSON.stringify(changes));
  const hash=bytes.length>550?'z='+deflateSync(bytes).toString('base64url'):'p='+bytes.toString('base64url');
  console.log('https://lirong-zhang.github.io/HIAS-Courses/#'+hash);
} else console.log('用法见 schedule.cjs 文件头。');
