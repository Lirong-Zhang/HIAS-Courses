/* ============ 天气：Open-Meteo（免费、免密钥、支持跨域） ============ */
const WX_LAT=30.19,WX_LON=120.09;      // 杭高院（杭州西湖区之江板块）附近
const WX_TTL=20*60*1000,WX_KEY="hiasWx.v1";

const WX_TEXT={
  0:"晴",1:"晴间多云",2:"多云",3:"阴",45:"有雾",48:"雾凇",
  51:"小毛毛雨",53:"毛毛雨",55:"大毛毛雨",56:"冻毛毛雨",57:"冻毛毛雨",
  61:"小雨",63:"中雨",65:"大雨",66:"冻雨",67:"冻雨",
  71:"小雪",73:"中雪",75:"大雪",77:"雪粒",
  80:"阵雨",81:"强阵雨",82:"暴雨",85:"阵雪",86:"强阵雪",
  95:"雷阵雨",96:"雷阵雨伴冰雹",99:"强雷雨伴冰雹"
};

function wxKind(code){
  if(code===0)return "sun";
  if(code<=2)return "suncloud";
  if(code===3||code===45||code===48)return "cloud";
  if(code>=95)return "thunder";
  if((code>=71&&code<=77)||code===85||code===86)return "snow";
  if(code>=51)return "rain";
  return "cloud";
}

function wxIconSvg(kind){
  const cloud='<g fill="var(--cloud)"><circle cx="8.6" cy="13.4" r="3.5"/><circle cx="13" cy="11.4" r="4.3"/><circle cx="16.6" cy="14.4" r="3.1"/><rect x="6.1" y="14" width="12.4" height="3.5" rx="1.75"/></g>';
  const sun='<circle cx="12" cy="12" r="4.4" fill="var(--sky)"/><g stroke="var(--sky)" stroke-width="1.9" stroke-linecap="round" fill="none"><path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/></g>';
  const sunSmall='<g transform="translate(4.4,2.6) scale(.56)"><circle cx="12" cy="12" r="4.2" fill="var(--sky)"/><g stroke="var(--sky)" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.4 5.4l1.8 1.8M16.8 16.8l1.8 1.8M18.6 5.4l-1.8 1.8M7.2 16.8l-1.8 1.8"/></g></g>';
  const rain='<g stroke="var(--rain)" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M9.2 19.2l-1.1 2.6M13.4 19.2l-1.1 2.6M17.6 19.2l-1.1 2.6"/></g>';
  const snow='<g fill="var(--snow)"><circle cx="9.4" cy="20.4" r="1.2"/><circle cx="13.4" cy="21.5" r="1.2"/><circle cx="17.4" cy="20.4" r="1.2"/></g>';
  const bolt='<path d="M13.4 18.2l-2.4 3.2h2.5l-.9 2.4 3.2-3.6h-2.4l1.2-2z" fill="var(--sky)"/>';
  let body=cloud;
  if(kind==="sun")body=sun;
  else if(kind==="suncloud")body=sunSmall+cloud;
  else if(kind==="rain")body=cloud+rain;
  else if(kind==="snow")body=cloud+snow;
  else if(kind==="thunder")body=cloud+bolt;
  return '<svg viewBox="0 0 24 24" aria-hidden="true">'+body+'</svg>';
}

function wxClothTip(app){
  if(app>=30)return "短袖，注意防晒补水";
  if(app>=26)return "短袖即可，空调房备件薄外套";
  if(app>=22)return "薄长袖，或短袖加件薄外套";
  if(app>=18)return "长袖加薄外套";
  if(app>=14)return "外套或薄毛衣";
  if(app>=9) return "厚外套、毛衣";
  if(app>=4) return "棉服或呢大衣";
  return "羽绒服，注意保暖";
}

function wxPeriod(hour){
  if(hour>=5&&hour<11)return "上午";
  if(hour>=11&&hour<13)return "中午";
  if(hour>=13&&hour<17)return "下午";
  if(hour>=17&&hour<19)return "傍晚";
  if(hour>=19&&hour<24)return "晚上";
  return "凌晨";
}

function renderWeather(d){
  const cur=d.current,h=d.hourly,dy=d.daily;
  if(!cur||!h)throw new Error("bad payload");
  const code=cur.weather_code;
  document.getElementById("wxIcon").innerHTML=wxIconSvg(wxKind(code));
  document.getElementById("wxTemp").textContent=Math.round(cur.temperature_2m)+"°";
  document.getElementById("wxDesc").innerHTML=
    esc(WX_TEXT[code]||"未知")+"<br>体感 "+Math.round(cur.apparent_temperature)+"°";

  const nowKey=String(cur.time).slice(0,13);
  let i=h.time.findIndex(t=>String(t).slice(0,13)===nowKey);
  if(i<0)i=0;

  let strip="";
  for(let k=1;k<=6;k++){
    const j=i+k;
    if(j>=h.time.length||h.temperature_2m[j]==null)break;
    const p=Number(h.precipitation_probability?.[j])||0;
    strip+='<div class="wx-h"><span class="h">'+esc(String(h.time[j]).slice(11,13))+'时</span>'
      +wxIconSvg(wxKind(h.weather_code[j]))
      +'<span class="t">'+Math.round(h.temperature_2m[j])+'°</span>'
      +'<span class="p'+(p>=30?" wet":"")+'">'+(p>0?p+"%":"")+'</span></div>';
  }
  document.getElementById("wxStrip").innerHTML=strip;

  // 未来 12 小时里降雨概率的峰值，用来回答「什么时候会下」，而不是丢一句干巴巴的结论
  let peakPop=0,peakAt=i;
  for(let k=0;k<=12;k++){
    const j=i+k;
    if(j<h.time.length&&h.precipitation_probability&&h.precipitation_probability[j]!=null){
      const p=h.precipitation_probability[j];
      if(p>peakPop){peakPop=p;peakAt=j}
    }
  }

  // ---- 今天 / 明天 温度走势：两行共用同一刻度，条形长短可直接比较 ----
  const dmax=k=>(dy&&dy.temperature_2m_max&&dy.temperature_2m_max[k]!=null)?Math.round(dy.temperature_2m_max[k]):null;
  const dmin=k=>(dy&&dy.temperature_2m_min&&dy.temperature_2m_min[k]!=null)?Math.round(dy.temperature_2m_min[k]):null;
  const dcode=k=>(dy&&dy.weather_code&&dy.weather_code[k]!=null)?dy.weather_code[k]:code;
  const tHi=dmax(0),tLo=dmin(0),mHi=dmax(1),mLo=dmin(1);
  const bars=[tLo,tHi,mLo,mHi].filter(v=>v!=null);
  const scaleLo=bars.length?Math.min.apply(null,bars):0;
  const scaleHi=bars.length?Math.max.apply(null,bars):1;
  const span=Math.max(1,scaleHi-scaleLo);
  const pct=v=>(v-scaleLo)/span*100;

  let dayRows="";
  if(tLo!=null&&tHi!=null){
    dayRows+='<div class="wx-day"><span class="dl">今天</span>'+wxIconSvg(wxKind(code))
      +'<span class="db"><i style="left:'+pct(tLo).toFixed(1)+'%;width:'+Math.max(6,pct(tHi)-pct(tLo)).toFixed(1)+'%"></i></span>'
      +'<span class="dv">'+tLo+'° ~ '+tHi+'°</span></div>';
  }
  if(mLo!=null&&mHi!=null){
    let d="";
    if(tHi!=null){
      const diff=mHi-tHi;
      d=diff===0?'<em>与今天持平</em>'
        :(diff>0?'<em class="up">↑'+diff+'°</em>':'<em class="down">↓'+Math.abs(diff)+'°</em>');
    }
    dayRows+='<div class="wx-day"><span class="dl">明天</span>'+wxIconSvg(wxKind(dcode(1)))
      +'<span class="db"><i class="tmr" style="left:'+pct(mLo).toFixed(1)+'%;width:'+Math.max(6,pct(mHi)-pct(mLo)).toFixed(1)+'%"></i></span>'
      +'<span class="dv">'+mLo+'° ~ '+mHi+'°'+d+'</span></div>';
  }
  document.getElementById("wxDays").innerHTML=dayRows;

  // ---- 出行建议：一句随天气变化的白话，不再用「记得带伞 / 不用带伞」这种固定标签 ----
  const raining=(code>=51&&code<=67)||(code>=80&&code<=82)||(code>=95);
  const app=Math.round(cur.apparent_temperature);
  const drop=(tHi!=null&&mHi!=null)?tHi-mHi:0;
  let ad;
  if(raining) ad={t:"外面正在下雨，出门记得带把伞。",k:"wet"};
  else if(peakPop>=60) ad={t:(peakAt<=i?"接下来":wxPeriod(+String(h.time[peakAt]).slice(11,13))+"起")+"雨的概率升到 "+peakPop+"%，伞带上更稳。",k:"wet"};
  else if(drop>=5) ad={t:"明天比今天低 "+drop+"°，外套提前备好。",k:"cool"};
  else if(peakPop>=30) ad={t:"今天有阵雨的可能（"+peakPop+"%），带把折叠伞更安心。",k:"wet"};
  else if(app>=30) ad={t:"今天偏热，多喝水、注意防晒。",k:"warm"};
  else if(app<=5) ad={t:"挺冷的，注意保暖别着凉。",k:"cool"};
  else ad={t:"天气平顺，出门没什么要特别留意的。",k:""};

  const aIcon=wxIconSvg(ad.k==="wet"?"rain":(ad.k==="warm"?"sun":(ad.k==="cool"?"cloud":"suncloud")));
  document.getElementById("wxTips").innerHTML=
    '<span class="wx-tip"><b>穿衣</b>'+esc(wxClothTip(cur.apparent_temperature))+'</span>'
   +'<span class="wx-advice'+(ad.k?" "+ad.k:"")+'">'+aIcon+esc(ad.t)+'</span>';
}

function wxFail(){
  document.getElementById("wxIcon").innerHTML=wxIconSvg("cloud");
  document.getElementById("wxTemp").textContent="杭州";
  document.getElementById("wxDesc").textContent="天气未取到";
  document.getElementById("wxStrip").innerHTML="";
  document.getElementById("wxDays").innerHTML="";
  document.getElementById("wxTips").innerHTML='<span class="wx-tip">天气暂时取不到，联网后会自动重试</span>';
}

function wxLoad(){
  let cached=null;
  try{const raw=localStorage.getItem(WX_KEY);if(raw)cached=JSON.parse(raw)}catch(e){}
  if(cached&&cached.d&&(Date.now()-cached.t)<WX_TTL){try{renderWeather(cached.d);return}catch(e){}}
  const url="https://api.open-meteo.com/v1/forecast"
    +"?latitude="+WX_LAT+"&longitude="+WX_LON
    +"&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code"
    +"&hourly=temperature_2m,weather_code,precipitation_probability"
    +"&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max"
    +"&timezone=Asia%2FShanghai&forecast_days=2";
  fetch(url,{cache:"no-store"})
    .then(r=>r.ok?r.json():null)
    .then(d=>{
      if(!d||!d.current){wxFail();return}
      renderWeather(d);
      try{localStorage.setItem(WX_KEY,JSON.stringify({t:Date.now(),d:d}))}catch(e){}
    })
    .catch(()=>{wxFail()});
}
