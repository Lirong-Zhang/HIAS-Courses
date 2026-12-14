function listBlock(items,emptyText){
  if(!items||!items.length)return `<span style="color:var(--muted)">${emptyText}</span>`;
  return items.map(t=>`<div style="margin-bottom:5px">${esc(t)}</div>`).join("");
}

function outlineBlock(chs){
  if(!chs||!chs.length)return `<span style="color:var(--muted)">官网未提供大纲内容</span>`;
  return chs.map((ch,i)=>{
    const meta=[ch.hrs?ch.hrs+" 学时":"",ch.t||""].filter(Boolean).join(" · ");
    const secs=(ch.secs||[]).map(s=>{
      const sm=[s.hrs?s.hrs+" 学时":"",s.t||""].filter(Boolean).join(" · ");
      return `<div class="sec"><span>${esc(s.n)}</span>${sm?`<em>${esc(sm)}</em>`:""}</div>`;
    }).join("");
    return `<details${i===0?" open":""}><summary><span>${esc(ch.h)}</span>${meta?`<em>${esc(meta)}</em>`:""}</summary>${secs?`<div class="secs">${secs}</div>`:""}</details>`;
  }).join("");
}

function syllabus(id) {
  const det=HIAS.DETAILS[id];
  if(!det)return "";
  let html="";
  html+=`<div class="row"><div class="k">课程编码</div><div class="v">${esc(det.code||"—")}<br><em>${esc(det.en||"")}</em></div></div>`;
  html+=`<div class="row"><div class="k">课程信息</div><div class="v">${[det.hours?det.hours+" 课时":"",det.credits!=null?det.credits+" 学分":"",det.attr||""].filter(Boolean).join(" · ")}<br><em>预修课程：${esc(det.pre||"无")}</em></div></div>`;
  html+=`<div class="row"><div class="k">教学目的与要求</div><div class="v">${esc(det.goal||"官网未提供")}</div></div>`;
  html+=`<div class="row"><div class="k">大纲内容</div><div class="v">${outlineBlock(det.outline)}</div></div>`;
  html+=`<div class="row"><div class="k">教材信息</div><div class="v">${listBlock(det.textbook,"官网未提供教材信息")}</div></div>`;
  html+=`<div class="row"><div class="k">参考书</div><div class="v">${listBlock(det.refs,"官网未提供参考书")}</div></div>`;
  html+=`<div class="row"><div class="k">教师简介</div><div class="v">${esc(det.bio||"官网未提供").split("\n").join("<br>")}</div></div>`;
  html+=`<p class="sheet-foot">以上内容来自课程官网教学大纲，仅供参考，以任课教师实际通知为准。</p>`;
  return html;
}
