/* Vườn Chữ Hán: game học từ vựng HSK có lặp lại ngắt quãng (SM-2 rút gọn). */
{
'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rnd=n=>Math.floor(Math.random()*n);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=rnd(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const pad2=n=>String(n).padStart(2,'0');
const dayKey=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())};
const dayStart=(t=Date.now())=>{const d=new Date(t);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()};
const addDays=(t,n)=>{const d=new Date(dayStart(t));d.setDate(d.getDate()+n);return d.getTime()};
const dayDiff=(a,b)=>Math.round((dayStart(new Date(b+'T12:00').getTime())-dayStart(new Date(a+'T12:00').getTime()))/864e5);
const MIN=60e3;
const STEPS=[1,10],RSTEPS=[10];
let KEY='vuonchu.v1';

/* ---------- data ---------- */
let W=[],IDX={},HZ={},EV=[],BYLV={};
const LVNAMES={1:'HSK 1',2:'HSK 2',3:'HSK 3',4:'HSK 4',5:'HSK 5',6:'Chuyên ngành'};
async function getJSON(url,label){
  const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);
  if(!r.body||!label)return r.json();
  const rd=r.body.getReader();let n=0,parts=[];
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;const m=$('#ldmsg');if(m)m.textContent=label+' '+Math.round(n/1024)+' KB'}
  const b=new Uint8Array(n);let o=0;for(const p of parts){b.set(p,o);o+=p.length}
  return JSON.parse(new TextDecoder().decode(b));
}

/* ---------- state ---------- */
const blank=()=>({v:1,xp:0,cards:{},streak:{n:0,last:'',sh:0,best:0},day:{d:dayKey()},log:{},les:{},set:{onb:false,start:1,newPer:10,goal:200,ev:true,auto:true,sound:true,listen:true,adv:true,upd:0},upd:0});
let S=blank();
function load(){try{const t=localStorage.getItem(KEY);if(t){const o=JSON.parse(t);S=Object.assign(blank(),o);S.set=Object.assign(blank().set,o.set||{});S.streak=Object.assign(blank().streak,o.streak||{})}}catch(e){}}
let saveT=0;
function save(){S.upd=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}schedulePush()}
function today(){const k=dayKey();if(S.day.d!==k)S.day={d:k};return S.day}
function inc(f,n=1){const d=today();d[f]=(d[f]||0)+n;const L=S.log[d.d]||(S.log[d.d]={});const m={newc:'n',rev:'r',xpd:'x',correct:'c',ans:'a'}[f];if(m)L[m]=(L[m]||0)+n}
function mx(f,v){const d=today();if(v>(d[f]||0))d[f]=v}

/* card: [s,step,due,ivl,ease,reps,lapses,first]  s:1 learning 2 review 3 relearning */
const card=hz=>S.cards[hz];
function stage(c){if(!c)return 0;if(c[0]!==2)return 1;const i=c[3];return i<3?2:i<10?3:i<21?4:5}
const isDue=(c,now=Date.now())=>c&&c[2]<=now;
const STN=['Chưa gieo','Hạt','Mầm','Cây non','Cây lớn','Nở hoa'];
function grade(hz,q,practice){
  const now=Date.now();let c=card(hz);const old=c?c.slice():null;
  if(!c)c=[1,0,now,0,2.5,0,0,dayKey()];
  c=c.slice();
  if(practice&&q>1){return {old,c:old||c,changed:false}}
  let [s,step,due,ivl,ease,reps,lapses,first]=c;reps++;
  if(s===1||s===3){const st=s===1?STEPS:RSTEPS;const wasRe=s===3;
    if(q===1){step=0;due=now+st[0]*MIN}
    else if(q===2){due=now+(st[step]||st[0])*MIN}
    else if(q===3){step++;if(step>=st.length){s=2;ivl=wasRe?Math.max(1,ivl):1;step=0;due=addDays(now,ivl)}else due=now+st[step]*MIN}
    else{s=2;ivl=wasRe?Math.max(2,ivl):4;step=0;due=addDays(now,ivl)}
  }else{
    if(q===1){lapses++;ease=Math.max(1.3,ease-.2);ivl=1;s=3;step=0;due=now+RSTEPS[0]*MIN}
    else{
      if(q===2){ivl=Math.max(ivl+1,ivl*1.2);ease=Math.max(1.3,ease-.15)}
      else if(q===3)ivl=Math.max(ivl+1,ivl*ease);
      else{ivl=Math.max(ivl+2,ivl*ease*1.3);ease+=.15}
      ivl=ivl>3?Math.round(ivl*(.95+Math.random()*.1)):Math.round(ivl);
      ivl=Math.min(ivl,3650);due=addDays(now,ivl)}
  }
  c=[s,step,due,ivl,Math.round(ease*100)/100,reps,lapses,first];
  S.cards[hz]=c;dirty(hz);
  return {old,c,changed:true};
}
function whenTxt(c){const ms=c[2]-Date.now();if(ms<=0)return 'ngay bây giờ';if(ms<3600e3)return Math.max(1,Math.round(ms/MIN))+' phút nữa';if(c[0]!==2)return Math.round(ms/3600e3)+' giờ nữa';const d=c[3];return d===1?'ngày mai':d+' ngày nữa'}

/* ---------- levels, xp, quests ---------- */
const TITLES=['Người gieo hạt','Tân binh','Học trò','Tú tài','Cử nhân','Tiến sĩ','Hoàng giáp','Thám hoa','Bảng nhãn','Trạng nguyên'];
function lvlInfo(xp){let l=1,need=100,acc=0;while(xp>=acc+need){acc+=need;l++;need=100+30*(l-1)}return {l,cur:xp-acc,need,title:TITLES[Math.min(TITLES.length-1,Math.floor((l-1)/4))]}}
const QPOOL=[
 {id:'r3',t:'Hoàn thành 3 vòng',g:3,k:'rounds'},
 {id:'cb',t:'Đạt combo 12',g:12,k:'maxCombo'},
 {id:'c40',t:'Trả lời đúng 40 câu',g:40,k:'correct'},
 {id:'n8',t:'Gieo 8 hạt mới',g:8,k:'newc'},
 {id:'l8',t:'Nghe đúng 8 câu',g:8,k:'listenOk'},
 {id:'p10',t:'Đúng 10 câu Việt → Hán',g:10,k:'prodOk'},
 {id:'f15',t:'15 câu đúng dưới 3 giây',g:15,k:'fast'},
 {id:'t6',t:'Chọn đúng thanh điệu 6 lần',g:6,k:'toneOk'},
 {id:'pf',t:'1 vòng không sai câu nào',g:1,k:'perfect'}];
function quests(){const d=today();let h=0;for(const ch of d.d)h=(h*31+ch.charCodeAt(0))>>>0;const p=QPOOL.slice(),out=[];while(out.length<3){h=(h*1103515245+12345)>>>0;out.push(p.splice(h%p.length,1)[0])}return out}
function checkQuests(){const d=today();d.qd=d.qd||[];for(const q of quests()){if(!d.qd.includes(q.id)&&(d[q.k]||0)>=q.g){d.qd.push(q.id);addXP(30);toast('Xong nhiệm vụ: '+q.t+' · +30 XP');sfx('lvl')}}}
let lastLvl=0;
function addXP(n){n=Math.round(n);if(n<=0)return;const before=lvlInfo(S.xp).l;S.xp+=n;inc('xpd',n);const after=lvlInfo(S.xp).l;if(after>before){setTimeout(()=>{toast('Lên cấp '+after+': '+lvlInfo(S.xp).title);sfx('lvl')},400)}}
function bumpStreak(){const st=S.streak,k=dayKey();if(st.last===k)return;
  const gap=st.last?dayDiff(st.last,k):99;
  if(gap===1)st.n++;else if(gap>1&&gap-1<=st.sh&&st.n>0){st.sh-=gap-1;st.n++;toast('Đã dùng '+(gap-1)+' khiên để giữ chuỗi ngày')}else st.n=1;
  st.last=k;if(st.n%7===0&&st.sh<2){st.sh++;setTimeout(()=>toast('Chuỗi '+st.n+' ngày: nhận thêm 1 khiên'),900)}
  st.best=Math.max(st.best||0,st.n)}
function streakAlive(){const st=S.streak;if(!st.last)return 0;const g=dayDiff(st.last,dayKey());return g<=1+st.sh?st.n:0}

/* ---------- queue ---------- */
let ORDER=[];
function buildOrder(){const st=S.set.start||1;ORDER=W.filter(w=>w.lv>=st&&w.lv<=5).map(w=>w.hz)}
function nextNew(n){const out=[];const evOn=S.set.ev;let i=0,j=0;const d=today();let k=d.newc||0;
  while(out.length<n){const useEv=evOn&&(k%5===4);let hz=null;
    if(useEv){while(j<EV.length&&(card(EV[j])||out.includes(EV[j])))j++;if(j<EV.length)hz=EV[j]}
    if(!hz){while(i<ORDER.length&&(card(ORDER[i])||out.includes(ORDER[i])))i++;if(i<ORDER.length)hz=ORDER[i];else if(evOn){while(j<EV.length&&(card(EV[j])||out.includes(EV[j])))j++;if(j<EV.length)hz=EV[j]}}
    if(!hz)break;out.push(hz);k++}
  return out}
function counts(){const now=Date.now();let due=0,learn=0;for(const hz in S.cards){const c=S.cards[hz];if(c[2]<=now){if(c[0]===2)due++;else learn++}}
  const d=today();const newLeft=Math.max(0,(S.set.newPer+(d.bonusNew||0))-(d.newc||0));return {due,learn,newLeft}}
function dueList(){const now=Date.now(),L=[],R=[];for(const hz in S.cards){const c=S.cards[hz];if(c[2]<=now&&IDX[hz])(c[0]===2?R:L).push(hz)}
  L.sort((a,b)=>card(a)[2]-card(b)[2]);R.sort((a,b)=>card(a)[2]-card(b)[2]||card(a)[4]-card(b)[4]);return {L,R}}
function practicePool(n,ex){const now=Date.now();const a=Object.keys(S.cards).filter(h=>IDX[h]&&!ex.includes(h));
  a.sort((x,y)=>{const c=card(x),d=card(y);const sx=(c[0]!==2?0:c[3])-c[6]*2,sy=(d[0]!==2?0:d[3])-d[6]*2;return sx-sy||c[2]-d[2]});
  return shuffle(a.slice(0,Math.max(n*3,12))).slice(0,n)}
function makeRound(mode){
  const SIZE=10;const {L,R}=dueList();const cnt=counts();
  let nNew=0;
  if(mode==='new'){nNew=5;const d=today();d.bonusNew=(d.bonusNew||0)+Math.max(0,5-cnt.newLeft)}
  else if(mode!=='weak'){const load=L.length+R.length;nNew=Math.min(cnt.newLeft,load>=8?2:load>=4?3:4)}
  const news=nextNew(nNew);
  const learn=mode==='weak'?[]:L.slice(0,4);
  let rev=mode==='weak'?[]:R.slice(0,Math.max(0,SIZE-learn.length-news.length*2));
  let base=shuffle(learn.concat(rev)).map(hz=>({t:'q',hz}));
  const used=learn.concat(rev,news);
  if(base.length+news.length*2<SIZE){const p=practicePool(SIZE-base.length-news.length*2,used);base=base.concat(p.map(hz=>({t:'q',hz,practice:true})));used.push(...p)}
  if(!base.length&&!news.length){const more=nextNew(4);more.forEach(h=>news.push(h))}
  // weave new words
  let list=base.slice();
  news.forEach((hz,i)=>{let p=Math.min(list.length,1+i*3);list.splice(p,0,{t:'intro',hz});list.splice(Math.min(list.length,p+3),0,{t:'q',hz,first:true})});
  news.forEach(hz=>list.push({t:'q',hz,practice:true,late:true}));
  // match bonus
  const known=used.filter(h=>IDX[h]);
  if(known.length>=4){const pos=Math.floor(list.length*.6);list.splice(pos,0,{t:'match',hzs:shuffle(known).slice(0,4)})}
  return list}

/* ---------- question types ---------- */
const TM={a:'āáǎà',e:'ēéěè',i:'īíǐì',o:'ōóǒò',u:'ūúǔù',ü:'ǖǘǚǜ'};
const MARK={};for(const v in TM)[...TM[v]].forEach((ch,i)=>MARK[ch]=[v,i]);
const plain=py=>py.toLowerCase().replace(/./g,ch=>MARK[ch]?MARK[ch][0]:ch).replace(/ü/g,'v').replace(/[^a-z]/g,'');
function toneVariants(py){const pos=[];[...py].forEach((ch,i)=>{if(MARK[ch.toLowerCase()])pos.push(i)});if(!pos.length)return [];
  const chars=[...py],set=new Set();let guard=0;
  while(set.size<3&&guard++<60){const c=chars.slice();const k=pos.length===1?1:1+rnd(Math.min(2,pos.length));shuffle(pos).slice(0,k).forEach(i=>{const ch=c[i],up=ch!==ch.toLowerCase();const [v,t]=MARK[ch.toLowerCase()];let nt=rnd(4);if(nt===t)nt=(t+1+rnd(3))%4;let r=TM[v][nt];c[i]=up?r.toUpperCase():r});const s=c.join('');if(s!==py)set.add(s)}
  return set.size>=3?[...set].slice(0,3):[]}
function pool(w){return BYLV[w.lv]||W}
function distract(w,n,by){const P=pool(w);const len=[...w.hz].length;const out=[];const seen=new Set([w.hz]);const vis=new Set([w.vi]);
  const ok=x=>!seen.has(x.hz)&&!vis.has(x.vi)&&!w.hz.includes(x.hz)&&!x.hz.includes(w.hz);
  const add=x=>{out.push(x);seen.add(x.hz);vis.add(x.vi)};
  if(by==='sound'){const p=plain(w.py).slice(0,2);for(const x of shuffle(P).slice(0,400)){if(out.length>=2)break;if(ok(x)&&[...x.hz].length===len&&plain(x.py).slice(0,2)===p)add(x)}}
  for(let tries=0;out.length<n&&tries<600;tries++){const x=P[rnd(P.length)];if(ok(x)&&(by==='vi'||[...x.hz].length===len||tries>300))add(x)}
  for(let tries=0;out.length<n&&tries<2000;tries++){const x=W[rnd(W.length)];if(ok(x))add(x)}
  return out}
function pickType(hz,prev,fixMode){const w=IDX[hz],c=card(hz),st=stage(c);
  let opts=st<=1?['hz2vi','hz2vi','listen','vi2hz']:st===2?['vi2hz','listen','hz2vi','tone']:st===3?['vi2hz','listen','tone','cloze','hz2vi']:['cloze','vi2hz','tone','listen','cloze'];
  if(fixMode)opts=['vi2hz','listen','hz2vi'];
  const can={tone:toneVariants(w.py).length===3,cloze:!!(w.ex&&w.ex.includes(w.hz)),listen:S.set.listen};
  opts=opts.filter(t=>can[t]!==false);if(!opts.length)opts=['hz2vi'];
  const o2=opts.filter(t=>t!==prev);return (o2.length?o2:opts)[rnd((o2.length?o2:opts).length)]}
function buildQ(hz,type){const w=IDX[hz];let q={hz,type,w};
  if(type==='hz2vi'){q.ans=w.vi;q.opts=shuffle([w].concat(distract(w,3,'vi'))).map(x=>x.vi)}
  else if(type==='vi2hz'||type==='cloze'){q.ans=w.hz;q.opts=shuffle([w].concat(distract(w,3,'hz'))).map(x=>x.hz)}
  else if(type==='listen'){q.ans=w.hz;q.opts=shuffle([w].concat(distract(w,3,'sound'))).map(x=>x.hz)}
  else if(type==='tone'){q.ans=w.py;q.opts=shuffle([w.py].concat(toneVariants(w.py)))}
  if(type==='cloze'&&q.opts.some(o=>o!==w.hz&&w.ex.includes(o)))return buildQ(hz,'vi2hz');
  return q}

/* ---------- audio ---------- */
let AC=null;const CH={},CHP={},BUF={};let SRC=null;let audioOK=null;
function ctx(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){AC=null}}if(AC&&AC.state==='suspended')AC.resume().catch(()=>{});return AC}
function chunkOf(text){const w=IDX[text];if(w)return w.au;const x=EXI[text];return x==null?null:x}
let EXI={};const AUDIO_BASE=window.AUDIO_BASE||'';
function loadChunk(c){if(c==null)return Promise.reject();if(CH[c])return Promise.resolve(CH[c]);if(!CHP[c]){const f=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});const pth='audio/a'+pad2(c)+'.json';CHP[c]=f(AUDIO_BASE+pth).catch(e=>{if(AUDIO_BASE)return f(pth);throw e}).then(j=>(CH[c]=j)).catch(e=>{delete CHP[c];throw e})}return CHP[c]}
function b64(u){const s=atob(u.split(',')[1]);const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b.buffer}
async function say(text,rate){if(!text)return;const a=ctx();
  try{if(!a)throw 0;let buf=BUF[text];if(!buf){const j=await loadChunk(chunkOf(text));const u=j[text];if(!u)throw 0;buf=await new Promise((res,rej)=>{const p=a.decodeAudioData(b64(u),res,rej);if(p&&p.then)p.then(res,rej)});BUF[text]=buf}
    if(SRC)try{SRC.stop()}catch(e){}const s=a.createBufferSource();s.buffer=buf;if(rate&&rate!==1)s.playbackRate.value=rate;s.connect(a.destination);s.start();SRC=s;audioOK=true;return new Promise(r=>{s.onended=r;setTimeout(r,(buf.duration/(rate||1)+.3)*1000)})}
  catch(e){if('speechSynthesis' in window){const v=speechSynthesis.getVoices().find(x=>/^zh/i.test(x.lang));if(v){const u=new SpeechSynthesisUtterance(text);u.lang='zh-CN';u.voice=v;u.rate=.85*(rate||1);speechSynthesis.cancel();speechSynthesis.speak(u);return}}audioOK=false}}
function sfx(k){if(!S.set.sound)return;const a=ctx();if(!a)return;const t=a.currentTime;
  const note=(f,d,st,type='sine',g=.12)=>{const o=a.createOscillator(),gn=a.createGain();o.type=type;o.frequency.value=f;gn.gain.setValueAtTime(0,t+st);gn.gain.linearRampToValueAtTime(g,t+st+.01);gn.gain.exponentialRampToValueAtTime(.001,t+st+d);o.connect(gn);gn.connect(a.destination);o.start(t+st);o.stop(t+st+d+.05)};
  if(k==='ok'){const up=Math.min(combo,20)*18;note(660+up,.12,0);note(990+up,.18,.08)}
  else if(k==='bad'){note(196,.25,0,'sawtooth',.07);note(147,.3,.1,'sawtooth',.06)}
  else if(k==='seed'){note(520,.1,0,'triangle');note(780,.15,.07,'triangle')}
  else if(k==='lvl'){[523,659,784,1047].forEach((f,i)=>note(f,.2,i*.09,'triangle',.1))}
  else if(k==='end'){[392,523,659,784,1047].forEach((f,i)=>note(f,.22,i*.1,'triangle',.1))}}

/* ---------- svg ---------- */
function plant(st){const g={0:'<ellipse cx="16" cy="25" rx="10" ry="3" fill="#b9a587"/>',
 1:'<ellipse cx="16" cy="26" rx="10" ry="3" fill="#b9a587"/><ellipse cx="16" cy="21" rx="4.5" ry="5.5" fill="#a0703c"/><path d="M16 16c0-2 1-3 2-4" stroke="#6aa84f" stroke-width="2" fill="none" stroke-linecap="round"/>',
 2:'<ellipse cx="16" cy="27" rx="10" ry="3" fill="#b9a587"/><path d="M16 27V15" stroke="#4d9a3a" stroke-width="2.4" stroke-linecap="round"/><path d="M16 18c-6 0-8-4-8-7 5 0 8 3 8 7z" fill="#8fd46b"/><path d="M16 16c0-5 3-8 8-8 0 4-3 8-8 8z" fill="#6cc052"/>',
 3:'<ellipse cx="16" cy="28" rx="10" ry="3" fill="#b9a587"/><path d="M16 28V9" stroke="#3d8a2f" stroke-width="2.6" stroke-linecap="round"/><path d="M16 22c-6 0-9-3-9-6 5 0 9 2 9 6zM16 17c6 0 9-3 9-6-5 0-9 2-9 6zM16 12c-4 0-6-3-6-6 4 0 6 2 6 6z" fill="#4fae55"/>',
 4:'<ellipse cx="16" cy="29" rx="10" ry="2.6" fill="#b9a587"/><path d="M16 29V17" stroke="#7a5230" stroke-width="3.4" stroke-linecap="round"/><circle cx="16" cy="12" r="9" fill="#1f8a4c"/><circle cx="11" cy="15" r="5" fill="#27a05a"/><circle cx="21" cy="14" r="5" fill="#177a40"/>',
 5:'<ellipse cx="16" cy="29" rx="10" ry="2.6" fill="#b9a587"/><path d="M16 29V17" stroke="#7a5230" stroke-width="3.4" stroke-linecap="round"/><circle cx="16" cy="12" r="9" fill="#1f8a4c"/><circle cx="11" cy="15" r="5" fill="#27a05a"/><circle cx="21" cy="14" r="5" fill="#177a40"/><g fill="#f36b9a"><circle cx="11" cy="9" r="2.4"/><circle cx="20" cy="8" r="2.4"/><circle cx="16" cy="14" r="2.4"/><circle cx="23" cy="15" r="2"/><circle cx="9" cy="16" r="2"/></g><g fill="#ffe08a"><circle cx="11" cy="9" r=".9"/><circle cx="20" cy="8" r=".9"/><circle cx="16" cy="14" r=".9"/></g>'}[st];
 return '<svg viewBox="0 0 32 32" aria-hidden="true">'+g+'</svg>'}
const FLAME='<svg viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="#ff7a1a"/><path d="M12 12c1 2 3 3 3 5a3 3 0 0 1-6 0c0-1 1-2 1.5-2.5.3 1 .8 1.5 1.5 1.5 0-1.5-.5-2.5 0-4z" fill="#ffd23f"/></svg>';
const SHIELD='<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#4aa3df"/><path d="M8.5 12l2.5 2.5 4.5-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SPK='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
function ringSVG(p){const r=34,c=2*Math.PI*r;return '<svg class="ring" viewBox="0 0 84 84"><circle cx="42" cy="42" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="10"/><circle cx="42" cy="42" r="'+r+'" fill="none" stroke="var(--sun)" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+c+'" stroke-dashoffset="'+(c*(1-Math.min(1,p)))+'" transform="rotate(-90 42 42)"/><text x="42" y="48" text-anchor="middle" font-size="18" font-weight="800" fill="currentColor">'+Math.round(Math.min(1,p)*100)+'%</text></svg>'}
function hvOf(hz){return [...hz].map(ch=>HZ[ch]?HZ[ch][0]:'').filter(Boolean).join(' ')}

/* ---------- UI shell ---------- */
let tab='home',plotLv=1,colLv=1,colQ='',colStage=-1,colLimit=120;
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2600)}
function setTab(t){tab=t;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));render();scrollTo(0,0)}
function render(){if(!authKnown)return;if(FBCFG&&AUTH&&!USER&&!isGuest())return renderLogin();if(USER&&!syncReady)return renderLoading('Đang tải vườn…');if(!S.set.onb)return renderOnb();$('#nav').classList.remove('hide');if(tab==='home')renderHome();else if(tab==='les')renderLes();else if(tab==='col')renderCol();else renderSet()}
function topBar(){const li=lvlInfo(S.xp);const sn=streakAlive();
  return '<div class="top"><div class="lvl"><div class="badge">'+li.l+'</div><div style="flex:1"><b>'+esc(li.title)+'</b><span class="small">'+li.cur+' / '+li.need+' XP</span><div class="xpbar"><i style="width:'+(li.cur/li.need*100)+'%"></i></div></div></div>'+
  '<div class="pill" title="Chuỗi ngày">'+FLAME+sn+'</div><div class="pill" title="Khiên giữ chuỗi">'+SHIELD+(S.streak.sh||0)+'</div></div>'}
function renderOnb(){$('#nav').classList.add('hide');
  $('#app').innerHTML='<div class="end" style="text-align:left"><div class="hero"><h1>Vườn Chữ Hán</h1><p>Mỗi từ là một cây. Trả lời đúng thì cây lớn lên, tới hạn ôn thì cây khát nước. Tưới đều mỗi ngày là từ nằm lại trong đầu.</p>'+plotDemo()+'</div>'+
  '<h2 style="font-size:24px;margin:6px 0 0">Bạn bắt đầu từ đâu?</h2><p class="small">Các cấp đã học sẽ được trồng sẵn dạng cây non, rồi quay lại ôn rải rác trong 3 tuần tới. Từ nào bạn sai sẽ được học lại.</p><div class="onb">'+
  [[1,'Mới bắt đầu','Bắt đầu từ HSK 1'],[2,'Đã học xong HSK 1','Gieo hạt mới từ HSK 2'],[3,'Đã học xong HSK 2','Gieo hạt mới từ HSK 3'],[4,'Đã học xong HSK 3','Gieo hạt mới từ HSK 4'],[5,'Đã học xong HSK 4','Gieo hạt mới từ HSK 5']].map(([l,a,b])=>'<button data-start="'+l+'">'+a+'<small>'+b+'</small></button>').join('')+'</div><p class="small" style="margin-top:16px">Đã học bên Luyện Nói HSK hoặc Sổ Từ HSK? Nhập tiến độ ở đây thay vì chọn cấp.</p>'+importUI()+'</div>';
  $('#app').querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{ctx();place(+b.dataset.start);plotLv=colLv=+b.dataset.start;S.set.onb=true;S.set.upd=Date.now();save();render()});bindImport(()=>{plotLv=colLv=Math.min(5,Math.max(1,...W.filter(w=>card(w.hz)&&w.lv<=5).map(w=>w.lv)));render()})}
function plotDemo(){let h='<div class="plot">';for(let i=0;i<120;i++){const t=[0,0,1,2,3,4,5,3,2,0][i%10];h+='<i class="'+(t?'t'+t:'')+'"></i>'}return h+'</div>'}
function place(start){S.set.start=start;buildOrder();if(start<=1)return;const now=Date.now();
  for(const w of W){if(w.lv<start&&!card(w.hz)){const ivl=3+rnd(6);S.cards[w.hz]=[2,0,addDays(now,1+rnd(21)),ivl,2.5,1,0,dayKey()];dirty(w.hz)}}}
function plotHTML(lv){const ws=BYLV[lv]||[];const now=Date.now();let h='';for(const w of ws){const c=card(w.hz),s=stage(c);h+='<i class="'+(s?'t'+s:'')+(c&&c[2]<=now?' dry':'')+'" title="'+esc(w.hz)+'"></i>'}return h}
function renderHome(){const cn=counts(),d=today();const due=cn.due+cn.learn;const ws=BYLV[plotLv]||[];
  const st=[0,0,0,0,0,0];ws.forEach(w=>st[stage(card(w.hz))]++);
  const sn=streakAlive();const risk=S.streak.n>0&&S.streak.last!==dayKey();
  let main,sub;if(due>0){main='Tưới cây';sub=due+' từ đến hạn ôn'+(cn.newLeft?' · '+Math.min(cn.newLeft,4)+' hạt mới':'')}else if(cn.newLeft>0){main='Gieo hạt mới';sub='Còn '+cn.newLeft+' hạt hôm nay'}else{main='Luyện thêm';sub='Vườn đã tưới xong, ôn lại từ yếu'}
  const goal=(d.xpd||0)/S.set.goal;
  $('#app').innerHTML=topBar()+(risk&&sn?'<div class="warn">Chuỗi <b>'+sn+' ngày</b> đang chờ bạn. Chơi 1 vòng hôm nay để giữ chuỗi.</div>':'')+
  '<section class="hero"><h1>Vườn Chữ Hán</h1><p>'+st[5]+' cây nở hoa (đã thuộc) · '+(ws.length-st[0])+' / '+ws.length+' từ '+esc(LVNAMES[plotLv])+' đã gieo</p>'+
  '<div class="lvtabs">'+[1,2,3,4,5,6].map(l=>'<button data-lv="'+l+'" class="'+(l===plotLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="plot" id="plot" style="--cs:'+(ws.length>900?7:ws.length>400?9:13)+'px">'+plotHTML(plotLv)+'</div>'+
  '<div class="legend">'+[[1,'Hạt'],[2,'Mầm'],[3,'Cây non'],[4,'Cây lớn'],[5,'Nở hoa']].map(([s,t])=>'<span><i style="background:var(--s'+s+')"></i>'+t+' '+st[s]+'</span>').join('')+'<span><i style="outline:2px solid var(--sun)"></i>Khát nước</span></div>'+
  '<button class="play" id="play"><span>'+main+'<small>'+sub+'</small></span></button>'+
  '<div class="extra"><button id="more">Gieo thêm 5 hạt</button><button id="weak">Luyện từ yếu</button><button id="dict">Chép chính tả</button></div></section>'+
  '<div class="grid2"><div class="box"><h2>Mục tiêu hôm nay</h2><div class="goal">'+ringSVG(goal)+'<div><b>'+(d.xpd||0)+' / '+S.set.goal+' XP</b><div class="small">'+(d.rounds||0)+' vòng · '+(d.correct||0)+' câu đúng · '+(d.newc||0)+' hạt mới</div><div class="small">'+(goal>=1?'Đã đạt mục tiêu. Chơi thêm thì cây càng lớn nhanh.':'Khoảng '+Math.max(1,Math.ceil((S.set.goal-(d.xpd||0))/180))+' vòng nữa là đạt.')+'</div></div></div></div>'+
  '<div class="box"><h2>Nhiệm vụ ngày</h2>'+quests().map(q=>{const v=Math.min(q.g,d[q.k]||0),dn=(d.qd||[]).includes(q.id);return '<div class="quest'+(dn?' done':'')+'"><div class="tick">'+(dn?'✓':'')+'</div><div class="qb">'+esc(q.t)+' <span class="small">'+v+'/'+q.g+' · +30 XP</span><div class="bar"><i style="width:'+(v/q.g*100)+'%"></i></div></div></div>'}).join('')+'</div></div>'+
  forecastBox();
  $('#play').onclick=()=>startRound();$('#more').onclick=()=>startRound('new');$('#weak').onclick=()=>startRound('weak');$('#dict').onclick=()=>{lesLv=Math.min(6,plotLv);setTab('les')};
  document.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{plotLv=+b.dataset.lv;renderHome()});const on=document.querySelector('.lvtabs .on');if(on)on.parentNode.scrollLeft=on.offsetLeft-40}
function forecastBox(){const now=Date.now();const days=[0,0,0,0,0,0,0];for(const hz in S.cards){const c=S.cards[hz];const dd=Math.max(0,Math.round((dayStart(c[2])-dayStart(now))/864e5));if(dd<7)days[dd]++}
  const m=Math.max(1,...days);const lab=['Nay','Mai','+2','+3','+4','+5','+6'];
  return '<div class="box" style="margin-top:12px"><h2>Lịch tưới 7 ngày tới</h2><div class="bars">'+days.map((v,i)=>'<div style="height:'+(v/m*100)+'%" title="'+v+'"><span>'+lab[i]+' '+v+'</span></div>').join('')+'</div><div style="height:22px"></div></div>'}
function renderCol(){const ws=(BYLV[colLv]||[]);const st=[0,0,0,0,0,0];ws.forEach(w=>st[stage(card(w.hz))]++);
  const q=colQ.trim().toLowerCase();const qp=plain(q);
  let list=ws.filter(w=>(colStage<0||stage(card(w.hz))===colStage)&&(!q||w.hz.includes(q)||w.vi.toLowerCase().includes(q)||(qp&&plain(w.py).includes(qp))));
  const log=S.log;const keys=[];for(let i=13;i>=0;i--)keys.push(dayKey(addDays(Date.now(),-i)));const mxn=Math.max(1,...keys.map(k=>(log[k]||{}).n||0));
  $('#app').innerHTML=topBar()+'<div class="chips">'+[1,2,3,4,5,6].map(l=>'<button data-cl="'+l+'" class="'+(l===colLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="box"><div class="sum">'+[1,2,3,4,5].map(s=>'<button data-cs="'+s+'" style="border-radius:12px;padding:4px;'+(colStage===s?'background:var(--bg)':'')+'">'+plant(s)+'<b>'+st[s]+'</b>'+STN[s]+'</button>').join('')+'</div><p class="small" style="margin:8px 0 0">'+st[5]+' / '+ws.length+' từ đã thuộc vững (ôn cách nhau từ 21 ngày). '+st[0]+' từ chưa gieo.</p></div>'+
  '<div class="box" style="margin-top:12px"><h2>Hạt mới mỗi ngày (14 ngày)</h2><div class="bars">'+keys.map(k=>{const v=(log[k]||{}).n||0;return '<div style="height:'+(v/mxn*100)+'%"><span>'+(+k.slice(8))+'</span></div>'}).join('')+'</div><div style="height:20px"></div></div>'+
  '<input class="search" id="q" placeholder="Tìm chữ Hán, pinyin hoặc nghĩa" value="'+esc(colQ)+'" style="margin-top:12px">'+
  '<div class="wlist">'+list.slice(0,colLimit).map(w=>{const c=card(w.hz);return '<button class="wrow" data-w="'+esc(w.hz)+'">'+plant(stage(c))+'<span class="h">'+esc(w.hz)+'</span><span class="t">'+esc(w.vi)+'<br><small>'+esc(w.py)+'</small></span><span class="due">'+(c?(c[2]<=Date.now()?'Khát nước':esc(whenTxt(c))):'')+'</span></button>'}).join('')+'</div>'+
  (list.length>colLimit?'<button class="btn ghost" id="lm" style="width:100%;margin-top:10px">Xem thêm ('+(list.length-colLimit)+')</button>':'');
  document.querySelectorAll('[data-cl]').forEach(b=>b.onclick=()=>{colLv=+b.dataset.cl;colStage=-1;colLimit=120;renderCol()});
  document.querySelectorAll('[data-cs]').forEach(b=>b.onclick=()=>{const s=+b.dataset.cs;colStage=colStage===s?-1:s;renderCol()});
  const inp=$('#q');inp.oninput=()=>{colQ=inp.value;clearTimeout(inp._t);inp._t=setTimeout(()=>{const p=inp.selectionStart;renderCol();const n=$('#q');n.focus();n.setSelectionRange(p,p)},250)};
  document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>detail(b.dataset.w));
  const lm=$('#lm');if(lm)lm.onclick=()=>{colLimit+=200;renderCol()}}
function wordBlock(w){const hv=hvOf(w.hz);const mn=[...new Set([...w.hz])].filter(ch=>HZ[ch]&&(HZ[ch][1]||HZ[ch][2]));
  return '<div class="hv">'+esc(hv)+'</div><div class="big hz">'+esc(w.hz)+'</div><div class="py">'+esc(w.py)+'</div><div class="vi">'+(w.em?esc(w.em)+' ':'')+esc(w.vi)+'</div>'+
  (w.ex?'<div class="exbox"><button class="spk sm" data-say="'+esc(w.ex)+'" aria-label="Nghe câu">'+SPK+'</button><div><div class="zh">'+esc(w.ex).split(esc(w.hz)).join('<b>'+esc(w.hz)+'</b>')+'</div><div class="p">'+esc(w.exp)+'</div><div class="v">'+esc(w.exv)+'</div></div></div>':'')+
  (mn.length?'<div class="mn">'+mn.map(ch=>'<div><span class="c">'+esc(ch)+'</span><b>'+esc(HZ[ch][0])+'</b> '+esc(HZ[ch][1])+(HZ[ch][2]?'<br><span class="small">'+esc(HZ[ch][2])+'</span>':'')+'</div>').join('')+'</div>':'')}
function bindSay(root){root.querySelectorAll('[data-say]').forEach(b=>b.onclick=e=>{e.stopPropagation();say(b.dataset.say)})}
function detail(hz){const w=IDX[hz],c=card(hz);const sh=document.createElement('div');sh.className='sheet';
  sh.innerHTML='<div class="in intro" style="border:0">'+'<div class="seed" style="color:var(--leaf)">'+plant(stage(c)).replace('<svg','<svg width="20" height="20"')+STN[stage(c)]+(c?' · ôn '+esc(whenTxt(c)):'')+'</div>'+wordBlock(w)+'<p class="small">'+esc(LVNAMES[w.lv])+(w.lt?' · '+esc(w.lt):'')+(c?' · đã ôn '+c[5]+' lần, quên '+c[6]+' lần':'')+'</p><div class="btnrow"><button class="btn" data-say="'+esc(w.hz)+'">Nghe từ</button><button class="btn ghost" id="cls">Đóng</button></div></div>';
  document.body.appendChild(sh);bindSay(sh);sh.onclick=e=>{if(e.target===sh)sh.remove()};sh.querySelector('#cls').onclick=()=>sh.remove();say(hz)}
function sw(id,on){return '<button class="sw'+(on?' on':'')+'" id="'+id+'" role="switch" aria-checked="'+!!on+'"></button>'}
function renderSet(){const s=S.set;
  $('#app').innerHTML=topBar()+'<div class="box set"><h2>Cài đặt</h2>'+
  '<div class="row"><label>Hạt mới mỗi ngày<small>Số từ mới được gieo mỗi ngày. Nút "Gieo thêm 5 hạt" vẫn dùng được.</small></label><select id="np">'+[5,10,15,20,30].map(n=>'<option'+(n===s.newPer?' selected':'')+'>'+n+'</option>').join('')+'</select></div>'+
  '<div class="row"><label>Mục tiêu XP mỗi ngày<small>Một vòng thường cho 150–250 XP.</small></label><select id="gl">'+[100,200,300,500,800].map(n=>'<option'+(n===s.goal?' selected':'')+'>'+n+'</option>').join('')+'</select></div>'+
  '<div class="row"><label>Gieo hạt mới từ cấp<small>Chọn cấp cao hơn sẽ trồng sẵn các cấp dưới thành cây non để ôn lại.</small></label><select id="stl">'+[1,2,3,4,5].map(n=>'<option value="'+n+'"'+(n===s.start?' selected':'')+'>HSK '+n+'</option>').join('')+'</select></div>'+
  '<div class="row"><label>Xen từ chuyên ngành<small>Trạm sạc, đổi pin, BMS, sự cố, KPI, hợp đồng: cứ 5 hạt mới có 1 từ chuyên ngành.</small></label>'+sw('sev',s.ev)+'</div>'+
  '<div class="row"><label>Câu hỏi nghe<small>Tắt khi đang ở nơi không bật loa được.</small></label>'+sw('sls',s.listen)+'</div>'+
  '<div class="row"><label>Tự đọc từ khi hiện đáp án</label>'+sw('sau',s.auto)+'</div>'+
  '<div class="row"><label>Tự sang câu khi trả lời đúng</label>'+sw('sad',s.adv)+'</div>'+
  '<div class="row"><label>Hiệu ứng âm thanh</label>'+sw('ssd',s.sound)+'</div>'+
  '<div class="row"><label>Kiểm tra âm thanh<small id="atr">Phát tiếng bíp rồi đọc chữ 你.</small></label><button class="btn ghost" id="at" style="min-height:44px;font-size:15px;padding:0 14px">Thử</button></div></div>'+
  accountUI()+importUI()+'<div class="box set" style="margin-top:12px"><h2>Lưu tiến độ</h2><p class="small" id="syn">'+esc(syncTxt())+'</p>'+
  '<div class="row"><label>Sao lưu<small>Chép toàn bộ tiến độ thành một đoạn văn bản để cất đi.</small></label><button class="btn ghost" id="cp" style="min-height:44px;font-size:15px;padding:0 14px">Chép</button></div>'+
  '<div><label class="small" for="imp">Khôi phục: dán đoạn sao lưu vào đây</label><textarea id="imp"></textarea><button class="btn ghost" id="ib" style="width:100%;margin-top:8px;min-height:48px;font-size:16px">Khôi phục</button></div>'+
  '<div class="row"><label>Xóa toàn bộ tiến độ</label><button class="btn ghost" id="rs" style="min-height:44px;font-size:15px;padding:0 14px;color:var(--bad)">Xóa</button></div></div>'+
  '<p class="small" style="margin:14px 4px">Lịch ôn: từ mới học 2 bước (sau 1 phút, rồi 10 phút), sau đó ôn sau 1 ngày; mỗi lần nhớ, khoảng cách nhân với hệ số dễ (bắt đầu 2,5). Trả lời sai thì học lại sau 10 phút và khoảng cách về 1 ngày. Trả lời quá 10 giây tính là "khó". Từ ôn cách nhau từ 21 ngày trở lên là đã thuộc. Nghĩa và câu ví dụ do Claude soạn; giọng đọc do máy tạo.</p>';
  bindImport(()=>{setTab('home')});bindAccount();
  const ch=(id,f)=>{$('#'+id).onchange=e=>{f(e.target.value);S.set.upd=Date.now();save()}};
  ch('np',v=>S.set.newPer=+v);ch('gl',v=>S.set.goal=+v);ch('stl',v=>{place(+v);plotLv=colLv=+v;toast('Hạt mới sẽ gieo từ HSK '+v)});
  const tg=(id,k)=>{$('#'+id).onclick=()=>{S.set[k]=!S.set[k];S.set.upd=Date.now();save();renderSet()}};
  tg('sev','ev');tg('sls','listen');tg('sau','auto');tg('sad','adv');tg('ssd','sound');
  $('#at').onclick=async()=>{const r=$('#atr');const a=ctx();if(!a){r.textContent='Trình duyệt này không có Web Audio.';return}const o=S.set.sound;S.set.sound=true;sfx('seed');S.set.sound=o;r.textContent='Âm thanh: '+a.state+'. Đang tải giọng đọc…';audioOK=null;await say('你');r.textContent=audioOK?'Đã phát chữ 你. Nếu không nghe thấy, kiểm tra loa và âm lượng của máy.':'Không tải được giọng đọc. Kiểm tra mạng rồi thử lại.'};
  $('#cp').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(S));toast('Đã chép bản sao lưu')}catch(e){$('#imp').value=JSON.stringify(S);toast('Không chép được, đoạn sao lưu đã hiện ở ô bên dưới')}};
  $('#ib').onclick=()=>{try{const o=JSON.parse($('#imp').value);if(!o.cards)throw 0;S=Object.assign(blank(),o);S.set=Object.assign(blank().set,o.set||{});buildOrder();Object.keys(S.cards).forEach(dirty);save();toast('Đã khôi phục '+Object.keys(S.cards).length+' từ');render()}catch(e){toast('Đoạn sao lưu không hợp lệ')}};
  $('#rs').onclick=()=>confirmBox('Xóa toàn bộ tiến độ?','Mọi cây trong vườn, XP và chuỗi ngày sẽ mất, trên cả các thiết bị đồng bộ.',()=>{const keep=S.set;S=blank();S.set=Object.assign(keep,{onb:false,upd:Date.now()});S.resetAt=Date.now();for(let i=0;i<8;i++)dirtyC.add(i);save();render()})}
function confirmBox(t,m,yes){const sh=document.createElement('div');sh.className='sheet';sh.innerHTML='<div class="in"><h2>'+esc(t)+'</h2><p>'+esc(m)+'</p><div class="btnrow"><button class="btn" id="y" style="background:var(--bad);box-shadow:none">Xóa</button><button class="btn ghost" id="n">Thôi</button></div></div>';document.body.appendChild(sh);sh.querySelector('#n').onclick=()=>sh.remove();sh.querySelector('#y').onclick=()=>{sh.remove();yes()}}


/* ---------- nhập tiến độ từ Luyện Nói HSK / Sổ Từ HSK ---------- */
function parseTxt(t){t=String(t||'').replace(/^\uFEFF/,'').trim();try{return JSON.parse(t)}catch(e){}const i=t.indexOf('{'),j=t.lastIndexOf('}');if(i>=0&&j>i){try{return JSON.parse(t.slice(i,j+1))}catch(e){}}return null}
function importOld(d){
  let cards=null,passed=null;
  if(d&&d.src==='so-tu-hsk'&&d.c){cards=d.c;passed=d.passed||{}}
  else if(d&&d._srs&&d._srs.c){cards=d._srs.c;passed=(d._path&&d._path.passed)||{}}
  else if(d&&d.cards&&d.xp!=null)return {err:'Đây là bản sao lưu của chính Vườn Chữ Hán. Dùng ô Khôi phục ở mục Lưu tiến độ trong Cài đặt.'};
  if(!cards)return {err:'Không nhận ra file. Cần file "Xuất tiến độ" của Luyện Nói HSK hoặc đoạn xuất từ Sổ Từ HSK.'};
  const tz=new Date().getTimezoneOffset()*MIN,now=Date.now();let n=0,skip=0,known=0;
  for(const k in cards){const hz=k.replace(/^w:/,'');if(/^r:/.test(k)||!IDX[hz]){skip++;continue}const a=cards[k];if(!a||!a.q||a.q==='new')continue;
    let c;const ef=Math.max(1.3,+a.ef||2.5),r=Math.max(1,a.r|0),l=a.l|0,first=a.fd?dayKey(a.fd):dayKey();
    if(a.q==='review'){const iv=Math.max(1,a.iv|0);const due=a.dd!=null?a.dd*864e5+tz:addDays(now,iv);c=[2,0,due,iv,ef,r,l,first]}
    else if(a.q==='relearn')c=[3,0,a.due||now,Math.max(1,a.iv|0),ef,r,l,first];
    else c=[1,Math.min(a.st|0,STEPS.length-1),a.due||now,0,ef,r,l,first];
    const lc=card(hz);if(!lc||c[5]>lc[5]){S.cards[hz]=c;dirty(hz);n++}}
  // bài đã qua: từ chưa có thẻ được trồng thành cây non
  const lvDone=new Set(Object.keys(passed).filter(k=>/^f\d$/.test(k)).map(k=>+k.slice(1)));
  const lnDone=new Set(Object.keys(passed).filter(k=>/^\d+$/.test(k)).map(Number));
  for(const w of W){if(card(w.hz)||w.lv>5)continue;if(lvDone.has(w.lv)||lnDone.has(w.ln)){const ivl=3+rnd(6);S.cards[w.hz]=[2,0,addDays(now,1+rnd(14)),ivl,2.5,1,0,dayKey()];dirty(w.hz);known++}}
  if(n+known){S.set.onb=true;S.set.upd=Date.now();buildOrder();save()}
  return {n,known,skip}}
function importMsg(r){return r.err?r.err:(r.n+r.known)?'Đã nhập '+r.n+' thẻ ôn'+(r.known?' và trồng '+r.known+' từ của các bài đã qua':'')+'. Lịch ôn cũ được giữ nguyên.':'File không có thẻ nào mới hơn tiến độ hiện tại.'}
function importUI(){return '<div class="box set" style="margin-top:12px"><h2>Nhập tiến độ từ ứng dụng cũ</h2><p class="small" style="margin:0">Luyện Nói HSK: vào Cài đặt, bấm "Xuất tiến độ" để tải file luyen-noi-tien-do.json, rồi chọn file đó ở đây. Sổ Từ HSK: chép đoạn ở mục "Xuất tiến trình sang ứng dụng Luyện nói" rồi dán vào ô bên dưới. Từ nào có lịch ôn bên đó sẽ giữ đúng lịch; từ của các bài đã qua mà chưa có thẻ được trồng thành cây non.</p>'+
  '<label class="btn ghost" style="display:flex;align-items:center;justify-content:center;margin-top:10px;font-size:16px;cursor:pointer">Chọn file tiến độ<input type="file" id="oldf" accept=".json,.txt,application/json,text/plain" hidden></label>'+
  '<textarea id="oldt" placeholder="Hoặc dán đoạn tiến độ vào đây" style="margin-top:10px"></textarea><button class="btn ghost" id="oldb" style="width:100%;margin-top:8px;min-height:48px;font-size:16px">Nhập đoạn đã dán</button><p class="small" id="oldr" role="status"></p></div>'}
function bindImport(after){const out=m=>{const e=$('#oldr');if(e)e.textContent=m;toast(m)};
  const run=d=>{if(!d){out('Nội dung không phải JSON hợp lệ.');return}const r=importOld(d);out(importMsg(r));if(!r.err&&(r.n+r.known))setTimeout(after,1200)};
  const f=$('#oldf');if(f)f.onchange=async e=>{const x=e.target.files[0];e.target.value='';if(!x)return;run(parseTxt(await x.text()))};
  const b=$('#oldb');if(b)b.onclick=()=>run(parseTxt($('#oldt').value))}
/* ---------- game ---------- */
let G=null,combo=0;
function startRound(mode){ctx();const list=makeRound(mode);if(!list.length){toast('Chưa có từ nào để chơi');return}
  G={list,i:0,mode,xp:0,ok:0,bad:0,graded:0,newc:0,grow:0,dry:0,missed:[],fixAdded:false,maxC:0,prevType:'',total:list.filter(x=>x.t!=='intro').length};
  combo=0;const chs=new Set(list.flatMap(x=>(x.hzs||[x.hz])).map(h=>IDX[h]&&IDX[h].au));chs.forEach(c=>loadChunk(c).catch(()=>{}));
  $('#game').classList.remove('hide');document.body.style.overflow='hidden';step()}
function quit(){$('#game').classList.add('hide');document.body.style.overflow='';G=null;hideFb();save();render()}
function head(){const done=G.list.slice(0,G.i).filter(x=>x.t!=='intro').length;const tot=G.list.filter(x=>x.t!=='intro').length;
  const m=mult();return '<div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(done/tot*100)+'%"></i></div><div class="combo" id="cb">'+(combo>=2?FLAME.replace('<svg','<svg width="18" height="18" style="vertical-align:-3px"')+combo+(m>1?' ×'+m:''):'')+'</div></div>'}
const mult=()=>1+Math.min(2,Math.floor(combo/5)*.5);
function step(){hideFb();if(!G)return;if(G.i>=G.list.length){if(G.missed.length&&!G.fixAdded){G.fixAdded=true;G.list.push({t:'fixhdr'});G.missed.forEach(hz=>G.list.push({t:'q',hz,fix:true}))}else return endRound()}
  const it=G.list[G.i];const g=$('#game');
  if(it.t==='fixhdr'){g.innerHTML='<div class="gwrap">'+head()+'<div class="end"><h2>Vòng sửa sai</h2><p>'+G.missed.length+' từ bạn vừa trả lời sai quay lại một lần nữa, hỏi theo kiểu khác.</p><button class="btn" id="go" style="width:100%">Bắt đầu (Space)</button></div></div>';bindHead();$('#go').onclick=next;G.wait=next;return}
  if(it.t==='intro')return showIntro(it.hz);
  if(it.t==='match')return showMatch(it.hzs);
  const type=pickType(it.hz,G.prevType,it.fix);G.prevType=type;showQ(buildQ(it.hz,type),it)}
function bindHead(){$('#qx').onclick=quit}
function next(){G.wait=null;G.i++;step()}
function showIntro(hz){const w=IDX[hz];if(!card(hz)){S.cards[hz]=[1,0,Date.now(),0,2.5,0,0,dayKey()];dirty(hz);inc('newc');G.newc++;addXP(2);G.xp+=2;sfx('seed')}
  $('#game').innerHTML='<div class="gwrap">'+head()+'<div class="intro"><div class="seed">'+plant(1).replace('<svg','<svg width="20" height="20"')+'Hạt mới · '+esc(LVNAMES[w.lv])+'</div>'+wordBlock(w)+
  '<div style="margin-top:12px"><button class="spk" data-say="'+esc(w.hz)+'" aria-label="Nghe từ">'+SPK+'</button></div></div><button class="next" id="go" style="background:var(--leaf)">Đã gieo, tiếp tục (Space)</button></div>';
  bindHead();bindSay($('#game'));$('#go').onclick=next;G.wait=next;say(w.hz)}
function showQ(q,it){const w=q.w;const c=card(q.hz);G.q=q;G.it=it;G.answered=false;
  let label,prompt,cls='';
  if(q.type==='hz2vi'){label='Chọn nghĩa đúng';prompt='<div class="big hz">'+esc(w.hz)+'</div>'+(stage(c)<=1?'<div class="sub">'+esc(w.py)+'</div>':'')}
  else if(q.type==='vi2hz'){label='Chọn chữ Hán';prompt=(w.em?'<div class="em">'+esc(w.em)+'</div>':'')+'<div class="mid">'+esc(w.vi)+'</div>';cls='hzo'}
  else if(q.type==='listen'){label='Nghe và chọn chữ';prompt='<button class="spk" id="rp" aria-label="Nghe lại">'+SPK+'</button><div class="sub">Phím R để nghe lại</div>';cls='hzo'}
  else if(q.type==='tone'){label='Chọn pinyin đúng thanh điệu';prompt='<div class="big hz">'+esc(w.hz)+'</div><div class="sub">'+esc(w.vi)+'</div>';cls='pyo'}
  else{label='Điền từ vào câu';prompt='<div class="sent hz">'+esc(w.ex).split(esc(w.hz)).join('<u>'+esc(w.hz)+'</u>')+'</div><div class="sub">'+esc(w.exv)+'</div>';cls='hzo'}
  const tag=it.fix?'Sửa sai':it.practice?'Ôn thêm':c&&c[0]===2&&c[2]<=Date.now()?'Tưới cây':c&&c[0]!==2?'Đang học':'';
  $('#game').innerHTML='<div class="gwrap">'+head()+'<div class="qlabel">'+(tag?'<b>'+tag+'</b> · ':'')+label+'</div><div class="prompt">'+prompt+'</div><div class="timer"><i id="tm"></i></div><div class="opts">'+q.opts.map((o,i)=>'<button class="opt '+cls+'" data-i="'+i+'"><span class="k">'+(i+1)+'</span>'+esc(o)+'</button>').join('')+'</div></div>';
  bindHead();document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>answer(+b.dataset.i));
  const go=()=>{if(!G||G.q!==q)return;G.t0=performance.now();const tm=$('#tm');if(tm){tm.style.transition='width 10s linear';requestAnimationFrame(()=>tm.style.width='0')}};
  if(q.type==='listen'){$('#rp').onclick=()=>say(w.hz);say(w.hz).then(go);G.t0=performance.now()}else go()}
function answer(i){if(!G||G.answered)return;G.answered=true;const q=G.q,it=G.it,w=q.w;const pick=q.opts[i];const ok=pick===q.ans;
  const ms=performance.now()-G.t0;const slowF=q.type==='cloze'?1.8:1;
  const btns=document.querySelectorAll('.opt');btns.forEach((b,j)=>{const o=q.opts[j];if(o===q.ans)b.classList.add('ok');else if(j===i)b.classList.add('no');else b.classList.add('dim')});
  const tm=$('#tm');if(tm){tm.style.transition='none';tm.style.width=getComputedStyle(tm).width}
  inc('ans');
  let res=null,qv=1;
  if(!it.fix){const c=card(q.hz);qv=!ok?1:ms>10000*slowF?2:(ms<2500*slowF&&c&&c[0]===2&&c[5]>=2&&q.type!=='hz2vi')?4:3;
    const wasDue=c&&c[0]===2&&c[2]<=Date.now();const st0=stage(c);
    res=grade(q.hz,qv,!!it.practice);
    if(res.changed){G.graded++;if(wasDue){inc('rev');G.dry++}if(stage(res.c)>st0)G.grow++}}
  if(ok){combo++;G.maxC=Math.max(G.maxC,combo);mx('maxCombo',combo);G.ok++;inc('correct');if(ms<3000)inc('fast');
    if(q.type==='listen')inc('listenOk');if(q.type==='vi2hz')inc('prodOk');if(q.type==='tone')inc('toneOk');
    const gain=Math.round((10+(ms<3000?5:ms<5000?2:0))*mult());addXP(gain);G.xp+=gain;fly('+'+gain);sfx('ok');
    const cb=$('#cb');if(cb){cb.innerHTML=combo>=2?FLAME.replace('<svg','<svg width="18" height="18" style="vertical-align:-3px"')+combo+(mult()>1?' ×'+mult():''):'';if(combo%5===0){cb.classList.add('big');toast('Combo '+combo+'! XP ×'+mult())}}}
  else{combo=0;G.bad++;sfx('bad');if(!it.fix&&!G.missed.includes(q.hz))G.missed.push(q.hz);const cb=$('#cb');if(cb)cb.innerHTML=''}
  checkQuests();save();
  showFb(ok,w,res);if(S.set.auto&&q.type!=='listen')say(w.hz)}
function fly(t){const d=document.createElement('div');d.className='xpfly';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),900)}
let fbEl=null,advT=0;
function showFb(ok,w,res){hideFb();fbEl=document.createElement('div');fbEl.className='fb '+(ok?'good':'bad');
  let srs='';if(res&&res.changed){const s0=stage(res.old),s1=stage(res.c);srs='<div class="srs">'+plant(s1)+(s1>s0?'Cây lớn lên: '+STN[s0]+' → '+STN[s1]:s1<s0?'Cây héo về '+STN[s1]:STN[s1])+' · gặp lại '+esc(whenTxt(res.c))+'</div>'}
  else if(G.it.practice&&ok)srs='<div class="srs">Ôn thêm, lịch ôn giữ nguyên</div>';
  fbEl.innerHTML='<div class="fbin"><h3>'+(ok?(combo>=5?'Tuyệt, combo '+combo:'Chính xác'):'Chưa đúng')+'</h3><div class="ans"><span class="a1">'+esc(w.hz)+'</span><span class="a2"><b>'+esc(w.py)+'</b> · <span class="hv">'+esc(hvOf(w.hz))+'</span><br>'+esc(w.vi)+'</span><button class="spk sm" data-say="'+esc(w.hz)+'" aria-label="Nghe">'+SPK+'</button>'+(w.ex?'<button class="spk sm" data-say="'+esc(w.ex)+'" aria-label="Nghe câu ví dụ" style="background:var(--leafd)">'+SPK+'</button>':'')+'</div>'+srs+'<button class="next" id="nx">Tiếp (Space)</button></div>';
  document.body.appendChild(fbEl);bindSay(fbEl);requestAnimationFrame(()=>fbEl&&fbEl.classList.add('show'));
  fbEl.querySelector('#nx').onclick=next;G.wait=next;
  if(ok&&S.set.adv){advT=setTimeout(()=>{if(G&&G.wait===next)next()},1300);fbEl.onpointerdown=()=>clearTimeout(advT)}}
function hideFb(){clearTimeout(advT);if(fbEl){fbEl.remove();fbEl=null}}
function showMatch(hzs){const ws=hzs.map(h=>IDX[h]);const L=shuffle(ws.map(w=>({k:w.hz,t:w.hz,hz:1}))),R=shuffle(ws.map(w=>({k:w.hz,t:w.vi})));
  let sel=null,left=4,miss=0;const t0=performance.now();
  $('#game').innerHTML='<div class="gwrap">'+head()+'<div class="qlabel"><b>Thưởng</b> · Ghép nhanh chữ với nghĩa</div><div class="mgrid">'+L.map((x,i)=>'<button class="opt hzo" data-s="L" data-i="'+i+'">'+esc(x.t)+'</button><button class="opt" data-s="R" data-i="'+i+'">'+esc(R[i].t)+'</button>').join('')+'</div></div>';
  bindHead();
  document.querySelectorAll('.mgrid .opt').forEach(b=>b.onclick=()=>{const side=b.dataset.s,x=(side==='L'?L:R)[+b.dataset.i];
    if(!sel||sel.side===side){document.querySelectorAll('.mgrid .sel').forEach(e=>e.classList.remove('sel'));sel={side,x,b};b.classList.add('sel');if(side==='L')say(x.k);return}
    if(sel.x.k===x.k){sfx('ok');[sel.b,b].forEach(e=>{e.classList.remove('sel');e.classList.add('ok');setTimeout(()=>e.classList.add('gone'),250)});sel=null;left--;
      if(!left){const sec=(performance.now()-t0)/1000;const gain=Math.max(10,Math.round((40-sec)*(miss?0.5:1)))+(miss?0:10);addXP(gain);G.xp+=gain;fly('+'+gain);inc('correct',4-Math.min(4,miss));setTimeout(()=>{toast(miss?'Ghép xong · +'+gain+' XP':'Ghép hoàn hảo trong '+Math.round(sec)+' giây · +'+gain+' XP');next()},450)}}
    else{sfx('bad');miss++;combo=0;b.classList.add('no');setTimeout(()=>b.classList.remove('no'),350);sel.b.classList.remove('sel');sel=null}})}
function endRound(){const d=today();inc('rounds');const perfect=G.bad===0;if(perfect)inc('perfect');
  const bonus=15+(perfect?25:0);addXP(bonus);G.xp+=bonus;bumpStreak();checkQuests();save();sfx('end');
  const acc=Math.round(G.ok/Math.max(1,G.ok+G.bad)*100);const cn=counts();const due=cn.due+cn.learn;
  const chest=Math.random()<.35;const li=lvlInfo(S.xp);
  $('#game').innerHTML='<div class="gwrap"><div class="end"><div class="hv">Xong vòng '+(d.rounds||1)+' hôm nay</div><h2>'+(perfect?'Vòng hoàn hảo':acc>=80?'Vườn xanh tốt':'Cây cần tưới thêm')+'</h2>'+
  '<div class="stats"><div class="stat"><b>+'+G.xp+'</b><span>XP</span></div><div class="stat"><b>'+acc+'%</b><span>chính xác</span></div><div class="stat"><b>'+G.maxC+'</b><span>combo cao nhất</span></div></div>'+
  '<div class="grow"><span>'+plant(1)+G.newc+' hạt mới</span><span>'+plant(3)+G.grow+' cây lớn lên</span><span>'+plant(4)+G.dry+' cây được tưới</span></div>'+
  (chest?'<button class="chest" id="ch">Mở rương may mắn</button>':'')+
  '<div class="box" style="text-align:left;margin-top:12px"><div class="goal">'+ringSVG((d.xpd||0)/S.set.goal)+'<div><b>Mục tiêu: '+(d.xpd||0)+' / '+S.set.goal+' XP</b><div class="small">Chuỗi '+streakAlive()+' ngày · Cấp '+li.l+' '+esc(li.title)+' ('+li.cur+'/'+li.need+')</div><div class="small">'+(due?due+' từ đang chờ tưới':'Không còn từ đến hạn')+' · '+cn.newLeft+' hạt mới còn lại hôm nay</div></div></div></div>'+
  '<div class="btnrow"><button class="btn" id="again">Chơi tiếp (Space)</button><button class="btn ghost" id="home">Về vườn</button></div></div></div>';
  const again=()=>{const m=G.mode;G=null;startRound(m==='new'&&cn.newLeft<=0&&!due?'new':m==='weak'?'weak':undefined)};
  $('#again').onclick=again;$('#home').onclick=quit;G.wait=again;
  const ch=$('#ch');if(ch)ch.onclick=()=>{const r=[10,15,20,30,50][rnd(5)];addXP(r);save();ch.textContent='Rương có '+r+' XP';ch.disabled=true;sfx('lvl')}}

/* ---------- bài học & chép chính tả ---------- */
let LESSONS=[],LBY={},lesLv=1,D=null;
function buildLessons(evg){LESSONS=[];LBY={};
  for(let lv=1;lv<=5;lv++){const m=new Map();for(const w of W)if(w.lv===lv){const k=lv+'-'+w.ln;if(!m.has(k))m.set(k,{key:k,lv,t:w.lt||'',ws:[]});m.get(k).ws.push(w)}
    let n=0;for(const L of m.values()){L.sup=/^Bổ sung/.test(L.t);if(!L.sup)L.no=++n;LESSONS.push(L)}}
  (evg||[]).forEach(([g,hs],i)=>{const ws=hs.map(h=>IDX[h]).filter(Boolean);if(ws.length)LESSONS.push({key:'ev-'+(i+1),lv:6,no:i+1,t:g,ws})});
  LESSONS.forEach(L=>{LBY[L.key]=L;const seen=new Set();L.ss=L.ws.filter(w=>w.ex&&!seen.has(w.ex)&&seen.add(w.ex))})}
const lesName=L=>(L.sup?'':'Bài '+L.no+' · ')+L.t;
/* so sánh */
const CJK=/[\u3400-\u9fff\uf900-\ufaff]/;
const normHz=s=>[...String(s||'')].filter(ch=>CJK.test(ch)||/[0-9a-zA-Z]/.test(ch)).join('');
function pyKey(s){s=String(s||'').toLowerCase().replace(/u:/g,'ü');let l='',t='';
  for(const ch of s){if(MARK[ch]){const [b,i]=MARK[ch];l+=b==='ü'?'u':b;t+=(i+1)}else if(/[1-4]/.test(ch))t+=ch;else if(ch==='ü'||ch==='v')l+='u';else if(/[a-z]/.test(ch))l+=ch}
  return {l,t}}
function lcs(a,b){const n=a.length,m=b.length,dp=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=a[i]===b[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const ma=new Array(n).fill(false),mb=new Array(m).fill(false);let i=0,j=0;while(i<n&&j<m){if(a[i]===b[j]){ma[i]=mb[j]=true;i++;j++}else if(dp[i+1][j]>=dp[i][j+1])i++;else j++}
  return {n:dp[0][0],ma,mb}}
/* chấm 1 câu/từ: res = ok | tone | bad; err = số lỗi */
function checkDict(typed,w,isS){const tgtHz=isS?w.ex:w.hz,tgtPy=isS?w.exp:w.py;const raw=String(typed||'').trim();
  if(!raw)return {res:'bad',err:normHz(tgtHz).length,via:'none',acc:0};
  if(CJK.test(raw)){const a=[...normHz(tgtHz)],b=[...normHz(raw)];const r=lcs(a,b);const err=Math.max(a.length,b.length)-r.n;
    return {res:err?'bad':'ok',err,via:'hz',acc:r.n/Math.max(1,a.length),ma:r.ma,mb:r.mb,a,b}}
  const A=pyKey(tgtPy),B=pyKey(raw);const r=lcs([...A.l],[...B.l]);const lerr=Math.max(A.l.length,B.l.length)-r.n;
  const toneOk=A.t===B.t;const res=lerr?'bad':toneOk?'ok':'tone';
  return {res,err:lerr+(toneOk?0:1),via:'py',acc:r.n/Math.max(1,A.l.length),toneOk,noTone:!B.t}}
/* màn danh sách bài */
function lesScore(L){return (S.les||{})[L.key]||{}}
function renderLes(){const ls=LESSONS.filter(L=>L.lv===lesLv);const done=ls.filter(L=>lesScore(L).s!=null||lesScore(L).w!=null).length;
  $('#app').innerHTML=topBar()+'<section class="hero"><h1>Chép chính tả</h1><p>Nghe câu ví dụ của từng bài rồi gõ lại bằng chữ Hán hoặc pinyin, như chép chính tả. Mỗi câu được chấm từng chữ.</p></section>'+
  '<div class="chips">'+[1,2,3,4,5,6].map(l=>'<button data-ll="'+l+'" class="'+(l===lesLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<p class="small" style="margin:0 2px 8px">'+done+' / '+ls.length+' bài đã chép · bấm vào bài để bắt đầu</p>'+
  '<div class="wlist">'+ls.map(L=>{const sc=lesScore(L);const pl=L.ws.filter(w=>card(w.hz)).length;const best=sc.s!=null?sc.s:null;
    return '<button class="wrow lrow" data-les="'+esc(L.key)+'"><span class="lno">'+(L.sup?'+':L.no)+'</span><span class="t">'+esc(L.t)+'<br><small>'+L.ss.length+' câu · '+L.ws.length+' từ · đã gieo '+pl+'</small></span><span class="due">'+(best!=null?'<b class="score'+(best>=90?' hi':'')+'">'+best+'%</b>':'')+(sc.w!=null?'<br><small>từ '+sc.w+'%</small>':'')+'</span></button>'}).join('')+'</div>';
  document.querySelectorAll('[data-ll]').forEach(b=>b.onclick=()=>{lesLv=+b.dataset.ll;renderLes();scrollTo(0,0)});
  document.querySelectorAll('[data-les]').forEach(b=>b.onclick=()=>lesSheet(b.dataset.les))}
function lesSheet(key){const L=LBY[key];const sc=lesScore(L);const sh=document.createElement('div');sh.className='sheet';
  sh.innerHTML='<div class="in"><h2>'+esc(lesName(L))+'</h2><p class="small">'+esc(LVNAMES[L.lv])+' · '+L.ss.length+' câu · '+L.ws.length+' từ'+(sc.n?' · đã chép '+sc.n+' lần':'')+'</p>'+
  '<div class="lwords">'+L.ws.map(w=>'<button data-say="'+esc(w.hz)+'"><b>'+esc(w.hz)+'</b> '+esc(w.py)+'<small>'+esc(w.vi)+'</small></button>').join('')+'</div>'+
  '<div class="btnrow" style="flex-direction:column"><button class="btn" id="ds">Chép chính tả câu ('+L.ss.length+')</button><button class="btn ghost" id="dw">Chép từ ('+L.ws.length+')</button><button class="btn ghost" id="dc">Đóng</button></div>'+
  '<p class="small" style="margin-bottom:0">Gõ chữ Hán bằng bộ gõ tiếng Trung, hoặc gõ pinyin có thanh (ni3 hao3 hay nǐ hǎo). Pinyin đúng âm mà sai thanh được tính nửa điểm.</p></div>';
  document.body.appendChild(sh);bindSay(sh);sh.onclick=e=>{if(e.target===sh)sh.remove()};
  sh.querySelector('#dc').onclick=()=>sh.remove();
  sh.querySelector('#ds').onclick=()=>{sh.remove();startDict(key,'s')};sh.querySelector('#dw').onclick=()=>{sh.remove();startDict(key,'w')};
  if(!L.ss.length)sh.querySelector('#ds').disabled=true}
/* phiên chép */
function startDict(key,mode,only){ctx();const L=LBY[key];const isS=mode==='s';let list=only||(isS?L.ss:L.ws).slice();if(!only&&!isS)list=shuffle(list);
  if(!list.length){toast('Bài này chưa có câu để chép');return}
  D={L,key,mode,isS,list:list.map(w=>({w})),i:0,xp:0,pts:0,hints:0,res:[],fix:!!only,missed:[]};
  const chs=new Set(list.map(w=>w.au));chs.forEach(c=>loadChunk(c).catch(()=>{}));
  $('#game').classList.remove('hide');document.body.style.overflow='hidden';showDict()}
const dText=w=>D.isS?w.ex:w.hz;
function dHead(){const tot=D.list.length;return '<div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(D.i/tot*100)+'%"></i></div><div class="combo">'+(D.i+1)+'/'+tot+'</div></div>'}
function showDict(){const it=D.list[D.i],w=it.w;it.hint=0;D.answered=false;const n=normHz(dText(w)).length;
  $('#game').innerHTML='<div class="gwrap dict">'+dHead()+'<div class="qlabel"><b>'+(D.fix?'Chép lại câu sai':D.isS?'Chép chính tả':'Chép từ')+'</b> · '+esc(lesName(D.L))+'</div>'+
  '<div class="prompt"><button class="spk" id="rp" aria-label="Nghe lại">'+SPK+'</button><div class="dbtns"><button id="rs">Nghe chậm</button><button id="hn">Gợi ý</button></div>'+
  '<div class="dbox">'+Array.from({length:Math.min(n,24)},()=>'<i></i>').join('')+'</div><div class="sub">'+n+' chữ</div><div id="hint" class="dhint"></div></div>'+
  '<div class="dinwrap"><input id="din" class="din" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" lang="zh-CN" placeholder="Gõ lại điều bạn nghe được"><button class="btn" id="dok">Kiểm tra</button></div>'+
  '<div class="small dkeys">Enter: kiểm tra · Tab: nghe lại · Shift+Tab: nghe chậm</div><div id="dres"></div></div>';
  $('#qx').onclick=quitDict;const inp=$('#din');
  const play=r=>say(dText(w),r);$('#rp').onclick=()=>{play(1);inp.focus()};$('#rs').onclick=()=>{play(.72);inp.focus()};
  $('#hn').onclick=()=>{it.hint=Math.min(2,it.hint+1);$('#hint').innerHTML=esc(D.isS?w.exv:w.vi)+(it.hint>=2?'<br><span class="py">'+esc(D.isS?w.exp:w.py)+'</span>':'');$('#hn').textContent=it.hint>=2?'Đã hiện hết':'Hiện pinyin';if(it.hint>=2)$('#hn').disabled=true;inp.focus()};
  $('#dok').onclick=()=>D.answered?nextDict():submitDict();
  inp.onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'){e.preventDefault();D.answered?nextDict():submitDict()}else if(e.key==='Tab'){e.preventDefault();play(e.shiftKey?.72:1)}};
  setTimeout(()=>inp.focus(),50);play(1)}
function submitDict(){if(!D||D.answered)return;const it=D.list[D.i],w=it.w;const typed=$('#din').value;const r=checkDict(typed,w,D.isS);D.answered=true;it.r=r;it.typed=typed;
  let pts=r.res==='ok'?1:r.res==='tone'?.5:Math.max(0,Math.min(.6,r.acc-.3));if(it.hint)pts*=it.hint>=2?.4:.75;it.pts=pts;
  inc('ans');let srs='';
  if(!D.fix){D.pts+=pts;D.hints+=it.hint?1:0;
    const hz=w.hz,c=card(hz);if(c&&(r.res==='bad'||c[2]<=Date.now())){const st0=stage(c);const res=grade(hz,r.res==='ok'&&!it.hint?3:r.res==='bad'?1:2,false);if(res.changed){const s1=stage(res.c);if(c[0]===2&&c[2]<=Date.now())inc('rev');srs=plant(s1)+(s1>st0?'Cây '+esc(hz)+' lớn lên':s1<st0?'Cây '+esc(hz)+' cần tưới lại':'Đã tưới cây '+esc(hz))+' · gặp lại '+esc(whenTxt(res.c))}}}
  if(r.res==='ok'){inc('correct');inc('listenOk');const gain=D.isS?(it.hint?10:20):(it.hint?5:10);addXP(gain);D.xp+=gain;fly('+'+gain);sfx('ok')}
  else if(r.res==='tone'){const gain=D.isS?8:4;addXP(gain);D.xp+=gain;fly('+'+gain);sfx('seed')}
  else sfx('bad');
  if(r.res!=='ok'&&!D.fix&&!D.missed.includes(w))D.missed.push(w);
  checkQuests();save();
  const tgt=dText(w);let diff='';
  if(r.via==='hz'){let k=0;diff='<div class="diff zh">'+[...tgt].map(ch=>CJK.test(ch)||/[0-9a-zA-Z]/.test(ch)?'<span class="'+(r.ma[k++]?'m':'x')+'">'+esc(ch)+'</span>':esc(ch)).join('')+'</div>'+(r.err?'<div class="diff you">Bạn gõ: '+r.b.map((ch,j)=>'<span class="'+(r.mb[j]?'':'x')+'">'+esc(ch)+'</span>').join('')+'</div>':'')}
  else diff='<div class="diff zh">'+esc(tgt)+'</div>'+(typed.trim()?'<div class="diff you">Bạn gõ: '+esc(typed)+'</div>':'');
  const head=r.res==='ok'?'Chính xác':r.res==='tone'?(r.noTone?'Đúng âm, chưa gõ thanh điệu':'Đúng âm, sai thanh điệu'):typed.trim()?(r.via==='hz'?r.err+' lỗi':'Chưa đúng'):'Đáp án';
  $('#dres').innerHTML='<div class="dfb '+(r.res==='ok'?'good':r.res==='tone'?'mid':'bad')+'"><h3>'+head+'</h3>'+diff+'<div class="py">'+esc(D.isS?w.exp:w.py)+'</div><div class="v">'+esc(D.isS?w.exv:w.vi)+(D.isS?' · từ của bài: <b>'+esc(w.hz)+'</b> '+esc(w.vi):'')+'</div>'+(srs?'<div class="srs">'+srs+'</div>':'')+'</div>';
  $('#din').readOnly=true;$('#dok').textContent='Tiếp (Enter)';$('#dok').focus();const dr=$('#dres');if(dr&&dr.scrollIntoView)dr.scrollIntoView({block:'nearest',behavior:'smooth'});
  if(r.res!=='ok')say(tgt)}
function nextDict(){if(!D)return;D.i++;if(D.i>=D.list.length)return endDict();showDict()}
function endDict(){const n=D.list.length;const pct=Math.round(D.pts/n*100);const wasFix=D.fix;
  if(!wasFix){const sc=(S.les||(S.les={}))[D.key]||{};const f=D.isS?'s':'w';sc[f]=Math.max(sc[f]||0,pct);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les[D.key]=sc;S.les.upd=Date.now()}
  inc('rounds');if(pct===100)inc('perfect');const bonus=wasFix?5:10+(pct>=90?15:0);addXP(bonus);D.xp+=bonus;bumpStreak();checkQuests();save();sfx('end');
  const bad=D.list.filter(x=>x.r&&x.r.res!=='ok');
  $('#game').innerHTML='<div class="gwrap"><div class="end"><div class="hv">'+esc(lesName(D.L))+'</div><h2>'+(wasFix?'Đã chép lại câu sai':pct>=90?'Nghe rất tốt':pct>=60?'Tai đang quen dần':'Nghe thêm vài lần nữa')+'</h2>'+
  '<div class="stats"><div class="stat"><b>'+pct+'%</b><span>điểm chính tả</span></div><div class="stat"><b>'+(n-bad.length)+'/'+n+'</b><span>'+(D.isS?'câu':'từ')+' đúng</span></div><div class="stat"><b>+'+D.xp+'</b><span>XP</span></div></div>'+
  (bad.length?'<div class="box" style="text-align:left;margin-top:12px"><h2>Cần nghe lại</h2>'+bad.map(x=>'<div class="dmiss"><button class="spk sm" data-say="'+esc(dText(x.w))+'" aria-label="Nghe">'+SPK+'</button><div><div class="zh">'+esc(dText(x.w))+'</div><div class="small">'+esc(D.isS?x.w.exp:x.w.py)+' · '+esc(D.isS?x.w.exv:x.w.vi)+'</div>'+(x.typed&&x.typed.trim()?'<div class="small you">Bạn gõ: '+esc(x.typed)+'</div>':'')+'</div></div>').join('')+'</div>':'')+
  '<div class="btnrow">'+(bad.length&&!wasFix?'<button class="btn" id="fx">Chép lại '+bad.length+' '+(D.isS?'câu':'từ')+' sai</button>':'<button class="btn" id="ag">Chép lại bài này</button>')+'<button class="btn ghost" id="bk">Về danh sách bài</button></div></div></div>';
  bindSay($('#game'));const key=D.key,mode=D.mode,ws=bad.map(x=>x.w);
  const fx=$('#fx');if(fx)fx.onclick=()=>startDict(key,mode,ws);const ag=$('#ag');if(ag)ag.onclick=()=>startDict(key,mode);
  $('#bk').onclick=()=>{quitDict();setTab('les')}}
function quitDict(){$('#game').classList.add('hide');document.body.style.overflow='';D=null;save();render()}
addEventListener('keydown',e=>{if(!D||$('#game').classList.contains('hide'))return;if(e.target.tagName==='INPUT')return;
  if(e.key==='Enter'&&!e.repeat){const b=$('#fx')||$('#ag')||$('#dok');if(b){e.preventDefault();b.click()}}});

/* keyboard */
addEventListener('keydown',e=>{if(!G||$('#game').classList.contains('hide'))return;if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;
  if((e.key===' '||e.key==='Enter')&&G.wait){e.preventDefault();if(!e.repeat)G.wait();return}
  if(/^[1-4]$/.test(e.key)&&G.q&&!G.answered&&document.querySelector('.opts')){answer(+e.key-1);return}
  if((e.key==='r'||e.key==='R')&&G.q)say(G.q.w.hz)});

/* ---------- tài khoản & đồng bộ (Firebase: Auth + Firestore) ---------- */
let DB=null,UID=null,USER=null,AUTH=null,FS=null,dirtyC=new Set(),pushT=0,syncAt=0,syncErr='',chain=Promise.resolve(),syncReady=false,authKnown=false;
const FBCFG=window.FIREBASE_CONFIG&&window.FIREBASE_CONFIG.apiKey?window.FIREBASE_CONFIG:null;
const isGuest=()=>{try{return localStorage.getItem('vuonchu.guest')==='1'}catch(e){return false}};
const hidx=hz=>{let h=0;for(const ch of hz)h=(h*33+ch.codePointAt(0))>>>0;return h%8};
function dirty(hz){dirtyC.add(hidx(hz))}
function syncTxt(){if(!FBCFG)return 'Trang chưa nối với máy chủ, tiến độ chỉ lưu trên trình duyệt này.';if(!USER)return 'Bạn đang chơi không đăng nhập: tiến độ chỉ lưu trên trình duyệt này. Đăng nhập để giữ tiến độ trên mọi máy.';if(syncErr)return 'Chưa đồng bộ được: '+syncErr;return syncAt?'Đã lưu vào tài khoản lúc '+new Date(syncAt).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})+'. Đăng nhập trên máy khác cũng thấy tiến độ này.':'Đang đồng bộ…'}
const enc=c=>c.map((v,i)=>i===4?Math.round(v*100):v).join(',');
const dec=s=>{const a=s.split(',');return [+a[0],+a[1],+a[2],+a[3],(+a[4])/100,+a[5],+a[6],a[7]]};
function encChunk(i){const L=[];for(const hz in S.cards)if(hidx(hz)===i)L.push(hz+'|'+enc(S.cards[hz]));return L.join('\n')}
function metaObj(){return JSON.parse(JSON.stringify({xp:S.xp,streak:S.streak,day:S.day,log:pruneLog(),les:S.les||{},set:S.set,resetAt:S.resetAt||0,upd:S.upd,name:(USER&&USER.displayName)||''}))}
function pruneLog(){const k=Object.keys(S.log).sort();const o={};k.slice(-60).forEach(x=>o[x]=S.log[x]);return o}
function schedulePush(){if(!DB||!syncReady)return;clearTimeout(pushT);pushT=setTimeout(push,4000)}
function push(){if(!DB||!syncReady)return;const base='users/'+UID+'/data/';const chs=[...dirtyC];dirtyC.clear();const meta=metaObj();
  chain=chain.then(async()=>{try{for(const i of chs)await DB.doc(base+'c'+i).set({d:encChunk(i)});await DB.doc(base+'meta').set(meta);syncAt=Date.now();syncErr=''}catch(e){chs.forEach(i=>dirtyC.add(i));syncErr=(e&&e.code==='permission-denied')?'máy chủ từ chối quyền ghi (kiểm tra Rules của Firestore)':'lỗi mạng, sẽ thử lại';clearTimeout(pushT);pushT=setTimeout(push,15000)}updSyn()});return chain}
function updSyn(){const e=$('#syn');if(e)e.textContent=syncTxt()}
function mergeMeta(r){if(!r)return;
  if((r.resetAt||0)>(S.resetAt||0)&&r.resetAt>S.upd){const keep=S.set;S=blank();S.set=Object.assign(keep,r.set||{});S.resetAt=r.resetAt;return 'reset'}
  S.xp=Math.max(S.xp,r.xp||0);
  const a=S.streak,b=r.streak||{};if((b.last||'')>(a.last||'')||(b.last===a.last&&(b.n||0)>a.n))S.streak=Object.assign({},a,b);S.streak.best=Math.max(a.best||0,b.best||0);
  const rd=r.day||{};if(rd.d===S.day.d){for(const k in rd)if(typeof rd[k]==='number')S.day[k]=Math.max(S.day[k]||0,rd[k]);S.day.qd=[...new Set([...(S.day.qd||[]),...(rd.qd||[])])]}else if((rd.d||'')>S.day.d)S.day=rd;
  for(const k in (r.log||{})){const x=r.log[k],y=S.log[k]||(S.log[k]={});for(const f in x)y[f]=Math.max(y[f]||0,x[f])}
  const rl=r.les||{};S.les=S.les||{};for(const k in rl){if(k==='upd'){S.les.upd=Math.max(S.les.upd||0,rl.upd||0);continue}const x=rl[k]||{},y=S.les[k]||(S.les[k]={});for(const f of ['s','w','n'])if(x[f]!=null)y[f]=Math.max(y[f]||0,x[f]);if((x.d||'')>(y.d||''))y.d=x.d}
  if(r.set&&(r.set.upd||0)>(S.set.upd||0))S.set=Object.assign(S.set,r.set)}
function mergeCards(str){if(!str)return;for(const line of str.split('\n')){const p=line.indexOf('|');if(p<0)continue;const hz=line.slice(0,p);const rc=dec(line.slice(p+1));const lc=S.cards[hz];
  if(!lc||rc[5]>lc[5]||(rc[5]===lc[5]&&rc[2]>lc[2]))S.cards[hz]=rc;else if(lc[5]>rc[5])dirty(hz)}}
function fsAdapter(fs){return {doc:p=>({get:async()=>{const x=await fs.doc(p).get();return {exists:x.exists,data:()=>x.data()}},set:o=>fs.doc(p).set(o)})}}
async function startSync(){try{
  const base='users/'+UID+'/data/';const ms=await DB.doc(base+'meta').get();const hadLocal=Object.keys(S.cards).length;
  let wasReset=null;if(ms.exists)wasReset=mergeMeta(ms.data());
  if(wasReset!=='reset'){const snaps=await Promise.all([0,1,2,3,4,5,6,7].map(i=>DB.doc(base+'c'+i).get()));snaps.forEach(x=>{if(x.exists)mergeCards(x.data().d)});
    if(!ms.exists&&hadLocal)for(let i=0;i<8;i++)dirtyC.add(i)}
  if(ms.exists&&!S.set.onb&&Object.keys(S.cards).length)S.set.onb=true;
  syncReady=true;buildOrder();plotLv=colLv=Math.min(5,S.set.start||1);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
  if(!G)render();push()}catch(e){syncErr=(e&&e.code==='permission-denied')?'máy chủ từ chối quyền đọc (kiểm tra Rules của Firestore)':'không kết nối được';syncReady=true;updSyn();if(!G)render()}}
function useAccount(u){USER=u;UID=u?u.uid:null;DB=u?fsAdapter(FS):null;syncReady=false;syncAt=0;syncErr='';dirtyC.clear();
  if(u){KEY='vuonchu.v1.'+u.uid;const had=(()=>{try{return localStorage.getItem(KEY)}catch(e){return null}})();
    if(!had){try{const g=localStorage.getItem('vuonchu.v1');if(g)localStorage.setItem(KEY,g)}catch(e){}}
    S=blank();load();try{localStorage.removeItem('vuonchu.guest')}catch(e){}buildOrder();renderLoading('Đang tải vườn của '+(u.displayName||u.email||'bạn')+'…');startSync()}
  else{KEY='vuonchu.v1';S=blank();load();buildOrder();render()}}
function renderLoading(m){$('#nav').classList.add('hide');$('#app').innerHTML='<div class="loading"><div class="hz">种</div><p>'+esc(m)+'</p></div>'}
function authErr(e){const c=e&&e.code||'';return ({'auth/invalid-email':'Email không hợp lệ.','auth/missing-password':'Bạn chưa nhập mật khẩu.','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự.','auth/email-already-in-use':'Email này đã có tài khoản. Bấm Đăng nhập.','auth/invalid-credential':'Sai email hoặc mật khẩu.','auth/wrong-password':'Sai email hoặc mật khẩu.','auth/user-not-found':'Chưa có tài khoản với email này. Bấm Tạo tài khoản.','auth/too-many-requests':'Thử quá nhiều lần, đợi vài phút rồi thử lại.','auth/popup-closed-by-user':'Bạn đã đóng cửa sổ đăng nhập.','auth/unauthorized-domain':'Tên miền trang này chưa được thêm vào Firebase (Authentication, Settings, Authorized domains).','auth/network-request-failed':'Lỗi mạng, thử lại.','auth/operation-not-allowed':'Cách đăng nhập này chưa được bật trong Firebase.'})[c]||('Không đăng nhập được ('+(c||'lỗi')+').')}
function renderLogin(){$('#nav').classList.add('hide');
  $('#app').innerHTML='<div class="end" style="text-align:left"><div class="hero"><h1>Vườn Chữ Hán</h1><p>Mỗi từ là một cây. Trả lời đúng thì cây lớn lên, tới hạn ôn thì cây khát nước. 4.105 từ HSK 1–5, đủ giọng đọc.</p>'+plotDemo()+'</div>'+
  '<h2 style="font-size:24px;margin:6px 0 4px">Đăng nhập để giữ vườn của bạn</h2><p class="small" style="margin:0 0 10px">Mỗi tài khoản có vườn, lịch ôn và chuỗi ngày riêng, dùng được trên cả điện thoại và máy tính.</p>'+
  '<button class="btn" id="gg" style="width:100%">Đăng nhập bằng Google</button>'+
  '<form id="ef" class="box set" style="margin-top:14px" novalidate><label class="small" for="em">Hoặc dùng email</label><input class="search" id="em" type="email" autocomplete="email" placeholder="Email"><input class="search" id="pw" type="password" autocomplete="current-password" placeholder="Mật khẩu (ít nhất 6 ký tự)">'+
  '<div class="grid2"><button class="btn" type="submit" id="si">Đăng nhập</button><button class="btn ghost" type="button" id="su">Tạo tài khoản</button></div><button class="small" type="button" id="fp" style="text-align:left;text-decoration:underline;min-height:40px">Quên mật khẩu?</button></form>'+
  '<p class="small" id="lm" role="status" style="min-height:1.5em"></p><button class="btn ghost" id="gu" style="width:100%">Chơi thử không đăng nhập</button><p class="small">Mở trang trong Chrome hoặc Safari. Trình duyệt bên trong Zalo hay Facebook có thể chặn đăng nhập Google.</p></div>';
  const msg=t=>{$('#lm').textContent=t};const em=()=>$('#em').value.trim(),pw=()=>$('#pw').value;
  $('#gg').onclick=async()=>{msg('Đang mở Google…');const pv=new firebase.auth.GoogleAuthProvider();try{await AUTH.signInWithPopup(pv)}catch(e){if(/popup-blocked|operation-not-supported/.test(e.code||'')){try{await AUTH.signInWithRedirect(pv)}catch(e2){msg(authErr(e2))}}else msg(authErr(e))}};
  $('#ef').onsubmit=async e=>{e.preventDefault();msg('Đang đăng nhập…');try{await AUTH.signInWithEmailAndPassword(em(),pw())}catch(x){msg(authErr(x))}};
  $('#su').onclick=async()=>{msg('Đang tạo tài khoản…');try{await AUTH.createUserWithEmailAndPassword(em(),pw())}catch(x){msg(authErr(x))}};
  $('#fp').onclick=async()=>{if(!em()){msg('Nhập email trước, rồi bấm lại.');return}try{await AUTH.sendPasswordResetEmail(em());msg('Đã gửi thư đặt lại mật khẩu tới '+em()+'.')}catch(x){msg(authErr(x))}};
  $('#gu').onclick=()=>{try{localStorage.setItem('vuonchu.guest','1')}catch(e){}render()}}
function accountUI(){if(!FBCFG)return '';return '<div class="box set" style="margin-top:12px"><h2>Tài khoản</h2>'+(USER?'<div class="row"><label>'+esc(USER.displayName||'')+'<small>'+esc(USER.email||'')+'</small></label><button class="btn ghost" id="so" style="min-height:44px;font-size:15px;padding:0 14px">Đăng xuất</button></div>':'<div class="row"><label>Chưa đăng nhập<small>Đăng nhập để giữ tiến độ trên mọi máy. Vườn đang chơi sẽ được chuyển vào tài khoản nếu tài khoản đó còn trống.</small></label><button class="btn ghost" id="li" style="min-height:44px;font-size:15px;padding:0 14px">Đăng nhập</button></div>')+'</div>'}
function bindAccount(){const so=$('#so');if(so)so.onclick=async()=>{clearTimeout(pushT);try{await push()}catch(e){}await AUTH.signOut()};const li=$('#li');if(li)li.onclick=()=>{try{localStorage.removeItem('vuonchu.guest')}catch(e){}render()}}
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&DB&&syncReady){clearTimeout(pushT);push()}});

/* ---------- boot ---------- */
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
async function boot(){
  try{const [wd,hz]=await Promise.all([getJSON('data/words.json','Đang tải từ vựng…'),getJSON('data/hanzi.json')]);
    const cols=wd.cols;W=wd.w.map(r=>{const o={};cols.forEach((k,i)=>o[k]=r[i]);return o});HZ=hz;EV=wd.ev;
    W.forEach(w=>{IDX[w.hz]=w;(BYLV[w.lv]||(BYLV[w.lv]=[])).push(w);if(w.ex&&EXI[w.ex]==null)EXI[w.ex]=w.au});
    BYLV[6]=EV.map(h=>IDX[h]).filter(Boolean);buildLessons(wd.evg);
  }catch(e){$('#app').innerHTML='<div class="loading"><p>Không tải được dữ liệu từ vựng. Kiểm tra mạng rồi tải lại trang.</p></div>';return}
  if(FBCFG&&window.firebase){try{firebase.initializeApp(FBCFG);AUTH=firebase.auth();FS=firebase.firestore();
      AUTH.onAuthStateChanged(u=>{authKnown=true;if(G)quitSilently();useAccount(u)});renderLoading('Đang kiểm tra đăng nhập…');return}
    catch(e){console.error(e)}}
  authKnown=true;load();buildOrder();plotLv=Math.min(5,S.set.start||1);colLv=plotLv;render()}
function quitSilently(){$('#game').classList.add('hide');document.body.style.overflow='';G=null;hideFb()}
boot();
}
