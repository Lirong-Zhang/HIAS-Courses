// 公开站点只提供密文。配对后手机保存不可导出的解密密钥。
const Channel=(()=>{
  const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  const aad=new TextEncoder().encode('HIAS-Schedule/feed/v1');
  async function keyFor(text){
    if(!/^[A-Za-z0-9_-]{43}$/.test(text))throw Error('配对信息不完整。');
    return crypto.subtle.importKey('raw',decode(text),'AES-GCM',false,['decrypt']);
  }
  async function open(key,envelope){
    try{
      if(envelope.v!==1)throw Error();
      const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData:aad},key,decode(envelope.data));
      const {batches}=JSON.parse(new TextDecoder().decode(bytes));
      if(!Array.isArray(batches))throw Error();
      return batches;
    }catch{throw Error('无法验证更新，请检查配对码或稍后再试。')}
  }
  async function pull(key){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    let envelope;
    try{
      const response=await fetch('./updates.json?time='+Date.now(),{cache:'no-store',credentials:'omit',signal:controller.signal});
      if(!response.ok)throw Error();
      envelope=await response.json();
    }catch{throw Error('暂时连不上更新服务，已保留本机日程。')}
    finally{clearTimeout(timer)}
    return open(key,envelope);
  }
  function deviceKey(value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('hias.schedule.keys',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('keys');
      req.onerror=()=>reject(Error('浏览器未允许保存配对。'));
      req.onsuccess=()=>{
        const db=req.result;
        const txn=db.transaction('keys',value===undefined?'readonly':'readwrite');
        const store=txn.objectStore('keys');
        const action=value===undefined?store.get('phone'):value===null?store.delete('phone'):store.put(value,'phone');
        txn.oncomplete=()=>{db.close();resolve(action.result)};
        txn.onabort=()=>{db.close();reject(Error('保存配对失败。'))};
      };
    });
  }
  return {aad,keyFor,open,pull,deviceKey};
})();
if(typeof module!=='undefined')module.exports=Channel;
