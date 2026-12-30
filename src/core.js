/* ===== 数据与计分（不碰界面，便于核对） ===== */
const KEY='starboard.main3', KEY_OLD='starboard.v2', KEY_PREV='starboard.main3.prev';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const ymd=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const md=s=>{const p=String(s||'').split('-');return p.length===3?(+p[1])+'月'+(+p[2])+'日':'';};
const newStu=name=>({id:uid(),name,star:0,bank:0,warn:0,att:-1});   // att：-1 未点名 0 出勤 1 缺勤 2 迟到 3 请假
const away=a=>a===1||a===3;                                        // 人不在教室
const newClass=(name,names)=>({id:uid(),name,students:names.map(newStu),hist:[],gr:0,giftMode:false,giftIcon:'',groups:[],gon:false,gs:[],gv:0,since:'',on:0,draft:{},lessons:[],tests:[],pbls:[],info:{school:'',teacher:'',term:''}});

// 固定分组：c.groups=[{n:组名}]，学生的 s.g 是第几组（没有 = 未分组），一直保留；c.gs 这节课各组得了几次整组星，c.gv 换过几次分组
// 临时分组：c.tmp={id,d:日期,groups,m:{学生id:第几组},gs,was:之前是否按组排列}，只用这节课，不碰固定分组；下课就去掉
// c.gon 现在是否按组排列。有临时分组时，看板用临时的
const TEAMS=[['红队','hóng duì'],['蓝队','lán duì'],['绿队','lǜ duì'],['黄队','huáng duì'],['紫队','zǐ duì'],['橙队','chéng duì']];
const pyOf=n=>(TEAMS.find(t=>t[0]===n)||[])[1]||'';
const teams=c=>c.tmp?c.tmp.groups:c.groups;
const gOf=(c,s)=>{const g=c.tmp?c.tmp.m[s.id]:s.g;return typeof g==='number'&&g<teams(c).length?g:-1;};
const gsOf=c=>c.tmp?c.tmp.gs:c.gs;
const dropTmp=c=>{if(!c.tmp)return;c.gon=c.groups.length>0&&c.tmp.was;c.tmp=null;};
const shuffle=a=>{a=[...a];for(let i=a.length;i>1;){const j=Math.floor(Math.random()*i--);[a[i],a[j]]=[a[j],a[i]];}return a;};
// 随机分：先发在教室的，再发缺勤和请假的，这样每组来上课的人数最多差 1
const dealGroups=(list,k)=>{const o={};[...shuffle(list.filter(s=>!away(s.att))),...shuffle(list.filter(s=>away(s.att)))].forEach((s,i)=>o[s.id]=i%k);return o;};

// 三类记录单：做几次算几次，空白不计入（与《课堂记录与成绩跟踪表》同一套规则）
const KINDS={
  tests:{word:'测试',full:50,cols:[{k:'ls',n:'听说',en:'L&S',m:20},{k:'rd',n:'认读',en:'Read',m:15},{k:'wr',n:'书写',en:'Write',m:15}],
    rub:['<b>听说 20</b>：17–20 听懂课堂指令，发音清晰能回答｜13–16 提示下能听懂关键词并说出短语｜0–12 理解表达有限','<b>认读 15</b>：13–15 认读≥80%已学字词，能朗读句子｜10–12 认读50–79%｜0–9 认读<50%','<b>书写 15</b>：13–15 笔顺正确书写整洁｜10–12 字形可辨偶有错误｜0–9 笔顺错误多书写困难']},
  pbls:{word:'PBL',full:30,cols:[{k:'pr',n:'过程',en:'Process',m:15},{k:'ou',n:'成果',en:'Outcome',m:15}],
    rub:['<b>过程 15</b>：13–15 积极贡献协作，尝试用中文｜10–12 完成分配任务能配合｜0–9 参与很少','<b>成果 15</b>：13–15 作品用心，使用目标语言｜10–12 完成且达基本要求｜0–9 未完成或不达标']}
};
const r1=x=>Math.round((x+1e-9)*10)/10;
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const GRADES=[[97,'A+'],[93,'A'],[90,'A-'],[87,'B+'],[83,'B'],[80,'B-'],[77,'C+'],[73,'C'],[70,'C-'],[67,'D+'],[63,'D'],[60,'D-'],[57,'E+'],[53,'E'],[50,'E-']];
// 班级的年级 c.gr：3–12，0 = 还没选（以前建的班）。3–8 年级 50 分及格；9–12 年级 60 分及格，没有 E
const GRS=[3,4,5,6,7,8,9,10,11,12], passOf=gr=>gr>=9?60:50;
const gradeOf=(t,gr)=>{if(t<passOf(gr))return 'F';for(const [m,g] of GRADES) if(t>=m) return g;return 'F';};
const grGuess=n=>{const m=/^\s*(?:grade|gr|g|year|y)?[\s.\-]*(\d{1,2})(?!\d)/i.exec(n||''),v=m?+m[1]:0;return GRS.includes(v)?v:0;};   // 从班名猜年级：6A、10/2、G7

// 一个学生的七个分项 + 总分。没有数据的分项是 null，不当成 0 分糊过去
function scoreOf(c,sid){
  const all=c.lessons.map(l=>l.rec[sid]).filter(Boolean);            // 转入前的课没有记录，自然不计
  const recs=all.filter(r=>r.a!==3);                                 // 请假的课整节不计入，不扣分
  const present=recs.filter(r=>r.a!==1);                             // 迟到算出勤
  const out={
    att:recs.length?r1(present.length/recs.length*10):null,
    part:present.length?r1(avg(present.map(r=>r.p))):null
  };
  for(const kind of ['tests','pbls']) for(const col of KINDS[kind].cols){
    const v=c[kind].map(t=>(t.scores[sid]||{})[col.k]).filter(x=>typeof x==='number');
    out[col.k]=v.length?r1(avg(v)):null;
  }
  const parts=['att','part','ls','rd','wr','pr','ou'], has=parts.filter(k=>out[k]!==null);
  out.total=has.length?r1(has.reduce((s,k)=>s+out[k],0)):null;
  const nm={att:'出勤',part:'参与',ls:'听说',rd:'认读',wr:'书写',pr:'PBL过程',ou:'PBL成果'};
  out.missing=parts.filter(k=>out[k]===null&&!(k==='part'&&recs.length)).map(k=>nm[k]);
  out.lessons=recs.length;out.present=present.length;out.late=recs.filter(r=>r.a===2).length;out.leave=all.length-recs.length;
  out.grade=out.missing.length?'':gradeOf(out.total,c.gr);
  return out;
}

// 学期评语：措辞与原《跟踪表》学生报告相同；及格线按年级（E 只在 3–8 年级出现，算及格）
function autoNote(name,s){
  if(s.total===null) return 'No assessment data recorded yet. 暂无评估数据。';
  if(!s.grade) return 'Some results have not been recorded yet. 部分成绩尚未录入。';
  const g=s.grade[0],t=s.total+'/100 (Grade '+s.grade+').',a=s.att||0,p=s.part||0,L=s.ls+s.rd+s.wr,B=s.pr+s.ou;
  return name+({A:' has achieved an outstanding result in Chinese this term, with a total score of ',B:' has achieved a very good result in Chinese this term, with a total score of ',C:' has achieved a satisfactory result in Chinese this term, with a total score of ',D:' has passed Chinese this term, with a total score of ',E:' has passed Chinese this term, with a total score of '}[g]||' has not yet reached the passing standard this term, with a total score of ')+t+
    (a>=9?' Attendance was excellent':a>=7?' Attendance was generally good':' Attendance needs improvement')+
    (p>=9?', and participation in class was active and enthusiastic.':p>=6?', and participation in class was steady.':', and more active participation in class is encouraged.')+
    (L>=42?' Language skills across listening, speaking, reading and writing are strong for this level.':L>=30?' Language skills are developing steadily across listening, speaking, reading and writing.':' Language skills would benefit from more practice and support.')+
    (B>=26?' Project-based learning showed great effort and creativity.':B>=20?' Project tasks were completed to a good standard.':' Greater engagement in project work is encouraged.')+
    (g==='A'?' Keep up the excellent work!':g==='B'||g==='C'?' With continued effort, further progress is expected next term.':' Regular review at home is recommended to build confidence.');
}
const schoolYear=()=>{const d=new Date(),y=d.getFullYear()-(d.getMonth()<7?1:0);return y+'-'+(y+1);};

// 给星 / 警告的原因（可选不选）。编号一旦用了就别改，只能改文字或往后加
const WHY={
  s:[['s1','积极发言','Spoke up in class'],['s2','认真参与','Active participation'],['s3','有进步','Good progress'],['s4','大胆说中文','Spoke Chinese'],['s5','认真听讲','Listened carefully'],['s6','完成练习','Completed the work'],['s7','书写认真','Neat writing'],['s8','帮助同学','Helped a classmate'],['s9','合作得好','Great teamwork'],['s10','遵守纪律','Followed the rules']],
  w:[['w1','打闹','Rough play'],['w2','说话、打扰上课','Talking / disrupting'],['w3','不尊重同学','Disrespect to classmates'],['w4','不尊重老师','Disrespect to the teacher'],['w5','跑出教室','Left the classroom'],['w6','随意离开座位','Out of seat'],['w7','没有做练习','Did not do the work'],['w8','不参与活动','Not participating'],['w9','没带学习用品','No learning materials'],['w10','玩手机或平板','Off-task on device']]
};
// 临时外出（出门卡）：学生还算出勤，只记几点出去、什么原因、多久回来。s.tr=[{k:原因,t:出去,e:回来，0=还在外面}]；记入成绩册后是 {k,h:几点几分,m:几分钟，0=下课时没点返回}
const OUT=[['o1','去洗手间','Restroom'],['o2','身体不适 / 去医务室','Feeling unwell / Clinic'],['o3','学校通知外出','Called by school'],['o4','其他','Other']];
const outNow=s=>{const a=s.tr||[],e=a[a.length-1];return e&&!e.e?e:null;};
const outName=(q,en)=>{const x=OUT.find(o=>o[0]===q);return x?x[1]+(en?' '+x[2]:''):'';};
const outMin=e=>{const m=Math.max(1,Math.round((e.e-e.t)/6e4));return e.e&&m<=180?m:0;};
const tripRec=a=>(a||[]).map(e=>({k:e.k,h:clock(e.t),m:outMin(e)}));
const tripText=(e,en)=>[e.h,outName(e.k,en),e.m?e.m+' 分钟':'没点返回'].join(' ');
const whyOf=(list,t)=>WHY[t].filter(x=>(list||[]).includes(x[0]));
const whyText=(list,t)=>whyOf(list,t).map(x=>x[1]).join('、');

// 警告明细：每次一条 {h:几点几分, k:[原因]}；s.why 里的警告原因由它汇总而来。旧数据没有明细，原有原因挂在第一条
const warnsOf=(why,wt,n)=>{const a=(wt||[]).slice(0,n);while(a.length<n)a.push({h:'',k:a.length?[]:whyOf(why,'w').map(x=>x[0])});return a;};
const warnText=(e,en)=>[e.h,e.k.length?whyOf(e.k,'w').map(x=>en?x[1]+' '+x[2]:x[1]).join('、'):(en?'未选原因':'')].filter(Boolean).join(' ');

// 星星每满 10 颗升一级；累计 = 以前留着的 + 这节课的
const totOf=s=>s.bank+s.star, lvOf=s=>Math.floor(totOf(s)/10);
// 以前的版本默认全员出勤；改成老师点名后，没有任何标记的一律退回「未点名」
function upgrade(d){
  if(!d.roll){d.classes.forEach(c=>c.students.forEach(s=>{if(!s.att&&!s.star&&!s.warn)s.att=-1;}));d.roll=1;}
  // on：上课开始的时刻，0 = 没在上课，1 = 正在上但不知几点开始（旧数据）。看板上有标记就说明课还没结束
  d.classes.forEach(c=>{if(c.on===undefined)c.on=c.students.some(s=>s.star||s.warn||s.att>=0)?1:0;});
  d.classes.forEach(c=>{if(!c.groups){c.groups=[];c.gon=false;}c.gs=c.gs||[];c.gv=c.gv||0;c.gr=c.gr||0;});
  if(!d.dirty)d.dirty=[];
  return d;
}

// 旧版（v2.x）数据：只复制，不删除，旧版照样能用
function migrateOld(raw){
  const d=JSON.parse(raw||'null'); if(!d||!d.classes||!d.classes.length) return null;
  const out={v:3,classes:d.classes.map(o=>{
    const c=newClass(o.name,o.roster);
    c.giftMode=!!o.giftMode; c.giftIcon=o.giftIcon||'';
    c.students.forEach((s,i)=>{const x=(o.scores||[])[i]||{};
      s.star=x.star||0; s.warn=typeof x.warn==='boolean'?(x.warn?1:0):(x.warn||0); s.att=x.att!==undefined?x.att:(x.abs?1:0); s.bank=x.bank||0;
      if(x.bank===undefined&&c.giftMode){s.bank=s.star;s.star=0;}});
    return c;}),active:Math.min(d.active||0,d.classes.length-1),dirty:[],lastBackup:''};
  return out;
}
function parseNames(text){
  let stripped=false;
  const names=text.split('\n').map(l=>{let s=l.replace(/\t/g,' ').trim();const b=s;s=s.replace(/^\d+[\s.、)\-]*/,'').replace(/\s+\d+$/,'').trim();if(s!==b)stripped=true;return s;}).filter(Boolean);
  return {names,stripped};
}

/* ===== 极简 xlsx 生成器：不联网、不依赖任何库 ===== */
const xesc=s=>String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName=i=>{let s='';i++;while(i){s=String.fromCharCode(65+(i-1)%26)+s;i=(i-1-(i-1)%26)/26;}return s;};
// sheet={name,rows:[[cell]],widths,merges,freeze:[row,col]}；cell=值 或 {v,s}  s:0普通 1表头 2标题 3姓名 4总分
function makeXlsx(sheets){
  const files={};
  files['[Content_Types].xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
  files['_rels/.rels']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
  files['xl/workbook.xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xesc(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
  files['xl/_rels/workbook.xml.rels']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
  const bd='<border><left style="thin"><color rgb="FFD0D0CC"/></left><right style="thin"><color rgb="FFD0D0CC"/></right><top style="thin"><color rgb="FFD0D0CC"/></top><bottom style="thin"><color rgb="FFD0D0CC"/></bottom><diagonal/></border>';
  files['xl/styles.xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><sz val="11"/><name val="Microsoft YaHei"/></font><font><b/><sz val="14"/><name val="Microsoft YaHei"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFECECEA"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE6F5EC"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>'+bd+'</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf><xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs></styleSheet>';
  sheets.forEach((s,i)=>{
    const f=s.freeze, tl=f?colName(f[1])+(f[0]+1):'';
    files['xl/worksheets/sheet'+(i+1)+'.xml']='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"'+(i===0?' tabSelected="1"':'')+'>'+(f?'<pane xSplit="'+f[1]+'" ySplit="'+f[0]+'" topLeftCell="'+tl+'" activePane="bottomRight" state="frozen"/>':'')+'</sheetView></sheetViews><cols>'+s.widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+
      s.rows.map((r,ri)=>'<row r="'+(ri+1)+'">'+r.map((c,ci)=>{
        if(c===undefined) return '';
        const o=(c!==null&&typeof c==='object')?c:{v:c}, ref=colName(ci)+(ri+1), st=' s="'+(o.s||0)+'"';
        if(o.v===null||o.v==='') return '<c r="'+ref+'"'+st+'/>';
        return typeof o.v==='number'?'<c r="'+ref+'"'+st+'><v>'+o.v+'</v></c>':'<c r="'+ref+'"'+st+' t="inlineStr"><is><t xml:space="preserve">'+xesc(o.v)+'</t></is></c>';
      }).join('')+'</row>').join('')+'</sheetData>'+(s.merges&&s.merges.length?'<mergeCells count="'+s.merges.length+'">'+s.merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
  });
  return zipStore(files);
}
function zipStore(files){
  const T=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0;}
  const crc=b=>{let c=0xFFFFFFFF;for(const x of b)c=T[(c^x)&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0;};
  const te=new TextEncoder(),parts=[],cen=[];let off=0;
  for(const name in files){
    const nb=te.encode(name),b=te.encode(files[name]),k=crc(b);
    const h=(sig,extra)=>{const a=new DataView(new ArrayBuffer(sig===0x04034b50?30:46));let p=0;const w=(v,n)=>{n===2?a.setUint16(p,v,true):a.setUint32(p,v,true);p+=n;};
      w(sig,4);if(extra)w(20,2);w(20,2);w(0x0800,2);w(0,2);w(0,2);w(0x5C21,2);w(k,4);w(b.length,4);w(b.length,4);w(nb.length,2);w(0,2);if(extra){w(0,2);w(0,2);w(0,2);w(0,4);w(off,4);}return new Uint8Array(a.buffer);};
    const lh=h(0x04034b50,false);cen.push(h(0x02014b50,true),nb);parts.push(lh,nb,b);off+=lh.length+nb.length+b.length;
  }
  const cl=cen.reduce((s,x)=>s+x.length,0),n=Object.keys(files).length,e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,n,true);e.setUint16(10,n,true);e.setUint32(12,cl,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function gradebookSheets(c){
  const H=v=>({v,s:1}),N=v=>({v,s:3}),n=c.students.length,sc=c.students.map(s=>scoreOf(c,s.id));
  const i=c.info,line=[['学校 School',i.school],['教师 Teacher',i.teacher],['班级 Class',c.name],['年级 Grade Level',c.gr],['学期 Term',i.term]].filter(x=>x[1]).map(x=>x[0]+'：'+x[1]).join('　　');
  const K=['att','part','ls','rd','wr','pr','ou'];
  const rows=[[{v:'期末总成绩 Final Summary',s:2}],[{v:line,s:2}],
    [H('No.'),H('学生姓名 Student'),H('出勤与参与 (20)'),H(''),H('语言能力 Language (50)'),H(''),H(''),H('PBL 项目 (30)'),H(''),H('总分 Total (100)'),H('等级 Grade'),H('备注')],
    [H(''),H(''),H('出勤(10)'),H('参与(10)'),H('听说(20)'),H('认读(15)'),H('书写(15)'),H('过程(15)'),H('成果(15)'),H(''),H(''),H('')]];
  c.students.forEach((s,j)=>rows.push([j+1,N(s.name),...K.map(k=>sc[j][k]),{v:sc[j].total,s:4},{v:sc[j].grade,s:4},[sc[j].leave?'请假 '+sc[j].leave+' 节，不计入出勤':'',sc[j].missing.length?'未录：'+sc[j].missing.join('、'):''].filter(Boolean).join('；')]));
  const mean=k=>{const a=sc.map(x=>x[k]).filter(x=>x!==null);return a.length?r1(avg(a)):null;};
  rows.push([H(''),H('全班平均 Average'),...K.map(k=>H(mean(k))),H(mean('total')),H(''),H('')]);
  const out=[{name:'期末总成绩',rows,widths:[6,30,10,10,10,10,10,10,10,12,10,30],merges:['A1:L1','A2:L2','A3:A4','B3:B4','C3:D3','E3:G3','H3:I3','J3:J4','K3:K4','L3:L4'],freeze:[4,2]}];
  const L=sortedLessons(c);
  out.push({name:'出勤与参与',rows:[[H('No.'),H('学生姓名'),H('出勤(10)'),H('参与(10)'),...L.map(l=>H(l.date))],...c.students.map((s,j)=>[j+1,N(s.name),sc[j].att,sc[j].part,...L.map(l=>cellText(l.rec[s.id],true))])],widths:[6,30,10,10,...L.map(()=>13)],freeze:[1,2]});
  const ev=L.flatMap(l=>c.students.map(s=>[l,s,l.rec[s.id]]).filter(x=>x[2]&&(x[2].s||x[2].w||(x[2].why||[]).length||(x[2].tr||[]).length)));
  if(ev.length)out.push({name:'课堂表现',rows:[[H('日期 Date'),H('学生姓名 Student'),H('星星 ⭐'),H('警告 ⚠'),H('奖励原因 Reward'),H('警告时间和原因 Warning'),H('临时外出 Hall pass')],...ev.map(([l,s,r])=>[l.date,N(s.name),r.s||null,r.w||null,N(whyOf(r.why,'s').map(x=>x[1]+' '+x[2]).join('；')),N(r.wt?r.wt.map(e=>warnText(e,true)).join('；'):whyOf(r.why,'w').map(x=>x[1]+' '+x[2]).join('；')),N((r.tr||[]).map(e=>tripText(e,true)).join('；'))])],widths:[13,30,9,9,52,52,44],freeze:[1,2]});
  for(const kind of ['tests','pbls']){const k=KINDS[kind],T=c[kind];
    out.push({name:kind==='tests'?'测试记录':'PBL记录',rows:[[H('No.'),H('学生姓名'),...T.flatMap(t=>k.cols.map(x=>H(t.name+' '+x.n+'('+x.m+')'))),...k.cols.map(x=>H(x.n+'均分'))],...c.students.map((s,j)=>[j+1,N(s.name),...T.flatMap(t=>k.cols.map(x=>{const v=(t.scores[s.id]||{})[x.k];return v===undefined?null:v;})),...k.cols.map(x=>({v:sc[j][x.k],s:4}))])],widths:[6,30,...T.flatMap(()=>k.cols.map(()=>13)),...k.cols.map(()=>11)],freeze:[1,2]});}
  return out;
}
const sortedLessons=c=>c.lessons.map((l,i)=>[l,i]).sort((a,b)=>a[0].date<b[0].date?-1:a[0].date>b[0].date?1:a[1]-b[1]).map(x=>x[0]);
function cellText(r,words){
  if(!r) return words?'未入班':'—';
  if(r.a===1) return words?'缺勤':'🚫';
  if(r.a===3) return words?'请假':'📝';
  const p=r.p===10?(words?'优秀10':'⭐'):r.p===3?(words?'不佳3':'⚠'):(words?'7':'·');
  return (r.a===2?(words?'迟到 ':'⏰'):'')+(r.a===2&&!words&&r.p===7?'':p);
}
