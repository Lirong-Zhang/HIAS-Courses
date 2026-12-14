// 只识别开头明确的日期、时刻；编辑已有标题时保留原文。
const Quick=(()=>{
  const P=typeof module==='undefined'?Planner:require('./planner.js');
  const number=s=>/^\d+$/.test(s)?+s:s==='两'?2:s.startsWith('十')?10+('一二三四五六七八九'.indexOf(s.slice(1)||'零')+1):'零一二三四五六七八九'.indexOf(s);
  function parse(value,base,today){
    const original=value.trim();
    let text=original,date=base,start='',end='',dated=false;
    const d=text.match(/^(今天|明天|后天|(?:本|下)?(?:周|星期)[一二三四五六日天]|(?:\d{4}年)?\d{1,2}月\d{1,2}[日号])\s*/);
    if(d){
      const part=d[1],rel=['今天','明天','后天'].indexOf(part);
      if(rel>=0)date=P.days(today,rel);
      else if(part.includes('月')){
        const [year,m,day]=part.match(/\d+/g).length===3?part.match(/\d+/g):['',...part.match(/\d+/g)];
        date=(year||today.slice(0,4))+'-'+P.pad(+m)+'-'+P.pad(+day);
        if(!year&&date<today)date=(+date.slice(0,4)+1)+date.slice(4);
        if(!P.validDate(date))return {title:original,date:base,start:'',end:'',dated:false,error:'日期无效，请检查月和日。'};
      }else{
        const i='一二三四五六日'.indexOf(part.at(-1).replace('天','日'));
        date=P.days(P.monday(today),i+(part.startsWith('下')?7:0));
        if(date<today&&!part.startsWith('本'))date=P.days(date,7);
      }
      dated=true;text=text.slice(d[0].length);
    }
    function readTime(s,prev=''){
      const m=s.match(/^(凌晨|早上|上午|中午|下午|晚上)?\s*(\d{1,2}|十[一二]?|[一二两三四五六七八九])(?:[:：](\d{1,2})(?!\d)|点(半|一刻|三刻|\d{1,2}分?)?钟?)\s*/);
      if(!m || (!m[1]&&!prev&&!dated&&/^一点(?:点|小|事|儿|都|也|不)/.test(s)))return null;
      const period=m[1]||prev;
      let hour=number(m[2]);
      const minute=m[3]!==undefined?+m[3]:({'半':30,'一刻':15,'三刻':45}[m[4]]||parseInt(m[4])||0);
      if(['下午','晚上'].includes(period)&&hour<12 || period==='中午'&&hour<6)hour+=12;
      if((period==='凌晨'||period==='上午')&&hour===12)hour=0;
      if(hour>23||hour<0||minute>59)return {invalid:true};
      return {hour,minute,period,rest:s.slice(m[0].length),value:P.pad(hour)+':'+P.pad(minute)};
    }
    const t=readTime(text);
    if(t){
      const sep=t.rest?.match(/^\s*[-~—–到至]\s*(?=(?:凌晨|早上|上午|中午|下午|晚上)?[\d一二三四五六七八九十两]{1,2}[:：点])/);
      const t2=sep&&readTime(t.rest.slice(sep[0].length),t.period);
      if(t.invalid||sep&&(!t2||t2.invalid||t2.value<=t.value)||!t2&&t.value==='23:59')
        return {title:original,date:base,start:'',end:'',dated:false,error:'请检查时间，结束时间须晚于开始时间并在当天。'};
      start=t.value;
      end=t2?.value||(t.hour===23?'23:59':P.pad(t.hour+1)+':'+P.pad(t.minute));
      text=t2?.rest??t.rest;
    }
    if(dated||start)text=text.replace(/^[，,\s]+/,'');
    return {title:text,date,start,end,dated};
  }
  return {parse};
})();
if(typeof module!=='undefined')module.exports=Quick;
