/* ===== 界面 ===== */
let data={v:3,roll:1,classes:[],active:0,dirty:[],lastBackup:''}, view='board', sel={tests:null,pbls:null}, pip=null, pill=false, pipSize=null, lastHit=null, lastText='';
const $=s=>document.querySelector(s), esc=xesc, cur=()=>data.classes[data.active];
const el=(html,doc=document)=>{const t=doc.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild;};

function save(){
  try{localStorage.setItem(KEY,JSON.stringify(data));return true;}
  catch(e){toast('没有保存成功：浏览器存储空间不足。请马上点「⋯ → 备份到文件」',null,9000);return false;}
}
function touchLedger(){const t=ymd();if(!data.dirty.includes(t))data.dirty.push(t);save();}
const needBackup=()=>data.dirty.length>=3;

function load(){
  try{const d=JSON.parse(localStorage.getItem(KEY)||'null');if(d&&Array.isArray(d.classes)){data=upgrade(d);return d.classes.length>0;}}catch(e){}
  try{const m=migrateOld(localStorage.getItem(KEY_OLD));if(m){data=upgrade(m);save();return true;}}catch(e){}
  return false;
}
// 同一工具开了两个标签页时，跟着最新的那份走，避免旧页面覆盖新成绩
window.addEventListener('storage',e=>{if(e.key===KEY&&!e.newValue)return location.reload();if(e.key===KEY&&e.newValue){data=upgrade(JSON.parse(e.newValue));if(data.classes.length)render();else openSetup();}});

/* ---- 弹层 ---- */
function modal(html,cls){const m=el('<div class="modal"><div class="panel '+(cls||'')+'" role="dialog" aria-modal="true">'+html+'</div></div>');document.body.appendChild(m);m.close=()=>m.remove();return m;}
function ask(msg,yes,label,danger){const m=modal('<p style="white-space:pre-line;font-size:15px"></p><div class="row"><button data-n>取消</button><button data-y class="primary"></button></div>');m.firstChild.style.maxWidth='440px';m.style.zIndex=30;m.querySelector('p').textContent=msg;const y=m.querySelector('[data-y]');y.textContent=label||'确定';if(danger)y.style.background=y.style.borderColor='var(--warn)';m.querySelector('[data-n]').onclick=m.close;y.onclick=()=>{m.close();yes();};y.focus();}
let toastT;
function toast(msg,btn,ms){document.querySelectorAll('.toast').forEach(x=>x.remove());const t=el('<div class="toast" role="status"><span></span></div>');t.firstChild.textContent=msg;if(btn){const b=el('<button></button>');b.textContent=btn[0];b.onclick=()=>{t.remove();btn[1]();};t.appendChild(b);}document.body.appendChild(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),ms||4500);}
function menu(anchor,items){closeMenu();const m=el('<div class="menu"></div>');items.forEach(i=>{if(i==='-')return m.appendChild(el('<hr>'));if(i.t)return m.appendChild(el('<div class="t">'+esc(i.t)+'</div>'));const b=el('<button></button>');b.textContent=i[0];if(i[2])b.className=i[2];b.onclick=()=>{closeMenu();i[1]();};m.appendChild(b);});document.body.appendChild(m);const r=anchor.getBoundingClientRect();m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(6,Math.min(r.bottom+4,innerHeight-m.offsetHeight-8))+'px';setTimeout(()=>document.addEventListener('pointerdown',outside),0);return m;}
const outside=e=>{if(!e.target.closest('.menu'))closeMenu();};
function closeMenu(){document.querySelectorAll('.menu').forEach(m=>m.remove());document.removeEventListener('pointerdown',outside);}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();closeWhy(document);}});

/* ---- 看板动作 ---- */
function snap(c,lesson){const o={st:{},gm:c.giftMode,gi:c.giftIcon,since:c.since,on:c.on||0,draft:c.draft,gs:[...c.gs],gv:c.gv,...(c.tmp?{tid:c.tmp.id,tgs:[...c.tmp.gs]}:{})};c.students.forEach(s=>o.st[s.id]=[s.star,s.bank,s.warn,s.att,s.why||[],s.wt||[]]);if(lesson)o.lesson=lesson;c.hist.push(o);if(c.hist.length>80)c.hist.shift();}
/* ---- 上课状态：没上课 → 上课中 → 下课。忘了按「开始上课」，直接点名字也会开始 ---- */
const clock=t=>t>1?new Date(t).getHours()+':'+String(new Date(t).getMinutes()).padStart(2,'0'):'';
function startLesson(){
  const c=cur();if(c.on)return;snap(c);c.on=Date.now();c.since=ymd();lastText='';save();render();
  const o=data.classes.find(x=>x!==c&&x.on&&hasMarks(x));
  o?toast('「'+c.name+'」开始上课了。「'+o.name+'」的课还没有下课',['回到 '+o.name,()=>{data.active=data.classes.indexOf(o);save();render();}],8000):0;
}
// 上次忘了下课：再打开时提醒一次，免得两节课混在一起
const asked=new Set();
function stale(){
  const c=cur();if(!c||!c.on||!c.since||c.since>=ymd()||asked.has(c.id+c.since))return;
  if(!hasMarks(c)){c.on=0;c.since='';save();return render();}
  asked.add(c.id+c.since);
  const m=modal('<h1>'+md(c.since)+' 的课还没有下课</h1><p style="margin:8px 0 14px">「'+esc(c.name)+'」那天的点名和星星还在星星榜上。先把那节课记完，再开始今天的课。</p><button class="primary wide" data-a>把 '+md(c.since)+' 的课记完</button><button class="wide" data-b style="margin-top:8px">先不记，回到那节课</button><button class="wide" data-d style="margin-top:8px">那节课不记成绩，直接清空</button>');m.firstChild.style.maxWidth='460px';
  m.querySelector('[data-a]').onclick=()=>{m.close();finish();};m.querySelector('[data-b]').onclick=m.close;m.querySelector('[data-d]').onclick=()=>{m.close();wipe();};
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view==='board'&&$('#grid')&&!document.querySelector('.modal'))stale();});
const hasMarks=c=>c.students.some(s=>s.star||s.warn||s.att>=0);
function act(id,type){
  const c=cur(),s=c.students.find(x=>x.id===id); if(!s) return;
  if(type!=='att'&&away(s.att)) return;                       // 人不在教室，任何标记都不落他头上
  if(!hasMarks(c)) c.since=ymd();
  const was=c.on; snap(c); if(!was)c.on=Date.now(); let fx='';
  if(type==='att') s.att={'-1':1,0:1,1:2,2:3,3:0}[s.att];
  else if(type==='warn'){ if(s.att<0)s.att=0; const a=warnsOf(s.why,s.wt,s.warn); if(s.warn<3){ s.warn++; a.push({h:clock(Date.now()),k:[]}); } setWarns(s,a); }
  else if(s.att<0) s.att=0;                                 // 第一下 = 点名到了，之后才是给星
  else if(s.warn>0){ const a=warnsOf(s.why,s.wt,s.warn); a.pop(); s.warn--; setWarns(s,a); }
  else { s.star++; fx=totOf(s)%10===0?'level':s.star%5===0?'five':'one'; }
  lastMark={id,t:s.warn&&!fx?'w':'s'}; lastHit={id}; lastText=s.name.split(/\s+/)[0]+' '+(fx==='level'?'升到 LV'+lvOf(s)+'！':tallyOf(s)||'✓ 出勤');
  save(); was?renderBoards():render(); lastHit=null;
  if(fx){if(view==='board')effect(document,s,fx);if(pip&&!pill)effect(pip.document,s,fx);}
}
// 整组加星：在教室的每人一颗；缺勤、请假、还没点名的不加
function groupStar(g){
  const c=cur(),m=c.students.filter(s=>gOf(c,s)===g),G=gsOf(c),here=m.filter(s=>s.att===0||s.att===2),un=m.filter(s=>s.att<0).length;if(!c.on)return;
  if(!here.length)return toast(un?'先点名，再给整组加星':'这一组今天没有人在教室');
  snap(c);here.forEach(s=>s.star++);G[g]=(G[g]||0)+1;lastText=teams(c)[g].n+' 整组 +⭐';save();renderBoards();
  const up=here.filter(s=>totOf(s)%10===0);
  [view==='board'&&document,pip&&!pill&&pip.document].forEach(d=>{if(!d)return;here.forEach(s=>effect(d,s,'team'));if(up.length)levelUp(d,up);});
  if(un)toast('这一组有 '+un+' 人还没点名，没有给他们加');
}
/* ---- 原因：可选可不选。奖励点右下角 ▼ 才出现；警告一点就在卡片旁弹出，不理它 3 秒后自己收起 ---- */
let lastMark=null;
function setWarns(s,a){s.wt=a;s.why=[...(s.why||[]).filter(k=>k[0]!=='w'),...new Set(a.flatMap(e=>e.k))];}
function askWarn(doc,id){const y=doc.querySelector('.stu[data-id="'+id+'"] .cb.y');if(y)whyMenu(doc,y,id,'w',{auto:true});}
// o.e 第几次警告（默认最近一次）；o.auto 自动收起；o.done 选完以后做什么（下课补选用）；o.rec 成绩册里已经记下的那节课
function whyMenu(doc,anchor,id,t,o={}){
  closeWhy(doc);const c=cur(),s=o.rec||c.students.find(x=>x.id===id);if(!s)return;
  t=t||(s.star&&s.warn?(lastMark&&lastMark.id===id?lastMark.t:'w'):s.warn?'w':'s');
  const W=warnsOf(s.why,s.wt,s.warn),ei=o.e===undefined?W.length-1:o.e,has=t==='w'?W[ei].k:(s.why||[]).filter(k=>k[0]==='s');
  const m=el('<div class="why '+t+'"><div class="wt"><b dir="auto"></b>'+(s.star&&s.warn&&!o.done?'<button data-t="s">⭐ 奖励</button><button data-t="w">⚠ 警告</button>':'<span>'+(t==='s'?'⭐ 奖励原因 Reward':'⚠ 警告原因 Warning')+'</span>')+'<button data-close aria-label="关闭，不选原因">✕</button></div>'+
    (t==='w'&&(W.length>1||W[ei].h)?'<div class="we">'+(W.length>1&&!o.done?W.map((e,i)=>'<button data-e="'+i+'"'+(i===ei?' class="on"':'')+'>第'+(i+1)+'次 '+e.h+'</button>').join(''):'<span>'+(W.length>1?'第'+(ei+1)+'次 ':'')+W[ei].h+'</span>')+'<small>可以不选</small></div>':'')+
    '<div class="wl">'+WHY[t].map(x=>'<button data-k="'+x[0]+'"'+(has.includes(x[0])?' class="on"':'')+'>'+x[1]+'<small>'+x[2]+'</small></button>').join('')+'</div></div>',doc);
  m.querySelector('b').textContent=s.name.split(/\s+/)[0];doc.body.appendChild(m);
  const w=doc.documentElement.clientWidth,h=doc.documentElement.clientHeight,r=anchor.getBoundingClientRect(),up=r.bottom+m.offsetHeight+6>h;
  m.style.left=Math.max(5,Math.min(r.right-m.offsetWidth,w-m.offsetWidth-5))+'px';m.style.top=Math.max(5,up?Math.min(r.top-m.offsetHeight-4,h-m.offsetHeight-5):r.bottom+4)+'px';
  m.querySelector('[data-close]').onclick=()=>closeWhy(doc);
  m.querySelectorAll('[data-t]').forEach(b=>{b.classList.toggle('on',b.dataset.t===t);b.onclick=()=>whyMenu(doc,anchor,id,b.dataset.t);});
  m.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>whyMenu(doc,anchor,id,'w',{e:+b.dataset.e}));
  m.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.k,x=WHY[t].find(q=>q[0]===k),on=!has.includes(k),now=t==='w'?(on?[k]:[]):on?[...has,k]:has.filter(q=>q!==k);   // 警告原因单选，再点一次取消
    if(t==='w')setWarns(s,W.map((e,i)=>i===ei?{h:e.h,k:now}:e));else s.why=[...now,...(s.why||[]).filter(q=>q[0]==='w')];
    closeWhy(doc);if(o.rec)return o.done();
    save();lastText=s.name.split(/\s+/)[0]+' '+(t==='s'?'⭐ ':'⚠ ')+(on?x[1]:'已取消原因');renderBoards();if(o.done)o.done();
    if(on&&t==='s')[view==='board'&&document,pip&&!pill&&pip.document].forEach(d=>{const e=d&&d.querySelector('.stu[data-id="'+id+'"]');if(!e)return;const q=e.getBoundingClientRect(),f=el('<div class="fx five said">'+x[1]+' <small>'+x[2]+'</small></div>',d);d.body.appendChild(f);f.style.left=Math.max(f.offsetWidth/2+5,Math.min(q.left+q.width/2,d.documentElement.clientWidth-f.offsetWidth/2-5))+'px';f.style.top=q.top+q.height/2+'px';setTimeout(()=>f.remove(),1900);});
  });
  let tm;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>closeWhy(doc),3000);};
  if(o.auto){later();m.onpointerenter=()=>clearTimeout(tm);m.onpointerleave=later;}
  const out=e=>{if(!m.contains(e.target))closeWhy(doc);};m.off=()=>{clearTimeout(tm);doc.removeEventListener('pointerdown',out,true);};setTimeout(()=>m.isConnected&&doc.addEventListener('pointerdown',out,true),0);
}
function closeWhy(doc){doc.querySelectorAll('.why').forEach(m=>{m.off&&m.off();m.remove();});}
function allHere(){const c=cur();if(!c.students.some(s=>s.att<0))return;if(!hasMarks(c))c.since=ymd();const was=c.on;snap(c);if(!was)c.on=Date.now();c.students.forEach(s=>{if(s.att<0)s.att=0;});lastText='其余都到了';save();was?renderBoards():render();}

/* ---- 得星的效果：1 颗飘星，5 颗连发，满 10 颗升级 ---- */
function effect(doc,s,kind){
  const card=doc.querySelector('.stu[data-id="'+s.id+'"]');if(!card)return;
  const r=card.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,put=(h,ms)=>{const e=el(h,doc);doc.body.appendChild(e);setTimeout(()=>e.remove(),ms);return e;};
  card.classList.add(kind==='one'||kind==='team'?'hit1':'hit5');
  if(kind==='one'||kind==='team') return put('<div class="fx fly'+(kind==='team'?' near':'')+'" style="left:'+x+'px;top:'+y+'px">⭐<b>+1</b></div>',950);
  const n=kind==='five'?14:26,big=Math.min(1,doc.documentElement.clientWidth/900),burst=el('<div class="fx" style="left:'+x+'px;top:'+y+'px"></div>',doc);
  for(let i=0;i<n;i++){const a=i/n*6.283,d=(60+Math.random()*70)*(kind==='five'?1:1.7)*(.5+big/2);burst.appendChild(el('<i class="bit" style="--x:'+Math.round(Math.cos(a)*d)+'px;--y:'+Math.round(Math.sin(a)*d)+'px;animation-delay:'+(Math.random()*.12).toFixed(2)+'s">'+(i%3?'⭐':'✨')+'</i>',doc));}
  doc.body.appendChild(burst);setTimeout(()=>burst.remove(),1500);
  if(kind==='five') return put('<div class="fx five" style="left:'+x+'px;top:'+y+'px">'+s.star+' ⭐ 太棒了！</div>',1500);
  levelUp(doc,[s]);
}
function levelUp(doc,list){
  doc.querySelectorAll('.lvup').forEach(e=>e.remove());
  const s=list[0],put=(h,ms)=>{const e=el(h,doc);doc.body.appendChild(e);setTimeout(()=>e.remove(),ms);return e;};
  const many=list.length>1,lv=lvOf(s),b=many?put('<div class="lvup"><div class="lvbox"><div class="lvt">LEVEL UP!</div><div class="lvm"></div></div></div>',3400):put('<div class="lvup"><div class="lvbox"><div class="lvt">LEVEL UP!</div><div class="lvn lv'+Math.min(lv,5)+'">'+(lv>=5?'👑 ':'')+'LV'+lv+'</div><div class="lvw" dir="auto"></div></div></div>',2600);
  if(many)b.querySelector('.lvm').append(...list.map(x=>{const v=lvOf(x),e=el('<div><span class="lv lv'+Math.min(v,5)+'">LV'+v+'</span><span dir="auto"></span></div>',doc);e.lastChild.textContent=x.name.split(/\s+/)[0];return e;}));else b.querySelector('.lvw').textContent=s.name;
  for(let i=0;i<40;i++)b.prepend(el('<i class="cft" style="left:'+Math.random()*100+'%;background:'+['#f2c94c','#1f8a4c','#e08a3c','#2f6fb5','#e57373','#7b3fc4'][i%6]+';animation-delay:'+(Math.random()*.5).toFixed(2)+'s"></i>',doc));
}
function undo(){
  const c=cur(),o=c.hist[c.hist.length-1];
  if(!o) return toast('没有可撤销的操作');
  const go=()=>{c.hist.pop();c.students.forEach(s=>{const v=o.st[s.id];if(v){[s.star,s.bank,s.warn,s.att]=v;s.why=v[4]||[];s.wt=v[5]||[];}});c.giftMode=o.gm;c.giftIcon=o.gi;c.since=o.since;c.on=o.on===undefined?(hasMarks(c)?1:0):o.on;c.draft=o.draft||{};if(o.tmp){c.tmp=o.tmp;c.gon=o.gon;}if(o.gs&&o.gv===c.gv)c.gs=o.gs;if(c.tmp&&o.tid===c.tmp.id)c.tmp.gs=o.tgs;
    if(o.lesson){c.lessons=c.lessons.filter(l=>l.id!==o.lesson);touchLedger();} lastText='已撤销';save();render();};
  const l=o.lesson&&c.lessons.find(x=>x.id===o.lesson);
  if(l){window.focus();ask('上一步是把 '+md(l.date)+' 这节课记入成绩册。\n撤销后，这节课会从成绩册里拿掉，星星回到看板上。',go,'撤销记入');} else go();
}
function tallyOf(s,noLv){
  if(away(s.att)) return s.att===1?'缺勤':'请假';
  const t=[],show=s.star; if(s.att===2) t.push('迟到');
  if(!noLv&&lvOf(s)) t.push('LV'+lvOf(s));
  if(show) t.push(show<=4?'⭐'.repeat(show):'⭐×'+show);
  if(s.warn&&s.warn<3) t.push('⚠'.repeat(s.warn));
  return t.join(' ');
}
function cards(doc,grid,small){
  const c=cur(),n=c.students.length,first=s=>s.name.split(/\s+/)[0].toLowerCase(),cnt={};
  c.students.forEach(s=>cnt[first(s)]=(cnt[first(s)]||0)+1);
  // 按窗口大小算出最合适的列数：全班一屏放下，不滚动、不被切掉
  const W=grid.clientWidth-(small?12:20),H=grid.clientHeight-(small?12:14),gap=small?5:8;let best={s:0,c:1,r:n};
  const T=c.gon?teamsOf(c):[];grid.classList.toggle('teams',T.length>0);
  // 分组时：几组一排、组里几列，也按窗口大小自动算
  const GH=small?29:50,gp=small?4:6,big=Math.max(1,...T.map(t=>t.m.length));
  if(T.length)for(let G=1;G<=T.length;G++)for(let k=1;k<=Math.min(big,6);k++){const R=Math.ceil(T.length/G),r=Math.ceil(big/k),w=((W-gap*(G-1))/G-gp*(k+1))/k,h=((H-gap*(R-1))/R-GH-gp*(r+1))/r,f=Math.min((w-(small?52:70))*.155,h*.29);if(f>best.s)best={s:f,c:G,r:R,k,q:r,h,a:(H-gap*(R-1))/R-GH};}
  else for(let k=1;k<=Math.min(n,12);k++){const r=Math.ceil(n/k),w=(W-gap*(k-1))/k,h=(H-gap*(r-1))/r,f=Math.min((w-(small?52:70))*.155,h*.29);if(f>best.s)best={s:f,c:k,r};}
  grid.style.gridTemplateColumns='repeat('+best.c+',minmax(0,1fr))';grid.style.gridTemplateRows='repeat('+best.r+',minmax(0,1fr))';
  grid.classList.toggle('idle',!c.on);
  grid.classList.toggle('tight',(best.h||(H-gap*(best.r-1))/best.r)<(small?46:T.length?68:60));
  grid.style.setProperty('--fs',Math.max(small?12:14,Math.min(best.s,small?22:36))+'px');
  const mk=s=>{
    const p=s.name.split(/\s+/);let cls='stu';
    if(s.att===1)cls+=' is-abs';else if(s.att===3)cls+=' is-leave';else if(s.warn)cls+=' has-warn'+(s.warn>=3?' warn3':'');else if(s.att===2)cls+=' is-late';else if(s.star)cls+=' has-star';if(s.att<0)cls+=' no-roll';else if(s.att===0)cls+=' is-here';
    if(cnt[first(s)]>1)cls+=' dup'; if(lastHit&&lastHit.id===s.id)cls+=' pop';
    const e=el('<div class="'+cls+'" tabindex="0" role="button"><div class="nm" dir="auto"></div><div class="rest" dir="auto"></div><div class="tally"></div><button class="cb a"></button><button class="cb w" title="记一次警告">⚠</button></div>',doc);
    e.querySelector('.nm').textContent=p[0]; if(s.warn>=3)e.querySelector('.nm').appendChild(el('<span class="w3">⚠3</span>',doc));
    const rest=e.querySelector('.rest');rest.textContent=p.slice(1).join(' ');if(p.length<2||(small&&cnt[first(s)]<2))rest.hidden=true;
    e.title=s.name;e.dataset.id=s.id;const ty=e.querySelector('.tally'),lv=lvOf(s);ty.textContent=tallyOf(s,true);
    if(lv&&!away(s.att))ty.prepend(el('<span class="lv lv'+Math.min(lv,5)+'">'+(lv>=5?'👑':'')+'LV'+lv+'</span>',doc));
    if(totOf(s)&&!away(s.att))e.appendChild(el('<div class="xp" title="再得 '+(10-totOf(s)%10)+' 颗升到 LV'+(lv+1)+'"><i style="width:'+totOf(s)%10*10+'%"></i></div>',doc));
    const a=e.querySelector('.a');a.textContent={0:'✓',2:'⏰',3:'📝'}[s.att]||'🚫';a.title=['还没点名，点一下记缺勤','已出勤，点一下改为缺勤','缺勤，点一下改为迟到','迟到，点一下改为请假','请假，点一下改为出勤'][s.att+1];
    if((s.star||s.warn)&&!away(s.att)){const y=el('<button class="cb y" title="选原因（可不选）" aria-label="选原因">▼</button>',doc);if((s.why||[]).length){y.classList.add('has');e.title+='\n'+['s','w'].map(t=>whyText(s.why,t)).filter(Boolean).join('；');}if(lastMark&&lastMark.id===s.id)y.classList.add('now');y.onclick=v=>{v.stopPropagation();whyMenu(doc,y,s.id);};e.appendChild(y);}
    e.onclick=()=>act(s.id,'star');e.onkeydown=v=>{if(v.target===e&&(v.key==='Enter'||v.key===' ')){v.preventDefault();act(s.id,'star');}};
    a.onclick=v=>{v.stopPropagation();act(s.id,'att');};e.querySelector('.w').onclick=v=>{v.stopPropagation();act(s.id,'warn');askWarn(doc,s.id);};
    return e;};
  const rowH=m=>{const r=Math.ceil(m/(best.k||1));return best.a?Math.floor(best.k===1&&best.q-r<2?best.h:Math.min((best.a-gp*(r+1))/r,best.h*1.5))+'px':'minmax(0,1fr)';};   // 人少的组卡片高一点，少留空白
  if(!T.length)return grid.replaceChildren(...c.students.map(mk));
  grid.replaceChildren(...T.map(t=>{
    const e=el('<div class="team g'+t.i+'"><div class="th"><div class="gn"><small></small><b dir="auto"></b></div>'+(t.i>=0&&c.on?'<span class="gc" title="这节课整组得星的次数">'+(gsOf(c)[t.i]?'⭐×'+gsOf(c)[t.i]:'')+'</span><button data-gs title="在教室的每人加一颗星">'+(small||W/best.c<250?'':'整组 ')+'＋⭐</button>':'<span class="gc">'+t.m.length+' 人</span>')+'</div><div class="gg" style="grid-template-columns:repeat('+(best.k||1)+',minmax(0,1fr));grid-auto-rows:'+rowH(t.m.length)+'"></div></div>',doc);
    e.querySelector('b').textContent=t.n;const py=e.querySelector('small');py.textContent=small?'':pyOf(t.n);py.hidden=!py.textContent;
    const b=e.querySelector('[data-gs]');if(b){b.classList.toggle('off',!t.m.some(s=>s.att===0||s.att===2));b.onclick=()=>groupStar(t.i);}
    e.querySelector('.gg').append(...t.m.map(mk));return e;}));
}
// 看板上要显示的组：空的组不占地方；没分到组的学生单独一栏，免得漏掉
function teamsOf(c){
  const a=teams(c).map((g,i)=>({i,n:g.n,m:c.students.filter(s=>gOf(c,s)===i)})).filter(t=>t.m.length),rest=c.students.filter(s=>gOf(c,s)<0);
  return a.length&&rest.length?[...a,{i:-1,n:'未分组',m:rest}]:a;
}
/* ---- 分组：固定分组一直保留；临时分组只用这节课，下课自动去掉，不影响固定分组。都可以点着分，也可以随机分 ---- */
const teamLabel=c=>!c.gon?'👥 分组':c.tmp?'🎲 临时分组':'👥 固定分组';
function teamBtn(b){
  const c=cur(),has=c.groups.length>0,turn=[c.gon?'全班排在一起（分组还留着）':c.tmp?'按临时分组排列':'按固定分组排列',()=>{c.gon=!c.gon;save();render();}],T=['🎲 临时分组…（只用这节课）',()=>openTeams(true)];
  menu(b,c.tmp?[{t:'临时分组：只用这节课，下课自动去掉'},turn,['调整临时分组…',()=>openTeams(true)],['保存为固定分组',keepTmp],['结束临时分组'+(has?'，回到固定分组':''),()=>{dropTmp(c);c.gon=has;save();render();}]]
    :has?[{t:'固定分组：一直保留'},turn,['改固定分组…',()=>openTeams(false)],['取消固定分组',dropTeams,'danger'],'-',T]
    :[['👥 固定分组…（一直保留）',()=>openTeams(false)],T]);
}
// 不想分组了：去掉固定分组，星星和成绩不动；点错了可以马上恢复
function dropTeams(){
  const c=cur();ask('取消「'+c.name+'」的固定分组？\n分好的组会去掉，学生的星星和成绩不受影响。',()=>{
    const o=[c.groups,c.gs,c.gv,c.gon,c.students.map(s=>[s,s.g])];
    c.students.forEach(s=>delete s.g);c.groups=[];c.gs=[];c.gv++;c.gon=false;save();render();
    toast('已取消固定分组',['恢复',()=>{[c.groups,c.gs,c.gv,c.gon]=o;o[4].forEach(([s,g])=>{if(g!==undefined)s.g=g;});save();render();}],9000);},'取消分组',true);
  const n=document.querySelector('.modal:last-of-type [data-n]');if(n)n.textContent='不取消';
}
// 满意的临时分组，留下来当固定分组
function keepTmp(){
  const c=cur(),go=()=>{const t=c.tmp;c.students.forEach(s=>{const g=gOf(c,s);if(g<0)delete s.g;else s.g=g;});c.groups=t.groups;c.gs=t.gs;c.gv++;c.tmp=null;c.gon=true;save();render();toast('已保存为固定分组，下节课接着用');};
  c.groups.length?ask('用现在的临时分组，换掉原来的固定分组？\n原来的固定分组不能找回。',go,'换成这个'):go();
}
function openTeams(tmp){
  closeWhy(document);
  const c=cur(),max=Math.min(6,c.students.length);if(max<2)return toast('名单上至少要有 2 个学生');
  const has=c.groups.length>0,edit=tmp?!!c.tmp:has,src=tmp?(c.tmp?c.tmp.groups:[]):c.groups;
  let names=TEAMS.map((t,i)=>(src[i]||{n:t[0]}).n),k=src.length||Math.min(tmp&&has?c.groups.length:4,max),g={},pen=0,auto=false,fresh=!edit;
  if(edit)c.students.forEach(s=>{const v=tmp?gOf(c,s):s.g;if(typeof v==='number'&&v>=0&&v<k)g[s.id]=v;});
  else if(tmp){g=dealGroups(c.students,k);auto=true;}          // 临时分组多半是做游戏，打开就先随机分好
  const m=modal('<h1>'+(tmp?'🎲 临时分组':'👥 固定分组')+' · '+esc(c.name)+' <small>'+(tmp?'只用这节课，下课自动'+(has?'回到固定分组':'去掉'):'一直保留，下节课接着用')+'</small></h1><div class="tk"><span>分几组</span><span data-k></span><span class="sp"></span><button data-rnd>🎲 '+(tmp&&!edit?'再随机一次':'随机分')+'</button><button data-clr>全部重来</button></div><p class="tt"></p><div class="pens"></div><div class="tl"></div><p class="dim sm">组名可以改，学生看得到，请不要写水平高低。</p><div class="row"><button data-n>取消</button><button class="primary" data-ok></button></div>','teamset');
  const q=s=>m.querySelector(s);
  const deal=()=>{g=dealGroups(c.students,k);auto=fresh=true;};
  const draw=()=>{
    for(const id in g)if(g[id]>=k)delete g[id];if(pen>=k)pen=0;
    q('[data-k]').replaceChildren(...[2,3,4,5,6].filter(x=>x<=max).map(x=>{const b=el('<button class="'+(x===k?'on':'')+'">'+x+'</button>');b.onclick=()=>{if(x===k)return;k=x;if(auto)deal();draw();};return b;}));   // 随机分的，换了组数就重新平均分
    q('.pens').replaceChildren(...names.slice(0,k).map((n,i)=>{const e=el('<div class="pen g'+i+(i===pen?' on':'')+'"><input maxlength="12" dir="auto" aria-label="组名"><span></span></div>');const x=e.querySelector('input');x.value=n;x.oninput=()=>{names[i]=x.value;if(i===pen)tip();};x.onfocus=()=>{if(pen!==i){pen=i;mark();}};e.onclick=()=>{if(pen!==i){pen=i;mark();}};return e;}));
    q('.tl').replaceChildren(...c.students.map((s,i)=>{const b=el('<button><i>'+(i+1)+'</i><span dir="auto"></span></button>');b.querySelector('span').textContent=b.title=s.name;b.dataset.id=s.id;b.onclick=()=>{if(g[s.id]===pen)delete g[s.id];else g[s.id]=pen;auto=false;mark();};return b;}));
    mark();};
  const tip=()=>{q('.tt').innerHTML='点学生名字，放进 <b class="g'+pen+'">'+esc(names[pen].trim()||TEAMS[pen][0])+'</b>；点别的颜色，就换一组。再点一次名字，可以拿出来。';};
  // 只改颜色和人数，不重画，这样正在改的组名不会丢光标
  const mark=()=>{
    q('.pens').querySelectorAll('.pen').forEach((e,i)=>{e.classList.toggle('on',i===pen);e.querySelector('span').textContent=c.students.filter(s=>g[s.id]===i).length+' 人';});
    q('.tl').querySelectorAll('button').forEach(b=>{b.className=g[b.dataset.id]===undefined?'':'g'+g[b.dataset.id];});tip();
    const left=c.students.filter(s=>g[s.id]===undefined).length;q('[data-ok]').textContent=left===c.students.length?'还没有分学生':(tmp?'就这样分，只用这节课':'保存固定分组')+(left?'（还有 '+left+' 人没分组）':'');q('[data-ok]').disabled=left===c.students.length;};
  const sure=(msg,yes,go)=>!auto&&Object.keys(g).length?ask(msg+'\n（没点保存以前，点「取消」还能变回来）',go,yes):go();
  q('[data-rnd]').onclick=()=>sure(tmp?'重新随机分？现在分好的会换掉。':'随机分会换掉现在的固定分组，要继续吗？\n只是今天做游戏的话，请用「临时分组」。','随机分',()=>{deal();mark();});
  q('[data-clr]').onclick=()=>sure('把学生全部拿出来，重新分？','全部重来',()=>{g={};fresh=true;auto=false;pen=0;mark();});
  q('[data-n]').onclick=m.close;
  q('[data-ok]').onclick=()=>{
    const G=names.slice(0,k).map((n,i)=>({n:n.trim()||TEAMS[i][0]}));
    if(tmp){const o=c.tmp;c.tmp={id:fresh||!o?uid():o.id,d:ymd(),groups:G,m:g,gs:fresh||!o?[]:o.gs,was:o?o.was:c.gon};}
    else{c.groups=G;c.students.forEach(s=>{if(g[s.id]===undefined)delete s.g;else s.g=g[s.id];});if(fresh){c.gs=[];c.gv++;}}
    c.gon=true;save();m.close();render();};
  draw();
}
function renderBoards(){if(view==='board'&&$('#grid')){renderRoll();cards(document,$('#grid'),false);}renderFloat();}
function renderRoll(){
  const c=cur(),box=$('#roll');box.className=c.on?'sub':'start';
  if(!c.on){
    const k=c.lessons.filter(l=>l.date===ymd()).length;
    box.innerHTML='<div class="sl"><b dir="auto">'+esc(c.name)+'</b>　'+md(ymd())+' 星期'+'日一二三四五六'[new Date().getDay()]+'<br><span>'+(k?'✓ 今天已上 '+k+' 节课，已记入成绩册':'今天还没有上课')+'</span></div><button class="go" data-start>▶ 开始上课</button><div class="sr"><div><button data-team>'+teamLabel(c)+'</button> <button data-float title="让星课堂浮在 PPT 上面">'+(pip?'关闭悬浮':'⧉ 悬浮到 PPT 上')+'</button></div><span>直接点名字，也会开始上课</span></div>';
    box.querySelector('[data-start]').onclick=startLesson;box.querySelector('[data-float]').onclick=toggleFloat;const t=box.querySelector('[data-team]');t.onclick=()=>teamBtn(t);return;
  }
  const n=v=>c.students.filter(s=>s.att===v).length,left=n(-1);
  $('#roll').innerHTML='<span class="rc here">✓ 出勤 <b>'+n(0)+'</b></span><span class="rc abs">🚫 缺勤 <b>'+n(1)+'</b></span><span class="rc late">⏰ 迟到 <b>'+n(2)+'</b></span><span class="rc leave">📝 请假 <b>'+n(3)+'</b></span>'+(left?'<span class="rc">未点名 <b>'+left+'</b></span><button data-all>其余全部出勤</button>':'')+'<button data-team'+(c.tmp&&c.gon?' class="tmp"':'')+'>'+teamLabel(c)+'</button><span class="sp"></span><span class="tip">'+(left===c.students.length?'<b>现在先点名。</b>':'')+'点名字：第一下 ✓ 出勤，再点 ⭐　左上角：缺勤 → 迟到 → 请假　右上角：警告　右下角 ▼：选原因</span>';
  const b=$('#roll [data-all]');if(b)b.onclick=allHere;const t=$('#roll [data-team]');t.onclick=()=>teamBtn(t);
}

/* ---- 悬浮窗：浏览器自带的「文档画中画」，会一直压在 PPT 放映上面 ---- */
async function toggleFloat(){
  if(pip){pip.close();return;}
  if(!('documentPictureInPicture' in window)) return ask('这个浏览器不支持悬浮窗。\n请在电脑上用新版 Chrome 或 Edge 打开星课堂。\n\n不悬浮也能用：放映时按 Alt+Tab 切过来，点完再按一次切回去。',()=>{},'知道了');
  try{pip=await documentPictureInPicture.requestWindow({width:470,height:590});}catch(e){pip=null;return toast('悬浮窗没有打开，请再点一次');}
  pill=false; const st=pip.document.createElement('style');st.textContent=$('style').textContent;pip.document.head.appendChild(st);pip.document.title='星课堂';
  pip.addEventListener('pagehide',()=>{pip=null;renderBar();if(view==='board'&&$('#roll'))renderRoll();});pip.addEventListener('resize',()=>{if(!pill)renderFloat();});
  renderFloat();renderBar();if(view==='board'&&$('#roll'))renderRoll();
  toast('悬浮窗已打开。现在去放映 PPT，它会一直浮在上面；这个网页不要关。',null,7000);
}
function setPill(v){if(!pip)return;if(v)pipSize=[pip.outerWidth,pip.outerHeight];pill=v;try{pip.resizeTo(...(v?[300,100]:(pipSize||[480,620])));}catch(e){}renderFloat();}
function renderFloat(){
  if(!pip||!data.classes.length)return;const d=pip.document,b=d.body,c=cur();b.className='float'+(pill?' pill':'');
  if(pill){b.replaceChildren(el('<div class="fb"><span class="last"></span><button data-u title="撤销">↩</button><button data-x class="primary">展开</button></div>',d));b.querySelector('.last').textContent=lastText||('⭐ '+c.name);b.querySelector('[data-x]').onclick=()=>setPill(false);}
  else{
    let g=b.querySelector('.grid');
    if(!g){b.replaceChildren(el('<div class="fb"><b></b><span class="sp"></span><button data-go class="go">▶ 开始上课</button><button data-all>其余全到</button><button data-u>↩ 撤销</button><button data-x class="primary">收起</button></div>',d),el('<div class="grid"></div>',d));g=b.querySelector('.grid');b.querySelector('[data-x]').onclick=()=>setPill(true);}
    b.querySelector('b').textContent=c.name;const al=b.querySelector('[data-all]');al.hidden=!c.on||!c.students.some(s=>s.att<0);al.onclick=allHere;const go=b.querySelector('[data-go]');go.hidden=!!c.on;go.onclick=startLesson;b.querySelector('[data-u]').hidden=!c.on;cards(d,g,true);
  }
  b.querySelector('[data-u]').onclick=undo;
}

/* ---- 主框架 ---- */
const VIEWS=[['board','星星榜','','点名 · 奖励 · 升级'],['att','出勤参与','20%','出勤 10% · 参与 10%'],['tests','测试','50%','听说 20% · 认读 15% · 书写 15%'],['pbls','PBL','30%','过程 15% · 成果 15%'],['final','总成绩','100%','等级 · 学生报告']];
const goView=v=>{if($('#app.full'))setFull(false);view=v;render();};
function renderBar(){
  const b=$('#bar');if(!b)return;const c=cur(),live=view==='board'&&!!c.on,full=!!$('#app.full');$('#app').classList.toggle('inclass',live);
  const tab=v=>'<button data-v="'+v[0]+'" class="'+((view==='report'?'final':view)===v[0]?'on':'')+'"><span>'+(v[0]==='board'&&c.on?'● 上课中':v[1])+(v[2]?' <em>'+v[2]+'</em>':'')+'</span><small>'+(v[0]==='board'&&c.on?'回到星星榜':v[3])+'</small></button>';
  b.innerHTML='<span class="brand">⭐ 星课堂</span><select id="classSel" title="切换班级"></select>'+
    (live?'<span class="live"><i>●</i> 上课中'+(clock(c.on)?'<small>'+clock(c.on)+' 开始</small>':'')+'</span><span class="sp"></span><button data-undo>↩ 撤销</button><button data-float title="让星课堂浮在 PPT 上面">'+(pip?'关闭悬浮':'⧉ 悬浮')+'</button><button data-full>'+(full?'✕ 退出全屏 Esc':'⛶ 全屏')+'</button><button class="primary fin" data-fin>■ 下课</button>'
    :'<div class="nav">'+tab(VIEWS[0])+'<span class="gb">成绩册</span>'+VIEWS.slice(1).map(tab).join('')+'</div><span class="sp"></span>'+(view==='board'&&c.hist.length?'<button data-undo>↩ 撤销</button>':'')+'<button data-safe class="safe" title="数据安全说明 Data Privacy &amp; Security">🔒 Data<span> Privacy</span></button>')+
    '<button data-more title="更多" aria-label="更多">⋯'+(needBackup()?'<span class="dot"></span>':'')+'</button>';
  const s=$('#classSel');data.classes.forEach((c,i)=>{const o=document.createElement('option');o.value=i;o.textContent=c.name;s.appendChild(o);});s.appendChild(el('<option value="new">＋ 新建班级…</option>'));s.value=data.active;
  s.onchange=()=>{if(s.value==='new'){s.value=data.active;return openSetup();}data.active=+s.value;sel={tests:null,pbls:null};lastText='';save();render();};
  b.querySelectorAll('[data-v]').forEach(x=>x.onclick=()=>goView(x.dataset.v));
  const on=(q,f)=>{const x=b.querySelector(q);if(x)x.onclick=f;};
  on('[data-safe]',safety);on('[data-undo]',undo);on('[data-float]',toggleFloat);on('[data-fin]',finish);on('[data-full]',()=>setFull(!$('#app.full')));
  const m=b.querySelector('[data-more]');m.onclick=()=>menu(m,[...(live?[{t:'成绩册（有成绩，请不要投影）'},...VIEWS.slice(1).map(v=>[v[1]+' '+v[2],()=>goView(v[0])]),'-']:[]),['改名单 / 班名',openEdit],'-',['备份到文件'+(needBackup()?'（有新成绩未备份）':''),backup],['从备份恢复…',restore],'-',['重置…',openReset],['使用说明',guide],['🔒 数据安全 Data Privacy',safety]]);
}
function render(){
  closeWhy(document);
  if(!data.classes.length)return openSetup();
  {const c=cur();if(c.tmp&&!c.on&&c.tmp.d!==ymd()){dropTmp(c);save();}}   // 分了临时组却没上课，隔天自动去掉
  if(!$('#app'))document.body.prepend(el('<div id="app"><div class="bar" id="bar"></div><div id="main" style="display:contents"></div></div>'));
  renderBar();const m=$('#main');
  if(view==='board'){m.innerHTML='<div class="sub" id="roll"></div><div class="grid" id="grid"></div>';renderRoll();cards(document,$('#grid'),false);}
  else{m.innerHTML='<div class="page"></div>';({att:pageAtt,tests:p=>pageSheet(p,'tests'),pbls:p=>pageSheet(p,'pbls'),final:pageFinal,report:pageReport})[view](m.firstChild);}
  renderFloat();if(view==='board')stale();
}
window.addEventListener('resize',()=>{if(view==='board'&&$('#grid'))cards(document,$('#grid'),false);});
const secret='<span class="dim sm noprint">这一页有成绩，请不要投影</span>';

/* ---- 下课小结：星星是激励，参与分由老师定 ---- */
function finish(){
  closeWhy(document);
  const un=cur().students.filter(s=>s.att<0);
  if(un.length){
    const m=modal('<h1>还有 '+un.length+' 人没点名</h1><p style="margin:8px 0 14px;line-height:1.7" dir="auto">'+un.slice(0,12).map(s=>esc(s.name)).join('、')+(un.length>12?' 等':'')+'</p><button class="primary wide" data-v="0">都到了，算出勤</button><button class="wide" data-v="1" style="margin-top:8px">都没来，算缺勤</button><button class="wide" data-b style="margin-top:8px">回去点名</button>');m.firstChild.style.maxWidth='460px';
    m.querySelector('[data-b]').onclick=m.close;
    m.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const c=cur();if(!hasMarks(c))c.since=ymd();snap(c);c.students.forEach(s=>{if(s.att<0)s.att=+b.dataset.v;});save();m.close();renderBoards();finish();});
    return;
  }
  const c=cur(),top=c.students.filter(s=>!away(s.att)&&s.star>0).sort((a,b)=>b.star-a.star);
  if(!top.length)return summary();
  const list=top.length<=3?top:top.filter(s=>s.star>=top[2].star),vals=[...new Set(list.map(s=>s.star))];
  starNight(list,vals,summary);
}
/* ---- 今日之星：全屏星空，第三、第二、第一名依次亮相，名字框一直发光。
   不自动跳到小结：小结里有参与分和警告，要等老师自己点 ---- */
function starNight(list,vals,next){
  const n=list.length,still=matchMedia('(prefers-reduced-motion:reduce)').matches,[w,fs]=n<=3?[27,4]:n<=6?[27,3]:n<=12?[21,2.2]:[14.5,1.45];
  const rank=s=>vals.indexOf(s.star),last=Math.min(vals.length,3)-1,at=s=>.5+(last-rank(s))*1.15;
  const m=el('<div class="modal celeb sky n'+(n<=3?3:n<=6?6:n<=12?12:99)+'" role="dialog" aria-modal="true" aria-label="今日之星"><canvas></canvas><div class="skt"><b>今日之星</b><span>Today\'s Stars · '+esc(cur().name)+'</span></div><div class="pod"></div><button data-go>下课小结 →</button></div>');
  m.querySelector('.pod').append(...list.map((s,i)=>{
    const p=s.name.split(/\s+/),r=rank(s),big=r===0&&n<=3&&(n<3||list.filter(x=>!rank(x)).length===1)?1.22:1,W=w*big,f=Math.min(fs*big,(W-5)/(Math.max(p[0].length,4)*.62)),lv=lvOf(s);
    const e=el('<div class="win r'+r+'" style="--d:'+(still?0:at(s))+'s;width:'+W+'vw;order:'+(n===3?[1,0,2][i]:i)+'"><span class="shine"></span>'+[[2,-9],[88,-6],[97,55],[-3,62],[60,96],[22,94]].map((q,k)=>'<i style="left:'+q[0]+'%;top:'+q[1]+'%;animation-delay:'+(k*.37%1.9).toFixed(2)+'s">✦</i>').join('')+'<div class="md">'+['🥇','🥈','🥉'][r]+'</div><div class="wn" dir="auto" style="font-size:min('+f.toFixed(2)+'vw,'+(f*1.9).toFixed(2)+'vh)"></div><div class="wr" dir="auto"></div><div class="ws">⭐ × '+s.star+(lv?'<span class="lv lv'+Math.min(lv,5)+'">'+(lv>=5?'👑':'')+'LV'+lv+'</span>':'')+'</div></div>');
    e.querySelector('.wn').textContent=p[0];e.querySelector('.wr').textContent=p.slice(1).join(' ');return e;}));
  document.body.appendChild(m);
  // 真全屏；原来就是全屏的，结束后保持不变
  const was=!!document.fullscreenElement;let done=false;const out=()=>{if(!was&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});};
  if(!was&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().then(()=>{if(done)out();}).catch(()=>{});
  // 星空：远近不同的星慢慢迎面飘来，加几颗流星
  const cv=m.querySelector('canvas'),g=cv.getContext('2d'),R=Math.random,st=Array.from({length:460},()=>({x:R()*2-1,y:R()*2-1,z:R()*.9+.1,p:R()*6.3,c:['#ffffff','#cfe0ff','#ffe9b8'][R()*3|0]})),mt=[];
  const t0=performance.now();let pt=t0,burst=false,nextM=t0+900;
  const draw=t=>{
    if(!m.isConnected)return;const dt=Math.min(60,t-pt)/1000;pt=t;
    const X=m.clientWidth,Y=m.clientHeight;if(cv.width!==X||cv.height!==Y){cv.width=X;cv.height=Y;}g.clearRect(0,0,X,Y);
    for(const s of st){s.z-=dt*.022;if(s.z<.08){s.z=1;s.x=R()*2-1;s.y=R()*2-1;}
      const x=X/2+s.x/s.z*X*.42,y=Y/2+s.y/s.z*Y*.42;if(x<0||x>X||y<0||y>Y)continue;
      g.globalAlpha=Math.min(1,(1.08-s.z)*1.5)*(.62+.38*Math.sin(t/650+s.p));g.fillStyle=s.c;g.beginPath();g.arc(x,y,Math.min(2.6,.55/s.z+.35),0,6.3);g.fill();}
    if(!burst&&t-t0>(still?0:at(list[0])*1000)){burst=true;for(let k=0;k<6;k++)mt.push({x:R()*X,y:-20-R()*Y*.3,l:-k*.16});}
    if(t>nextM){nextM=t+1500+R()*1500;mt.push({x:R()*X*.9+X*.1,y:R()*Y*.25-20,l:0});}
    for(let k=mt.length;k--;){const q=mt[k];q.l+=dt;if(q.l<0)continue;if(q.l>1.1){mt.splice(k,1);continue;}
      const v=Y*1.05,x=q.x-q.l*v*.8,y=q.y+q.l*v*.55,h=g.createLinearGradient(x,y,x+150,y-103);h.addColorStop(0,'#fff');h.addColorStop(1,'rgba(160,190,255,0)');g.globalAlpha=1-q.l/1.1;g.strokeStyle=h;g.lineWidth=2.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+150,y-103);g.stroke();}
    g.globalAlpha=1;if(!still)requestAnimationFrame(draw);};
  draw(t0);
  // 按钮一直在，想快可以直接点；大约 8 秒后亮起来，提醒可以往下走了
  const b=m.querySelector('[data-go]'),tm=setTimeout(()=>b.classList.add('ready'),still?0:8000);
  b.onclick=()=>{done=true;clearTimeout(tm);m.remove();out();next();};
}
const wyOf=s=>(whyText(s.why,'s')?'<i class="s">'+whyText(s.why,'s')+'</i>':'')+warnsOf(s.why,s.wt,s.warn).map((e,i)=>'<button class="wf'+(e.k.length?'':' no')+'" data-we="'+i+'" title="点一下选原因">⚠ '+(e.h?e.h+' ':'')+(e.k.length?whyText(e.k,'w'):'补选原因')+' ▾</button>').join('');
function summary(){
  const c=cur(),here=c.students.filter(s=>!away(s.att)),mark=here.filter(s=>s.star||s.warn).sort((a,b)=>b.star-a.star||a.warn-b.warn),others=here.filter(s=>!s.star&&!s.warn),abs=c.students.filter(s=>s.att===1),late=c.students.filter(s=>s.att===2),leave=c.students.filter(s=>s.att===3);
  const date=hasMarks(c)&&c.since?c.since:ymd(),P=s=>c.draft[s.id]||7;
  const row=s=>'<div class="pr" data-s="'+s.id+'"><span class="pn" dir="auto">'+esc(s.name)+'</span><span class="sm">'+(s.star?'⭐×'+s.star:'')+(s.warn?' ⚠×'+s.warn:'')+'</span>'+'<span class="wy">'+wyOf(s)+'</span>'+'<span class="seg">'+[[10,'优秀 10'],[7,'正常 7'],[3,'不佳 3']].map(x=>'<button data-p="'+x[0]+'" class="x'+x[0]+(P(s)===x[0]?' on':'')+'">'+x[1]+'</button>').join('')+'</span></div>';
  const m=modal('<h1>下课小结 · '+esc(c.name)+'</h1><p class="dim">“效率 + 准确”，为教学和评估护航</p>'+
    '<div class="box"><h3>参与分：默认都是 7 分，只改突出的</h3><div class="sm nowhy" data-nw></div><div class="plist">'+(mark.length?mark.map(row).join(''):'<div class="dim sm">本节课没有人得星或被警告。</div>')+
    (others.length?'<details style="margin-top:8px"><summary>其他 '+others.length+' 人，都按正常 7 分</summary>'+others.map(row).join('')+'</details>':'')+'</div></div>'+
    '<div class="box"><h3>出勤</h3><div class="sm" style="line-height:1.7">'+(abs.length||late.length||leave.length?(abs.length?'🚫 缺勤：'+abs.map(s=>esc(s.name)).join('、')+'<br>':'')+(late.length?'⏰ 迟到：'+late.map(s=>esc(s.name)).join('、')+'（算出勤）<br>':'')+(leave.length?'📝 请假：'+leave.map(s=>esc(s.name)).join('、')+'（不计入，不扣分）':''):'全勤')+'</div></div>'+
    '<div class="row" style="align-items:center"><span class="sm">上课日期</span><input type="date" value="'+date+'" max="'+ymd()+'"><span class="sm miss" data-dupe></span></div>'+
    '<button class="primary wide" data-keep style="margin-top:14px">记入成绩册，星星留着继续升级</button><button class="wide" data-rec style="margin-top:8px">记入成绩册，星星清零</button>'+
    '<div class="row" style="justify-content:center;gap:18px"><button class="link" style="flex:none" data-back>继续上课</button><button class="link" style="flex:none" data-wipe>不记成绩，只清空</button></div>');
  const di=m.querySelector('input[type=date]'),dupe=()=>{const n=c.lessons.filter(l=>l.date===di.value).length;m.querySelector('[data-dupe]').textContent=n?'这一天已记过 '+n+' 节，会再加一节':'';};di.onchange=dupe;dupe();
  m.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{const r=b.closest('.pr');c.draft[r.dataset.s]=+b.dataset.p;save();r.querySelectorAll('[data-p]').forEach(x=>x.classList.toggle('on',x===b));});
  const fill=()=>{const n=here.reduce((q,s)=>q+warnsOf(s.why,s.wt,s.warn).filter(e=>!e.k.length).length,0),z=m.querySelector('[data-nw]');z.hidden=!n;z.textContent='⚠ 有 '+n+' 次警告还没有原因，可以现在补选，也可以不选';
    m.querySelectorAll('.pr').forEach(r=>{const s=c.students.find(x=>x.id===r.dataset.s);r.querySelector('.wy').innerHTML=wyOf(s);r.querySelectorAll('[data-we]').forEach(b=>b.onclick=()=>whyMenu(document,b,s.id,'w',{e:+b.dataset.we,done:fill}));});};fill();
  const rec=keep=>{
    if(!di.value)return toast('请先选上课日期');
    const id=uid(),r={};snap(c,id);
    c.students.forEach(s=>r[s.id]=away(s.att)?{a:s.att}:{a:s.att,p:P(s),s:s.star,w:s.warn,...((s.why||[]).length?{why:s.why}:{}),...(s.warn?{wt:warnsOf(s.why,s.wt,s.warn)}:{})});
    c.lessons.push({id,date:di.value,rec:r});clearBoard(c,keep);if(keep)c.giftMode=true;touchLedger();m.close();lastText='';setFull(false);render();
    needBackup()?toast('已记入成绩册。有几天的成绩还没备份',['现在备份',backup],9000):toast('下课了。已记入成绩册：'+md(di.value)+'，共 '+c.lessons.length+' 节');
  };
  m.querySelector('[data-rec]').onclick=()=>c.giftMode&&c.students.some(s=>totOf(s))?ask('「'+c.name+'」正在攒星升级。清零会把以前攒的星星和等级也一起清掉。\n（成绩照常记入；点错了可以撤销）',()=>rec(false),'清零'):rec(false);
  m.querySelector('[data-keep]').onclick=()=>rec(true);
  m.querySelector('[data-back]').onclick=m.close;
  m.querySelector('[data-wipe]').onclick=()=>wipe(m);
}
function wipe(m){
  const c=cur();ask('这节课不进成绩册，直接清空这节课的星星、警告和考勤？'+(c.giftMode?'\n以前攒的星星会保留。':''),()=>{snap(c);clearBoard(c,c.giftMode,true);save();if(m)m.close();setFull(false);render();toast('下课了。这节课没有记入成绩册');},'清空');
}
function clearBoard(c,keep,drop){c.students.forEach(s=>{if(keep){if(!drop)s.bank+=s.star;}else s.bank=0;s.star=0;s.warn=0;s.att=-1;s.why=[];s.wt=[];});if(!keep){c.giftMode=false;c.giftIcon='';}c.draft={};c.gs=[];if(c.tmp){const h=c.hist[c.hist.length-1];if(h){h.tmp=c.tmp;h.gon=c.gon;}dropTmp(c);}c.since='';c.on=0;}

/* ---- 出勤参与 ---- */
function pageAtt(p){
  const c=cur(),L=sortedLessons(c);
  p.innerHTML='<div class="head"><h2>出勤参与</h2>'+secret+'<span class="sp"></span><button data-add>＋ 补记一节课</button></div>'+(L.length?'<div class="tw"><table><thead><tr><th class="n">学生</th><th>出勤<br>/10</th><th>参与<br>/10</th>'+L.map((l,i)=>'<th class="lh" data-l="'+l.id+'" title="点一下改日期或删除">第'+(i+1)+'节<br>'+md(l.date)+'</th>').join('')+'</tr></thead><tbody>'+c.students.map((s,i)=>{const x=scoreOf(c,s.id);return '<tr><td class="n" dir="auto"><i>'+(i+1)+'</i>'+esc(s.name)+'</td><td class="av">'+(x.att??'—')+(x.leave?'<small class="lf">请假'+x.leave+'</small>':'')+'</td><td class="av">'+(x.part??'—')+'</td>'+L.map(l=>'<td class="cell" data-l="'+l.id+'" data-s="'+s.id+'">'+cellText(l.rec[s.id])+'</td>').join('')+'</tr>';}).join('')+'</tbody></table></div><div class="rub">点格子可以改。　·  正常 7 分　⭐ 优秀 10 分　⚠ 不佳 3 分　🚫 缺勤　⏰ 迟到（算出勤）　📝 请假（这节课不计入，不扣分）　— 未入班，不计<br>学校认可的才记请假，比如有假条；其他都记缺勤。补交了假条，点那一格改成请假，分数会自动重算。</div>':'<div class="empty">还没有记录。<br>每次上完课点「下课 → 记入成绩册」，这里就多一节课。<br><span class="dim">以前上过的课，可以用「补记一节课」加进来。</span></div>');
  p.querySelector('[data-add]').onclick=()=>{const m=modal('<h1>补记一节课</h1><p class="dim">先按全班出勤、正常 7 分记，再点格子改个别人。</p><label class="f">上课日期</label><input type="date" value="'+ymd()+'" max="'+ymd()+'"><div class="row"><button data-n>取消</button><button class="primary" data-y>添加</button></div>');m.firstChild.style.maxWidth='420px';m.querySelector('[data-n]').onclick=m.close;m.querySelector('[data-y]').onclick=()=>{const d=m.querySelector('input').value;if(!d)return;const r={};c.students.forEach(s=>r[s.id]={a:0,p:7});c.lessons.push({id:uid(),date:d,rec:r});touchLedger();m.close();render();};};
  p.querySelectorAll('td.cell').forEach(td=>td.onclick=()=>{
    const l=c.lessons.find(x=>x.id===td.dataset.l),id=td.dataset.s,r=l.rec[id]||{},set=v=>()=>{if(v)l.rec[id]={...r,...v};else delete l.rec[id];const q=l.rec[id];if(q&&!away(q.a)&&!q.p)q.p=7;const pg=$('.page'),t=$('.tw'),pos=[pg.scrollTop,t.scrollLeft];touchLedger();render();$('.page').scrollTop=pos[0];$('.tw').scrollLeft=pos[1];};
    const a=away(r.a)?0:(r.a||0),tk=v=>v?'✓ ':'　 ';
    menu(td,[{t:c.students.find(s=>s.id===id).name+' · '+md(l.date)},...(whyText(r.why,'s')?[{t:'⭐ '+whyText(r.why,'s')}]:[]),...(r.wt?r.wt.map((e,i)=>['⚠ '+(e.h?e.h+' ':'')+(e.k.length?whyText(e.k,'w'):'补选原因')+' ▾',()=>{const g={name:c.students.find(s=>s.id===id).name,star:0,warn:r.wt.length,why:r.why,wt:r.wt};whyMenu(document,td,id,'w',{e:i,rec:g,done:()=>set({why:g.why,wt:g.wt})()});},'danger']):whyText(r.why,'w')?[{t:'⚠ '+whyText(r.why,'w')}]:[]),[tk(!away(r.a)&&r.p===10)+'⭐ 优秀 10',set({a,p:10})],[tk(!away(r.a)&&r.p===7)+'· 正常 7',set({a,p:7})],[tk(!away(r.a)&&r.p===3)+'⚠ 不佳 3',set({a,p:3})],'-',[tk(r.a===0)+'出勤',set({a:0})],[tk(r.a===2)+'⏰ 迟到',set({a:2})],[tk(r.a===1)+'🚫 缺勤',set({a:1})],[tk(r.a===3)+'📝 请假，不扣分',set({a:3})],[tk(!l.rec[id])+'— 未入班，不计',set(null)]]);
  });
  p.querySelectorAll('th.lh').forEach(th=>th.onclick=()=>{const l=c.lessons.find(x=>x.id===th.dataset.l);const m=modal('<h1>'+md(l.date)+' 这节课</h1><label class="f">上课日期</label><input type="date" value="'+l.date+'" max="'+ymd()+'"><div class="row"><button class="danger" data-d>删除这节课</button><button data-n>取消</button><button class="primary" data-y>保存</button></div>');m.firstChild.style.maxWidth='440px';m.querySelector('[data-n]').onclick=m.close;m.querySelector('[data-y]').onclick=()=>{const v=m.querySelector('input').value;if(v){l.date=v;touchLedger();}m.close();render();};m.querySelector('[data-d]').onclick=()=>ask('删除 '+md(l.date)+' 这节课全班的出勤和参与记录？',()=>{const i=c.lessons.indexOf(l);c.lessons.splice(i,1);touchLedger();m.close();render();toast('已删除 '+md(l.date)+' 这节课',['恢复',()=>{c.lessons.splice(i,0,l);touchLedger();render();}],9000);},'删除',true);});
}

/* ---- 测试 / PBL 记录单 ---- */
/* 全屏填分：藏起工具栏，字放大；浏览器不允许真全屏时，也会占满整个网页 */
function setFull(on){
  const a=$('#app');if(!a)return;a.classList.toggle('full',on);const b=$('[data-full]');if(b)b.textContent=on?'✕ 退出全屏 Esc':view==='board'?'⛶ 全屏':'⛶ 全屏填写';if(view==='board'&&$('#grid'))cards(document,$('#grid'),false);
  if(on&&!document.fullscreenElement){const q=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();if(q)q.catch(()=>{});}
  if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&$('#app.full'))setFull(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#app.full')&&!document.querySelector('.modal'))setFull(false);});
function pageSheet(p,kind){
  p.classList.add('sheet');
  const c=cur(),K=KINDS[kind],T=c[kind];let t=T.find(x=>x.id===sel[kind])||T[T.length-1];
  const add=()=>{const n={id:uid(),name:K.word+' '+(T.length+1),date:ymd(),scores:{}};T.push(n);sel[kind]=n.id;touchLedger();render();const f=$('.page input[data-name]');f.focus();f.select();};
  p.innerHTML='<div class="head"><h2>'+K.word+'记录单</h2><div class="chips">'+T.map(x=>'<button data-t="'+x.id+'" class="'+(x===t?'on':'')+'">'+esc(x.name)+'</button>').join('')+(T.length?'<button data-new>＋ 新'+K.word+'</button>':'')+'</div>'+secret+'</div>'+
  (!t?'<div class="empty"><b>一学期做几次，就记几次</b><br>一次也行，两次也行，最后取平均，空着的不计入、不扣分。<br><button class="primary" data-new>＋ 开始第一次'+K.word+'</button></div>':
  '<div class="head"><input data-name value="'+esc(t.name)+'" style="width:230px;font-weight:600" aria-label="名称"><input type="date" data-date value="'+t.date+'" aria-label="日期"><span class="sm dim" data-cnt></span><span class="sp"></span><button class="danger" data-del>删除这次</button><button class="primary" data-full>'+($('#app').classList.contains('full')?'✕ 退出全屏 Esc':'⛶ 全屏填写')+'</button></div><div class="keys">填好一格，用键盘的 <kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> 移动　<kbd>回车</kbd> 下一个学生　自动保存</div>'+
  '<div class="tw"><table><thead><tr><th class="n">学生</th>'+K.cols.map(x=>'<th>'+x.n+' '+x.en+'<br>满分 '+x.m+'</th>').join('')+'<th>合计<br>/'+K.full+'</th></tr></thead><tbody>'+c.students.map((s,i)=>'<tr data-s="'+s.id+'"><td class="n" dir="auto"><i>'+(i+1)+'</i>'+esc(s.name)+'</td>'+K.cols.map((x,j)=>{const v=(t.scores[s.id]||{})[x.k];return '<td><input class="sc" inputmode="decimal" autocomplete="off" data-r="'+i+'" data-c="'+j+'" value="'+(v===undefined?'':v)+'" aria-label="'+esc(s.name)+' '+x.n+'"></td>';}).join('')+'<td class="tot"></td></tr>').join('')+'</tbody></table></div>'+
  '<div class="rub">可以从 Excel 复制一整列直接粘贴。没参加的学生留空，不计入平均。<details><summary>评分标准</summary>'+K.rub.join('<br>')+'</details></div>');
  p.querySelectorAll('[data-new]').forEach(b=>b.onclick=add);p.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{sel[kind]=b.dataset.t;render();});
  if(!t){setFull(false);return;}
  p.querySelector('[data-full]').onclick=()=>{setFull(!$('#app').classList.contains('full'));const f=[...p.querySelectorAll('input.sc')].find(x=>!x.value)||at(0,0);if(f)f.focus();};
  p.querySelector('[data-name]').onchange=e=>{t.name=e.target.value.trim()||t.name;touchLedger();render();};
  p.querySelector('[data-date]').onchange=e=>{if(e.target.value){t.date=e.target.value;touchLedger();}};
  p.querySelector('[data-del]').onclick=()=>ask('删除「'+t.name+'」和全班这次的分数？',()=>{const i=T.indexOf(t);T.splice(i,1);sel[kind]=null;touchLedger();render();toast('已删除「'+t.name+'」',['恢复',()=>{T.splice(i,0,t);touchLedger();render();}],9000);},'删除',true);
  const at=(r,k)=>p.querySelector('input.sc[data-r="'+r+'"][data-c="'+k+'"]');
  const totals=()=>{let n=0;const bad=p.querySelectorAll('.bad').length;p.querySelectorAll('tr[data-s]').forEach(tr=>{const o=t.scores[tr.dataset.s]||{},v=K.cols.map(x=>o[x.k]).filter(x=>x!==undefined);if(v.length)n++;tr.querySelector('.tot').textContent=v.length?r1(v.reduce((a,b)=>a+b,0)):'';});const q=p.querySelector('[data-cnt]');q.textContent=bad?'有 '+bad+' 格超出范围，没有保存':'已录 '+n+' / '+c.students.length+' 人';q.style.color=bad?'var(--warn)':'';};
  const put=(inp,raw)=>{const x=K.cols[+inp.dataset.c],sid=c.students[+inp.dataset.r].id,s=String(raw).trim().replace(/[０-９．]/g,ch=>String.fromCharCode(ch.charCodeAt(0)-0xFEE0)).replace(',','.');const ok=s===''||(/^\d+(\.\d+)?$/.test(s)&&+s<=x.m);inp.classList.toggle('bad',!ok);inp.title=ok?'':'请填 0–'+x.m;const o=t.scores[sid]=t.scores[sid]||{};if(ok&&s!=='')o[x.k]=+s;else delete o[x.k];if(!Object.keys(o).length)delete t.scores[sid];};
  p.querySelectorAll('input.sc').forEach(inp=>{
    inp.onfocus=()=>inp.select();inp.oninput=()=>{put(inp,inp.value);touchLedger();totals();};
    inp.onkeydown=e=>{if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return;const r=+inp.dataset.r,k=+inp.dataset.c,z=K.cols.length-1;let n;switch(e.key){case 'Enter':n=at(r+1,k)||at(0,k+1);break;case 'ArrowDown':n=at(r+1,k);break;case 'ArrowUp':n=at(r-1,k);break;case 'ArrowRight':n=at(r,k+1)||at(r+1,0);break;case 'ArrowLeft':n=at(r,k-1)||at(r-1,z);break;default:return;}e.preventDefault();if(n)n.focus();};
    inp.onpaste=e=>{const tx=e.clipboardData.getData('text').replace(/\r/g,'').replace(/\n$/,'');if(!/[\n\t]/.test(tx))return;e.preventDefault();tx.split('\n').forEach((ln,i)=>ln.split('\t').forEach((v,j)=>{const n=at(+inp.dataset.r+i,+inp.dataset.c+j);if(n){n.value=v.trim();put(n,v);}}));touchLedger();totals();};
  });totals();
}

/* ---- 总成绩 ---- */
function pageFinal(p){
  const c=cur(),sc=c.students.map(s=>scoreOf(c,s.id)),K=['att','part','ls','rd','wr','pr','ou'],f=v=>v===null?'<span class="dim">—</span>':v,mean=k=>{const a=sc.map(x=>x[k]).filter(x=>x!==null);return a.length?r1(avg(a)):'';};
  p.innerHTML='<div class="head"><h2>'+esc(c.name)+' 总成绩</h2>'+secret+'<span class="sp"></span><button class="noprint" data-rep>学生报告</button><button class="noprint" data-print>打印</button><button class="primary noprint" data-x>导出 Excel</button></div>'+
  '<div class="meta noprint">'+[['school','学校'],['teacher','教师'],['term','学期']].map(x=>'<label>'+x[1]+'<input data-i="'+x[0]+'" value="'+esc(c.info[x[0]]||'')+'"></label>').join('')+'</div>'+
  '<p class="sm dim" style="margin-bottom:8px">已记 '+c.lessons.length+' 节课，'+c.tests.length+' 次测试，'+c.pbls.length+' 次 PBL。各项取平均，做几次算几次。</p>'+
  '<div class="tw"><table><thead><tr><th class="n">学生</th><th>出勤<br>/10</th><th>参与<br>/10</th><th>听说<br>/20</th><th>认读<br>/15</th><th>书写<br>/15</th><th>过程<br>/15</th><th>成果<br>/15</th><th>总分<br>/100</th><th>等级</th></tr></thead><tbody>'+c.students.map((s,i)=>'<tr><td class="n" dir="auto"><i>'+(i+1)+'</i>'+esc(s.name)+'</td>'+K.map(k=>'<td>'+f(sc[i][k])+(k==='att'&&sc[i].leave?'<small class="lf">请假'+sc[i].leave+'</small>':'')+'</td>').join('')+'<td class="tot">'+f(sc[i].total)+'</td><td>'+(sc[i].grade?'<b>'+sc[i].grade+'</b>':'<span class="miss" title="未录：'+sc[i].missing.join('、')+'">未录齐</span>')+'</td></tr>').join('')+'<tr class="mean"><td class="n">全班平均</td>'+[...K,'total'].map(k=>'<td>'+mean(k)+'</td>').join('')+'<td></td></tr></tbody></table></div><div class="rub noprint">「未录齐」：还有分项没有分数，现在的总分只是已录部分相加，所以先不给等级。学生确实没参加、要按 0 分算的，到记录单里填 0。等级按 MOE 16 档，仅供参考，上报以分数为准。</div>';
  p.querySelectorAll('[data-i]').forEach(i=>i.onchange=()=>{c.info[i.dataset.i]=i.value.trim();save();});
  p.querySelector('[data-rep]').onclick=()=>{view='report';render();};p.querySelector('[data-print]').onclick=()=>print();p.querySelector('[data-x]').onclick=()=>{download(makeXlsx(gradebookSheets(c)),c.name+'_总成绩_'+ymd()+'.xlsx');toast('已导出到 Excel：总成绩、出勤参与、课堂表现、测试、PBL');};
}
/* ---- 学生报告：每人一页 A4，给家长看，不放工具署名 ---- */
let repSel='all';
function pageReport(p){
  const c=cur(),I=c.info;if(repSel!=='all'&&!c.students.some(s=>s.id===repSel))repSel='all';
  const list=c.students.filter(s=>repSel==='all'||s.id===repSel),part=list.filter(s=>!scoreOf(c,s.id).grade);c.notes=c.notes||{};
  const sheet=s=>{const x=scoreOf(c,s.id),cnt=(kind,k)=>c[kind].filter(t=>typeof(t.scores[s.id]||{})[k]==='number').length,f=v=>v===null?'—':v,tst=k=>'Average of '+cnt('tests',k)+' test(s)　测试平均',pb=k=>'Average of '+cnt('pbls',k)+' project(s)　项目平均';
    const rows=[['Attendance 出勤',10,x.att,(x.lessons?'Present '+x.present+' of '+x.lessons+' lessons'+(x.late?' (late '+x.late+')':'')+'　出勤 '+x.present+'/'+x.lessons+' 节':'')+(x.leave?'<br>Excused '+x.leave+', not counted　请假 '+x.leave+' 节，不计入':''),x.leave],['Participation 参与',10,x.part,'Average of class records　课堂记录平均'],['Listening &amp; Speaking 听说',20,x.ls,tst('ls')],['Reading 认读',15,x.rd,tst('rd')],['Writing 书写',15,x.wr,tst('wr')],['PBL Process 过程',15,x.pr,pb('pr')],['PBL Outcome 成果',15,x.ou,pb('ou')]];
    return '<section class="rep" data-s="'+s.id+'"><h3>Individual Student Report<br><span>学生个人报告　AY '+schoolYear()+'</span></h3>'+
    '<table class="ri">'+[[['Student 姓名',s.name],['Class 班级',c.name]],[['School 学校',I.school],['Term 学期',I.term]],[['Teacher 教师',I.teacher]]].map(r=>'<tr>'+r.map(q=>'<th>'+q[0]+'</th><td dir="auto"'+(r.length===1?' colspan="3"':'')+'>'+esc(q[1]||'')+'</td>').join('')+'</tr>').join('')+'</table>'+
    '<table class="rs"><thead><tr><th>Category 分项</th><th>Max 满分</th><th>Score 得分</th><th>Detail 说明</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r[0]+'</td><td>'+r[1]+'</td><td><b>'+f(r[2])+'</b></td><td>'+(r[2]===null&&!r[4]?'':r[3])+'</td></tr>').join('')+'<tr class="rt"><td>TOTAL 总分</td><td>100</td><td>'+(x.grade?x.total:'—')+'</td><td>GRADE 等级：'+(x.grade||'—')+'</td></tr></tbody></table>'+
    '<h4>Teacher\'s Summary 学期评语 <button class="link noprint" data-auto'+(c.notes[s.id]===undefined?' hidden':'')+'>恢复自动评语</button></h4><div class="note" contenteditable="plaintext-only" spellcheck="false" dir="auto">'+esc(c.notes[s.id]===undefined?autoNote(s.name,x):c.notes[s.id])+'</div>'+
    '<div class="sig"><span>Teacher Signature 教师签名</span><span>Date 日期</span></div></section>';};
  p.innerHTML='<div class="head noprint"><button data-back>← 总成绩</button><h2>学生报告</h2>'+secret+'<span class="sp"></span><select data-who aria-label="选择学生"><option value="all">全班 '+c.students.length+' 人，每人一页</option>'+c.students.map((s,i)=>'<option value="'+s.id+'">'+(i+1)+'. '+esc(s.name)+'</option>').join('')+'</select><button class="primary" data-print>打印 / 存为 PDF</button></div>'+
    '<div class="rub noprint" style="margin:0 0 14px">点评语可以直接改。学校、教师、学期在「总成绩」页填写。要存成 PDF，在打印窗口把打印机选成「另存为 PDF」。'+(part.length?'<br><span class="miss">有 '+part.length+' 人成绩未录齐，报告上暂不显示总分和等级：'+part.slice(0,6).map(s=>esc(s.name)).join('、')+(part.length>6?' 等':'')+'</span>':'')+'</div>'+list.map(sheet).join('');
  p.querySelector('[data-back]').onclick=()=>{view='final';render();};p.querySelector('[data-print]').onclick=()=>print();
  const w=p.querySelector('[data-who]');w.value=repSel;w.onchange=()=>{repSel=w.value;render();};
  p.querySelectorAll('.rep').forEach(r=>{const id=r.dataset.s,s=c.students.find(q=>q.id===id),nt=r.querySelector('.note'),b=r.querySelector('[data-auto]'),auto=autoNote(s.name,scoreOf(c,id));
    nt.oninput=()=>{const v=nt.innerText.trim();if(v&&v!==auto)c.notes[id]=v;else delete c.notes[id];b.hidden=c.notes[id]===undefined;touchLedger();};
    nt.onblur=()=>{if(!nt.innerText.trim())nt.textContent=auto;};
    b.onclick=()=>{delete c.notes[id];nt.textContent=auto;b.hidden=true;touchLedger();};});
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name.replace(/[\\/:*?"<>|]/g,'-');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}

/* ---- 备份 ---- */
function backup(){data.dirty=[];data.lastBackup=ymd();save();download(new Blob([JSON.stringify({app:'starboard',v:3,savedAt:new Date().toISOString(),data})],{type:'application/json'}),'星课堂备份_'+ymd()+'.json');renderBar();toast('备份文件在「下载」文件夹里，建议再放一份到 U 盘或网盘',null,7000);}
function restore(){const f=document.createElement('input');f.type='file';f.accept='.json,application/json';f.onchange=async()=>{let d;try{d=JSON.parse(await f.files[0].text());if(d.app!=='starboard'||!Array.isArray(d.data.classes)||!d.data.classes.every(c=>c.students&&c.lessons&&c.tests&&c.pbls))throw 0;}catch(e){return toast('这不是星课堂的备份文件');}
  const go=()=>{if(data.classes.length)try{localStorage.setItem(KEY_PREV,JSON.stringify(data));}catch(e){}data=upgrade(d.data);data.active=Math.min(data.active||0,data.classes.length-1);data.dirty=data.dirty||[];view='board';sel={tests:null,pbls:null};save();document.querySelectorAll('.modal').forEach(m=>m.remove());render();toast('已恢复 '+data.classes.length+' 个班');};
  data.classes.length?ask('用备份里的 '+d.data.classes.length+' 个班（'+d.savedAt.slice(0,10)+'）替换这台电脑上现有的 '+data.classes.length+' 个班？\n\n'+data.classes.map(c=>c.name).join('、')+' 现有的成绩会被换掉。',go,'替换',true):go();};f.click();}

/* ---- 名单 ---- */
function preview(ta,box){const r=parseNames(ta.value);box.innerHTML=r.names.length?'<div class="sm" style="margin-top:6px"><b style="color:var(--star)">识别到 '+r.names.length+' 人</b>'+(r.stripped?'　<span class="dim">学号已自动去掉</span>':'')+'</div><div class="names">'+r.names.map(n=>'<span dir="auto">'+esc(n)+'</span>').join('')+'</div>':'';return r.names;}
function openSetup(){
  const first=!data.classes.length;if(first){const a=$('#app');if(a)a.remove();if(pip)pip.close();}
  document.querySelectorAll('.modal[data-setup]').forEach(x=>x.remove());
  const m=modal('<h1>'+(first?'⭐ 星课堂':'新建班级')+'</h1>'+(first?'<p class="subt">课堂奖励与成绩一体化工具</p>':'')+'<p class="dim">名单只贴一次，以后每天打开就能用。</p><label class="f">班级名称</label><input data-n placeholder="6A"><label class="f">学生名单：一行一个名字，可以从 Excel 直接复制</label><textarea placeholder="Khalifa Al Mansoori&#10;Fatima Al Zaabi&#10;Ahmed Al Nuaimi"></textarea><div data-pv></div><div class="row">'+(first?'':'<button data-c>取消</button>')+'<button class="primary" data-ok>保存班级</button></div>'+(first?'<div class="row" style="justify-content:center;gap:18px"><button class="link" style="flex:none" data-r>从备份恢复</button><button class="link" style="flex:none" data-g>使用说明</button><button class="link" style="flex:none" data-sf>🔒 数据安全 Data Privacy</button></div>':'')+'<div class="byline">Designed by Dr. Zhou Fang · 2027年全新升级版</div>');
  m.dataset.setup=1;if(first)m.style.background='var(--bg)';
  const ta=m.querySelector('textarea'),pv=m.querySelector('[data-pv]');ta.oninput=()=>preview(ta,pv);
  if(first){m.querySelector('[data-r]').onclick=restore;m.querySelector('[data-g]').onclick=guide;m.querySelector('[data-sf]').onclick=safety;}else m.querySelector('[data-c]').onclick=m.close;
  m.querySelector('[data-ok]').onclick=()=>{const n=m.querySelector('[data-n]').value.trim(),l=preview(ta,pv);if(!n)return toast('请填班级名称，比如 6A');if(!l.length)return toast('请贴上学生名单，一行一个名字');data.classes.push(newClass(n,l));data.active=data.classes.length-1;view='board';sel={tests:null,pbls:null};save();m.close();render();};
}
function openEdit(){
  const c=cur();let list=c.students.map(s=>({id:s.id,name:s.name}));
  const m=modal('<h1>改名单</h1><p class="dim">改拼写不影响星星和成绩。</p><label class="f">班级名称</label><input data-n value="'+esc(c.name)+'"><label class="f">学生</label><div class="elist"></div><label class="f">加学生：一行一个名字，加在最后</label><textarea style="height:74px"></textarea><div class="row"><button data-c>取消</button><button class="primary" data-ok>保存</button></div><div class="byline">Designed by Dr. Zhou Fang · 2027年全新升级版</div>');
  const box=m.querySelector('.elist'),draw=()=>{box.replaceChildren(...list.map((x,i)=>{const r=el('<div class="er"><i>'+(i+1)+'</i><input dir="auto"><button class="danger" title="移出名单">移出</button></div>');const q=r.querySelector('input');q.value=x.name;q.oninput=()=>x.name=q.value;r.querySelector('button').onclick=()=>{list.splice(i,1);draw();};return r;}));};draw();
  m.querySelector('[data-c]').onclick=m.close;
  m.querySelector('[data-ok]').onclick=()=>{
    const add=parseNames(m.querySelector('textarea').value).names,keep=list.filter(x=>x.name.trim()),ids=new Set(keep.map(x=>x.id)),gone=c.students.filter(s=>!ids.has(s.id));
    if(!keep.length&&!add.length)return toast('名单不能是空的');
    const go=()=>{const by=Object.fromEntries(c.students.map(s=>[s.id,s]));c.name=m.querySelector('[data-n]').value.trim()||c.name;c.students=[...keep.map(x=>{by[x.id].name=x.name.trim();return by[x.id];}),...add.map(newStu)];save();m.close();render();if(add.length&&c.lessons.length)toast('新加的学生：之前的 '+c.lessons.length+' 节课按「未入班」处理，不计入成绩',null,7000);};
    gone.length?ask('把 '+gone.map(s=>s.name).join('、')+' 移出名单？\n移出后，成绩和星星不再显示，也不能找回。',go,'移出',true):go();
  };
}
function openReset(){
  const c=cur(),m=modal('<h1>重置「'+esc(c.name)+'」</h1><button class="wide" data-a style="margin-top:12px">清空星星榜上的星星和警告<br><span class="dim sm">成绩册不动，等级也一起清零，可撤销</span></button><button class="wide" data-b style="margin-top:8px">开始新学期<br><span class="dim sm">名单保留，清空全部成绩。请先导出 Excel</span></button><button class="wide danger" data-d style="margin-top:8px">删除这个班<br><span class="sm">名单和成绩都删掉</span></button><button class="wide danger" data-w style="margin-top:8px">删除本机全部数据 Delete all data<br><span class="sm">所有班级都删干净，不留副本。换电脑或离职时用</span></button><button class="wide" data-c style="margin-top:8px">取消</button>');m.firstChild.style.maxWidth='460px';
  const prev=()=>{try{localStorage.setItem(KEY_PREV,JSON.stringify(data));}catch(e){}};
  m.querySelector('[data-c]').onclick=m.close;
  m.querySelector('[data-a]').onclick=()=>{snap(c);clearBoard(c,false);save();m.close();render();toast('星星榜已清空',['撤销',undo]);};
  m.querySelector('[data-b]').onclick=()=>ask('清空「'+c.name+'」这学期的全部成绩：'+c.lessons.length+' 节课、'+c.tests.length+' 次测试、'+c.pbls.length+' 次 PBL？\n\n请确认已经导出 Excel。',()=>{prev();c.lessons=[];c.tests=[];c.pbls=[];c.notes={};c.hist=[];clearBoard(c,false);c.info.term='';touchLedger();m.close();view='board';render();toast('新学期开始，名单已保留');},'清空成绩',true);
  m.querySelector('[data-w]').onclick=()=>ask('删除这台电脑上的全部数据：'+data.classes.length+' 个班（'+data.classes.map(x=>x.name).join('、')+'）的名单、星星和所有成绩？\n\n删除后无法恢复，本机不留副本。还需要的话，请先备份到文件。',()=>ask('最后确认：真的全部删除吗？',()=>{if(pip)pip.close();[KEY,KEY_PREV,KEY_OLD,KEY+'.guide',KEY+'.guide2','starboard.guideSeen','cls.roster'].forEach(k=>localStorage.removeItem(k));location.reload();},'全部删除',true),'继续',true);
  m.querySelector('[data-d]').onclick=()=>ask('删除「'+c.name+'」？名单、星星和全部成绩都会删掉，不能撤销。',()=>{prev();data.classes.splice(data.active,1);data.active=0;view='board';save();m.close();render();},'删除',true);
}
/* ---- 数据安全说明：给学校领导看，每一句都要与实际做法一致；改功能时记得回来核对 ---- */
function safety(){
  const m=modal('<div class="hello dp"><button data-x>Close 关闭</button><h1>🔒 Data Privacy &amp; Security <small>数据安全说明</small></h1><p><b>No login. No registration. Student data stays on this computer.</b><br>免登录，免注册，学生数据只留在这台电脑上。</p></div><ol class="steps"><li><b>No login, no registration</b> <i>免登录、免注册</i><br><span>Neither teachers nor students create an account. No email, phone number or password is ever requested.</span><br><span class="zh">老师和学生都不用注册，不收集邮箱、电话和密码。</span></li><li><b>Stored on this computer only</b> <i>只存在这台电脑上</i><br><span>Class lists, attendance, stars and marks are saved only in this browser on this computer.</span><br><span class="zh">名单、考勤、星星和成绩，只保存在本机的这个浏览器里。</span></li><li><b>Nothing is uploaded</b> <i>不上传任何数据</i><br><span>There is no online database. The page is technically blocked from sending data to any website.</span><br><span class="zh">没有线上数据库，网页已被设置为不能向外发送数据。</span></li><li><b>No tracking, no ads, no AI</b> <i>无追踪、无广告、无 AI</i><br><span>No cookies, analytics or advertising. Student data is not shared with any third party or AI service.</span><br><span class="zh">不用 cookie，不做统计，学生数据不交给第三方或 AI。</span></li><li><b>Minimal data</b> <i>只记教学需要的</i><br><span>Only student names and classroom records. No ID numbers, photos or contact details are requested.</span><br><span class="zh">只有姓名和课堂记录，不要求填写证件号、照片和联系方式。</span></li><li><b>The teacher is in control</b> <i>由老师掌握</i><br><span>Backup, Excel and PDF files are created only when the teacher chooses. All data can be deleted at any time: ⋯ → Reset.</span><br><span class="zh">备份和导出都由老师自己操作，也可以随时全部删除。</span></li><li><b>Works offline</b> <i>可以离线使用</i><br><span>An offline version runs with no internet. Online, the website only delivers the page; its host may log a visit (e.g. IP address), never student data.</span><br><span class="zh">有离线版。用网址打开，网站可能记录 IP，但接触不到学生数据。</span></li><li><b>Good practice for teachers</b> <i>老师请注意</i><br><span>Lock the computer when you leave, and keep backup files private. Data is not encrypted, so anyone using this computer account could see it.</span><br><span class="zh">数据没有加密，离开时请锁屏；备份文件不要外传。</span></li></ol><div class="byline">星课堂 · Designed by Dr. Zhou Fang</div>','guide safety');
  m.style.zIndex=30;m.querySelector('[data-x]').onclick=m.close;
}
function guide(){
  const m=modal('<div class="hello"><h1>⭐ 欢迎使用「星课堂」全新升级版</h1><p>课堂奖励与成绩一体化工具：点名、奖励、测试、PBL、期末总成绩，一个网页全部搞定。'+(returning?'<br><b>就是您用过的星星榜，现在更强了。原来的班级和星星都在。</b>':'')+'</p></div><h2 class="gh">1 分钟看懂怎么用</h2><ol class="steps"><li><b>上课：点「▶ 开始上课」</b><br><span>顶上会一直显示「● 上课中」。忘了按也没关系，直接点名字，就自动开始。</span></li><li><b>点名：点一下名字 = ✓ 出勤</b><br><span>左上角：缺勤 → 迟到 → 请假（有假条才算，不扣分）。其他人点「其余全部出勤」。</span></li><li><b>给星：点过名以后，再点名字 = ⭐</b><br><span>卡片上是今天的星，每满 10 颗升一级。右上角 ⚠ 是警告，会弹出原因；奖励的原因点 ▼。都可以不选。想分组，点「👥 分组」。</span></li><li><b>投影：点「⛶ 全屏」；放 PPT：点「⧉ 悬浮」</b><br><span>悬浮小窗一直浮在 PPT 上面，不用时点「收起」。星课堂的网页不要关。</span></li><li><b>下课：点「■ 下课」，记入成绩册</b><br><span>参与分默认 7 分，你只改突出的几个。星星是奖励，几颗星算优秀由你定。</span></li><li><b>测试和 PBL：做一次，记一次</b><br><span>一学期一次也行，两次也行，自动取平均，空着的不扣分。用键盘方向键移动，可以全屏填写。</span></li><li><b>期末：打开「总成绩」</b><br><span>全班总成绩可以打印或导出 Excel；点「学生报告」，每个学生一页，评语自动写好，可以改。</span></li><li><b>成绩只存在这台电脑的这个浏览器里</b><br><span>换电脑或清理浏览器就没了。看到「⋯」上有红点，就点「备份到文件」。</span></li></ol><button class="primary wide">进入星课堂</button>','guide');
  m.style.zIndex=30;m.querySelector('button').onclick=()=>{m.close();try{localStorage.setItem(KEY+'.guide2','1');}catch(e){}};
}

const returning=!!(localStorage.getItem(KEY)||localStorage.getItem(KEY_OLD));
const seen=localStorage.getItem(KEY+'.guide2'),fresh=!localStorage.getItem(KEY)&&!!localStorage.getItem(KEY_OLD);
if(load())render();else openSetup();
if(!seen)guide();
if(fresh&&data.classes.length)toast('已把旧版的 '+data.classes.length+' 个班带过来，旧版数据没有改动',null,7000);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
