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
window.addEventListener('storage',e=>{if(e.key===LOCK){locked=!!e.newValue;return lockView();}if(e.key===KEY&&!e.newValue)return location.reload();if(e.key===KEY&&e.newValue){data=upgrade(JSON.parse(e.newValue));if(data.classes.length)render();else openSetup();}});

/* ---- 弹层 ---- */
function modal(html,cls){const m=el('<div class="modal"><div class="panel '+(cls||'')+'" role="dialog" aria-modal="true">'+html+'</div></div>');document.body.appendChild(m);m.close=()=>m.remove();return m;}
function ask(msg,yes,label,danger){const m=modal('<p style="white-space:pre-line;font-size:15px"></p><div class="row"><button data-n>取消</button><button data-y class="primary"></button></div>');m.firstChild.style.maxWidth='440px';m.style.zIndex=30;m.querySelector('p').textContent=msg;const y=m.querySelector('[data-y]');y.textContent=label||'确定';if(danger)y.style.background=y.style.borderColor='var(--warn)';m.querySelector('[data-n]').onclick=m.close;y.onclick=()=>{m.close();yes();};y.focus();}
let toastT;
function toast(msg,btn,ms){document.querySelectorAll('.toast').forEach(x=>x.remove());const t=el('<div class="toast" role="status"><span></span></div>');t.firstChild.textContent=msg;if(btn){const b=el('<button></button>');b.textContent=btn[0];b.onclick=()=>{t.remove();btn[1]();};t.appendChild(b);}document.body.appendChild(t);clearTimeout(toastT);toastT=setTimeout(()=>t.remove(),ms||4500);}
function menu(anchor,items){closeMenu();const m=el('<div class="menu"></div>');items.forEach(i=>{if(i==='-')return m.appendChild(el('<hr>'));if(i.t)return m.appendChild(el('<div class="t">'+esc(i.t)+'</div>'));const b=el('<button></button>');b.textContent=i[0];if(i[2])b.className=i[2];b.onclick=()=>{closeMenu();i[1]();};m.appendChild(b);});document.body.appendChild(m);const r=anchor.getBoundingClientRect();m.style.left=Math.max(6,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(6,Math.min(r.bottom+4,innerHeight-m.offsetHeight-8))+'px';setTimeout(()=>document.addEventListener('pointerdown',outside),0);return m;}
const outside=e=>{if(!e.target.closest('.menu'))closeMenu();};
function closeMenu(){document.querySelectorAll('.menu').forEach(m=>m.remove());document.removeEventListener('pointerdown',outside);}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeMenu();closeWhy(document);}});

/* ---- 锁屏：老师离开电脑时用，学生点什么都没反应。只写中文，不放图标。
   状态单独存一个键，刷新、重开、另一个标签页都还锁着。解锁用老师自己设的 3 位数字；忘了密码就答一道看得懂中文才会的题（九个词点出同类的三个），再设新的 ---- */
const LOCK=KEY+'.lock', PIN=KEY+'.pin', pinOf=()=>localStorage.getItem(PIN)||'';
let locked=!!localStorage.getItem(LOCK)&&!!pinOf(), miss=0, waitTo=0;
const BANK=[['水果','葡萄 菠萝 荔枝 樱桃 草莓 柠檬'],['动物','乌龟 松鼠 蜘蛛 鳄鱼 孔雀 狐狸'],['家具','衣柜 书架 沙发 茶几 板凳'],['乐器','钢琴 吉他 琵琶 二胡 古筝 笛子'],['职业','律师 记者 裁缝 司机 会计 演员'],['身体部位','膝盖 肩膀 眉毛 手腕 脚趾 额头'],['天气','打雷 冰雹 台风 闪电 大雾']].map(x=>[x[0],x[1].split(' ')]);
const docs=()=>pip?[document,pip.document]:[document];
function guard(w){
  for(const t of ['pointerdown','mousedown','touchstart','click','dblclick','auxclick','contextmenu','keydown','beforeinput','paste','drop','dragstart'])w.addEventListener(t,e=>{
    if(t==='keydown'){const x=w.document.querySelector('.lkbox');if(x&&x.key&&x.key(e)){e.stopImmediatePropagation();e.preventDefault();return;}}
    if(!locked||(e.target.closest&&e.target.closest('.lk'))||e.key==='Escape')return;
    e.stopImmediatePropagation();
    if(t!=='keydown'||!(/^(F\d+|Tab)$/.test(e.key)||e.ctrlKey||e.altKey||e.metaKey))e.preventDefault();
    if(t==='click')docs().forEach(d=>{const b=d.querySelector('.unl');if(b){b.classList.remove('hey');void b.offsetWidth;b.classList.add('hey');}});
  },{capture:true,passive:false});
}
guard(window);
function lockNow(d){if(pinOf())return setLock(true);if(d!==document&&pill)setPill(false);setPin(d,()=>setLock(true));}
function setLock(v){
  locked=v;miss=0;try{v?localStorage.setItem(LOCK,'1'):localStorage.removeItem(LOCK);}catch(e){}
  lockView();
}
function lockView(){
  closeMenu();if(gm)gm.f.inert=locked;docs().forEach(d=>{closeWhy(d);const q=d.querySelector('.lkbox');if(q)q.close();if(d.activeElement&&d.activeElement.blur)d.activeElement.blur();});
  document.querySelectorAll('.toast').forEach(t=>t.remove());if(locked)view='board';if(data.classes.length)render();
}
function unlBtn(d){const b=el('<button class="unl lk primary">解锁</button>',d);b.onclick=()=>{if(d!==document&&pill)setPill(false);askUnlock(d);};return b;}
function lkBox(d,html){
  const old=d.querySelector('.lkbox');if(old)old.close();
  const m=el('<div class="lkbox lk"><div><h1></h1><h2></h2>'+html+'<p></p><div class="lkf"><button data-n>取消</button></div></div></div>',d);let tm,idle;
  m.close=()=>{clearTimeout(tm);clearTimeout(idle);m.remove();};m.querySelector('[data-n]').onclick=m.close;
  m.live=()=>{clearTimeout(idle);idle=setTimeout(m.close,30000);};
  m.wait=()=>{const n=Math.ceil((waitTo-Date.now())/1000),p=m.querySelector('p');m.classList.toggle('off',n>0);if(n>0){p.textContent='不对。请等 '+n+' 秒';tm=setTimeout(m.wait,250);}else if(p.textContent.startsWith('不对。请等'))p.textContent='';};
  m.wrong=free=>{miss++;if(miss>=free)waitTo=Date.now()+Math.min(60,10*(miss-free+1))*1000;};
  d.body.appendChild(m);m.live();return m;
}
// 数字键盘：鼠标、触摸屏、电脑键盘都能输；屏幕上只显示圆点
function pinBox(d,title,sub,done){
  const m=lkBox(d,'<div class="dots"><i></i><i></i><i></i></div><div class="lkw pad"></div>');let v='';
  const show=()=>m.querySelectorAll('.dots i').forEach((x,i)=>x.classList.toggle('on',i<v.length));
  m.say=(t,q,e)=>{m.querySelector('h1').textContent=t;m.querySelector('h2').textContent=q||'';m.querySelector('p').textContent=e||'';};
  const put=k=>{if(Date.now()<waitTo&&locked)return;m.live();if(k==='←')v=v.slice(0,-1);else if(v.length<3){if(!v)m.querySelector('p').textContent='';v+=k;}show();if(v.length===3){const x=v;v='';setTimeout(()=>{show();if(m.isConnected)done(x,m);},130);}};
  m.querySelector('.pad').append(...['1','2','3','4','5','6','7','8','9','','0','←'].map(k=>{const b=el(k?'<button></button>':'<span></span>',d);b.textContent=k;if(k)b.onclick=()=>put(k);return b;}));
  m.key=e=>{if(e.ctrlKey||e.altKey||e.metaKey)return false;if(/^[0-9]$/.test(e.key)){if(!e.repeat)put(e.key);return true;}if(e.key==='Backspace'){put('←');return true;}if(e.key==='Escape'){m.close();return true;}return false;};
  m.say(title,sub);return m;
}
function setPin(d,then){
  let a='';const T=pinOf()?'新的解锁密码':'先设一个解锁密码',S='3 个数字，以后随时可以改';
  pinBox(d,T,S,(x,m)=>{
    if(!a){a=x;return m.say('再输一次','两次一样才算设好');}
    if(x!==a){a='';return m.say(T,S,'两次不一样，请重新设');}
    try{localStorage.setItem(PIN,x);}catch(e){return m.say(T,S,'没有保存成功');}
    m.close();miss=0;waitTo=0;then?then():toast('锁屏密码设好了');});
}
function askUnlock(d){
  const m=pinBox(d,'请输入密码','',(x,m)=>{if(x===pinOf()){m.close();waitTo=0;setLock(false);toast('已解锁');}else{m.wrong(3);m.say('请输入密码','',waitTo>Date.now()?'':'密码不对');m.wait();}});
  const f=el('<button class="link">忘记密码</button>',d);f.onclick=()=>askWords(d);m.querySelector('.lkf').appendChild(f);m.wait();
}
function askWords(d){
  const m=lkBox(d,'<div class="lkw"></div>'),w=m.querySelector('.lkw');
  const deal=()=>{const c=shuffle(BANK).slice(0,3),pick=c.map(x=>shuffle(x[1]).slice(0,3)),ans=new Set(pick[0]),on=new Set();
    m.querySelector('h1').textContent=c[0][0]==='身体部位'?'请点出三个身体部位':'请点出三种'+c[0][0];m.querySelector('h2').textContent='答对就能设新密码';
    w.replaceChildren(...shuffle(pick.flat()).map(t=>{const b=el('<button></button>',d);b.textContent=t;b.onclick=()=>{if(Date.now()<waitTo)return;m.live();on.has(t)?on.delete(t):on.add(t);b.classList.toggle('on',on.has(t));
      if(on.size===3){if([...on].every(x=>ans.has(x))){m.close();waitTo=0;setLock(false);setPin(d);}else{m.wrong(1);deal();m.wait();}}};return b;}));};
  deal();m.wait();
}

/* ---- 看板动作 ---- */
function snap(c,lesson){const o={st:{},gm:c.giftMode,gi:c.giftIcon,since:c.since,on:c.on||0,draft:c.draft,gs:[...c.gs],gv:c.gv,...(c.tmp?{tid:c.tmp.id,tgs:[...c.tmp.gs]}:{})};c.students.forEach(s=>o.st[s.id]=[s.star,s.bank,s.warn,s.att,s.why||[],s.wt||[],s.tr||[]]);if(lesson)o.lesson=lesson;c.hist.push(o);if(c.hist.length>80)c.hist.shift();}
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
  const c=cur();if(locked||!c||!c.on||!c.since||c.since>=ymd()||asked.has(c.id+c.since))return;
  if(!hasMarks(c)){c.on=0;c.since='';save();return render();}
  asked.add(c.id+c.since);
  const m=modal('<h1>'+md(c.since)+' 的课还没有下课</h1><p style="margin:8px 0 14px">「'+esc(c.name)+'」那天的点名和星星还在星星榜上。先把那节课记完，再开始今天的课。</p><button class="primary wide" data-a>把 '+md(c.since)+' 的课记完</button><button class="wide" data-b style="margin-top:8px">先不记，回到那节课</button><button class="wide" data-d style="margin-top:8px">那节课不记成绩，直接清空</button>');m.firstChild.style.maxWidth='460px';
  m.querySelector('[data-a]').onclick=()=>{m.close();finish();};m.querySelector('[data-b]').onclick=m.close;m.querySelector('[data-d]').onclick=()=>{m.close();wipe();};
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&view==='board'&&$('#grid')&&!document.querySelector('.modal'))stale();});
const hasMarks=c=>c.students.some(s=>s.star||s.warn||s.att>=0);
function act(id,type){
  const c=cur(),s=c.students.find(x=>x.id===id); if(!s) return;
  if(outNow(s)) return type==='star'?comeBack(s):0;            // 外出的学生：点一下名字就是回来了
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
// 整组加星：在教室的每人一颗；缺勤、请假、正在外出、还没点名的不加
function groupStar(...gs){
  const c=cur(),G=gsOf(c);if(!c.on)return;
  const R=gs.map(g=>{const m=c.students.filter(s=>gOf(c,s)===g);return {g,here:m.filter(s=>(s.att===0||s.att===2)&&!outNow(s)),un:m.filter(s=>s.att<0).length};}),A=R.filter(r=>r.here.length),un=R.reduce((a,r)=>a+r.un,0);
  if(!A.length)return toast(un?'先点名，再给整组加星':'这一组今天没有人在教室');
  snap(c);A.forEach(r=>{r.here.forEach(s=>s.star++);G[r.g]=(G[r.g]||0)+1;});lastText=A.map(r=>teams(c)[r.g].n).join('、')+' 整组 +⭐';save();renderBoards();
  const up=A.flatMap(r=>r.here).filter(s=>totOf(s)%10===0);
  [view==='board'&&document,pip&&!pill&&pip.document].forEach(d=>{if(!d)return;const run=k=>k<A.length?teamShow(d,A[k].g,A[k].here,G[A[k].g],()=>run(k+1)):up.length&&levelUp(d,up);run(0);});   // 并列冠军：一组一组地放
  if(un)toast('这一组有 '+un+' 人还没点名，没有给他们加');
}
/* ---- 磁铁游戏：另一个网页文件，和星课堂放在同一个文件夹，全屏开在星课堂上面。
   只把组的颜色和组名传过去，不传学生名字和成绩；它只传回哪几组是冠军，加不加星由老师点 ---- */
const GAME='中文磁铁游戏世界.html';let gm=null,played='';
const playKey=c=>[c.id,c.on,c.tmp?c.tmp.id:''].join();
const gameTeams=c=>c.on&&c.gon?teamsOf(c).filter(t=>t.i>=0&&t.m.some(s=>!away(s.att))):[];
function openGame(){
  const c=cur(),T=gameTeams(c);if(gm||locked)return;
  if(T.length<2)return toast('至少要有 2 个组，才能比赛');
  if(c.students.every(s=>s.att<0))return toast('先点名，再开始游戏');
  closeMenu();closeWhy(document);
  const local=location.protocol==='file:',root=document.documentElement,was=!!document.fullscreenElement,f=document.createElement('iframe'),m=el('<div class="gamebox"><p>正在打开游戏…'+(location.protocol==='file:'?'':'<br>第一次要下载，请等一会儿。')+'</p><button>回到星课堂</button></div>');let t=0,ok=false;
  const fail=()=>{if(!ok)m.querySelector('p').innerHTML=local?'没有打开游戏。<br>请把「'+GAME+'」和星课堂放在同一个文件夹里，文件名不要改。<br>如果是下载的压缩包，请先全部解压，再打开星课堂。':'没有打开游戏。<br>请检查网络，再点一次「🧲 磁铁游戏」。';};
  const close=()=>{clearTimeout(t);removeEventListener('message',on);m.remove();gm=null;if(!was&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});};
  const on=e=>{
    if(e.source!==f.contentWindow||(!local&&e.origin!==location.origin)||!e.data)return;const d=e.data;
    if(d.m==='ready'){ok=true;clearTimeout(t);m.classList.add('ok');played=playKey(c);if($('#roll')&&view==='board')renderRoll();e.source.postMessage({teams:T.map(x=>({i:x.i,n:x.n}))},local?'*':location.origin);f.focus();}
    else if(locked)return;
    else if(d.m==='full'){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(root.requestFullscreen)root.requestFullscreen().catch(()=>{});}
    else if(d.m==='exit')close();
    else if(d.m==='star'&&Array.isArray(d.win)){
      const w=T.map(x=>x.i).filter(i=>d.win.includes(i));close();
      if(cur().id!==c.id||!cur().on||!w.length)return toast('这节课已经下课了，没有加星');
      setTimeout(()=>groupStar(...w),was?120:600);}                       // 等退出全屏、画面排好，再放加星效果
  };
  m.querySelector('button').onclick=close;f.title='中文磁铁游戏世界';f.allow='autoplay';f.onload=()=>{clearTimeout(t);if(!ok)t=setTimeout(fail,3000);};t=setTimeout(fail,local?30000:90000);
  addEventListener('message',on);f.src=encodeURI(GAME)+'#star';m.appendChild(f);document.body.appendChild(m);gm={f,close};
  if(!was&&root.requestFullscreen)root.requestFullscreen().then(()=>{if(!gm&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});}).catch(()=>{});
}
/* ---- 临时外出：点卡片左下角 🚪，选原因就开始计时；回来再点一下名字。出勤不变，原因不显示在卡片上 ---- */
const LONG=10*6e4, mmss=ms=>{const n=Math.max(0,Math.floor(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
function outMenu(doc,anchor,id){
  closeWhy(doc);const s=cur().students.find(x=>x.id===id),n=(s.tr||[]).length;
  const m=el('<div class="why o"><div class="wt"><b dir="auto"></b><span>🚪 外出 Hall pass</span><button data-close aria-label="关闭">✕</button></div><div class="wl">'+OUT.map(x=>'<button data-k="'+x[0]+'">'+x[1]+'<small>'+x[2]+'</small></button>').join('')+'</div><div class="wo">点原因就开始计时。回来时，再点一下名字。'+(n?'<b>这节课已经出去过 '+n+' 次。</b>':'')+'</div></div>',doc);
  m.querySelector('b').textContent=s.name.split(/\s+/)[0];popAt(doc,m,anchor);
  m.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{closeWhy(doc);goOut(id,b.dataset.k);});
}
function goOut(id,k){
  const c=cur(),s=c.students.find(x=>x.id===id);if(!s||!c.on||s.att<0||away(s.att)||outNow(s))return;
  snap(c);s.tr=[...(s.tr||[]),{k,t:Date.now(),e:0}];lastText=s.name.split(/\s+/)[0]+' 外出了';save();renderBoards();
}
function comeBack(s){
  const c=cur(),n=s.name.split(/\s+/)[0];snap(c);s.tr=s.tr.map((e,i)=>i===s.tr.length-1?{...e,e:Date.now()}:e);const m=outMin(s.tr[s.tr.length-1]);
  lastText=n+' 回来了';save();renderBoards();toast(n+' 回来了'+(m?'，外出 '+m+' 分钟':''),['撤销',undo]);
}
function openTrips(){
  const c=cur(),now=c.students.flatMap(s=>(s.tr||[]).map(e=>[s,e])).sort((a,b)=>a[1].t-b[1].t);
  const all=c.students.map(s=>{const a=[...c.lessons.flatMap(l=>(l.rec[s.id]||{}).tr||[]),...tripRec((s.tr||[]).filter(e=>e.e))].concat(outNow(s)?[{m:0}]:[]);return [s,a.length,a.reduce((q,e)=>q+(e.m||0),0)];}).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]||b[2]-a[2]);
  const m=modal('<h1>🚪 外出记录 · '+esc(c.name)+'</h1><p class="dim">这里有外出原因，请不要投影</p><div class="trs"><h3>这节课</h3>'+(now.length?now.map(([s,e])=>'<div class="pr"><span class="pn" dir="auto">'+esc(s.name)+'</span><span class="sm">'+clock(e.t)+'</span><span class="sm">'+outName(e.k)+'</span><b class="sm">'+(e.e?(outMin(e)?outMin(e)+' 分钟':'时间太长，不计'):'<i class="ol">还在外面</i>')+'</b></div>').join(''):'<p class="dim">还没有人外出。</p>')+
    '<h3>这学期</h3>'+(all.length?all.map(([s,n,t])=>'<div class="pr"><span class="pn" dir="auto">'+esc(s.name)+'</span><b class="sm">'+n+' 次</b><span class="sm">'+(t?'一共 '+t+' 分钟':'')+'</span></div>').join(''):'<p class="dim">还没有记录。</p>')+'</div><button class="primary wide" data-x style="margin-top:12px">关闭</button>');
  m.firstChild.style.maxWidth='560px';m.querySelector('[data-x]').onclick=m.close;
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
  m.querySelector('b').textContent=s.name.split(/\s+/)[0];popAt(doc,m,anchor,o.auto);
  m.querySelectorAll('[data-t]').forEach(b=>{b.classList.toggle('on',b.dataset.t===t);b.onclick=()=>whyMenu(doc,anchor,id,b.dataset.t);});
  m.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>whyMenu(doc,anchor,id,'w',{e:+b.dataset.e}));
  m.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.k,x=WHY[t].find(q=>q[0]===k),on=!has.includes(k),now=t==='w'?(on?[k]:[]):on?[...has,k]:has.filter(q=>q!==k);   // 警告原因单选，再点一次取消
    if(t==='w')setWarns(s,W.map((e,i)=>i===ei?{h:e.h,k:now}:e));else s.why=[...now,...(s.why||[]).filter(q=>q[0]==='w')];
    closeWhy(doc);if(o.rec)return o.done();
    save();lastText=s.name.split(/\s+/)[0]+' '+(t==='s'?'⭐ ':'⚠ ')+(on?x[1]:'已取消原因');renderBoards();if(o.done)o.done();
    if(on&&t==='s')[view==='board'&&document,pip&&!pill&&pip.document].forEach(d=>{const e=d&&d.querySelector('.stu[data-id="'+id+'"]');if(!e)return;const q=e.getBoundingClientRect(),f=el('<div class="fx five said">'+x[1]+' <small>'+x[2]+'</small></div>',d);d.body.appendChild(f);f.style.left=Math.max(f.offsetWidth/2+5,Math.min(q.left+q.width/2,d.documentElement.clientWidth-f.offsetWidth/2-5))+'px';f.style.top=q.top+q.height/2+'px';setTimeout(()=>f.remove(),1900);});
  });
}
function popAt(doc,m,anchor,auto){
  doc.body.appendChild(m);
  const w=doc.documentElement.clientWidth,h=doc.documentElement.clientHeight,r=anchor.getBoundingClientRect(),up=r.bottom+m.offsetHeight+6>h;
  m.style.left=Math.max(5,Math.min(r.right-m.offsetWidth,w-m.offsetWidth-5))+'px';m.style.top=Math.max(5,up?Math.min(r.top-m.offsetHeight-4,h-m.offsetHeight-5):r.bottom+4)+'px';
  m.querySelector('[data-close]').onclick=()=>closeWhy(doc);
  let tm;const later=()=>{clearTimeout(tm);tm=setTimeout(()=>closeWhy(doc),3000);};
  if(auto){later();m.onpointerenter=()=>clearTimeout(tm);m.onpointerleave=later;}
  const out=e=>{if(!m.contains(e.target))closeWhy(doc);};m.off=()=>{clearTimeout(tm);doc.removeEventListener('pointerdown',out,true);};setTimeout(()=>m.isConnected&&doc.addEventListener('pointerdown',out,true),0);
}
function closeWhy(doc){doc.querySelectorAll('.why').forEach(m=>{m.off&&m.off();m.remove();});}
function allHere(){const c=cur();if(!c.students.some(s=>s.att<0))return;if(!hasMarks(c))c.since=ymd();const was=c.on;snap(c);if(!was)c.on=Date.now();c.students.forEach(s=>{if(s.att<0)s.att=0;});lastText='其余都到了';save();was?renderBoards():render();}

/* ---- 得星的效果：1 颗飘星，5 颗连发，满 10 颗升级 ---- */
function effect(doc,s,kind){
  const card=doc.querySelector('.stu[data-id="'+s.id+'"]');if(!card)return;
  const r=card.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,put=(h,ms)=>{const e=el(h,doc);doc.body.appendChild(e);setTimeout(()=>e.remove(),ms);return e;};
  card.classList.add(kind==='one'||kind==='team'?'hit1':'hit5');
  if(kind==='one') return put('<div class="fx fly'+(kind==='team'?' near':'')+'" style="left:'+x+'px;top:'+y+'px">⭐<b>+1</b></div>',950);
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
/* ---- 整组加星的全屏效果：平时「群星成字」，每满 5 次「舞龙」。
   不挡操作：点一下任何地方就停，那一下照样有效 ---- */
const CHEER=[['好','hǎo'],['棒','bàng'],['赞','zàn'],['强','qiáng']];
const TCOL=['#ff5a70','#4aa3ff','#3ddc84','#ffd23f','#b58aff','#ff9a3d'];
const starPath=(g,x,y,r,a=0,k=.45)=>{g.beginPath();for(let i=0;i<10;i++){const q=a+i*.62832,d=i%2?r*k:r;g[i?'lineTo':'moveTo'](x+Math.sin(q)*d,y-Math.cos(q)*d);}g.closePath();};
const ease=x=>x<=0?0:x>=1?1:1-Math.pow(1-x,3), easeIO=x=>x<=0?0:x>=1?1:x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
function teamShow(doc,i,here,n,next){
  if(doc.stopShow)doc.stopShow();
  if(doc.hidden)return;
  const win=doc.defaultView,W=doc.documentElement.clientWidth,H=doc.documentElement.clientHeight,U=Math.min(W,H),dpr=Math.min(2,win.devicePixelRatio||1),still=win.matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cv=el('<canvas class="tshow" aria-hidden="true"></canvas>',doc);cv.width=W*dpr;cv.height=H*dpr;doc.body.appendChild(cv);const g=cv.getContext('2d');g.scale(dpr,dpr);
  const mid=e=>{const r=e&&e.getBoundingClientRect();return r?[r.left+r.width/2,r.top+r.height/2]:[W/2,H/2];};
  const o={doc,g,W,H,U,col:TCOL[i],name:teams(cur())[i].n,n,left:5-n%5,m:here.map(s=>({n:s.name.split(/\s+/)[0],p:mid(doc.querySelector('.stu[data-id="'+s.id+'"]'))})),goal:mid(doc.querySelector('.team.g'+i+' .gc'))};
  const S=n%5===0?dragonShow(o):charShow(o);
  let end=false,t0=0;const stop=()=>{if(end)return;end=true;cv.remove();doc.stopShow=null;doc.removeEventListener('pointerdown',skip,true);},skip=()=>{stop();setTimeout(()=>doc.stopShow||(next&&next()),80);};   // 点一下跳过：有人升级，照样提示
  doc.stopShow=stop;setTimeout(()=>end||doc.addEventListener('pointerdown',skip,true),0);
  const draw=now=>{
    if(end||!cv.isConnected)return stop();
    t0=t0||now;const t=now-t0,T=still?1900:S.T;if(t>=T){stop();if(next)next();return;}
    g.clearRect(0,0,W,H);const a=Math.min(1,t/300,(T-t)/450);
    const b=g.createRadialGradient(W/2,H*.46,0,W/2,H*.46,Math.hypot(W,H)*.55);b.addColorStop(0,'#1d1a56');b.addColorStop(1,'#05051c');g.globalAlpha=a*.93;g.fillStyle=b;g.fillRect(0,0,W,H);
    g.globalAlpha=a;S.draw(still?S.hold:t,a);win.requestAnimationFrame(draw);};
  win.requestAnimationFrame(draw);
}
const label=(g,s,x,y,f,c,w=900)=>{g.font=w+' '+f+'px "Segoe UI","Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=f*.22;g.strokeStyle='rgba(5,5,28,.85)';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y);};
/* 群星成字：每个组员飞出一颗带名字的星，围成一圈，一起把汉字拼出来，最后飞进组名旁边的星星数 */
function charShow(o){
  const {doc,g,W,H,U,col,m}=o,[ch,py]=CHEER[(o.n-1)%5],size=Math.min(H*.58,W*.52),cx=W/2,cy=H*.48,R=Math.random;
  const c=doc.createElement('canvas'),Q=300;c.width=c.height=Q;const q=c.getContext('2d',{willReadFrequently:true});q.font='900 '+Q*.86+'px "Microsoft YaHei","Segoe UI",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(ch,Q/2,Q*.53);
  const px=q.getImageData(0,0,Q,Q).data,all=[];for(let y=0;y<Q;y+=2)for(let x=0;x<Q;x+=2)if(px[(y*Q+x)*4+3]>128)all.push([x,y]);
  const N=Math.min(760,Math.max(320,Math.round(size*1.9))),pts=[];                       // 均匀取点：先打乱，再挑互相隔得开的
  {const gap=Math.sqrt(all.length*4/N)*.86,G=new Map(),key=(a,b)=>a*1000+b;for(const p of shuffle(all)){const a=Math.floor(p[0]/gap),b=Math.floor(p[1]/gap);let ok=true;for(let i=-1;i<2&&ok;i++)for(let j=-1;j<2&&ok;j++)for(const z of G.get(key(a+i,b+j))||[])if(Math.hypot(z[0]-p[0],z[1]-p[1])<gap){ok=false;break;}if(!ok)continue;const k=key(a,b);G.has(k)?G.get(k).push(p):G.set(k,[p]);pts.push(p);}}
  const rx=Math.min(W*.41,size*1.12),ry=Math.min(H*.4,size*.68),fs=Math.max(12,Math.min(U*.045,34,W/(m.length+3)*.5,H*.7/Math.ceil(m.length/2)*.4));
  const nr=Math.ceil(m.length/2);
  m.forEach((s,k)=>{const rt=k<nr,j=rt?k:k-nr,z=rt?nr:m.length-nr,v=z<2?0:(j/(z-1)-.5)*Math.min(2,.62*z),a=rt?v:Math.PI-v;s.a=a;s.d=k*45;g.font='800 '+fs+'px "Segoe UI","Microsoft YaHei",sans-serif';const hw=g.measureText(s.n).width/2+8;s.q=[Math.max(hw,Math.min(W-hw,cx+Math.cos(a)*rx)),cy+Math.sin(a)*ry];});
  const P=pts.map((p,k)=>({x:cx+(p[0]/Q-.5)*size,y:cy+(p[1]/Q-.5)*size,s:m[k%m.length],d:R()*420,r:size*(.011+R()*.009),b:(R()-.5)*size*.9,w:R()*6.3,c:R()<.45?'#ffe9a0':R()<.72?'#ffffff':col}));
  const at=(s,t)=>{const e=easeIO((t-s.d)/760),mx=(s.p[0]+s.q[0])/2+(s.q[1]-s.p[1])*.25,my=(s.p[1]+s.q[1])/2-(s.q[0]-s.p[0])*.25,u=1-e;return [u*u*s.p[0]+2*u*e*mx+e*e*s.q[0],u*u*s.p[1]+2*u*e*my+e*e*s.q[1]];};
  const T=3900,out=3150;
  return {T,hold:2400,draw(t,a){
    const z=easeIO((t-out)/560),go=(x,y)=>[x+(o.goal[0]-x)*z,y+(o.goal[1]-y)*z],full=ease((t-1700)/350),beat=1+.05*Math.max(0,Math.sin((t-1750)/170))*Math.max(0,1-(t-1750)/900)*(t>1750);
    // 拼好的一瞬间：一圈光散开
    if(t>1750&&t<2500){const k=(t-1750)/750;g.globalAlpha=a*(1-k)*.9;g.strokeStyle=col;g.lineWidth=size*.05*(1-k)+1;g.beginPath();g.ellipse(cx,cy,rx*(.55+k*.9),ry*(.55+k*.9),0,0,6.3);g.stroke();}
    const h=g.createRadialGradient(cx,cy,0,cx,cy,size*.8);h.addColorStop(0,col);h.addColorStop(1,'rgba(0,0,0,0)');g.globalAlpha=a*full*(1-z)*.5;g.fillStyle=h;g.fillRect(0,0,W,H);
    if(full&&z<1){g.globalAlpha=a*full*(1-z)*.88;g.font='900 '+size*.86*beat+'px "Microsoft YaHei","Segoe UI",sans-serif';g.textAlign='center';g.textBaseline='middle';const w=g.createLinearGradient(0,cy-size*.45,0,cy+size*.45);w.addColorStop(0,'#ffe27a');w.addColorStop(1,'#ff9f1a');g.lineJoin='round';g.lineWidth=size*.03;g.strokeStyle='#fff3c4';g.strokeText(ch,cx,cy+size*.03);g.fillStyle=w;g.fillText(ch,cx,cy+size*.03);}
    for(const p of P){const u=(t-p.s.d-640-p.d)/620;if(u<=0)continue;const e=ease(u),[sx,sy]=p.s.q,dx=p.x-sx,dy=p.y-sy,L=Math.hypot(dx,dy)||1,bend=Math.sin(e*3.1416)*p.b;
      let x=sx+dx*e-dy/L*bend,y=sy+dy*e+dx/L*bend;x=cx+(x-cx)*beat;y=cy+(y-cy)*beat;[x,y]=go(x,y);
      g.globalAlpha=a*(u<1?.9:.72+.28*Math.sin(t/140+p.w))*(1-z*.6);g.fillStyle=p.c;starPath(g,x,y,p.r*(1+(1-e)*.7)*(1-z*.5),p.w+t/900);g.fill();}
    for(const s of m){if(t<s.d)continue;
      for(let k=7;k>=0;k--){const [x,y]=at(s,t-k*26),[X,Y]=go(x,y);g.globalAlpha=a*(k?.32*(1-k/8):1)*(1-z);g.fillStyle=k?col:'#ffd23f';starPath(g,X,Y,fs*(k?.62*(1-k/11):.8+.08*Math.sin(t/120+s.a)),t/500);g.fill();}
      const [x,y]=go(...at(s,t));g.globalAlpha=a*(1-z);label(g,s.n,x,y+fs*1.35,fs,'#fff',800);}
    g.globalAlpha=a*full*(1-z);label(g,py,cx,Math.max(size*.09,cy-size*.55),size*.13,'#ffe9a8',800);
    const k=ease((t-700)/400);g.globalAlpha=a*k*(1-z);label(g,o.name+'  ⭐×'+o.n,cx,H*.93-U*.028,U*.052,'#fff');label(g,o.left===1?'下一次，龙就来了！':'再得 '+o.left+' 次，召唤中国龙',cx,H*.93+U*.03,Math.max(12,U*.032),'#ffd968',700);
  }};
}
/* 舞龙：龙身每一节是一个组员的名字，追着一颗星游过全屏 */
const shade=(c,k)=>{const v=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)).map(x=>Math.round(k<0?x*(1+k):x+(255-x)*k));return 'rgb('+v.join()+')';};
function dragonShow(o){
  const {g,W,H,U,m}=o,R=Math.max(17,Math.min(H*.07,W*.075,66)),fs=Math.max(12,R*.62),col=o.col,dark=shade(col,-.45),deep=shade(col,-.68),lite=shade(col,.45);
  g.font='900 '+fs+'px "Segoe UI","Microsoft YaHei",sans-serif';
  const gap=Math.max(R*2.5,...m.map(s=>g.measureText(s.n).width+R*.75)),body=R*3.3+gap*m.length,tail=R*5,len=body+tail,total=W+len+R*9,T=Math.min(8200,Math.max(5600,total/(W*.42)*1000));
  const amp=Math.min(H*.2,W*.3),wl=Math.max(W*.62,R*13),cy=H*.47;
  // 沿着波浪走，按实际路程取点，龙身才不会忽长忽短
  const X0=-len-R*4,tab=[];{let d=0,py=null;for(let x=X0;x<W+R*14;x+=4){const y=cy+Math.sin(x/wl*6.2832)*amp*(.8+.2*Math.sin(x/wl*2.1));if(py!==null)d+=Math.hypot(4,y-py);tab.push([d,x,y]);py=y;}}
  const D=tab[tab.length-1][0],at=s=>{s=Math.max(0,Math.min(D-.01,s));let a=0,b=tab.length-1;while(b-a>1){const c=(a+b)>>1;tab[c][0]<=s?a=c:b=c;}const p=tab[a],q=tab[b],k=(s-p[0])/(q[0]-p[0]||1);return [p[1]+(q[1]-p[1])*k,p[2]+(q[2]-p[2])*k,Math.atan2(q[2]-p[2],q[1]-p[1])];};
  const s0=tab.find(p=>p[1]>=-R*3)[0],s1=D-R*4+0,end=tab.find(p=>p[1]>=W)[0]+len;
  const rad=d=>d<body?R*(d<R*2?.86+.14*d/(R*2):1):R*Math.max(.1,1-Math.pow((d-body)/tail,1.15));   // d：离龙头多远
  const sp=[],Z=Math.random,cloud=Array.from({length:7},(_,k)=>({x:(k+.5)/7*W+Z()*60-30,y:H*(k%2?.13+Z()*.12:.74+Z()*.1),r:U*(.05+Z()*.035),v:.012+Z()*.02}));
  let pt=0;
  return {T,hold:T*.5,draw(t,a){
    const f=t/T,head=s0+(end-s0)*f,dt=Math.min(50,t-pt);pt=t;
    // 祥云
    for(const c of cloud){const x=((c.x-t*c.v*1.6)%(W+c.r*8)+W+c.r*8)%(W+c.r*8)-c.r*4;g.globalAlpha=a*.34;g.strokeStyle='#ffd968';g.lineWidth=c.r*.13;g.lineCap='round';
      for(const [dx,dy,r,q] of [[0,0,1,1],[1.5,.25,.72,1],[-1.45,.3,.66,-1]]){g.beginPath();for(let k=0;k<=26;k++){const w=k/26,an=-2.6+w*8.2,rr=c.r*r*(1-w*.78);g[k?'lineTo':'moveTo'](x+dx*c.r+Math.cos(an)*rr*q,c.y+dy*c.r+Math.sin(an)*rr);}g.stroke();}
      g.beginPath();g.moveTo(x-c.r*2.6,c.y+c.r*1.02);g.quadraticCurveTo(x,c.y+c.r*1.22,x+c.r*2.7,c.y+c.r*1.02);g.stroke();}
    const P=d=>head-d<0?null:tabAt(head-d);function tabAt(s){return at(s);}
    // 洒下的星星
    if(dt>0)for(let k=0;k<2;k++){const d=Z()*len,p=P(d);if(p&&p[0]>-20&&p[0]<W+20)sp.push({x:p[0],y:p[1]+(Z()-.5)*R*2.2,vx:(Z()-.7)*60,vy:20+Z()*60,l:0,r:R*(.1+Z()*.17),w:Z()*6});}
    for(let k=sp.length;k--;){const q=sp[k];q.l+=dt/1000;if(q.l>1.3){sp.splice(k,1);continue;}q.x+=q.vx*dt/1000;q.y+=q.vy*dt/1000;g.globalAlpha=a*(1-q.l/1.3)*(.6+.4*Math.sin(t/60+q.w));g.fillStyle=k%3?'#ffe08a':'#fff';starPath(g,q.x,q.y,q.r,q.w+t/500);g.fill();}
    g.globalAlpha=a;
    // 尾巴
    const tp=P(len-R*.6);if(tp){g.save();g.translate(tp[0],tp[1]);g.rotate(tp[2]+Math.PI);for(const [an,l] of [[-.75,2],[-.36,2.7],[0,3.1],[.36,2.7],[.75,2]]){const w=an+Math.sin(t/160+an*3)*.13;g.save();g.rotate(w);g.fillStyle=an%.72?'#ffb52e':'#ffdc6b';g.beginPath();g.moveTo(-R*.2,-R*.2);g.quadraticCurveTo(R*l*.55,-R*.52,R*l,0);g.quadraticCurveTo(R*l*.5,R*.3,-R*.2,R*.2);g.fill();g.restore();}g.restore();}
    // 背鳍
    for(let d=len-R*1.2;d>R*1.3;d-=R*.82){const p=P(d);if(!p)continue;const r=rad(d),h=r*1.72+Math.sin(t/130+d/R)*r*.09;g.save();g.translate(p[0],p[1]);g.rotate(p[2]);g.fillStyle='#ffb52e';g.beginPath();g.moveTo(r*.46,-r*.8);g.quadraticCurveTo(-r*.05,-r*1.25,-r*.5,-h);g.quadraticCurveTo(-r*.55,-r*1.1,-r*.42,-r*.8);g.fill();g.restore();}
    // 龙身：先描边，再上色，再画鳞片和肚皮
    const dots=[];for(let d=len-R*.4;d>=0;d-=Math.max(3,R*.13)){const p=P(d);if(p)dots.push([p[0],p[1],rad(d),p[2],d]);}
    const run=(c,k,oy)=>{g.fillStyle=c;for(const q of dots){g.beginPath();g.arc(q[0]-Math.sin(q[3])*q[2]*oy,q[1]+Math.cos(q[3])*q[2]*oy,q[2]*k,0,6.3);g.fill();}};
    run(deep,1.09,0);run(col,.98,0);run('#ffd968',.42,.5);run(col,.62,-.02);run(lite,.2,-.62);
    for(let d=len-R*1.5,k=0;d>R*1.4;d-=R*.5,k++){const p=P(d);if(!p)continue;const r=rad(d);g.save();g.translate(p[0],p[1]);g.rotate(p[2]);g.strokeStyle=dark;g.globalAlpha=a*.75;g.lineWidth=Math.max(1,r*.055);for(const y of k%2?[-.52,-.08]:[-.74,-.3,.14]){g.beginPath();g.arc(r*.12,y*r,r*.25,1.75,4.53);g.stroke();}
      g.globalAlpha=a*.55;g.strokeStyle='#b06a00';g.beginPath();g.moveTo(0,r*.56);g.lineTo(-r*.06,r*.88);g.stroke();g.restore();}
    g.globalAlpha=a;
    // 名字牌：始终正着，方便认
    m.forEach((s,k)=>{const p=P(R*3.3+gap*(k+.5));if(!p)return;g.font='900 '+fs+'px "Segoe UI","Microsoft YaHei",sans-serif';const w=g.measureText(s.n).width+fs*.8,h=fs*1.5,b=Math.sin(t/200+k)*R*.05;g.save();g.translate(p[0],p[1]+b);g.rotate(Math.max(-.32,Math.min(.32,p[2]*.45)));g.fillStyle='#fff8e1';g.strokeStyle='#e79a12';g.lineWidth=Math.max(2,R*.08);g.beginPath();g.roundRect(-w/2,-h/2,w,h,h*.42);g.fill();g.stroke();g.fillStyle='#4a2300';g.textAlign='center';g.textBaseline='middle';g.fillText(s.n,0,fs*.04);g.restore();});
    // 前面那颗星
    const st=at(head+R*4.6+Math.sin(t/300)*R*.5),sr=R*(1+.08*Math.sin(t/110)),gl=g.createRadialGradient(st[0],st[1],0,st[0],st[1],sr*3);gl.addColorStop(0,'rgba(255,226,120,.75)');gl.addColorStop(1,'rgba(255,200,60,0)');g.fillStyle=gl;g.fillRect(st[0]-sr*3,st[1]-sr*3,sr*6,sr*6);g.fillStyle='#ffd23f';g.strokeStyle='#fff6cf';g.lineWidth=sr*.1;g.lineJoin='round';starPath(g,st[0],st[1],sr,t/420,.5);g.fill();g.stroke();
    const hp=at(head);g.save();g.translate(hp[0],hp[1]);g.rotate(hp[2]*.8);dragonHead(g,R*1.16,t,{col,dark,deep,lite});g.restore();
    const k=ease(t/500);g.globalAlpha=a*k;label(g,o.name+' 舞龙！',W/2,H*.93-U*.02,U*.07,'#ffd968');label(g,'wǔ lóng　整组第 '+o.n+' 次得星',W/2,H*.93+U*.04,Math.max(12,U*.032),'#fff',700);
  }};
}
/* 龙头：朝右，r 是头的大小 */
function dragonHead(g,r,t,c){
  const S=(f,s,w,d)=>{g.beginPath();d();if(f){g.fillStyle=f;g.fill();}if(s){g.strokeStyle=s;g.lineWidth=w*r;g.stroke();}},open=.2+.1*Math.sin(t/170),M=(x,y)=>g.moveTo(x*r,y*r),L=(x,y)=>g.lineTo(x*r,y*r),Q=(a,b,x,y)=>g.quadraticCurveTo(a*r,b*r,x*r,y*r),B=(a,b,d,e,x,y)=>g.bezierCurveTo(a*r,b*r,d*r,e*r,x*r,y*r);
  g.lineJoin='round';g.lineCap='round';
  // 鬃毛
  [[-1.1,2.5],[-.72,2.9],[-.36,3],[0,2.8],[.36,2.9],[.72,2.6],[1.08,2.1]].forEach(([an,l],k)=>{g.save();g.rotate(an+Math.sin(t/150+k)*.07);S(k%2?'#ffd34d':'#ff9d1f','#8a4300',.045,()=>{M(.1,-.42);Q(-l*.5,-.62,-l,.08+.1*Math.sin(t/130+k));Q(-l*.45,.2,.1,.42);});g.restore();});
  // 角
  for(const [k,cc] of [[.16,'#d98a10'],[0,'#ffe08a']]){g.save();g.translate(k*r,k*-.1*r);S(cc,'#7a4300',.05,()=>{M(-.05,-.78);B(-.35,-1.5,-1.1,-1.75,-1.75,-2.15);B(-1.5,-1.75,-1.3,-1.62,-1.12,-1.5);B(-1.4,-1.45,-1.75,-1.45,-2.05,-1.5);B(-1.5,-1.15,-.85,-1.1,-.5,-.66);g.closePath();});g.restore();}
  // 下巴和胡子
  g.save();g.translate(-.1*r,.35*r);g.rotate(open);
  for(let k=0;k<4;k++)S(k%2?'#ffd34d':'#ff9d1f','#8a4300',.04,()=>{const x=.1+k*.32,w=Math.sin(t/140+k)*.12;M(x-.16,.42);Q(x-.35+w,1,x-.5+w,1.45-k*.12);Q(x+.1+w,1,x+.2,.42);});
  S(c.col,c.deep,.07,()=>{M(-.3,-.1);B(-.3,.55,.4,.72,1.1,.58);B(1.6,.5,1.9,.3,1.92,.1);Q(1.6,.16,1.3,.14);Q(.5,.12,.2,-.2);g.closePath();});
  S('#b3162c',null,0,()=>{M(.15,-.12);Q(.6,.2,1.6,.17);Q(.9,-.05,.3,-.4);g.closePath();});
  S('#ff6f86','#a3142a',.03,()=>{M(.4,-.02);B(.9,.1,1.4,-.12,2.05,.02+.08*Math.sin(t/90));B(1.6,.22,1,.24,.4,.12);g.closePath();});
  for(const x of [.95,1.25,1.55])S('#fff','#7d7d8a',.02,()=>{M(x-.1,.15);L(x+.02,-.12);L(x+.13,.16);g.closePath();});
  g.restore();
  // 头和上颚
  S(c.col,c.deep,.07,()=>{M(-.95,.1);B(-1.05,-.6,-.6,-1.05,.05,-1.02);B(.45,-1,.62,-.78,.85,-.62);B(1.2,-.62,1.5,-.95,1.9,-.82);B(2.32,-.66,2.4,-.2,2.12,.02);B(1.75,.22,1.3,.1,.95,.16);B(.55,.24,.35,.5,-.05,.72);B(-.5,.86,-.92,.6,-.95,.1);g.closePath();});
  S('#ffd968',null,0,()=>{M(2.1,-.02);B(1.75,.18,1.3,.06,.95,.12);B(.6,.18,.4,.42,.05,.6);B(.25,.28,.6,.02,1,-.04);B(1.4,-.08,1.8,-.02,2.1,-.02);g.closePath();});
  for(const [x,y] of [[1.02,.13],[1.3,.1],[1.58,.12],[1.84,.1]])S('#fff','#7d7d8a',.02,()=>{M((x-.1),y-.04);L(x+.03,y+(x>1.7?.34:.22));L(x+.12,y-.04);g.closePath();});
  // 鼻子
  S(c.lite,c.deep,.05,()=>{g.arc(1.92*r,-.62*r,.27*r,0,6.3);});S(c.deep,null,0,()=>{g.ellipse(1.99*r,-.58*r,.1*r,.07*r,.5,0,6.3);});
  // 脸颊
  S(null,c.dark,.05,()=>{M(-.35,.42);Q(-.05,.3,0,.02);});S(null,c.dark,.05,()=>{M(-.62,.3);Q(-.32,.14,-.3,-.14);});
  // 眼睛和眉毛
  S('#fff',c.deep,.06,()=>{g.ellipse(.42*r,-.5*r,.33*r,.36*r,.1,0,6.3);});S('#1a1030',null,0,()=>{g.arc(.53*r,-.46*r,.19*r,0,6.3);});S('#fff',null,0,()=>{g.arc(.6*r,-.54*r,.07*r,0,6.3);});
  S('#ffb52e','#8a4300',.045,()=>{M(.86,-.82);B(.5,-1.12,.1,-1.02,-.5,-1.22+.05*Math.sin(t/160));B(-.2,-.9,-.1,-.8,.12,-.74);B(.4,-.86,.62,-.82,.86,-.82);g.closePath();});
  // 长须
  for(const [y,k] of [[-.3,0],[-.18,2]])S(null,k?'#ffb52e':'#ffe08a',.1,()=>{const w=Math.sin(t/190+k)*.3;M(2.05,y);B(2.7,y+.2+w,2.2,1.1-w,1.35-k*.2,1.25+w+k*.12);B(.8,1.35+w,.5,1.7-w,-.1-k*.2,1.6+w);});
}
function undo(){
  [document,pip&&pip.document].forEach(d=>d&&d.stopShow&&d.stopShow());
  const c=cur(),o=c.hist[c.hist.length-1];
  if(!o) return toast('没有可撤销的操作');
  const go=()=>{c.hist.pop();c.students.forEach(s=>{const v=o.st[s.id];if(v){[s.star,s.bank,s.warn,s.att]=v;s.why=v[4]||[];s.wt=v[5]||[];s.tr=v[6]||[];}});c.giftMode=o.gm;c.giftIcon=o.gi;c.since=o.since;c.on=o.on===undefined?(hasMarks(c)?1:0):o.on;c.draft=o.draft||{};if(o.tmp){c.tmp=o.tmp;c.gon=o.gon;}if(o.gs&&o.gv===c.gv)c.gs=o.gs;if(c.tmp&&o.tid===c.tmp.id)c.tmp.gs=o.tgs;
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
  grid.classList.toggle('tight',(best.h||(H-gap*(best.r-1))/best.r)<(small?50:T.length?68:60));
  grid.classList.toggle('mini',(best.h||(H-gap*(best.r-1))/best.r)<36);
  grid.style.setProperty('--fs',Math.max(small?12:14,Math.min(best.s,small?22:36))+'px');
  const mk=s=>{
    const p=s.name.split(/\s+/);let cls='stu';
    const ou=outNow(s);if(ou)cls+=' is-out'+(Date.now()-ou.t>LONG?' long':'');else if(s.att===1)cls+=' is-abs';else if(s.att===3)cls+=' is-leave';else if(s.warn)cls+=' has-warn'+(s.warn>=3?' warn3':'');else if(s.att===2)cls+=' is-late';else if(s.star)cls+=' has-star';if(s.att<0)cls+=' no-roll';else if(s.att===0)cls+=' is-here';
    if(cnt[first(s)]>1)cls+=' dup'; if(lastHit&&lastHit.id===s.id)cls+=' pop';
    const e=el('<div class="'+cls+'" tabindex="0" role="button"><div class="nm" dir="auto"></div><div class="rest" dir="auto"></div><div class="tally"></div><button class="cb a"></button><button class="cb w" title="记一次警告">⚠</button></div>',doc);
    e.querySelector('.nm').textContent=p[0]; if(s.warn>=3)e.querySelector('.nm').appendChild(el('<span class="w3">⚠3</span>',doc));
    const rest=e.querySelector('.rest');rest.textContent=p.slice(1).join(' ');if(p.length<2||(small&&cnt[first(s)]<2))rest.hidden=true;
    e.title=s.name;e.dataset.id=s.id;const ty=e.querySelector('.tally'),lv=lvOf(s);ty.textContent=ou?'':tallyOf(s,true);
    if(ou){ty.append(el('<span class="ow"><i>🚪</i><b>OUT</b><b class="ot" data-t="'+ou.t+'">'+mmss(Date.now()-ou.t)+'</b></span>',doc));e.title=s.name+'：正在外出，回来了就点一下';e.onclick=()=>act(s.id,'star');e.onkeydown=v=>{if(v.key==='Enter'||v.key===' '){v.preventDefault();act(s.id,'star');}};e.querySelectorAll('.cb').forEach(x=>x.remove());return e;}
    if(lv&&!away(s.att))ty.prepend(el('<span class="lv lv'+Math.min(lv,5)+'">'+(lv>=5?'👑':'')+'LV'+lv+'</span>',doc));
    if(totOf(s)&&!away(s.att))e.appendChild(el('<div class="xp" title="再得 '+(10-totOf(s)%10)+' 颗升到 LV'+(lv+1)+'"><i style="width:'+totOf(s)%10*10+'%"></i></div>',doc));
    const a=e.querySelector('.a');a.textContent={0:'✓',2:'⏰',3:'📝'}[s.att]||'🚫';a.title=['还没点名，点一下记缺勤','已出勤，点一下改为缺勤','缺勤，点一下改为迟到','迟到，点一下改为请假','请假，点一下改为出勤'][s.att+1];
    if((s.star||s.warn)&&!away(s.att)){const y=el('<button class="cb y" title="选原因（可不选）" aria-label="选原因">▼</button>',doc);if((s.why||[]).length){y.classList.add('has');e.title+='\n'+['s','w'].map(t=>whyText(s.why,t)).filter(Boolean).join('；');}if(lastMark&&lastMark.id===s.id)y.classList.add('now');y.onclick=v=>{v.stopPropagation();whyMenu(doc,y,s.id);};e.appendChild(y);}
    if(c.on&&(s.att===0||s.att===2)){const o=el('<button class="cb o" title="外出：选原因，开始计时" aria-label="外出">🚪</button>',doc);o.onclick=v=>{v.stopPropagation();outMenu(doc,o,s.id);};e.appendChild(o);}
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
const teamLabel=c=>c.gon?'👥 分组设置':'👥 分组';
function teamBtn(b){
  const c=cur(),has=c.groups.length>0,back=c.tmp?'按临时分组排列':'按固定分组排列',flip=()=>{c.gon=!c.gon;save();render();},T=['🎲 临时分组…（只用这节课）',()=>openTeams(true)],on=c.gon;
  const end=()=>{dropTmp(c);c.gon=has;save();render();},all=on&&!c.on?[['返回全班（分组还留着）',flip]]:[];   // 上课时，「返回全班」是外面单独的按钮
  menu(b,c.tmp?[{t:'现在用的是临时分组：只用这节课，下课自动去掉'},...(on?[]:[[back,flip]]),['调整分组…',()=>openTeams(true)],['改成固定分组（一直保留）',keepTmp],...all,['取消临时分组'+(has?'，回到固定分组':''),end]]
    :has?[{t:'现在用的是固定分组：一直保留'},...(on?[]:[[back,flip]]),['调整分组…',()=>openTeams(false)],...all,T,'-',['取消固定分组',dropTeams,'danger']]
    :[['👥 固定分组…（一直保留）',()=>openTeams(false)],T]);
}
// 一点就回到全班；分好的组还留着，随时能再用
function wholeClass(){
  const c=cur();c.gon=false;save();render();
  toast('已返回全班，分好的组还留着',['回到分组',()=>{const d=cur();if(d.id===c.id&&teams(d).length){d.gon=true;save();render();}}],6000);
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
    box.innerHTML='<div class="sl"><b dir="auto">'+esc(c.name)+'</b>　'+md(ymd())+' 星期'+'日一二三四五六'[new Date().getDay()]+'<br><span>'+(k?'✓ 今天已上 '+k+' 节课，已记入成绩册':'今天还没有上课')+'</span></div><button class="go" data-start>▶ 开始上课</button><div class="sr"><div><button data-team>'+teamLabel(c)+'</button> <button data-tm title="沙漏倒计时"></button> <button data-float title="让星课堂浮在 PPT 上面">'+(pip?'关闭悬浮':'⧉ 悬浮到 PPT 上')+'</button></div><span>直接点名字，也会开始上课</span></div>';
    box.querySelector('[data-start]').onclick=startLesson;box.querySelector('[data-float]').onclick=toggleFloat;const t=box.querySelector('[data-team]');t.onclick=()=>teamBtn(t);box.querySelector('[data-tm]').onclick=()=>tsize(tv==='off'?'card':'off');tpaint();return;
  }
  const n=v=>c.students.filter(s=>s.att===v).length,left=n(-1),ot=c.students.filter(outNow).length,trip=c.students.some(s=>(s.tr||[]).length);
  // 分好组、点完名，老师要做的是带活动：四个考勤数字收成一个，把「游戏」亮出来；这节课玩过一次就不再闪
  const play=gameTeams(c).length>1,done=c.gon&&!left,sum=[['出勤',0],['缺勤',1],['迟到',2],['请假',3]].map(x=>x[0]+' '+n(x[1])).join('，');
  const outs=(trip?'<button class="rc out'+(ot?' on':'')+'" data-trip title="看外出记录">🚪 '+(ot?'外出 <b>'+ot+'</b>':'外出记录')+'</button>':'');
  $('#roll').innerHTML=(done?'<span class="rc here" title="'+sum+'">✓ 到课 <b>'+(n(0)+n(2))+'</b> / '+c.students.length+'</span>':'<span class="rc here">✓ 出勤 <b>'+n(0)+'</b></span><span class="rc abs">🚫 缺勤 <b>'+n(1)+'</b></span><span class="rc late">⏰ 迟到 <b>'+n(2)+'</b></span><span class="rc leave">📝 请假 <b>'+n(3)+'</b></span>')+(done?'':outs+(left?'<span class="rc">未点名 <b>'+left+'</b></span><button data-all>其余全部出勤</button>':''))+(play?'<button data-game class="'+(done?'big':'')+(done&&played!==playKey(c)?' hot':'')+'" style="--t:-'+Date.now()%2600+'ms" title="用这几个组玩中文磁铁游戏">🧲 磁铁游戏</button>':'')+'<button data-team>'+teamLabel(c)+'</button>'+(c.gon?'<button data-back title="不按组排，分好的组还留着">返回全班</button>':'')+(done?outs:'')+'<span class="sp"></span><span class="tip">'+(left===c.students.length?'<b>现在先点名。</b>':'')+''+(done?['点名字：⭐','右上：警告','左下 🚪：外出']:['点名字：第一下 ✓ 出勤，再点 ⭐','左上：缺勤 → 迟到 → 请假','右上：警告','左下 🚪：外出','右下 ▼：原因']).map(x=>'<i>'+x+'</i>').join('　')+'</span>';
  const b=$('#roll [data-all]');if(b)b.onclick=allHere;const t=$('#roll [data-team]');t.onclick=()=>teamBtn(t);const tr=$('#roll [data-trip]');if(tr)tr.onclick=openTrips;const gb=$('#roll [data-game]');if(gb)gb.onclick=openGame;const bk=$('#roll [data-back]');if(bk)bk.onclick=wholeClass;
}

/* ---- 悬浮窗：浏览器自带的「文档画中画」，会一直压在 PPT 放映上面 ---- */
function toggleFloat(){if(pip)pip.close();else openFloat();}
async function openFloat(size,msg){
  if(!('documentPictureInPicture' in window)) return ask('这个浏览器不支持悬浮窗。\n请在电脑上用新版 Chrome 或 Edge 打开星课堂。\n\n不悬浮也能用：放映时按 Alt+Tab 切过来，点完再按一次切回去。',()=>{},'知道了')&&false;
  try{pip=await documentPictureInPicture.requestWindow(size||{width:470,height:590});}catch(e){pip=null;toast('悬浮窗没有打开，请再点一次');return false;}
  pill=false; const st=pip.document.createElement('style');st.textContent=$('style').textContent;pip.document.head.appendChild(st);pip.document.title='星课堂';guard(pip);pip.setInterval(beat,250);
  pip.addEventListener('pagehide',()=>{pip=null;pv='off';renderBar();tdraw();if(view==='board'&&$('#roll'))renderRoll();});pip.addEventListener('resize',()=>{if(!pill)renderFloat();});
  renderFloat();renderBar();if(view==='board'&&$('#roll'))renderRoll();
  toast(msg||'悬浮窗已打开。现在去放映 PPT，它会一直浮在上面；这个网页不要关。',null,7000);return true;
}
function setPill(v){if(!pip)return;if(v)pipSize=[pip.outerWidth,pip.outerHeight];pill=v;try{pip.resizeTo(...(v?[300,100]:(pipSize||[480,620])));}catch(e){}renderFloat();}
function renderFloat(){
  if(!pip||!data.classes.length)return;const d=pip.document,b=d.body,c=cur();b.className='float'+(pill?' pill':'')+(locked?' locked':'');
  if(pill){b.replaceChildren(el('<div class="fb">'+(T.st==='set'?'':'<span data-tm class="tmp"></span>')+'<span class="last"></span>'+(locked?'':'<button data-u title="撤销">↩</button><button data-lock>锁屏</button>')+'<button data-x class="lk'+(locked?'':' primary')+'">展开</button></div>',d));b.querySelector('.last').textContent=locked?'已锁屏':lastText||('⭐ '+c.name);if(locked)b.firstChild.appendChild(unlBtn(d));b.querySelector('[data-x]').onclick=()=>setPill(false);}
  else{
    let g=b.querySelector('.grid');
    if(!g||!!b.querySelector('.unl')!==locked){b.replaceChildren(el('<div class="fb"><b></b><span class="sp"></span><button data-go class="go">▶ 开始上课</button><button data-all>其余全到</button><button data-u>↩ 撤销</button><button data-tm title="沙漏计时"></button><button data-lock>锁屏</button><button data-x class="lk'+(locked?'':' primary')+'">收起</button></div>',d),el('<div class="grid"></div>',d));g=b.querySelector('.grid');b.querySelector('[data-x]').onclick=()=>setPill(true);if(locked){b.querySelectorAll('.fb [data-go],.fb [data-all],.fb [data-u],.fb [data-lock],.fb [data-tm]').forEach(x=>x.style.display='none');b.firstChild.appendChild(unlBtn(d));}}
    b.querySelector('b').textContent=c.name;const al=b.querySelector('[data-all]');al.hidden=!c.on||!c.students.some(s=>s.att<0);al.onclick=allHere;const go=b.querySelector('[data-go]');go.hidden=!!c.on;go.onclick=startLesson;b.querySelector('[data-u]').hidden=!c.on;cards(d,g,true);
  }
  const u=b.querySelector('[data-u]');if(u)u.onclick=undo;const lk=b.querySelector('[data-lock]');if(lk)lk.onclick=()=>lockNow(d);const tb=b.querySelector('button[data-tm]');if(tb)tb.onclick=()=>{pv='big';tdraw();};tdraw();
}

/* ---- 沙漏计时：三种大小——收起（只看工具栏上的时间）、小窗（可以拖）、放大（全屏）；也能放进 PPT 上的悬浮窗。
   几点结束存在本机，刷新也不会断。响铃在开始时就排好，网页最小化了也准时响 ---- */
const TMK=KEY+'.timer';
let T={st:'set',dur:180,left:0,end:0,snd:true,vol:.6,sfx:0}, tv='off', pv='off', tpos=null, turn=false;
const tsave=()=>{try{localStorage.setItem(TMK,JSON.stringify(T));}catch(e){}};
const tleft=()=>T.st==='run'?Math.max(0,T.end-Date.now()):T.st==='pause'?T.left:T.st==='done'?0:T.dur*1000;
const ttext=()=>{const n=Math.ceil(tleft()/1000);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
// 音效：都是自己写的、用电脑现场合成，不带音频文件。三种风格，每种分三段：平时每秒一声；最后 10 秒越来越急；时间到像过关
// 一个音 = [第几秒, 音高, 多长, 响度, 音色, 滑到哪个音高]
let ac=null, out=null, bell=[], ringAt=0;
const WAVE={sin:p=>Math.sin(p),tri:p=>Math.sin(p)-Math.sin(3*p)/9+Math.sin(5*p)/25,sq:p=>(Math.sin(p)+Math.sin(3*p)/3+Math.sin(5*p)/5+Math.sin(7*p)/7)*.8,bar:p=>Math.sin(p)*.8+Math.sin(4*p)*.22,pad:p=>(Math.sin(p)+Math.sin(2.01*p)/2+Math.sin(3*p)/3+Math.sin(4.02*p)/4)*.6};
function synth(ctx,len,notes){
  const R=ctx.sampleRate,b=ctx.createBuffer(1,Math.round(R*len),R),d=b.getChannelData(0);let hp=0;
  for(const [t,f,n,v,w,to] of notes){const s=Math.round(t*R),N=Math.min(d.length-s,Math.round(n*R)),W=WAVE[w];let p=0;
    for(let i=0;i<N;i++){const x=i/N,env=Math.min(1,i/(R*.004))*Math.exp(-4.2*x)*Math.min(1,(1-x)*12);
      if(W){p+=6.28319*(to?f*Math.pow(to/f,x):f)/R;d[s+i]+=v*env*W(p);}
      else{const z=Math.random()*2-1;d[s+i]+=v*(w==='rise'?x*x*Math.min(1,(1-x)*30):env)*(z-hp)*.6;hp=z;}}}   // 沙沙声：hat 短促，rise 越来越响
  let pk=0;for(const q of d)pk=Math.max(pk,Math.abs(q));if(pk>.95)for(let i=0;i<d.length;i++)d[i]*=.95/pk;   // 不破音
  return b;
}
const each=(n,f)=>Array.from({length:n},(_,i)=>f(i)).flat();
const SFX=[
  ['闯关',[[0,1400,.07,.62,'sq'],[1,1050,.07,.62,'sq']],
    [...each(7,i=>[0,.25,.5,.75].map((q,k)=>[i+q,[523,587,659,698,784,880,988][i]*(k%2?1:1.5),k%2?.1:.13,k%2?.42:.56,'sq'])),...each(3,i=>[[7+i,880,.42,.6,'sq'],[7+i,440,.42,.36,'tri'],[7.5+i,1175,.12,.42,'sq'],[7.75+i,1175,.12,.42,'sq']]),
      [10,523,.14,.36,'sq'],[10.12,659,.14,.36,'sq'],[10.24,784,.14,.36,'sq'],[10.36,1047,.3,.38,'sq'],[10.62,784,.14,.34,'sq'],...[523,659,1047,1319].map(f=>[10.76,f,1.5,.17,'sq']),[10.76,131,1.2,.34,'tri'],...each(10,i=>[[10.95+i*.07,[1568,2093,2637,3136][i%4],.16,.09,'sin']])]],
  ['电竞',[[0,0,.05,.5,'hat'],[0,220,.12,.3,'tri',90],[1,0,.05,.42,'hat'],[1,330,.1,.26,'tri',140]],
    [...each(10,i=>[[i,210,.24,.62,'tri',60],[i+.28,180,.2,.42,'tri',60]]),...each(5,i=>[0,.5].map(q=>[i+q,0,.05,.42,'hat'])),...each(3,i=>[0,.25,.5,.75].map(q=>[5+i+q,0,.05,.42,'hat'])),...each(16,i=>[[8+i/8,0,.05,.3+i*.015,'hat']]),...each(3,i=>[[7+i,740,.2,.24,'pad']]),[7,0,3,.55,'rise'],[7,180,3,.16,'pad',720],
      [10,150,1,.6,'sin',34],[10,0,.5,.5,'hat'],...[294,440,587,740].map(f=>[10.02,f,.34,.16,'pad']),...[330,494,659,831].map(f=>[10.36,f,.34,.16,'pad']),...[440,659,880,1109,1760].map(f=>[10.7,f,1.7,.14,'pad']),[10.7,110,1.3,.42,'sin',55],[10.7,0,.9,.32,'hat']]],
  ['泡泡',[[0,520,.09,.5,'sin',1040],[1,390,.09,.5,'sin',780]],
    [...each(10,i=>[0,.25,.5,.75].map((q,k)=>[i+q,[523,587,659,784,880,1047,1175,1319,1568,1760][i]*(k%2?.75:1),.17,k?.32:.46,'bar'])),...each(3,i=>[[7+i,400,.13,.34,'sin',1500]]),
      ...[523,659,784,1047,1319,1568,2093].map((f,i)=>[10+i*.075,f,.4,.34,'bar']),...[1047,1319,1568,2093].map(f=>[10.62,f,1.4,.19,'bar']),[10.62,262,1.1,.3,'tri'],...each(6,i=>[[10.9+i*.11,900+i*260,.09,.17,'sin',1900+i*420]])]]];
const made={};
const parts=(ctx,k)=>made[k+ctx.sampleRate]||(made[k+ctx.sampleRate]=[synth(ctx,2,SFX[k][1]),synth(ctx,12.6,SFX[k][2])]);
function sounds(ctx,to,t0,left){   // 从剩 left 秒排到结束。提前全部排好，网页最小化了也不会乱
  const [tk,tail]=parts(ctx,T.sfx),a=[],put=(buf,when,off,end)=>{const n=ctx.createBufferSource();n.buffer=buf;n.connect(to);n.loop=!!end;n.start(when,off);if(end)n.stop(end);a.push(n);};
  if(left>10){const fr=left%1;put(tk,t0+(fr<.02?0:fr),0,t0+left-10);}
  put(tail,t0+Math.max(0,left-10),Math.max(0,10-left));return a;
}
try{const o=JSON.parse(localStorage.getItem(TMK)||'null');if(o&&o.dur){T={...T,...o};if(!SFX[T.sfx])T.sfx=0;if(T.st==='done'||(T.st==='run'&&T.end<Date.now()))T.st='set';if(T.st!=='set')tv='card';}}catch(e){}
const tvol=()=>{if(out)out.gain.value=T.vol*T.vol;};
function audio(){try{if(!ac){ac=new AudioContext();out=ac.createGain();out.connect(ac.destination);}tvol();return true;}catch(e){return false;}}
function ring(sec){
  hush();if(!audio())return;
  if(ac.state!=='running')ac.resume().then(()=>{if(T.st==='run'&&T.snd)ring(tleft()/1000);}).catch(()=>{});
  bell=sounds(ac,out,ac.currentTime+.03,sec);ringAt=ac.currentTime+sec;
}
function tryout(){                  // 试听：平时 2 秒，最后 3 秒，时间到
  hush();if(!audio())return;ac.resume().catch(()=>{});const t=ac.currentTime+.05,[tk,tail]=parts(ac,T.sfx),n=[tk,tail].map(b=>{const s=ac.createBufferSource();s.buffer=b;s.connect(out);return s;});
  n[0].start(t);n[1].start(t+2,7);bell=n;
}
function hush(){bell.forEach(o=>{try{o.stop();o.disconnect();}catch(e){}});bell=[];ringAt=0;}
// 刷新网页以后，浏览器要等老师点一下才肯出声：第一次点击时把声音接上
document.addEventListener('pointerdown',()=>{if(T.st==='run'&&T.snd&&!bell.length)ring(tleft()/1000);},{once:true});
function trun(ms){T.st='run';T.end=Date.now()+ms;if(T.snd)ring(ms/1000);tsave();tdraw();}
function tstart(sec){T.dur=sec;turn=true;trun(sec*1000);}
function tpause(){T.left=tleft();T.st='pause';hush();tsave();tdraw();}
function tadd(){const l=Math.min(5999e3,tleft()+6e4);if(T.st==='pause'){T.left=l;tsave();tpaint();}else trun(l);}
function tstop(){hush();T.st='set';tsave();tdraw();}
function tdone(){
  T.st='done';tsave();if(T.snd&&!(ac&&ac.state==='running'&&ringAt&&ac.currentTime>=ringAt-.4))ring(0);
  docs().forEach(d=>{d.querySelectorAll('.tup').forEach(x=>x.remove());if(d.querySelector('.tm.big'))return;const e=el('<div class="tup" role="status"><div><small>shíjiān dào</small><b>时间到！</b><span>Time’s up!</span></div></div>',d);d.body.appendChild(e);setTimeout(()=>e.remove(),4000);});
  tdraw();
}
function tsize(v){
  if(v==='big'&&!document.fullscreenElement&&document.documentElement.requestFullscreen){tfs=true;document.documentElement.requestFullscreen().catch(()=>{tfs=false;});}
  if(v!=='big'&&tfs){tfs=false;if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});}
  tv=v;tdraw();
}
let tfs=false;
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&tv==='big'){tfs=false;tv='card';tdraw();}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&tv==='big'&&!document.fullscreenElement)tsize('card');});
async function tfloat(){
  if(!pip&&!await openFloat({width:400,height:360},'悬浮窗已打开，拖到 PPT 的空白处。这个网页不要关'))return;
  if(pill)setPill(false);pv='big';tsize('off');
}
function tback(){pv='off';if(pip&&(pip.innerWidth<430||pip.innerHeight<470))try{pip.resizeTo(490,650);}catch(e){}renderFloat();}
const HG='<svg class="hg" viewBox="0 0 120 160" aria-hidden="true"><defs><clipPath id="hgc"><path d="M27 15H93C93 50 65 62 62.5 80C65 98 93 110 93 145H27C27 110 55 98 57.5 80C55 62 27 50 27 15Z"/></clipPath></defs><path d="M27 15H93C93 50 65 62 62.5 80C65 98 93 110 93 145H27C27 110 55 98 57.5 80C55 62 27 50 27 15Z" fill="rgba(170,205,255,.16)"/><g clip-path="url(#hgc)" fill="#ffc94d"><path class="s1"/><path class="s2"/><path class="s3" d="M60 78V146" stroke="#ffc94d" stroke-width="3" stroke-dasharray="4 3" fill="none"/></g><path d="M27 15H93C93 50 65 62 62.5 80C65 98 93 110 93 145H27C27 110 55 98 57.5 80C55 62 27 50 27 15Z" fill="none" stroke="#dbe8ff" stroke-width="4"/><path d="M36 26C37 44 46 54 52 61" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".55"/><rect x="14" y="4" width="92" height="13" rx="6.5" fill="#d98a1f"/><rect x="14" y="143" width="92" height="13" rx="6.5" fill="#d98a1f"/></svg>';
const tkey=kind=>[kind,T.st,T.snd,T.sfx,!!pip,locked].join();
// 画一个计时器；大小或状态变了才重画，平时只改数字和沙子
function tbox(d,kind,inPip){
  let e=d.querySelector('.tm');if(!kind){if(e)e.remove();return;}
  const key=tkey(kind);if(e&&e.dataset.k===key)return;
  if(e)e.remove();const big=kind==='big';
  e=el('<section class="tm '+kind+' '+T.st+'" role="dialog" aria-label="沙漏计时"><div class="tmh"><b>⏳ 沙漏计时</b><span class="sp"></span>'+(big?'<button data-small'+(inPip?' class="lk"':'')+'>'+(inPip?'回到星课堂':'缩小')+'</button>':'<button data-big>放大</button><button data-off>收起</button>')+'</div>'+
    (T.st==='set'?'<div class="tmq">'+[1,2,3,5,10,15].map(n=>'<button data-q="'+n+'"><b>'+n+'</b> 分钟</button>').join('')+'</div><div class="tmi"><input data-m inputmode="numeric" maxlength="2" aria-label="分"><span>分</span><input data-s inputmode="numeric" maxlength="2" aria-label="秒"><span>秒</span><button class="tgo" data-go>开始</button></div>'
    :'<div class="tmb">'+HG+'<div class="tmt">'+(T.st==='done'?'<small>shíjiān dào</small><b class="tmd up">时间到！</b><span>Time’s up!</span>':'<b class="tmd"></b><span>'+(T.st==='pause'?'暂停了':'')+'</span>')+'</div></div><div class="tmc">'+(T.st==='done'?'<button class="tgo" data-re>再来一次</button><button data-stop>重新设时间</button>':(T.st==='run'?'<button class="tgo" data-pause>暂停</button>':'<button class="tgo" data-cont>继续</button>')+'<button data-add>＋1 分钟</button><button data-re>重新开始</button><button data-stop>结束</button>')+'</div>')+
    '<div class="tmf"><button data-snd title="声音开或关">'+(T.snd?'🔊':'🔇')+'</button><label>音量<input type="range" data-vol min="0" max="100" value="'+Math.round((T.snd?T.vol:0)*100)+'"></label>'+'</div>'+(T.st==='set'?'<div class="tmf sfx"><span>音效</span>'+SFX.map((x,i)=>'<button data-x="'+i+'" title="选这种音效，听一听"'+(i===T.sfx?' class="on"':'')+'>'+x[0]+'</button>').join('')+'</div>':'')+(inPip?'':'<div class="tmf"><button data-pip>⧉ 悬浮到 PPT 上</button></div>')+'</section>',d);
  e.dataset.k=key;const on=(q,f)=>{const x=e.querySelector(q);if(x)x.onclick=f;};
  on('[data-small]',()=>inPip?tback():tsize('card'));on('[data-big]',()=>tsize('big'));on('[data-off]',()=>tsize('off'));on('[data-pip]',tfloat);
  on('[data-pause]',tpause);on('[data-cont]',()=>trun(T.left));on('[data-add]',tadd);on('[data-re]',()=>tstart(T.dur));on('[data-stop]',tstop);
  e.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{T.sfx=+b.dataset.x;if(!T.snd){T.snd=true;if(T.vol<.05)T.vol=.6;}tsave();tdraw();tryout();});on('[data-snd]',()=>{T.snd=!T.snd;if(T.snd&&T.vol<.05)T.vol=.6;if(!T.snd)hush();else if(T.st==='run')ring(tleft()/1000);tvol();tsave();tdraw();});
  const V=e.querySelector('[data-vol]');V.oninput=()=>{const on=T.snd;T.vol=V.value/100;T.snd=T.vol>0;tvol();if(!on&&T.snd&&T.st==='run')ring(tleft()/1000);docs().forEach(x=>{x.querySelectorAll('[data-vol]').forEach(q=>{if(q!==V)q.value=V.value;});x.querySelectorAll('[data-snd]').forEach(q=>q.textContent=T.snd?'🔊':'🔇');x.querySelectorAll('.tm').forEach(q=>q.dataset.k=tkey(q.classList.contains('big')?'big':'card'));});};
  V.onchange=()=>{tsave();if(T.snd&&T.st!=='run')tryout();};
  e.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>tstart(+b.dataset.q*60));
  const M=e.querySelector('[data-m]'),S=e.querySelector('[data-s]');
  if(M){M.value=Math.floor(T.dur/60);S.value=T.dur%60;const go=()=>{const n=(parseInt(M.value,10)||0)*60+(parseInt(S.value,10)||0);if(n>0)tstart(Math.min(5999,n));else M.focus();};on('[data-go]',go);
    [M,S].forEach(x=>{x.onfocus=()=>x.select();x.oninput=()=>{x.value=x.value.replace(/\D/g,'');};x.onkeydown=v=>{if(v.key==='Enter')go();};});}
  d.body.appendChild(e);
  if(turn&&T.st==='run')e.classList.add('turn');
  if(!big){tplace(e);const h=e.querySelector('.tmh');h.onpointerdown=v=>{if(v.target.closest('button'))return;const r=e.getBoundingClientRect(),x=v.clientX-r.left,y=v.clientY-r.top;h.setPointerCapture(v.pointerId);h.onpointermove=w=>{tpos=[w.clientX-x,w.clientY-y];tplace(e);};h.onpointerup=h.onpointercancel=()=>{h.onpointermove=null;};};}
}
function tplace(e){const p=tpos||[innerWidth-e.offsetWidth-14,120];e.style.left=Math.max(4,Math.min(p[0],innerWidth-e.offsetWidth-4))+'px';e.style.top=Math.max(4,Math.min(p[1],innerHeight-e.offsetHeight-4))+'px';}
function tdraw(){if(pip&&pill&&(T.st!=='set')!==!!pip.document.querySelector('[data-tm]'))return renderFloat();tbox(document,tv==='off'?'':tv);if(pip)tbox(pip.document,pv==='big'&&!pill?'big':'',true);turn=false;tpaint();}
function tpaint(){
  const l=tleft(),f=T.dur?Math.min(1,l/(T.dur*1000)):0,tx=ttext(),act=T.st!=='set',lab=T.st==='done'?'时间到':tx;
  let chip=document.querySelector('.tmchip');const need=act&&tv==='off'&&!document.querySelector('[data-tm]')&&!!$('#app');   // 工具栏上没有计时按钮的页面，右下角放一个小牌
  if(need&&!chip){chip=el('<button class="tmchip"></button>');chip.onclick=()=>tsize('card');document.body.appendChild(chip);}else if(!need&&chip){chip.remove();chip=null;}
  if(chip)chip.textContent='⏳ '+lab;
  docs().forEach(d=>{
    d.querySelectorAll('[data-tm]').forEach(b=>{const t=act?'⏳ '+lab:d===document?'⏳ 计时':'⏳';if(b.textContent!==t)b.textContent=t;b.classList.toggle('on',act);b.classList.toggle('end',T.st==='done');});
    const e=d.querySelector('.tm');if(!e||!act)return;const b=e.querySelector('.tmd');if(T.st!=='done'&&b.textContent!==tx)b.textContent=tx;e.classList.toggle('last',T.st==='run'&&l<=10000);
    const q=Math.sqrt(f),y=80-55*q,z=145-52*(1-q),dip=T.st==='set'||f>.995?0:7*q;
    e.querySelector('.s1').setAttribute('d',f>0?'M20 '+y+'Q60 '+(y+dip*2)+' 100 '+y+'V80H20Z':'');
    e.querySelector('.s2').setAttribute('d',f<1?'M20 '+(z+9)+'Q60 '+(z-9)+' 100 '+(z+9)+'V147H20Z':'');
    e.querySelector('.s3').style.display=T.st==='run'&&f>0?'':'none';});
}
// 每秒走字：外出的时间和沙漏。网页最小化时浏览器会放慢它，所以悬浮窗里也走一份
function beat(){
  const n=Date.now();docs().forEach(d=>d.querySelectorAll('.ot').forEach(b=>{const t=mmss(n-b.dataset.t);if(b.textContent!==t){b.textContent=t;b.closest('.stu').classList.toggle('long',n-b.dataset.t>LONG);}}));
  if(T.st==='run'){if(n>=T.end)tdone();else tpaint();}
}
setInterval(beat,250);document.addEventListener('visibilitychange',beat);
window.addEventListener('resize',()=>{const e=document.querySelector('.tm.card');if(e)tplace(e);});

/* ---- 主框架 ---- */
const VIEWS=[['board','星星榜','','点名 · 奖励 · 升级'],['att','出勤参与','20%','出勤 10% · 参与 10%'],['tests','测试','50%','听说 20% · 认读 15% · 书写 15%'],['pbls','PBL','30%','过程 15% · 成果 15%'],['final','总成绩','100%','等级 · 学生报告']];
const goView=v=>{if($('#app.full'))setFull(false);view=v;render();};
function renderBar(){
  const b=$('#bar');if(!b)return;const c=cur(),live=view==='board'&&!!c.on,full=!!$('#app.full');$('#app').classList.toggle('inclass',live);document.body.classList.toggle('locked',locked);
  {const u=document.querySelector('body>.unl');if(u&&!locked)u.remove();if(!u&&locked)document.body.appendChild(unlBtn(document));}
  if(locked){b.innerHTML='<span class="brand">⭐ 星课堂</span><b class="lkn"></b>'+(live?'<span class="live"><i>●</i> 上课中</span>':'')+'<span class="sp"></span><span class="lkt">已锁屏，点名字不会加分</span><button data-full class="lk">'+(full?'✕ 退出全屏 Esc':'⛶ 全屏')+'</button>';b.querySelector('.lkn').textContent=c.name;b.querySelector('[data-full]').onclick=()=>setFull(!$('#app.full'));return;}
  const tab=v=>'<button data-v="'+v[0]+'" class="'+((view==='report'?'final':view)===v[0]?'on':'')+'"><span>'+(v[0]==='board'&&c.on?'● 上课中':v[1])+(v[2]?' <em>'+v[2]+'</em>':'')+'</span><small>'+(v[0]==='board'&&c.on?'回到星星榜':v[3])+'</small></button>';
  b.innerHTML='<span class="brand">⭐ 星课堂</span><select id="classSel" title="切换班级"></select>'+
    (live?'<span class="live"><i>●</i> 上课中'+(clock(c.on)?'<small>'+clock(c.on)+' 开始</small>':'')+'</span><span class="sp"></span><button data-undo>↩ 撤销</button><button data-float title="让星课堂浮在 PPT 上面">'+(pip?'关闭悬浮':'⧉ 悬浮')+'</button><button data-tm title="沙漏倒计时"></button><button data-lock title="离开电脑时用，学生点名字也不会加分">锁屏</button><button data-full>'+(full?'✕ 退出全屏 Esc':'⛶ 全屏')+'</button><button class="primary fin" data-fin>■ 下课</button>'
    :'<div class="nav">'+tab(VIEWS[0])+'<span class="gb">成绩册</span>'+VIEWS.slice(1).map(tab).join('')+'</div><span class="sp"></span>'+(view==='board'&&c.hist.length?'<button data-undo>↩ 撤销</button>':'')+'<button data-safe class="safe" title="数据安全说明 Data Privacy &amp; Security">🔒 Data<span> Privacy</span></button>')+
    '<button data-more title="更多" aria-label="更多">⋯'+(needBackup()?'<span class="dot"></span>':'')+'</button>';
  const s=$('#classSel');data.classes.forEach((c,i)=>{const o=document.createElement('option');o.value=i;o.textContent=c.name;s.appendChild(o);});s.appendChild(el('<option value="new">＋ 新建班级…</option>'));s.value=data.active;
  s.onchange=()=>{if(s.value==='new'){s.value=data.active;return openSetup();}data.active=+s.value;sel={tests:null,pbls:null};lastText='';save();render();};
  b.querySelectorAll('[data-v]').forEach(x=>x.onclick=()=>goView(x.dataset.v));
  const on=(q,f)=>{const x=b.querySelector(q);if(x)x.onclick=f;};
  on('[data-safe]',safety);on('[data-undo]',undo);on('[data-tm]',()=>tsize(tv==='off'?'card':'off'));on('[data-lock]',()=>lockNow(document));on('[data-float]',toggleFloat);on('[data-fin]',finish);on('[data-full]',()=>setFull(!$('#app.full')));
  const m=b.querySelector('[data-more]');m.onclick=()=>menu(m,[...(live?[{t:'成绩册（有成绩，请不要投影）'},...VIEWS.slice(1).map(v=>[v[1]+' '+v[2],()=>goView(v[0])]),'-']:[]),...(live?[]:[['锁屏（离开电脑时用）',()=>lockNow(document)]]),[pinOf()?'修改锁屏密码':'设置锁屏密码',()=>setPin(document)],'-',['改名单 / 班名 / 年级',openEdit],'-',['备份到文件'+(needBackup()?'（有新成绩未备份）':''),backup],['从备份恢复…',restore],'-',['重置…',openReset],['使用说明',guide],['🔒 数据安全 Data Privacy',safety]]);tpaint();
}
function render(){
  closeWhy(document);
  if(!data.classes.length)return openSetup();
  {const c=cur();if(c.tmp&&!c.on&&c.tmp.d!==ymd()){dropTmp(c);save();}}   // 分了临时组却没上课，隔天自动去掉
  if(!$('#app'))document.body.prepend(el('<div id="app"><div class="bar" id="bar"></div><div id="main" style="display:contents"></div></div>'));
  renderBar();const m=$('#main');
  if(view==='board'){m.innerHTML='<div class="sub" id="roll"></div><div class="grid" id="grid"></div>';renderRoll();cards(document,$('#grid'),false);}
  else{m.innerHTML='<div class="page"></div>';({att:pageAtt,tests:p=>pageSheet(p,'tests'),pbls:p=>pageSheet(p,'pbls'),final:pageFinal,report:pageReport})[view](m.firstChild);}
  renderFloat();tdraw();if(view==='board')stale();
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
  const date=hasMarks(c)&&c.since?c.since:ymd(),P=s=>c.draft[s.id]||7,tr=c.students.flatMap(s=>tripRec(s.tr).map(e=>esc(s.name.split(/\s+/)[0])+' '+tripText(e)));
  const row=s=>'<div class="pr" data-s="'+s.id+'"><span class="pn" dir="auto">'+esc(s.name)+'</span><span class="sm">'+(s.star?'⭐×'+s.star:'')+(s.warn?' ⚠×'+s.warn:'')+'</span>'+'<span class="wy">'+wyOf(s)+'</span>'+'<span class="seg">'+[[10,'优秀 10'],[7,'正常 7'],[3,'不佳 3']].map(x=>'<button data-p="'+x[0]+'" class="x'+x[0]+(P(s)===x[0]?' on':'')+'">'+x[1]+'</button>').join('')+'</span></div>';
  const m=modal('<h1>下课小结 · '+esc(c.name)+'</h1><p class="dim">“效率 + 准确”，为教学和评估护航</p>'+
    '<div class="box"><h3>参与分：默认都是 7 分，只改突出的</h3><div class="sm nowhy" data-nw></div><div class="plist">'+(mark.length?mark.map(row).join(''):'<div class="dim sm">本节课没有人得星或被警告。</div>')+
    (others.length?'<details style="margin-top:8px"><summary>其他 '+others.length+' 人，都按正常 7 分</summary>'+others.map(row).join('')+'</details>':'')+'</div></div>'+
    '<div class="box"><h3>出勤</h3><div class="sm" style="line-height:1.7">'+(abs.length||late.length||leave.length?(abs.length?'🚫 缺勤：'+abs.map(s=>esc(s.name)).join('、')+'<br>':'')+(late.length?'⏰ 迟到：'+late.map(s=>esc(s.name)).join('、')+'（算出勤）<br>':'')+(leave.length?'📝 请假：'+leave.map(s=>esc(s.name)).join('、')+'（不计入，不扣分）':''):'全勤')+(tr.length?'<div>🚪 外出（不影响出勤分）：'+tr.join('；')+'</div>':'')+'</div></div>'+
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
    c.students.forEach(s=>r[s.id]=away(s.att)?{a:s.att}:{a:s.att,p:P(s),s:s.star,w:s.warn,...((s.why||[]).length?{why:s.why}:{}),...(s.warn?{wt:warnsOf(s.why,s.wt,s.warn)}:{}),...((s.tr||[]).length?{tr:tripRec(s.tr)}:{})});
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
function clearBoard(c,keep,drop){c.students.forEach(s=>{if(keep){if(!drop)s.bank+=s.star;}else s.bank=0;s.star=0;s.warn=0;s.att=-1;s.why=[];s.wt=[];s.tr=[];});if(!keep){c.giftMode=false;c.giftIcon='';}c.draft={};c.gs=[];if(c.tmp){const h=c.hist[c.hist.length-1];if(h){h.tmp=c.tmp;h.gon=c.gon;}dropTmp(c);}c.since='';c.on=0;}

/* ---- 出勤参与 ---- */
function pageAtt(p){
  const c=cur(),L=sortedLessons(c);
  p.innerHTML='<div class="head"><h2>出勤参与</h2>'+secret+'<span class="sp"></span><button data-trip>🚪 外出记录</button><button data-add>＋ 补记一节课</button></div>'+(L.length?'<div class="tw"><table><thead><tr><th class="n">学生</th><th>出勤<br>/10</th><th>参与<br>/10</th>'+L.map((l,i)=>'<th class="lh" data-l="'+l.id+'" title="点一下改日期或删除">第'+(i+1)+'节<br>'+md(l.date)+'</th>').join('')+'</tr></thead><tbody>'+c.students.map((s,i)=>{const x=scoreOf(c,s.id);return '<tr><td class="n" dir="auto"><i>'+(i+1)+'</i>'+esc(s.name)+'</td><td class="av">'+(x.att??'—')+(x.leave?'<small class="lf">请假'+x.leave+'</small>':'')+'</td><td class="av">'+(x.part??'—')+'</td>'+L.map(l=>'<td class="cell" data-l="'+l.id+'" data-s="'+s.id+'">'+cellText(l.rec[s.id])+'</td>').join('')+'</tr>';}).join('')+'</tbody></table></div><div class="rub">点格子可以改。　·  正常 7 分　⭐ 优秀 10 分　⚠ 不佳 3 分　🚫 缺勤　⏰ 迟到（算出勤）　📝 请假（这节课不计入，不扣分）　— 未入班，不计<br>学校认可的才记请假，比如有假条；其他都记缺勤。补交了假条，点那一格改成请假，分数会自动重算。</div>':'<div class="empty">还没有记录。<br>每次上完课点「下课 → 记入成绩册」，这里就多一节课。<br><span class="dim">以前上过的课，可以用「补记一节课」加进来。</span></div>');
  p.querySelector('[data-trip]').onclick=openTrips;
  p.querySelector('[data-add]').onclick=()=>{const m=modal('<h1>补记一节课</h1><p class="dim">先按全班出勤、正常 7 分记，再点格子改个别人。</p><label class="f">上课日期</label><input type="date" value="'+ymd()+'" max="'+ymd()+'"><div class="row"><button data-n>取消</button><button class="primary" data-y>添加</button></div>');m.firstChild.style.maxWidth='420px';m.querySelector('[data-n]').onclick=m.close;m.querySelector('[data-y]').onclick=()=>{const d=m.querySelector('input').value;if(!d)return;const r={};c.students.forEach(s=>r[s.id]={a:0,p:7});c.lessons.push({id:uid(),date:d,rec:r});touchLedger();m.close();render();};};
  p.querySelectorAll('td.cell').forEach(td=>td.onclick=()=>{
    const l=c.lessons.find(x=>x.id===td.dataset.l),id=td.dataset.s,r=l.rec[id]||{},set=v=>()=>{if(v)l.rec[id]={...r,...v};else delete l.rec[id];const q=l.rec[id];if(q&&!away(q.a)&&!q.p)q.p=7;const pg=$('.page'),t=$('.tw'),pos=[pg.scrollTop,t.scrollLeft];touchLedger();render();$('.page').scrollTop=pos[0];$('.tw').scrollLeft=pos[1];};
    const a=away(r.a)?0:(r.a||0),tk=v=>v?'✓ ':'　 ';
    menu(td,[{t:c.students.find(s=>s.id===id).name+' · '+md(l.date)},...(whyText(r.why,'s')?[{t:'⭐ '+whyText(r.why,'s')}]:[]),...(r.wt?r.wt.map((e,i)=>['⚠ '+(e.h?e.h+' ':'')+(e.k.length?whyText(e.k,'w'):'补选原因')+' ▾',()=>{const g={name:c.students.find(s=>s.id===id).name,star:0,warn:r.wt.length,why:r.why,wt:r.wt};whyMenu(document,td,id,'w',{e:i,rec:g,done:()=>set({why:g.why,wt:g.wt})()});},'danger']):whyText(r.why,'w')?[{t:'⚠ '+whyText(r.why,'w')}]:[]),...(r.tr||[]).map(e=>({t:'🚪 '+tripText(e)})),[tk(!away(r.a)&&r.p===10)+'⭐ 优秀 10',set({a,p:10})],[tk(!away(r.a)&&r.p===7)+'· 正常 7',set({a,p:7})],[tk(!away(r.a)&&r.p===3)+'⚠ 不佳 3',set({a,p:3})],'-',[tk(r.a===0)+'出勤',set({a:0})],[tk(r.a===2)+'⏰ 迟到',set({a:2})],[tk(r.a===1)+'🚫 缺勤',set({a:1})],[tk(r.a===3)+'📝 请假，不扣分',set({a:3})],[tk(!l.rec[id])+'— 未入班，不计',set(null)]]);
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

/* ---- 年级：建班必选，决定等级和及格线 ---- */
const grRule=gr=>gr+' 年级：'+passOf(gr)+' 分及格';
function grChips(box,v,on){box.className='grs';box.replaceChildren(...GRS.map(g=>{const b=el('<button type="button"'+(g===v?' class="on" aria-pressed="true"':'')+'>'+g+'</button>');b.onclick=()=>on(g);return b;}));}
function setGr(g){const c=cur(),ed=Object.keys(c.notes||{}).length;c.gr=g;touchLedger();render();toast('「'+c.name+'」是 '+grRule(g)+(ed?'。你改过的 '+ed+' 条评语没有动，请再看一眼':''),null,ed?8000:4000);}
function askGr(p){
  const c=cur(),g=grGuess(c.name);p.innerHTML='<div class="askgr"><h2>'+esc(c.name)+' 是几年级？</h2><p>年级不同，及格线和等级也不同。选一次就行，分数不会变。</p><div data-gr></div>'+(g?'<p class="dim">看班级名称，像是 '+g+' 年级。对的话，点一下 '+g+'。</p>':'')+'</div>';
  grChips(p.querySelector('[data-gr]'),0,setGr);if(g)p.querySelectorAll('[data-gr] button')[GRS.indexOf(g)].classList.add('hint');
}

/* ---- 总成绩 ---- */
function pageFinal(p){
  if(!cur().gr)return askGr(p);
  const c=cur(),sc=c.students.map(s=>scoreOf(c,s.id)),K=['att','part','ls','rd','wr','pr','ou'],f=v=>v===null?'<span class="dim">—</span>':v,mean=k=>{const a=sc.map(x=>x[k]).filter(x=>x!==null);return a.length?r1(avg(a)):'';};
  p.innerHTML='<div class="head"><h2>'+esc(c.name)+' 总成绩</h2>'+secret+'<span class="sp"></span><button class="noprint" data-rep>学生报告</button><button class="noprint" data-print>打印</button><button class="primary noprint" data-x>导出 Excel</button></div>'+
  '<div class="meta noprint">'+[['school','学校'],['teacher','教师'],['term','学期']].map(x=>'<label>'+x[1]+'<input data-i="'+x[0]+'" value="'+esc(c.info[x[0]]||'')+'"></label>').join('')+'<label>年级<select data-gr>'+GRS.map(g=>'<option value="'+g+'"'+(g===c.gr?' selected':'')+'>'+g+' 年级</option>').join('')+'</select></label></div>'+
  '<p class="sm dim" style="margin-bottom:8px">已记 '+c.lessons.length+' 节课，'+c.tests.length+' 次测试，'+c.pbls.length+' 次 PBL。各项取平均，做几次算几次。</p>'+
  '<div class="tw"><table><thead><tr><th class="n">学生</th><th>出勤<br>/10</th><th>参与<br>/10</th><th>听说<br>/20</th><th>认读<br>/15</th><th>书写<br>/15</th><th>过程<br>/15</th><th>成果<br>/15</th><th>总分<br>/100</th><th>等级</th></tr></thead><tbody>'+c.students.map((s,i)=>'<tr><td class="n" dir="auto"><i>'+(i+1)+'</i>'+esc(s.name)+'</td>'+K.map(k=>'<td>'+f(sc[i][k])+(k==='att'&&sc[i].leave?'<small class="lf">请假'+sc[i].leave+'</small>':'')+'</td>').join('')+'<td class="tot">'+f(sc[i].total)+'</td><td>'+(sc[i].grade?'<b>'+sc[i].grade+'</b>':'<span class="miss" title="未录：'+sc[i].missing.join('、')+'">未录齐</span>')+'</td></tr>').join('')+'<tr class="mean"><td class="n">全班平均</td>'+[...K,'total'].map(k=>'<td>'+mean(k)+'</td>').join('')+'<td></td></tr></tbody></table></div><div class="rub noprint">「未录齐」：还有分项没有分数，现在的总分只是已录部分相加，所以先不给等级。学生确实没参加、要按 0 分算的，到记录单里填 0。<br>'+c.gr+' 年级的等级：'+passOf(c.gr)+' 分及格，'+passOf(c.gr)+' 分以下是 F'+(c.gr>=9?'，没有 E':'')+'。等级仅供参考，上报以分数为准。</div>';
  p.querySelector('[data-gr]').onchange=e=>setGr(+e.target.value);
  p.querySelectorAll('[data-i]').forEach(i=>i.onchange=()=>{c.info[i.dataset.i]=i.value.trim();save();});
  p.querySelector('[data-rep]').onclick=()=>{view='report';render();};p.querySelector('[data-print]').onclick=()=>print();p.querySelector('[data-x]').onclick=()=>{download(makeXlsx(gradebookSheets(c)),c.name+'_总成绩_'+ymd()+'.xlsx');toast('已导出到 Excel：总成绩、出勤参与、课堂表现、测试、PBL');};
}
/* ---- 学生报告：每人一页 A4，给家长看，不放工具署名 ---- */
let repSel='all';
function pageReport(p){
  if(!cur().gr)return askGr(p);
  const c=cur(),I=c.info;if(repSel!=='all'&&!c.students.some(s=>s.id===repSel))repSel='all';
  const list=c.students.filter(s=>repSel==='all'||s.id===repSel),part=list.filter(s=>!scoreOf(c,s.id).grade);c.notes=c.notes||{};
  const sheet=s=>{const x=scoreOf(c,s.id),cnt=(kind,k)=>c[kind].filter(t=>typeof(t.scores[s.id]||{})[k]==='number').length,f=v=>v===null?'—':v,tst=k=>'Average of '+cnt('tests',k)+' test(s)　测试平均',pb=k=>'Average of '+cnt('pbls',k)+' project(s)　项目平均';
    const rows=[['Attendance 出勤',10,x.att,(x.lessons?'Present '+x.present+' of '+x.lessons+' lessons'+(x.late?' (late '+x.late+')':'')+'　出勤 '+x.present+'/'+x.lessons+' 节':'')+(x.leave?'<br>Excused '+x.leave+', not counted　请假 '+x.leave+' 节，不计入':''),x.leave],['Participation 参与',10,x.part,'Average of class records　课堂记录平均'],['Listening &amp; Speaking 听说',20,x.ls,tst('ls')],['Reading 认读',15,x.rd,tst('rd')],['Writing 书写',15,x.wr,tst('wr')],['PBL Process 过程',15,x.pr,pb('pr')],['PBL Outcome 成果',15,x.ou,pb('ou')]];
    return '<section class="rep" data-s="'+s.id+'"><h3>Individual Student Report<br><span>学生个人报告　AY '+schoolYear()+'</span></h3>'+
    '<table class="ri">'+[[['Student 姓名',s.name],['Class 班级',c.name]],[['School 学校',I.school],['Term 学期',I.term]],[['Teacher 教师',I.teacher],['Grade Level 年级',c.gr]]].map(r=>'<tr>'+r.map(q=>'<th>'+q[0]+'</th><td dir="auto"'+(r.length===1?' colspan="3"':'')+'>'+esc(String(q[1]||''))+'</td>').join('')+'</tr>').join('')+'</table>'+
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
  const m=modal('<h1>'+(first?'⭐ 星课堂':'新建班级')+'</h1>'+(first?'<p class="subt">课堂奖励与成绩一体化工具</p>':'')+'<p class="dim">名单只贴一次，以后每天打开就能用。</p><label class="f">班级名称</label><input data-n placeholder="6A"><label class="f">几年级（决定等级和及格线）</label><div data-gr></div><label class="f">学生名单：一行一个名字，可以从 Excel 直接复制</label><textarea placeholder="Khalifa Al Mansoori&#10;Fatima Al Zaabi&#10;Ahmed Al Nuaimi"></textarea><div data-pv></div><div class="row">'+(first?'':'<button data-c>取消</button>')+'<button class="primary" data-ok>保存班级</button></div>'+(first?'<div class="row" style="justify-content:center;gap:18px"><button class="link" style="flex:none" data-r>从备份恢复</button><button class="link" style="flex:none" data-g>使用说明</button><button class="link" style="flex:none" data-sf>🔒 数据安全 Data Privacy</button></div>':'')+'<div class="byline">Designed by Dr. Zhou Fang · 2027年全新升级版</div>');
  m.dataset.setup=1;if(first)m.style.background='var(--bg)';
  const ta=m.querySelector('textarea'),pv=m.querySelector('[data-pv]');ta.oninput=()=>preview(ta,pv);
  const nm=m.querySelector('[data-n]'),gb=m.querySelector('[data-gr]');let gr=0,own=false;const dg=()=>grChips(gb,gr,g=>{gr=g;own=true;dg();});dg();nm.oninput=()=>{if(!own){gr=grGuess(nm.value);dg();}};
  if(first){m.querySelector('[data-r]').onclick=restore;m.querySelector('[data-g]').onclick=guide;m.querySelector('[data-sf]').onclick=safety;}else m.querySelector('[data-c]').onclick=m.close;
  m.querySelector('[data-ok]').onclick=()=>{const n=m.querySelector('[data-n]').value.trim(),l=preview(ta,pv);if(!n)return toast('请填班级名称，比如 6A');if(!gr)return toast('请选一下这个班是几年级');if(!l.length)return toast('请贴上学生名单，一行一个名字');const nc=newClass(n,l);nc.gr=gr;data.classes.push(nc);data.active=data.classes.length-1;view='board';sel={tests:null,pbls:null};save();m.close();render();};
}
function openEdit(){
  const c=cur();let list=c.students.map(s=>({id:s.id,name:s.name}));
  const m=modal('<h1>改名单、班名和年级</h1><p class="dim">改拼写不影响星星和成绩。</p><label class="f">班级名称</label><input data-n value="'+esc(c.name)+'"><label class="f">几年级（决定等级和及格线）</label><div data-gr></div><label class="f">学生</label><div class="elist"></div><label class="f">加学生：一行一个名字，加在最后</label><textarea style="height:74px"></textarea><div class="row"><button data-c>取消</button><button class="primary" data-ok>保存</button></div><div class="byline">Designed by Dr. Zhou Fang · 2027年全新升级版</div>');
  const box=m.querySelector('.elist'),draw=()=>{box.replaceChildren(...list.map((x,i)=>{const r=el('<div class="er"><i>'+(i+1)+'</i><input dir="auto"><button class="danger" title="移出名单">移出</button></div>');const q=r.querySelector('input');q.value=x.name;q.oninput=()=>x.name=q.value;r.querySelector('button').onclick=()=>{list.splice(i,1);draw();};return r;}));};draw();
  let gr=c.gr||grGuess(c.name);const gb=m.querySelector('[data-gr]'),dg=()=>grChips(gb,gr,g=>{gr=g;dg();});dg();
  m.querySelector('[data-c]').onclick=m.close;
  m.querySelector('[data-ok]').onclick=()=>{
    if(!gr)return toast('请选一下这个班是几年级');
    const add=parseNames(m.querySelector('textarea').value).names,keep=list.filter(x=>x.name.trim()),ids=new Set(keep.map(x=>x.id)),gone=c.students.filter(s=>!ids.has(s.id));
    if(!keep.length&&!add.length)return toast('名单不能是空的');
    const go=()=>{const by=Object.fromEntries(c.students.map(s=>[s.id,s]));c.name=m.querySelector('[data-n]').value.trim()||c.name;c.gr=gr;c.students=[...keep.map(x=>{by[x.id].name=x.name.trim();return by[x.id];}),...add.map(newStu)];save();m.close();render();if(add.length&&c.lessons.length)toast('新加的学生：之前的 '+c.lessons.length+' 节课按「未入班」处理，不计入成绩',null,7000);};
    gone.length?ask('把 '+gone.map(s=>s.name).join('、')+' 移出名单？\n移出后，成绩和星星不再显示，也不能找回。',go,'移出',true):go();
  };
}
function openReset(){
  const c=cur(),m=modal('<h1>重置「'+esc(c.name)+'」</h1><button class="wide" data-a style="margin-top:12px">清空星星榜上的星星和警告<br><span class="dim sm">成绩册不动，等级也一起清零，可撤销</span></button><button class="wide" data-b style="margin-top:8px">开始新学期<br><span class="dim sm">名单保留，清空全部成绩。请先导出 Excel</span></button><button class="wide danger" data-d style="margin-top:8px">删除这个班<br><span class="sm">名单和成绩都删掉</span></button><button class="wide danger" data-w style="margin-top:8px">删除本机全部数据 Delete all data<br><span class="sm">所有班级都删干净，不留副本。换电脑或离职时用</span></button><button class="wide" data-c style="margin-top:8px">取消</button>');m.firstChild.style.maxWidth='460px';
  const prev=()=>{try{localStorage.setItem(KEY_PREV,JSON.stringify(data));}catch(e){}};
  m.querySelector('[data-c]').onclick=m.close;
  m.querySelector('[data-a]').onclick=()=>{snap(c);clearBoard(c,false);save();m.close();render();toast('星星榜已清空',['撤销',undo]);};
  m.querySelector('[data-b]').onclick=()=>ask('清空「'+c.name+'」这学期的全部成绩：'+c.lessons.length+' 节课、'+c.tests.length+' 次测试、'+c.pbls.length+' 次 PBL？\n\n请确认已经导出 Excel。',()=>{prev();c.lessons=[];c.tests=[];c.pbls=[];c.notes={};c.hist=[];clearBoard(c,false);c.info.term='';touchLedger();m.close();view='board';render();toast('新学期开始，名单已保留');},'清空成绩',true);
  m.querySelector('[data-w]').onclick=()=>ask('删除这台电脑上的全部数据：'+data.classes.length+' 个班（'+data.classes.map(x=>x.name).join('、')+'）的名单、星星和所有成绩？\n\n删除后无法恢复，本机不留副本。还需要的话，请先备份到文件。',()=>ask('最后确认：真的全部删除吗？',()=>{if(pip)pip.close();[KEY,KEY_PREV,KEY_OLD,KEY+'.guide',KEY+'.guide2',LOCK,PIN,TMK,'starboard.guideSeen','cls.roster'].forEach(k=>localStorage.removeItem(k));location.reload();},'全部删除',true),'继续',true);
  m.querySelector('[data-d]').onclick=()=>ask('删除「'+c.name+'」？名单、星星和全部成绩都会删掉，不能撤销。',()=>{prev();data.classes.splice(data.active,1);data.active=0;view='board';save();m.close();render();},'删除',true);
}
/* ---- 数据安全说明：给学校领导看，每一句都要与实际做法一致；改功能时记得回来核对 ---- */
function safety(){
  const m=modal('<div class="hello dp"><button data-x>Close 关闭</button><h1>🔒 Data Privacy &amp; Security <small>数据安全说明</small></h1><p><b>No login. No registration. Student data stays on this computer.</b><br>免登录，免注册，学生数据只留在这台电脑上。</p></div><ol class="steps"><li><b>No login, no registration</b> <i>免登录、免注册</i><br><span>Neither teachers nor students create an account. No email, phone number or password is ever requested.</span><br><span class="zh">老师和学生都不用注册，不收集邮箱、电话和密码。</span></li><li><b>Stored on this computer only</b> <i>只存在这台电脑上</i><br><span>Class lists, attendance, hall passes, stars and marks are saved only in this browser on this computer.</span><br><span class="zh">名单、考勤、外出、星星和成绩，只保存在本机的这个浏览器里。</span></li><li><b>Nothing is uploaded</b> <i>不上传任何数据</i><br><span>There is no online database. The page is technically blocked from sending data to any website.</span><br><span class="zh">没有线上数据库，网页已被设置为不能向外发送数据。</span></li><li><b>No tracking, no ads, no AI</b> <i>无追踪、无广告、无 AI</i><br><span>No cookies, analytics or advertising. Student data is not shared with any third party or AI service.</span><br><span class="zh">不用 cookie，不做统计，学生数据不交给第三方或 AI。</span></li><li><b>Minimal data</b> <i>只记教学需要的</i><br><span>Only student names and classroom records. No ID numbers, photos or contact details are requested.</span><br><span class="zh">只有姓名和课堂记录，不要求填写证件号、照片和联系方式。</span></li><li><b>The teacher is in control</b> <i>由老师掌握</i><br><span>Backup, Excel and PDF files are created only when the teacher chooses. All data can be deleted at any time: ⋯ → Reset.</span><br><span class="zh">备份和导出都由老师自己操作，也可以随时全部删除。</span></li><li><b>Works offline</b> <i>可以离线使用</i><br><span>An offline version runs with no internet. Online, the website only delivers the page; its host may log a visit (e.g. IP address), never student data.</span><br><span class="zh">有离线版。用网址打开，网站可能记录 IP，但接触不到学生数据。</span></li><li><b>Good practice for teachers</b> <i>老师请注意</i><br><span>Lock the computer when you leave, and keep backup files private. Data is not encrypted, so anyone using this computer account could see it.</span><br><span class="zh">数据没有加密，离开时请锁电脑（Windows 键 + L）；备份文件不要外传。</span></li></ol><div class="byline">星课堂 · Designed by Dr. Zhou Fang</div>','guide safety');
  m.style.zIndex=30;m.querySelector('[data-x]').onclick=m.close;
}
function guide(){
  const m=modal('<div class="hello"><h1>⭐ 欢迎使用「星课堂」全新升级版</h1><p>课堂奖励与成绩一体化工具：点名、奖励、测试、PBL、期末总成绩，一个网页全部搞定。'+(returning?'<br><b>就是您用过的星星榜，现在更强了。原来的班级和星星都在。</b>':'')+'</p></div><h2 class="gh">1 分钟看懂怎么用</h2><ol class="steps"><li><b>上课：点「▶ 开始上课」</b><br><span>顶上会一直显示「● 上课中」。忘了按也没关系，直接点名字，就自动开始。</span></li><li><b>点名：点一下名字 = ✓ 出勤</b><br><span>左上角：缺勤 → 迟到 → 请假（有假条才算，不扣分）。其他人点「其余全部出勤」。要上厕所，点左下角 🚪，回来再点一下名字。</span></li><li><b>给星：点过名以后，再点名字 = ⭐</b><br><span>卡片上是今天的星，每满 10 颗升一级。右上角 ⚠ 是警告，会弹出原因；奖励的原因点 ▼。都可以不选。想分组，点「👥 分组」；分好了，点「🧲 磁铁游戏」，各组就能比赛。</span></li><li><b>投影：点「⛶ 全屏」；放 PPT：点「⧉ 悬浮」</b><br><span>悬浮小窗一直浮在 PPT 上面，星课堂的网页不要关。「⏳ 计时」是沙漏，可大可小。离开电脑时点「锁屏」，学生就不能给自己加星。</span></li><li><b>下课：点「■ 下课」，记入成绩册</b><br><span>参与分默认 7 分，你只改突出的几个。星星是奖励，几颗星算优秀由你定。</span></li><li><b>测试和 PBL：做一次，记一次</b><br><span>一学期一次也行，两次也行，自动取平均，空着的不扣分。用键盘方向键移动，可以全屏填写。</span></li><li><b>期末：打开「总成绩」</b><br><span>全班总成绩可以打印或导出 Excel；点「学生报告」，每个学生一页，评语自动写好，可以改。</span></li><li><b>成绩只存在这台电脑的这个浏览器里</b><br><span>换电脑或清理浏览器就没了。看到「⋯」上有红点，就点「备份到文件」。</span></li></ol><button class="primary wide">进入星课堂</button>','guide');
  m.style.zIndex=30;m.querySelector('button').onclick=()=>{m.close();try{localStorage.setItem(KEY+'.guide2','1');}catch(e){}};
}

const returning=!!(localStorage.getItem(KEY)||localStorage.getItem(KEY_OLD));
const seen=localStorage.getItem(KEY+'.guide2'),fresh=!localStorage.getItem(KEY)&&!!localStorage.getItem(KEY_OLD);
if(load())render();else{if(locked)setLock(false);openSetup();}
if(!seen&&!locked)guide();
if(fresh&&data.classes.length)toast('已把旧版的 '+data.classes.length+' 个班带过来，旧版数据没有改动',null,7000);
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
