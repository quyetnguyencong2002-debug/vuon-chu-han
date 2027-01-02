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
const LVNAMES={1:'HSK 1',2:'HSK 2',3:'HSK 3',4:'HSK 4',5:'HSK 5',8:'HSK 6',6:'Chuyên ngành',7:'Mở rộng'};
// cấp nội bộ 8 là HSK 6; RK cho thứ tự học: 1..5, 8 (=6), rồi Chuyên ngành, Mở rộng
const HL=[1,2,3,4,5,8],LVO=[1,2,3,4,5,8,6,7],RK=l=>l===8?6:l===6?9:l===7?10:l,HNEXT=l=>l===5?8:l===8?0:l+1,DOCLVS=[1,2,3,4,5,8,6],RFLVS=[1,2,3,4,5,8,6],LISLVS=[1,2,3,4,5,8,6],LESLVS=[1,2,3,4,5,8,6];
function pickLv(list){const p=plotLv||1;if(list.includes(p))return p;if(p===7&&list.includes(6))return 6;return list.includes(5)?5:list[0]}
const vq=u=>u+(u.includes('?')?'&':'?')+'v='+APP_VER;
async function getJSON(url,label){
  const r=await dataFetch(url);if(!r.ok)throw new Error(url+' '+r.status);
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
function save(){S.upd=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}schedulePush();try{lbPush()}catch(e){}}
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
function buildOrder(){const st=S.set.start||1;ORDER=W.filter(w=>RK(w.lv)>=RK(st)&&RK(w.lv)<=6).sort((a,b)=>RK(a.lv)-RK(b.lv)).map(w=>w.hz)}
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
/* dữ liệu bài học tải từ GitHub Pages (cùng nơi với giọng đọc) để Firebase Hosting chỉ phục vụ trang và app.js; lỗi thì tải từ Firebase */
function dataFetch(pth){const loc=()=>fetch(vq(pth));if(!AUDIO_BASE)return loc();return fetch(AUDIO_BASE+pth+'?v='+APP_VER).then(r=>{if(!r.ok)throw 0;return r}).catch(loc)}
function bigFetch(pth){const loc=()=>fetch(vq(pth));if(!AUDIO_BASE)return loc();return fetch(AUDIO_BASE+pth+'?d=1').then(r=>{if(!r.ok)throw 0;return r}).catch(loc)}
function loadChunk(c){if(c==null)return Promise.reject();if(CH[c])return Promise.resolve(CH[c]);if(!CHP[c]){const f=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()});const pth='audio/a'+pad2(c)+'.json';CHP[c]=f(AUDIO_BASE+pth).catch(e=>{if(AUDIO_BASE)return f(pth);throw e}).then(j=>(CH[c]=j)).catch(e=>{delete CHP[c];throw e})}return CHP[c]}
function b64(u){const s=atob(u.indexOf(',')>=0?u.split(',')[1]:u);const b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b.buffer}
/* mỗi câu đọc là một file mp3 riêng (audio/c/<gói>/<băm>.mp3): chỉ tải đúng câu cần phát, gói json cũ chỉ để dự phòng */
function cyrb53(str){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0,ch;i<str.length;i++){ch=str.charCodeAt(i);h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507);h1^=Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507);h2^=Math.imul(h1^(h1>>>13),3266489909);return 4294967296*(2097151&h2)+(h1>>>0)}
const RAWP={},BUFK=[];let RAWN=0;
function clipPath(t){const c=chunkOf(t);return c==null?null:'audio/c/'+c+'/'+cyrb53(t).toString(36)+'.mp3'}
function fetchClip(t){if(RAWP[t])return RAWP[t];const p=clipPath(t);if(!p)return Promise.reject();const f=u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()});
  RAWP[t]=f(AUDIO_BASE+p).catch(e=>{if(AUDIO_BASE)return f(p);throw e}).catch(()=>loadChunk(chunkOf(t)).then(j=>{const u=j[t];if(!u)throw 0;return b64(u)})).catch(e=>{delete RAWP[t];throw e});
  if(++RAWN>400){const k=Object.keys(RAWP);for(let i=0;i<100;i++)delete RAWP[k[i]];RAWN=Object.keys(RAWP).length}return RAWP[t]}
const PQ=[];let PQn=0;
function prefetch(ts,fresh){if(fresh)PQ.length=0;for(const t of ts||[])if(t&&!BUF[t]&&!RAWP[t]&&chunkOf(t)!=null&&!PQ.includes(t))PQ.push(t);pumpPQ()}
function pumpPQ(){while(PQn<3&&PQ.length){const t=PQ.shift();if(BUF[t]||RAWP[t])continue;PQn++;fetchClip(t).catch(()=>{}).then(()=>{PQn--;pumpPQ()})}}
function keepBuf(t,b){BUF[t]=b;BUFK.push(t);while(BUFK.length>80)delete BUF[BUFK.shift()]}
let TOKN=0;
async function say(text,rate){if(!text)return;const a=ctx();
  try{if(!a)throw 0;let buf=BUF[text];if(!buf){const ab=await fetchClip(text);buf=await new Promise((res,rej)=>{const p=a.decodeAudioData(ab.slice(0),res,rej);if(p&&p.then)p.then(res,rej)});keepBuf(text,buf)}
    if(a.state!=='running'){try{await Promise.race([a.resume(),sleep(1500)])}catch(e){}}
    if('speechSynthesis' in window)try{speechSynthesis.cancel()}catch(e){}
    if(SRC)try{SRC.stop()}catch(e){}const s=a.createBufferSource();s.buffer=buf;const r=rate||1;if(r!==1)s.playbackRate.value=r;s.connect(a.destination);s.start();SRC=s;audioOK=true;
    const t0=a.currentTime,dur=buf.duration/r,lat=Math.min(.5,(a.outputLatency||a.baseLatency||0));const hard=Date.now()+(dur*3+4)*1000;
    return new Promise(res=>{let done=false;const fin=()=>{if(done)return;done=true;clearInterval(iv);setTimeout(res,lat*1000)};s.onended=fin;
      const iv=setInterval(()=>{if(SRC!==s||Date.now()>hard||(a.state==='running'&&a.currentTime>=t0+dur+.05))fin()},120)})}
  catch(e){if('speechSynthesis' in window){const v=speechSynthesis.getVoices().find(x=>/^zh/i.test(x.lang));if(v){const u=new SpeechSynthesisUtterance(text.replace(/^M\|/,''));u.lang='zh-CN';u.voice=v;u.rate=.85*(rate||1);if(SRC)try{SRC.stop()}catch(e){}speechSynthesis.cancel();
      return new Promise(res=>{let done=false;const fin=()=>{if(!done){done=true;res()}};u.onend=fin;u.onerror=fin;setTimeout(fin,1500+text.length*450/(rate||1));speechSynthesis.speak(u)})}}audioOK=false}}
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
function setTab(t){tab=t;document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t||((t==='doc'||t==='exam'||t==='gram'||t==='rad'||t==='wr')&&b.dataset.tab==='lis')||(t==='col'&&b.dataset.tab==='prof')));render();scrollTo(0,0)}
function render(){try{render0()}catch(e){try{console.error(e)}catch(_){}$('#nav').classList.remove('hide');$('#app').innerHTML='<div class="box" style="margin-top:40px"><h2>Có lỗi khi mở trang</h2><p class="small">'+esc(String(e&&e.message||e))+'</p><button class="btn" onclick="location.reload()">Tải lại</button></div>'}}
function render0(){if(!authKnown)return;if(FBCFG&&AUTH&&!USER&&!isGuest())return renderLogin();if(USER&&!syncReady)return renderLoading('Đang tải vườn…');if(!S.set.onb)return renderOnb();$('#nav').classList.remove('hide');if(tab==='home')renderHome();else if(tab==='les')renderLes();else if(tab==='lis')renderLis();else if(tab==='rf')renderRf();else if(tab==='dic')renderDic();else if(tab==='doc')renderDoc();else if(tab==='exam')renderExam();else if(tab==='gram')renderGram();else if(tab==='rad')renderRad();else if(tab==='wr')renderWrite();else if(tab==='col')renderCol();else if(tab==='prof')renderProf();else renderSet()}
const LOUPE='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
const GEAR='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
addEventListener('click',e=>{const g=e.target.closest&&e.target.closest('[data-go]');if(g){e.preventDefault();setTab(g.dataset.go)}});
function topBar(){const li=lvlInfo(S.xp);const sn=streakAlive();
  return '<div class="top"><div class="lvl"><div class="badge">'+li.l+'</div><div style="flex:1"><b>'+esc(li.title)+'</b><span class="small">'+li.cur+' / '+li.need+' XP</span><div class="xpbar"><i style="width:'+(li.cur/li.need*100)+'%"></i></div></div></div>'+
  '<div class="pill" title="Chuỗi ngày">'+FLAME+sn+'</div><div class="pill" title="Khiên giữ chuỗi">'+SHIELD+(S.streak.sh||0)+'</div><button class="pill gear" data-go="dic" title="Từ điển" aria-label="Từ điển">'+LOUPE+'</button><button class="pill gear" data-go="set" title="Cài đặt" aria-label="Cài đặt">'+GEAR+'</button></div>'}
function renderOnb(){$('#nav').classList.add('hide');
  $('#app').innerHTML='<div class="end" style="text-align:left"><div class="hero"><h1>Vườn Chữ Hán</h1><p>Mỗi từ là một cây. Trả lời đúng thì cây lớn lên, tới hạn ôn thì cây khát nước. Tưới đều mỗi ngày là từ nằm lại trong đầu.</p>'+plotDemo()+'</div>'+
  '<h2 style="font-size:24px;margin:6px 0 0">Bạn bắt đầu từ đâu?</h2><p class="small">Các cấp đã học sẽ được trồng sẵn dạng cây non, rồi quay lại ôn rải rác trong 3 tuần tới. Từ nào bạn sai sẽ được học lại.</p><div class="onb">'+
  [[1,'Mới bắt đầu','Bắt đầu từ HSK 1'],[2,'Đã học xong HSK 1','Gieo hạt mới từ HSK 2'],[3,'Đã học xong HSK 2','Gieo hạt mới từ HSK 3'],[4,'Đã học xong HSK 3','Gieo hạt mới từ HSK 4'],[5,'Đã học xong HSK 4','Gieo hạt mới từ HSK 5'],[8,'Đã học xong HSK 5','Gieo hạt mới từ HSK 6']].map(([l,a,b])=>'<button data-start="'+l+'">'+a+'<small>'+b+'</small></button>').join('')+'</div><p class="small" style="margin-top:16px">Đã học bên Luyện Nói HSK hoặc Sổ Từ HSK? Nhập tiến độ ở đây thay vì chọn cấp.</p>'+importUI()+'</div>';
  $('#app').querySelectorAll('[data-start]').forEach(b=>b.onclick=()=>{ctx();place(+b.dataset.start);plotLv=colLv=+b.dataset.start;S.set.onb=true;S.set.upd=Date.now();save();render()});bindImport(()=>{plotLv=colLv=HL[Math.max(0,...W.filter(w=>card(w.hz)&&RK(w.lv)<=6).map(w=>RK(w.lv)-1))];render()})}
function plotDemo(){let h='<div class="plot">';for(let i=0;i<120;i++){const t=[0,0,1,2,3,4,5,3,2,0][i%10];h+='<i class="'+(t?'t'+t:'')+'"></i>'}return h+'</div>'}
function place(start){S.set.start=start;buildOrder();if(start<=1)return;const now=Date.now();
  for(const w of W){if(RK(w.lv)<RK(start)&&!card(w.hz)){const ivl=3+rnd(6);S.cards[w.hz]=[2,0,addDays(now,1+rnd(21)),ivl,2.5,1,0,dayKey()];dirty(w.hz)}}}
function plotHTML(lv){const ws=BYLV[lv]||[];const now=Date.now();let h='';for(const w of ws){const c=card(w.hz),s=stage(c);h+='<i class="'+(s?'t'+s:'')+(c&&c[2]<=now?' dry':'')+'" title="'+esc(w.hz)+'"></i>'}return h}
function renderHome(){const cn=counts(),d=today();const due=cn.due+cn.learn;const ws=BYLV[plotLv]||[];
  const st=[0,0,0,0,0,0];ws.forEach(w=>st[stage(card(w.hz))]++);
  const sn=streakAlive();const risk=S.streak.n>0&&S.streak.last!==dayKey();
  let main,sub;if(due>0){main='Tưới cây';sub=due+' từ đến hạn ôn'+(cn.newLeft?' · '+Math.min(cn.newLeft,4)+' hạt mới':'')}else if(cn.newLeft>0){main='Gieo hạt mới';sub='Còn '+cn.newLeft+' hạt hôm nay'}else{main='Luyện thêm';sub='Vườn đã tưới xong, ôn lại từ yếu'}
  const goal=(d.xpd||0)/S.set.goal;
  $('#app').innerHTML=topBar()+quoteCard(QPICK[0],'inline')+(risk&&sn?'<div class="warn">Chuỗi <b>'+sn+' ngày</b> đang chờ bạn. Chơi 1 vòng hôm nay để giữ chuỗi.</div>':'')+pathCard()+
  '<section class="hero"><h1>Vườn Chữ Hán</h1><p>'+st[5]+' cây nở hoa (đã thuộc) · '+(ws.length-st[0])+' / '+ws.length+' từ '+esc(LVNAMES[plotLv])+' đã gieo</p>'+
  '<div class="lvtabs">'+LVO.map(l=>'<button data-lv="'+l+'" class="'+(l===plotLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="plot" id="plot" style="--cs:'+(ws.length>900?7:ws.length>400?9:13)+'px">'+plotHTML(plotLv)+'</div>'+
  '<div class="legend">'+[[1,'Hạt'],[2,'Mầm'],[3,'Cây non'],[4,'Cây lớn'],[5,'Nở hoa']].map(([s,t])=>'<span><i style="background:var(--s'+s+')"></i>'+t+' '+st[s]+'</span>').join('')+'<span><i style="outline:2px solid var(--sun)"></i>Khát nước</span></div>'+
  '<button class="play" id="play"><span>'+main+'<small>'+sub+'</small></span></button>'+
  '<div class="extra"><button id="more">Gieo thêm 5 hạt</button><button id="weak">Luyện từ yếu</button><button id="dict">Chép chính tả</button></div></section>'+
  '<div class="grid2"><div class="box"><h2>Mục tiêu hôm nay</h2><div class="goal">'+ringSVG(goal)+'<div><b>'+(d.xpd||0)+' / '+S.set.goal+' XP</b><div class="small">'+(d.rounds||0)+' vòng · '+(d.correct||0)+' câu đúng · '+(d.newc||0)+' hạt mới</div><div class="small">'+(goal>=1?'Đã đạt mục tiêu. Chơi thêm thì cây càng lớn nhanh.':'Khoảng '+Math.max(1,Math.ceil((S.set.goal-(d.xpd||0))/180))+' vòng nữa là đạt.')+'</div></div></div></div>'+
  '<div class="box"><h2>Nhiệm vụ ngày</h2>'+quests().map(q=>{const v=Math.min(q.g,d[q.k]||0),dn=(d.qd||[]).includes(q.id);return '<div class="quest'+(dn?' done':'')+'"><div class="tick">'+(dn?'✓':'')+'</div><div class="qb">'+esc(q.t)+' <span class="small">'+v+'/'+q.g+' · +30 XP</span><div class="bar"><i style="width:'+(v/q.g*100)+'%"></i></div></div></div>'}).join('')+'</div></div>'+
  forecastBox();
  bindPath();$('#play').onclick=()=>startRound();$('#more').onclick=()=>startRound('new');$('#weak').onclick=()=>startRound('weak');$('#dict').onclick=()=>{lesLv=pickLv(LESLVS);setTab('les')};
  document.querySelectorAll('[data-lv]').forEach(b=>b.onclick=()=>{plotLv=+b.dataset.lv;renderHome()});const on=document.querySelector('.lvtabs .on');if(on)on.parentNode.scrollLeft=on.offsetLeft-40}
function forecastBox(){const now=Date.now();const days=[0,0,0,0,0,0,0];for(const hz in S.cards){const c=S.cards[hz];const dd=Math.max(0,Math.round((dayStart(c[2])-dayStart(now))/864e5));if(dd<7)days[dd]++}
  const m=Math.max(1,...days);const lab=['Nay','Mai','+2','+3','+4','+5','+6'];
  return '<div class="box" style="margin-top:12px"><h2>Lịch tưới 7 ngày tới</h2><div class="bars">'+days.map((v,i)=>'<div style="height:'+(v/m*100)+'%" title="'+v+'"><span>'+lab[i]+' '+v+'</span></div>').join('')+'</div><div style="height:22px"></div></div>'}
function renderCol(){const ws=(BYLV[colLv]||[]);const st=[0,0,0,0,0,0];ws.forEach(w=>st[stage(card(w.hz))]++);
  const q=colQ.trim().toLowerCase();const qp=plain(q);
  let list=ws.filter(w=>(colStage<0||stage(card(w.hz))===colStage)&&(!q||w.hz.includes(q)||w.vi.toLowerCase().includes(q)||(qp&&plain(w.py).includes(qp))));
  const log=S.log;const keys=[];for(let i=13;i>=0;i--)keys.push(dayKey(addDays(Date.now(),-i)));const mxn=Math.max(1,...keys.map(k=>(log[k]||{}).n||0));
  $('#app').innerHTML=topBar()+'<div class="chips">'+LVO.map(l=>'<button data-cl="'+l+'" class="'+(l===colLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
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
  const pc=pathCfg();$('#app').innerHTML=topBar()+'<div class="box set"><h2>Lộ trình học</h2>'+
  '<div class="row"><label>Bật lộ trình mỗi ngày<small>Trang Vườn hiện danh sách việc cần làm hôm nay để kịp mục tiêu.</small></label>'+sw('pon',pc.on)+'</div>'+
  '<div class="row"><label>Cấp HSK mục tiêu</label><select id="ppl">'+HL.map(n=>'<option value="'+n+'"'+(n===pc.lv?' selected':'')+'>'+LVNAMES[n]+'</option>').join('')+'</select></div>'+
  '<div class="row"><label>Đạt trước ngày<small>Ngày thi hoặc hạn bạn tự đặt.</small></label><input type="date" id="ppd" value="'+esc(pc.by)+'" min="'+dayKey()+'"></div>'+
  '<div class="row"><label>Thời gian học mỗi ngày</label><select id="ppm">'+[30,45,60,90,120,150,180].map(n=>'<option value="'+n+'"'+(n===pc.min?' selected':'')+'>'+(n<60?n+' phút':(n/60)+' tiếng')+'</option>').join('')+'</select></div>'+
  '<p class="small" id="ppinfo" style="margin:6px 0 0">'+esc(pathInfo())+'</p></div>'+
  '<div class="box set" style="margin-top:12px"><h2>Cài đặt</h2>'+
  '<div class="row"><label>Hạt mới mỗi ngày<small>Số từ mới được gieo mỗi ngày. Nút "Gieo thêm 5 hạt" vẫn dùng được.</small></label><select id="np">'+[5,10,15,20,30].map(n=>'<option'+(n===s.newPer?' selected':'')+'>'+n+'</option>').join('')+'</select></div>'+
  '<div class="row"><label>Mục tiêu XP mỗi ngày<small>Một vòng thường cho 150–250 XP.</small></label><select id="gl">'+[100,200,300,500,800].map(n=>'<option'+(n===s.goal?' selected':'')+'>'+n+'</option>').join('')+'</select></div>'+
  '<div class="row"><label>Gieo hạt mới từ cấp<small>Chọn cấp cao hơn sẽ trồng sẵn các cấp dưới thành cây non để ôn lại.</small></label><select id="stl">'+HL.map(n=>'<option value="'+n+'"'+(n===s.start?' selected':'')+'>'+LVNAMES[n]+'</option>').join('')+'</select></div>'+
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
  ch('np',v=>S.set.newPer=+v);ch('gl',v=>S.set.goal=+v);ch('stl',v=>{place(+v);plotLv=colLv=+v;toast('Hạt mới sẽ gieo từ '+LVNAMES[+v])});
  const tg=(id,k)=>{$('#'+id).onclick=()=>{S.set[k]=!S.set[k];S.set.upd=Date.now();save();renderSet()}};
  $('#pon').onclick=()=>{S.set.pon=!pathCfg().on;S.set.upd=Date.now();save();renderSet()};
  const pch=(id,k,f)=>{$('#'+id).onchange=e=>{const v=f(e.target.value);if(v==null)return;S.set[k]=v;S.set.upd=Date.now();save();$('#ppinfo').textContent=pathInfo()}};pch('ppl','pl',v=>+v);pch('ppm','pm',v=>+v);pch('ppd','pd',v=>/^\d{4}-\d\d-\d\d$/.test(v)&&v>=dayKey()?v:null);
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
  for(const w of W){if(card(w.hz)||RK(w.lv)>6)continue;if(lvDone.has(w.lv)||lnDone.has(w.ln)){const ivl=3+rnd(6);S.cards[w.hz]=[2,0,addDays(now,1+rnd(14)),ivl,2.5,1,0,dayKey()];dirty(w.hz);known++}}
  // ngữ pháp Luyện Nói (_path.gram[số bài].best ≥ 0.8) → các điểm ngữ pháp cùng bài trong game
  let gn=0;const lg=(d._path&&d._path.gram)||{};
  if(GR)for(const k in lg){const a=lg[k];if(!a||(a.best||0)<.8)continue;const pct=Math.round(a.best*100),dk=a.date?dayKey(a.date):dayKey();
    for(const p of GR){if(p.les.split('-')[1]!==String(k))continue;const key='g-'+p.id,o=(S.les||(S.les={}))[key];if(o&&(o.b||0)>=pct)continue;
      S.les[key]={s:pct,b:pct,n:(o&&o.n)||1,d:(o&&o.d)||dk};gn++}}
  if(gn)S.les.upd=Date.now();
  if(n+known){S.set.onb=true;S.set.upd=Date.now();buildOrder()}
  if(n+known+gn)save();
  return {n,known,skip,gn}}
function importMsg(r){if(r.err)return r.err;const a=[];if(r.n)a.push(r.n+' thẻ ôn');if(r.known)a.push('trồng '+r.known+' từ của các bài đã qua');if(r.gn)a.push(r.gn+' điểm ngữ pháp đã học');return a.length?'Đã nhập '+a.join(', ')+'. Lịch ôn cũ được giữ nguyên.':'File không có gì mới hơn tiến độ hiện tại.'}
function importUI(){return '<div class="box set" style="margin-top:12px"><h2>Nhập tiến độ từ ứng dụng cũ</h2><p class="small" style="margin:0">Luyện Nói HSK: vào Cài đặt, bấm "Xuất tiến độ" để tải file luyen-noi-tien-do.json, rồi chọn file đó ở đây. Sổ Từ HSK: chép đoạn ở mục "Xuất tiến trình sang ứng dụng Luyện nói" rồi dán vào ô bên dưới. Từ nào có lịch ôn bên đó sẽ giữ đúng lịch; ngữ pháp đã học đạt từ 80% bên Luyện Nói được tính là đã học; từ của các bài đã qua mà chưa có thẻ được trồng thành cây non.</p>'+
  '<label class="btn ghost" style="display:flex;align-items:center;justify-content:center;margin-top:10px;font-size:16px;cursor:pointer">Chọn file tiến độ<input type="file" id="oldf" accept=".json,.txt,application/json,text/plain" hidden></label>'+
  '<textarea id="oldt" placeholder="Hoặc dán đoạn tiến độ vào đây" style="margin-top:10px"></textarea><button class="btn ghost" id="oldb" style="width:100%;margin-top:8px;min-height:48px;font-size:16px">Nhập đoạn đã dán</button><p class="small" id="oldr" role="status"></p></div>'}
function bindImport(after){const out=m=>{const e=$('#oldr');if(e)e.textContent=m;toast(m)};
  const run=async d=>{if(!d){out('Nội dung không phải JSON hợp lệ.');return}if(d._path&&d._path.gram)try{await loadGram()}catch(e){}const r=importOld(d);out(importMsg(r));if(!r.err&&(r.n+r.known+(r.gn||0)))setTimeout(after,1200)};
  const f=$('#oldf');if(f)f.onchange=async e=>{const x=e.target.files[0];e.target.value='';if(!x)return;run(parseTxt(await x.text()))};
  const b=$('#oldb');if(b)b.onclick=()=>run(parseTxt($('#oldt').value))}
/* ---------- game ---------- */
let G=null,combo=0;
function startRound(mode){ctx();const list=makeRound(mode);if(!list.length){toast('Chưa có từ nào để chơi');return}
  G={list,i:0,mode,xp:0,ok:0,bad:0,graded:0,newc:0,grow:0,dry:0,missed:[],fixAdded:false,maxC:0,prevType:'',total:list.filter(x=>x.t!=='intro').length};
  combo=today().cb||0;prefetch(list.flatMap(x=>(x.hzs||[x.hz])),true);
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
  if(ok){combo++;today().cb=combo;cheer(combo,combo%5===0&&mult()>1?'XP ×'+mult():'');G.maxC=Math.max(G.maxC,combo);mx('maxCombo',combo);G.ok++;inc('correct');if(ms<3000)inc('fast');
    if(q.type==='listen')inc('listenOk');if(q.type==='vi2hz')inc('prodOk');if(q.type==='tone')inc('toneOk');
    const gain=Math.round((10+(ms<3000?5:ms<5000?2:0))*mult());addXP(gain);G.xp+=gain;fly('+'+gain);sfx('ok');
    const cb=$('#cb');if(cb){cb.innerHTML=combo>=2?FLAME.replace('<svg','<svg width="18" height="18" style="vertical-align:-3px"')+combo+(mult()>1?' ×'+mult():''):'';if(combo%5===0)cb.classList.add('big')}}
  else{combo=0;today().cb=0;G.bad++;sfx('bad');if(!it.fix&&!G.missed.includes(q.hz))G.missed.push(q.hz);const cb=$('#cb');if(cb)cb.innerHTML=''}
  checkQuests();save();
  showFb(ok,w,res);if(S.set.auto&&q.type!=='listen')say(w.hz)}
function fly(t){const d=document.createElement('div');d.className='xpfly';d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),900)}
let fbEl=null,advT=0;
function showFb(ok,w,res){hideFb();fbEl=document.createElement('div');fbEl.className='fb '+(ok?'good':'bad');
  let srs='';if(res&&res.changed){const s0=stage(res.old),s1=stage(res.c);srs='<div class="srs">'+plant(s1)+(s1>s0?'Cây lớn lên: '+STN[s0]+' → '+STN[s1]:s1<s0?'Cây héo về '+STN[s1]:STN[s1])+' · gặp lại '+esc(whenTxt(res.c))+'</div>'}
  else if(G.it.practice&&ok)srs='<div class="srs">Ôn thêm, lịch ôn giữ nguyên</div>';
  fbEl.innerHTML='<div class="fbin"><h3>'+(ok?cheerTxt(combo>=5?'Tuyệt, combo '+combo:'Chính xác'):'Chưa đúng')+'</h3><div class="ans"><span class="a1">'+esc(w.hz)+'</span><span class="a2"><b>'+esc(w.py)+'</b> · <span class="hv">'+esc(hvOf(w.hz))+'</span><br>'+esc(w.vi)+'</span><button class="spk sm" data-say="'+esc(w.hz)+'" aria-label="Nghe">'+SPK+'</button>'+'</div>'+(w.ex?'<div class="fbex"><button class="spk sm" data-say="'+esc(w.ex)+'" aria-label="Nghe câu ví dụ" style="background:var(--leafd)">'+SPK+'</button><div><div class="zh">'+esc(w.ex)+'</div>'+(w.exp?'<div class="fbpy">'+esc(w.exp)+'</div>':'')+(w.exv?'<div class="fbvi">'+esc(w.exv)+'</div>':'')+'</div></div>':'')+srs+'<button class="next" id="nx">Tiếp (Space)</button></div>';
  document.body.appendChild(fbEl);bindSay(fbEl);requestAnimationFrame(()=>fbEl&&fbEl.classList.add('show'));
  fbEl.querySelector('#nx').onclick=next;G.wait=next;
  if(ok&&S.set.adv){const cl=CHL&&Date.now()-CHL.t<6000?CHL.html.replace(/<[^>]*>/g,'').length:0;advT=setTimeout(()=>{if(G&&G.wait===next)next()},cl?Math.min(6500,2400+cl*60):(w.ex?Math.min(4500,1800+w.ex.length*90):1300));fbEl.onpointerdown=()=>clearTimeout(advT)}}
function hideFb(){clearTimeout(advT);if(fbEl){fbEl.remove();fbEl=null}}
function showMatch(hzs){const ws=hzs.map(h=>IDX[h]);const L=shuffle(ws.map(w=>({k:w.hz,t:w.hz,hz:1}))),R=shuffle(ws.map(w=>({k:w.hz,t:w.vi})));
  let sel=null,left=4,miss=0;const t0=performance.now();
  $('#game').innerHTML='<div class="gwrap">'+head()+'<div class="qlabel"><b>Thưởng</b> · Ghép nhanh chữ với nghĩa</div><div class="mgrid">'+L.map((x,i)=>'<button class="opt hzo" data-s="L" data-i="'+i+'">'+esc(x.t)+'</button><button class="opt" data-s="R" data-i="'+i+'">'+esc(R[i].t)+'</button>').join('')+'</div></div>';
  bindHead();
  document.querySelectorAll('.mgrid .opt').forEach(b=>b.onclick=()=>{const side=b.dataset.s,x=(side==='L'?L:R)[+b.dataset.i];
    if(!sel||sel.side===side){document.querySelectorAll('.mgrid .sel').forEach(e=>e.classList.remove('sel'));sel={side,x,b};b.classList.add('sel');if(side==='L')say(x.k);return}
    if(sel.x.k===x.k){sfx('ok');[sel.b,b].forEach(e=>{e.classList.remove('sel');e.classList.add('ok');setTimeout(()=>e.classList.add('gone'),250)});sel=null;left--;
      if(!left){const sec=(performance.now()-t0)/1000;const gain=Math.max(10,Math.round((40-sec)*(miss?0.5:1)))+(miss?0:10);addXP(gain);G.xp+=gain;fly('+'+gain);inc('correct',4-Math.min(4,miss));setTimeout(()=>{toast(miss?'Ghép xong · +'+gain+' XP':'Ghép hoàn hảo trong '+Math.round(sec)+' giây · +'+gain+' XP');next()},450)}}
    else{sfx('bad');miss++;combo=0;today().cb=0;b.classList.add('no');setTimeout(()=>b.classList.remove('no'),350);sel.b.classList.remove('sel');sel=null}})}
function endRound(){const d=today();if(G.mode==='weak')inc('pm_wk');inc('rounds');const perfect=G.bad===0;if(perfect)inc('perfect');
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
  for(const lv of HL){const m=new Map();for(const w of W)if(w.lv===lv){const k=lv+'-'+w.ln;if(!m.has(k))m.set(k,{key:k,lv,t:w.lt||'',ws:[]});m.get(k).ws.push(w)}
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
function renderLes(){if(!LIS&&!LISP)loadListen().then(()=>{if(tab==='les'&&!D)renderLes()}).catch(()=>{});const ls=LESSONS.filter(L=>L.lv===lesLv);const done=ls.filter(L=>lesScore(L).s!=null||lesScore(L).w!=null).length;
  $('#app').innerHTML=topBar()+'<section class="hero"><h1>Chép chính tả</h1><p>Nghe câu ví dụ của từng bài rồi gõ lại bằng chữ Hán hoặc pinyin, như chép chính tả. Mỗi câu được chấm từng chữ. Sau một số bài có bài kiểm tra nghe cả đoạn.</p></section>'+
  '<div class="chips">'+LESLVS.map(l=>'<button data-ll="'+l+'" class="'+(l===lesLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<p class="small" style="margin:0 2px 8px">'+done+' / '+ls.length+' bài đã chép · bấm vào bài để bắt đầu</p>'+
  '<div class="wlist">'+ls.map(L=>{const sc=lesScore(L);const pl=L.ws.filter(w=>card(w.hz)).length;const best=sc.s!=null?sc.s:null;
    return '<button class="wrow lrow" data-les="'+esc(L.key)+'"><span class="lno">'+(L.sup?'+':L.no)+'</span><span class="t">'+esc(L.t)+'<br><small>'+L.ss.length+' câu · '+L.ws.length+' từ · đã gieo '+pl+'</small></span><span class="due">'+(best!=null?'<b class="score'+(best>=90?' hi':'')+'">'+best+'%</b>':'')+(sc.w!=null?'<br><small>từ '+sc.w+'%</small>':'')+'</span></button>'+(PAT[L.key]||[]).map(P=>{const ps=lesScore(P);return '<button class="wrow lrow psg" data-psg="'+esc(P.key)+'"><span class="lno">✎</span><span class="t">'+esc(P.t)+'<br><small>Bài kiểm tra · nghe cả đoạn rồi chép '+P.ss.length+' câu</small></span><span class="due">'+(ps.s!=null?'<b class="score'+(ps.s>=90?' hi':'')+'">'+ps.s+'%</b>':'')+'</span></button>'}).join('')}).join('')+'</div>';
  document.querySelectorAll('[data-ll]').forEach(b=>b.onclick=()=>{lesLv=+b.dataset.ll;renderLes();scrollTo(0,0)});
  document.querySelectorAll('[data-les]').forEach(b=>b.onclick=()=>lesSheet(b.dataset.les));document.querySelectorAll('[data-psg]').forEach(b=>b.onclick=()=>startPassage(b.dataset.psg))}
function lesSheet(key){const L=LBY[key];const sc=lesScore(L);const sh=document.createElement('div');sh.className='sheet';
  sh.innerHTML='<div class="in"><h2>'+esc(lesName(L))+'</h2><p class="small">'+esc(LVNAMES[L.lv])+' · '+L.ss.length+' câu · '+L.ws.length+' từ'+(sc.n?' · đã chép '+sc.n+' lần':'')+'</p>'+
  '<div class="lwords">'+L.ws.map(w=>'<button data-say="'+esc(w.hz)+'"><b>'+esc(w.hz)+'</b> '+esc(w.py)+'<small>'+esc(w.vi)+'</small></button>').join('')+'</div>'+
  '<div class="btnrow" style="flex-direction:column"><button class="btn" id="ds">Chép chính tả câu ('+L.ss.length+')</button><button class="btn ghost" id="dw">Chép từ ('+L.ws.length+')</button>'+(PAT[L.key]||[]).map(P=>'<button class="btn ghost" data-pg="'+esc(P.key)+'">'+esc(P.t)+'</button>').join('')+'<button class="btn ghost" id="dc">Đóng</button></div>'+
  '<p class="small" style="margin-bottom:0">Gõ chữ Hán bằng bộ gõ tiếng Trung, hoặc gõ pinyin có thanh (ni3 hao3 hay nǐ hǎo). Pinyin đúng âm mà sai thanh được tính nửa điểm.</p></div>';
  document.body.appendChild(sh);bindSay(sh);sh.onclick=e=>{if(e.target===sh)sh.remove()};
  sh.querySelector('#dc').onclick=()=>sh.remove();
  sh.querySelector('#ds').onclick=()=>{sh.remove();startDict(key,'s')};sh.querySelector('#dw').onclick=()=>{sh.remove();startDict(key,'w')};
  sh.querySelectorAll('[data-pg]').forEach(b=>b.onclick=()=>{sh.remove();startPassage(b.dataset.pg)});
  if(!L.ss.length)sh.querySelector('#ds').disabled=true}
/* phiên chép */
function startDict(key,mode,only){ctx();const L=LBY[key];const isS=mode==='s';let list=only||(isS?L.ss:L.ws).slice();if(!only&&!isS)list=shuffle(list);
  if(!list.length){toast('Bài này chưa có câu để chép');return}
  D={L,key,mode,isS,list:list.map(w=>({w})),i:0,xp:0,pts:0,hints:0,res:[],fix:!!only,missed:[]};
  prefetch(list.flatMap(w=>[w.ex,w.hz]),true);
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
  if(!w.hz&&r.res==='bad'&&!D.fix){let ws=[];if(r.via==='hz'&&r.ma){ws=wordsIn(w.ex).filter(([h,i])=>[...h].some((_,k)=>!r.ma[i+k])).map(([h])=>h)}const got=thirst(ws.filter(h=>card(h)));if(got.length)srs=thirstText(got)}
  let sown=[];if(!w.hz&&!D.fix)sown=sow([w.ex],(D.L&&D.L.lv)||1);
  checkQuests();save();
  const tgt=dText(w);let diff='';
  if(r.via==='hz'){let k=0;diff='<div class="diff zh">'+[...tgt].map(ch=>CJK.test(ch)||/[0-9a-zA-Z]/.test(ch)?'<span class="'+(r.ma[k++]?'m':'x')+'">'+esc(ch)+'</span>':esc(ch)).join('')+'</div>'+(r.err?'<div class="diff you">Bạn gõ: '+r.b.map((ch,j)=>'<span class="'+(r.mb[j]?'':'x')+'">'+esc(ch)+'</span>').join('')+'</div>':'')}
  else diff='<div class="diff zh">'+esc(tgt)+'</div>'+(typed.trim()?'<div class="diff you">Bạn gõ: '+esc(typed)+'</div>':'');
  const head=r.res==='ok'?'Chính xác':r.res==='tone'?(r.noTone?'Đúng âm, chưa gõ thanh điệu':'Đúng âm, sai thanh điệu'):typed.trim()?(r.via==='hz'?r.err+' lỗi':'Chưa đúng'):'Đáp án';
  $('#dres').innerHTML='<div class="dfb '+(r.res==='ok'?'good':r.res==='tone'?'mid':'bad')+'"><h3>'+head+'</h3>'+diff+'<div class="py">'+esc(D.isS?w.exp:w.py)+'</div><div class="v">'+esc(D.isS?w.exv:w.vi)+(D.isS&&w.hz?' · từ của bài: <b>'+esc(w.hz)+'</b> '+esc(w.vi):'')+'</div>'+(srs?'<div class="srs">'+srs+'</div>':'')+sowText(sown)+'</div>';
  $('#din').readOnly=true;$('#dok').textContent='Tiếp (Enter)';$('#dok').focus();const dr=$('#dres');if(dr&&dr.scrollIntoView)dr.scrollIntoView({block:'nearest',behavior:'smooth'});
  if(r.res!=='ok')say(tgt)}
function nextDict(){if(!D)return;D.i++;if(D.i>=D.list.length)return endDict();showDict()}
function endDict(){const n=D.list.length;const pct=Math.round(D.pts/n*100);const wasFix=D.fix;
  if(!wasFix){const sc=(S.les||(S.les={}))[D.key]||{};const f=D.isS?'s':'w';sc[f]=Math.max(sc[f]||0,pct);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les[D.key]=sc;S.les.upd=Date.now()}
  if(!wasFix)inc('pm_dict');inc('rounds');if(pct===100)inc('perfect');const bonus=wasFix?5:10+(pct>=90?15:0);addXP(bonus);D.xp+=bonus;bumpStreak();checkQuests();save();sfx('end');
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

/* ---------- câu động lực & tranh thủy mặc ---------- */
const APP_VER='2.7.2';
const QUOTES=[
['谁言寸草心，报得三春晖。','Shuí yán cùn cǎo xīn, bào dé sān chūn huī.','Ai bảo tấm lòng ngọn cỏ nhỏ, báo đáp được nắng ấm ba xuân.','Mạnh Giao, Du tử ngâm','孝','Bố mẹ đã cho bạn cả mùa xuân. Học hôm nay là bắt đầu báo đáp.',1],
['树欲静而风不止，子欲养而亲不待。','Shù yù jìng ér fēng bù zhǐ, zǐ yù yǎng ér qīn bú dài.','Cây muốn lặng mà gió chẳng ngừng, con muốn phụng dưỡng mà cha mẹ chẳng đợi.','Hàn Thi ngoại truyện','孝','Đừng để lúc muốn báo hiếu thì đã muộn. Giỏi lên từ hôm nay.',2],
['哀哀父母，生我劬劳。','Āi āi fù mǔ, shēng wǒ qú láo.','Thương thay cha mẹ, sinh ta nhọc nhằn.','Kinh Thi','恩','Mồ hôi của bố mẹ đổi lấy từng con chữ bạn học hôm nay.',3],
['吃得苦中苦，方为人上人。','Chī dé kǔ zhōng kǔ, fāng wéi rén shàng rén.','Chịu được cái khổ trong khổ, mới thành người hơn người.','Cổ ngữ','勤','Khổ học hôm nay để mai sau cả nhà không còn khổ.',4],
['穷则变，变则通，通则久。','Qióng zé biàn, biàn zé tōng, tōng zé jiǔ.','Cùng thì biến, biến thì thông, thông thì bền lâu.','Kinh Dịch','变','Muốn thoát nghèo thì phải đổi chính mình. Thêm một ngoại ngữ là thêm một con đường.',0],
['王侯将相宁有种乎？','Wáng hóu jiàng xiàng nìng yǒu zhǒng hū?','Vương hầu tướng soái há phải sinh ra đã có dòng giống?','Sử ký, Trần Thiệp thế gia','志','Xuất thân không quyết định tương lai. Mỗi ngày bạn học mới quyết định.',0],
['燕雀安知鸿鹄之志。','Yàn què ān zhī hóng hú zhī zhì.','Chim sẻ sao biết được chí lớn của chim hồng hộc.','Sử ký','志','Nghĩ lớn thì đừng sợ người khác chưa hiểu mình.',5],
['长风破浪会有时，直挂云帆济沧海。','Cháng fēng pò làng huì yǒu shí, zhí guà yún fān jì cāng hǎi.','Cưỡi gió phá sóng ắt có ngày, giương buồm mây vượt biển khơi.','Lý Bạch, Hành lộ nan','海','Nghĩ lớn, làm lớn. Mỗi từ mới là một nhịp chèo ra biển.',4],
['会当凌绝顶，一览众山小。','Huì dāng líng jué dǐng, yì lǎn zhòng shān xiǎo.','Ắt có ngày lên tới đỉnh cao nhất, nhìn xuống thấy muôn núi đều nhỏ.','Đỗ Phủ, Vọng Nhạc','登','Đỉnh núi nào cũng bắt đầu từ bước chân hôm nay.',0],
['千里之行，始于足下。','Qiān lǐ zhī xíng, shǐ yú zú xià.','Đường nghìn dặm bắt đầu từ bước chân dưới chân mình.','Lão Tử, Đạo Đức Kinh','行','Năm từ hôm nay là bước đầu của nghìn dặm.',0],
['不积跬步，无以至千里。','Bù jī kuǐ bù, wú yǐ zhì qiān lǐ.','Không góp từng nửa bước, chẳng thể đi tới nghìn dặm.','Tuân Tử, Khuyến học','积','Tưới vườn mỗi ngày, dù chỉ một vòng.',3],
['天行健，君子以自强不息。','Tiān xíng jiàn, jūn zǐ yǐ zì qiáng bù xī.','Trời vận hành mạnh mẽ, người quân tử tự cường không ngừng.','Kinh Dịch','强','Không ai mạnh thay bạn được. Tự mình mạnh lên.',0],
['宝剑锋从磨砺出，梅花香自苦寒来。','Bǎo jiàn fēng cóng mó lì chū, méi huā xiāng zì kǔ hán lái.','Kiếm báu sắc nhờ mài giũa, hoa mai thơm từ giá rét.','Cổ ngữ','梅','Những ngày học mệt nhất là lúc bạn đang được mài sắc.',1],
['书山有路勤为径，学海无涯苦作舟。','Shū shān yǒu lù qín wéi jìng, xué hǎi wú yá kǔ zuò zhōu.','Núi sách có đường, chăm chỉ là lối đi; biển học không bờ, khổ luyện làm thuyền.','Tương truyền của Hàn Dũ','学','Chăm chỉ là con đường ngắn nhất.',4],
['少壮不努力，老大徒伤悲。','Shào zhuàng bù nǔ lì, lǎo dà tú shāng bēi.','Lúc trẻ khỏe không nỗ lực, về già chỉ còn buồn đau.','Nhạc phủ đời Hán, Trường ca hành','勤','Bây giờ là lúc trẻ nhất để bắt đầu.',2],
['黑发不知勤学早，白首方悔读书迟。','Hēi fà bù zhī qín xué zǎo, bái shǒu fāng huǐ dú shū chí.','Tóc còn xanh chẳng biết sớm chăm học, đầu bạc rồi mới hối đọc sách muộn.','Nhan Chân Khanh, Khuyến học','读','Đừng để sau này phải tiếc. Học ngay một vòng.',3],
['一寸光阴一寸金，寸金难买寸光阴。','Yí cùn guāng yīn yí cùn jīn, cùn jīn nán mǎi cùn guāng yīn.','Một tấc thời gian là một tấc vàng, tấc vàng khó mua được tấc thời gian.','Cổ ngữ','时','Mười phút lướt điện thoại bằng hai mươi từ mới.',5],
['业精于勤，荒于嬉。','Yè jīng yú qín, huāng yú xī.','Nghề tinh nhờ siêng năng, bỏ phế vì ham chơi.','Hàn Dũ, Tiến học giải','精','Giỏi không phải do may, mà do chăm.',3],
['有志者，事竟成。','Yǒu zhì zhě, shì jìng chéng.','Người có chí thì việc ắt thành.','Hậu Hán thư','志','Chí đã đặt rồi, giờ chỉ cần làm.',0],
['精诚所至，金石为开。','Jīng chéng suǒ zhì, jīn shí wèi kāi.','Lòng thành tới đâu, vàng đá cũng phải mở.','Cổ ngữ','诚','Kiên trì đủ lâu thì chữ khó nào cũng thuộc.',2],
['不经一番寒彻骨，怎得梅花扑鼻香。','Bù jīng yì fān hán chè gǔ, zěn dé méi huā pū bí xiāng.','Không trải qua một phen rét thấu xương, sao có hoa mai thơm ngát.','Hoàng Bá thiền sư','梅','Cái khó hôm nay là hương thơm ngày mai.',1],
['莫等闲，白了少年头，空悲切。','Mò děng xián, bái le shào nián tóu, kōng bēi qiè.','Chớ để thời gian trôi không, tóc tuổi trẻ bạc rồi chỉ còn xót xa.','Nhạc Phi, Mãn giang hồng','勇','Hôm nay đừng để trôi qua mà không có một chữ mới.',4],
['志当存高远。','Zhì dāng cún gāo yuǎn.','Chí phải đặt nơi cao xa.','Gia Cát Lượng, Thư răn cháu','远','Đặt mục tiêu thật xa, rồi đi từng bước thật đều.',0],
['世上无难事，只怕有心人。','Shì shàng wú nán shì, zhǐ pà yǒu xīn rén.','Trên đời không có việc gì khó, chỉ sợ người không có lòng.','Cổ ngữ','恒','Chữ Hán không khó bằng sự bỏ cuộc.',5],
['今天多学一个字，明天少求一个人。','Jīntiān duō xué yí gè zì, míngtiān shǎo qiú yí gè rén.','Hôm nay học thêm một chữ, ngày mai bớt phải nhờ một người.','Vườn Chữ Hán','自','Tự mình giỏi lên để không phải nhờ ai.',3],
['父母渐老，我要强大起来。','Fùmǔ jiàn lǎo, wǒ yào qiángdà qǐlái.','Bố mẹ già đi từng ngày, con phải mạnh mẽ lên.','Vườn Chữ Hán','孝','Bố mẹ vất vả cả đời. Đến lượt bạn gánh vác.',2],
['想大事，做大事，从每天五个字开始。','Xiǎng dà shì, zuò dà shì, cóng měi tiān wǔ gè zì kāishǐ.','Nghĩ việc lớn, làm việc lớn, bắt đầu từ năm chữ mỗi ngày.','Vườn Chữ Hán','梦','Việc lớn được xây bằng những ngày nhỏ.',0],
['鸟欲高飞先振翅，人求上进先读书。','Niǎo yù gāo fēi xiān zhèn chì, rén qiú shàngjìn xiān dú shū.','Chim muốn bay cao trước phải vỗ cánh, người muốn tiến lên trước phải đọc sách.','Cổ ngữ','飞','Muốn bay cao thì hôm nay phải vỗ cánh: học thêm vài chữ.',4],
['养儿方知父母恩。','Yǎng ér fāng zhī fùmǔ ēn.','Có nuôi con mới biết ơn cha mẹ.','Cổ ngữ','恩','Đừng đợi tới lúc đó mới hiểu. Thương bố mẹ thì cố gắng từ bây giờ.',2],
['人穷志不穷。','Rén qióng zhì bù qióng.','Người có thể nghèo, nhưng chí không được nghèo.','Cổ ngữ','志','Túi có thể rỗng, nhưng đầu thì phải đầy.',0],
['少年易老学难成，一寸光阴不可轻。','Shàonián yì lǎo xué nán chéng, yí cùn guāngyīn bù kě qīng.','Tuổi trẻ dễ già mà học khó thành, một tấc thời gian chớ coi thường.','Tương truyền của Chu Hy','学','Mười phút lướt mạng có thể đổi thành mười từ mới.',3],
['路漫漫其修远兮，吾将上下而求索。','Lù màn màn qí xiū yuǎn xī, wú jiāng shàng xià ér qiú suǒ.','Đường xa thăm thẳm, ta sẽ lên xuống mà tìm tòi.','Khuất Nguyên, Ly Tao','路','Đường dài không sao, miễn là ngày nào cũng bước.',0],
['绳锯木断，水滴石穿。','Shéng jù mù duàn, shuǐ dī shí chuān.','Dây cưa mãi gỗ cũng đứt, nước nhỏ giọt mãi đá cũng mòn.','Cổ ngữ','滴','Mỗi ngày một chút, chữ Hán nào rồi cũng thuộc.',5],
['不鸣则已，一鸣惊人。','Bù míng zé yǐ, yì míng jīng rén.','Không kêu thì thôi, đã kêu thì khiến người kinh ngạc.','Sử ký, Hoạt kê liệt truyện','鸣','Học lặng lẽ, đến ngày thi cho mọi người bất ngờ.',1],
['读书破万卷，下笔如有神。','Dú shū pò wàn juàn, xià bǐ rú yǒu shén.','Đọc sách rách vạn quyển, cầm bút viết như có thần.','Đỗ Phủ','书','Đọc nhiều thì tự nhiên nói hay, viết giỏi.',3],
['爸妈的白发，是我努力的理由。','Bà mā de bái fà, shì wǒ nǔlì de lǐyóu.','Tóc bạc của bố mẹ là lý do để mình cố gắng.','Vườn Chữ Hán','孝','Mỗi bài học là một lời hứa với bố mẹ.',2],
['今天的汗水，是明天的底气。','Jīntiān de hànshuǐ, shì míngtiān de dǐqì.','Mồ hôi hôm nay là sự tự tin của ngày mai.','Vườn Chữ Hán','汗','Ai cũng mệt, người thắng là người vẫn học tiếp.',4]];
/* tranh thủy mặc tự vẽ: 0 núi mặt trời, 1 cành mai, 2 trúc, 3 đình bên núi, 4 thuyền trên sông, 5 hạc bay */
function inkScene(n){const g='<defs><linearGradient id="ik1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3c3a36" stop-opacity=".85"/><stop offset="1" stop-color="#3c3a36" stop-opacity=".15"/></linearGradient><linearGradient id="ik2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d6a63" stop-opacity=".6"/><stop offset="1" stop-color="#6d6a63" stop-opacity=".05"/></linearGradient></defs>';
  const sun='<circle cx="150" cy="48" r="20" fill="#c8372d" opacity=".85"/>';
  const far='<path d="M0 120 Q30 80 55 100 T110 85 T160 95 T200 80 V160 H0Z" fill="url(#ik2)"/>';
  const near='<path d="M0 140 Q25 100 45 118 Q70 70 95 112 Q120 90 140 120 Q170 100 200 125 V160 H0Z" fill="url(#ik1)"/>';
  const S=[
   sun+far+near+'<path d="M40 60l6 3 6-3M60 52l5 2 5-2M52 70l4 2 4-2" stroke="#2a2825" stroke-width="1.4" fill="none" stroke-linecap="round"/>',
   '<path d="M190 20 C150 40 120 60 95 95 S50 140 20 150" stroke="#2a2825" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M120 62 C135 70 145 85 150 100M80 110 C90 100 100 98 112 100" stroke="#2a2825" stroke-width="3" fill="none" stroke-linecap="round"/>'+[[150,100],[112,100],[98,82],[132,58],[60,128],[150,34],[170,28],[78,108]].map(([x,y],i)=>'<g transform="translate('+x+' '+y+')">'+[0,72,144,216,288].map(a=>'<circle cx="'+(Math.cos(a*Math.PI/180)*5).toFixed(1)+'" cy="'+(Math.sin(a*Math.PI/180)*5).toFixed(1)+'" r="4.2" fill="#c8372d" opacity="'+(i%3?.75:.9)+'"/>').join('')+'<circle r="2" fill="#f1d27a"/></g>').join(''),
   [30,70,110,150].map((x,i)=>'<path d="M'+x+' 160 V'+(10+i*8)+'" stroke="#2f4a35" stroke-width="'+(6-i%2)+'" opacity="'+(.9-i*.15)+'"/>'+[40,80,120].map(y=>'<path d="M'+(x-3)+' '+(y+i*6)+'h6" stroke="#f3efe6" stroke-width="2"/>').join('')+'<path d="M'+x+' '+(50+i*8)+' q22 -6 34 4 q-20 2 -34 -4zM'+x+' '+(90+i*5)+' q-24 -2 -34 10 q20 0 34 -10z" fill="#2f4a35" opacity=".8"/>').join(''),
   far+'<path d="M110 160 L130 70 Q140 50 150 70 L170 160Z" fill="url(#ik1)"/><path d="M128 66 h26 l-13 -12z" fill="#2a2825"/><rect x="132" y="66" width="18" height="10" fill="none" stroke="#2a2825" stroke-width="1.5"/><path d="M40 160 Q60 120 50 90 M50 105 q-18 -6 -26 -2 M52 98 q16 -8 26 -4" stroke="#2a2825" stroke-width="3" fill="none" stroke-linecap="round"/>'+sun.replace('cx="150"','cx="50"').replace('cy="48"','cy="40"').replace('r="20"','r="14"'),
   far+'<path d="M0 130 Q100 120 200 132" stroke="#6d6a63" stroke-width="1" fill="none" opacity=".6"/><path d="M0 142 Q100 134 200 144" stroke="#6d6a63" stroke-width="1" fill="none" opacity=".4"/><path d="M70 128 Q100 138 130 128 Z" fill="#2a2825"/><path d="M100 128 V92" stroke="#2a2825" stroke-width="2"/><path d="M101 94 Q122 108 101 124 Z" fill="#f3efe6" stroke="#2a2825" stroke-width="1.5"/>'+sun,
   far+'<g fill="none" stroke="#2a2825" stroke-linecap="round" stroke-width="2.2"><path d="M60 70 q18 -14 36 0 q18 -14 36 0"/><path d="M96 70 l4 14"/><path d="M120 40 q12 -9 24 0 q12 -9 24 0" stroke-width="1.6"/></g><circle cx="98" cy="68" r="3" fill="#c8372d"/>'];
  return '<svg viewBox="0 0 200 160" aria-hidden="true">'+g+S[n%S.length]+'</svg>'}
function seal(ch){return '<span class="seal">'+esc(ch)+'</span>'}
const QPICK=(()=>{const n=QUOTES.length;const a=Math.floor(Math.random()*n);let b=Math.floor(Math.random()*(n-1));if(b>=a)b++;return [a,b]})();
function loadQuoteFont(){if(document.getElementById('qfont'))return;const txt=[...new Set(QPICK.map(i=>QUOTES[i][0]+QUOTES[i][4]).join('')+'勤学')].join('');
  const l=document.createElement('link');l.id='qfont';l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Ma+Shan+Zheng&display=swap&text='+encodeURIComponent(txt);document.head.appendChild(l)}
function quoteCard(i,cls){const q=QUOTES[i];return '<div class="qcard '+(cls||'')+'"><div class="qart">'+inkScene(q[6])+'</div><div class="qzh">'+esc(q[0])+'</div><div class="qpy">'+esc(q[1])+'</div><div class="qvi">'+esc(q[2])+'</div><div class="qsrc">'+esc(q[3])+'</div><div class="qgo">'+seal(q[4])+'<span>'+esc(q[5])+'</span></div></div>'}
function quoteSides(){let el=document.getElementById('qside');if(!el){el=document.createElement('div');el.id='qside';document.body.appendChild(el);loadQuoteFont()}
  const [a,b]=QPICK;const qa=QUOTES[a];
  el.innerHTML='<aside class="qs qs-l"><div class="qv">'+esc(qa[0].replace(/[，。？！；、]/g,' ').trim())+'</div>'+seal(qa[4])+'<div class="qart">'+inkScene(qa[6])+'</div><div class="qvi">'+esc(qa[2])+'</div><div class="qsrc">'+esc(qa[3])+'</div><div class="qgo">'+esc(qa[5])+'</div></aside>'+
  '<aside class="qs qs-r">'+quoteCard(b,'side')+'<button class="btn" id="qgo">Học ngay</button></aside>';
  const g=el.querySelector('#qgo');if(g)g.onclick=()=>{if(tab!=='home')setTab('home');const p=$('#play');if(p)p.click()}}
function footHTML(){return '<footer class="foot">Copyright © 2026 QuyetNguyen (Joe). Powered by QuyetNguyen All Right Reserved, version: '+APP_VER+'</footer>'}

/* ---------- luyện nghe: chép đoạn + hỏi đáp (Part 2) + hội thoại (Part 3) ---------- */
let LIS=null,LISP=null,PBY={},PAT={},lisLv=0,L2=null,L3=null;
function loadListen(){if(LIS)return Promise.resolve(LIS);if(!LISP)LISP=dataFetch('data/listen.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{LIS=j;buildListen();return j}).catch(e=>{LISP=null;throw e});return LISP}
function buildListen(){PBY={};PAT={};
  const reg=(t,c)=>{if(t&&!IDX[t]&&EXI[t]==null)EXI[t]=c};
  for(const p of LIS.p){const L={key:'p-'+p.id,lv:p.lv,sup:true,psg:p,t:'Kiểm tra nghe: '+p.t,at:p.at,ws:[],ss:p.s.map(s=>({hz:'',ex:s[0],exp:s[1],exv:s[2],au:p.au}))};
    LBY[L.key]=L;PBY[p.id]=L;(PAT[p.at]||(PAT[p.at]=[])).push(L);p.s.forEach(s=>reg(s[0],p.au));(p.qs||[]).forEach(y=>reg(y.q[0],p.au))}
  for(const q of LIS.q2){reg(q.q[0],q.au);q.o.forEach(o=>reg('M|'+o[0],q.au))}
  for(const x of LIS.q3){x.l.forEach(l=>reg((l[4]?'M|':'')+l[1],x.au));x.qs.forEach(y=>reg(y.q[0],x.au))}}
/* từ trong câu (tách tham lam theo từ điển của vườn) */
function wordsIn(t){const s=normHz(t);const out=[];let i=0;while(i<s.length){let hit=null;for(let L=Math.min(6,s.length-i);L>=1;L--){const k=s.slice(i,i+L);if(IDX[k]){hit=k;break}}if(hit){out.push([hit,i]);i+=hit.length}else i++}return out}
/* đưa từ về vườn: cây đã gieo thì đặt hạn ôn ngay (khát nước), không trừ điểm */
function thirst(hzs){const now=Date.now(),got=[];for(const hz of [...new Set(hzs)]){const c=card(hz);if(c&&c[2]>now){c[2]=now;dirty(hz);got.push(hz)}}return got}
/* gặp từ mới ở module khác thì tự gieo vào vườn */
const SOWDAY=20;
function sow(texts,lv,max){max=max||3;const d=today();if((d.auto||0)>=SOWDAY)return [];const capR=lv===8||lv>=6?6:RK(lv||1);const seen=new Set(),ws=[];
  texts.forEach(t=>wordsIn(t).forEach(([h])=>{if(seen.has(h))return;seen.add(h);const w=IDX[h];if(!w||card(h))return;if(RK(w.lv)>capR&&!(lv===6&&w.lv===6))return;ws.push(w)}));
  ws.sort((a,b)=>b.lv-a.lv||b.hz.length-a.hz.length);const now=Date.now(),got=[];
  for(const w of ws.slice(0,Math.min(max,SOWDAY-(d.auto||0)))){S.cards[w.hz]=[1,0,now,0,2.5,0,0,dayKey()];dirty(w.hz);inc('newc');inc('auto');got.push(w.hz)}return got}
function sowText(got){return got.length?'<div class="srs">'+plant(1)+'Gieo vào vườn: '+got.map(h=>'<b>'+esc(h)+'</b> '+esc(IDX[h].vi)).join(', ')+'</div>':''}
function thirstText(got){return got.length?plant(2)+'Đưa về vườn để tưới lại: '+got.slice(0,6).map(esc).join(', '):''}
function pickWords(texts,max,lv){const mn=lv===8?6:lv>=6?5:(lv||1);const seen=new Set(),ws=[];texts.forEach(t=>wordsIn(t).forEach(([h])=>{if(!seen.has(h)){seen.add(h);ws.push(IDX[h])}}));
  return ws.filter(w=>card(w.hz)&&RK(w.lv)>=mn).sort((a,b)=>RK(b.lv)-RK(a.lv)||b.hz.length-a.hz.length).slice(0,max||6).map(w=>w.hz)}
/* ---- chép đoạn: màn mở đầu ---- */
function startPassage(key){ctx();const L=LBY[key];if(!L)return;prefetch(L.psg.s.map(x=>x[0]).concat((L.psg.qs||[]).map(y=>y.q[0])),true);
  D=null;PG={L,tok:(TOKN+=1000)};$('#game').classList.remove('hide');document.body.style.overflow='hidden';
  const sc=lesScore(L);
  $('#game').innerHTML='<div class="gwrap dict"><div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:0"></i></div><div class="combo">'+L.ss.length+' câu</div></div>'+
  '<div class="qlabel"><b>Kiểm tra nghe</b> · '+esc(LVNAMES[L.lv])+(L.at&&LBY[L.at]?' · sau '+esc(lesName(LBY[L.at])):'')+'</div>'+
  '<div class="prompt"><h2 style="margin:4px 0 6px">'+esc(L.psg.t)+'</h2><p class="small">Nghe cả đoạn một lượt trước, rồi chép lại từng câu. Đoạn chỉ dùng từ bạn đã học tới bài này.'+(sc.s!=null?' Điểm tốt nhất: <b>'+sc.s+'%</b>.':'')+'</p>'+
  '<button class="spk" id="pall" aria-label="Nghe cả đoạn">'+SPK+'</button><div class="sub" id="pst">Bấm loa để nghe cả đoạn</div>'+
  '<div class="pdots">'+L.ss.map((_,i)=>'<i data-i="'+i+'"></i>').join('')+'</div>'+
  '<div class="dbtns"><button id="pslow">Nghe chậm cả đoạn</button></div></div>'+
  '<div class="btnrow"><button class="btn" id="pgo">Bắt đầu chép từng câu</button></div></div>';
  $('#qx').onclick=()=>{PG.tok++;PG=null;quitDict()};
  const run=async r=>{const tok=++PG.tok;for(let i=0;i<L.ss.length;i++){if(!PG||PG.tok!==tok)return;document.querySelectorAll('.pdots i').forEach((d,j)=>d.className=j<i?'done':j===i?'on':'');const st=$('#pst');if(st)st.textContent='Câu '+(i+1)+' / '+L.ss.length;await say(L.ss[i].ex,r);await sleep(500)}
    if(PG&&PG.tok===tok){document.querySelectorAll('.pdots i').forEach(d=>d.className='done');const st=$('#pst');if(st)st.textContent='Đã nghe hết đoạn. Nghe lại hoặc bắt đầu chép.'}};
  $('#pall').onclick=()=>run(1);$('#pslow').onclick=()=>run(.8);
  $('#pgo').onclick=()=>{PG.tok++;PG=null;startDict(key,'s')};run(1)}
let PG=null;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* ---- tab Luyện nghe ---- */
function lisScore(k){return (S.les||{})[k]||{}}
function renderLis(){if(!lisLv)lisLv=pickLv(LISLVS);if(!LIS){$('#app').innerHTML=topBar()+'<div class="box"><p class="small">Đang tải bài nghe…</p></div>';loadListen().then(()=>{if(tab==='lis')renderLis()}).catch(()=>{$('#app').innerHTML=topBar()+'<div class="box"><p>Chưa tải được bài nghe. Kiểm tra mạng rồi mở lại tab này.</p></div>'});return}
  const q2=LIS.q2.filter(x=>x.lv===lisLv),q3=LIS.q3.filter(x=>x.lv===lisLv),ps=LIS.p.filter(x=>x.lv===lisLv);const s2=lisScore('l2-'+lisLv);
  $('#app').innerHTML=topBar()+segBar('lis')+'<section class="hero"><h1>Luyện nghe</h1><p>Nghe rồi chọn đáp án đúng như phần nghe của đề thi: hỏi đáp ngắn và hội thoại. Câu nào chọn sai, các từ trong câu được đưa về vườn để tưới lại.</p></section>'+
  '<div class="chips">'+LISLVS.map(l=>'<button data-sl="'+l+'" class="'+(l===lisLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="box"><h2>Hỏi đáp</h2><p class="small">Nghe một câu hỏi và ba câu trả lời A, B, C. Chọn câu trả lời phù hợp. Đáp án không hiện chữ cho tới khi bạn chọn.</p>'+
  '<div class="lisrow"><span>'+q2.length+' câu'+(s2.s!=null?' · lần gần nhất <b class="score'+(s2.s>=90?' hi':'')+'">'+s2.s+'%</b>':'')+'</span><button class="btn" id="go2"'+(q2.length?'':' disabled')+'>Bắt đầu '+Math.min(10,q2.length)+' câu</button></div></div>'+
  '<div class="box" style="margin-top:12px"><h2>Hội thoại</h2><p class="small">Nghe đoạn hội thoại giữa hai người, rồi trả lời ba câu hỏi.</p><div class="lisrow" style="margin-bottom:8px"><span>'+q3.length+' hội thoại · đã làm '+q3.filter(x=>lisScore('d-'+x.id).s!=null).length+'</span><button class="btn" id="go3"'+(q3.length?'':' disabled')+'>Làm 3 bài</button></div><div class="wlist">'+
  q3.map((x,i)=>{const sc=lisScore('d-'+x.id);return '<button class="wrow lrow" data-d="'+x.id+'"><span class="lno">'+(i+1)+'</span><span class="t">Hội thoại '+(i+1)+'<br><small>'+x.l.length+' lượt nói · 3 câu hỏi</small></span><span class="due">'+(sc.s!=null?'<b class="score'+(sc.s>=90?' hi':'')+'">'+sc.s+'%</b>':'')+'</span></button>'}).join('')+'</div></div>'+
  (ps.length?'<div class="box" style="margin-top:12px"><h2>Nghe chép đoạn</h2><p class="small">Các đoạn này cũng hiện ngay sau bài học tương ứng trong tab Chính tả.</p><div class="wlist">'+
  ps.map(p=>{const L=PBY[p.id],sc=lesScore(L);return '<button class="wrow lrow psg" data-p="'+esc(L.key)+'"><span class="lno">✎</span><span class="t">'+esc(p.t)+'<br><small>'+p.s.length+' câu · sau '+esc(LBY[p.at]?lesName(LBY[p.at]):p.at)+'</small></span><span class="due">'+(sc.s!=null?'<b class="score'+(sc.s>=90?' hi':'')+'">'+sc.s+'%</b>':'')+'</span></button>'}).join('')+'</div></div>':'');
  bindSeg();document.querySelectorAll('[data-sl]').forEach(b=>b.onclick=()=>{lisLv=+b.dataset.sl;renderLis()});
  $('#go2').onclick=()=>startP2(lisLv);$('#go3').onclick=()=>startP3(prio(q3,x=>'d-'+x.id).slice(0,3));
  document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>startP3([LIS.q3.find(x=>x.id===b.dataset.d)]));
  document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>startPassage(b.dataset.p))}
function lisToggles(){const py=S.set.lpy!==false,vi=!!S.set.lvi;return '<div class="ltog"><button id="tpy" class="'+(py?'on':'')+'">Pinyin</button><button id="tvi" class="'+(vi?'on':'')+'">Nghĩa</button></div>'}
function bindToggles(re){const a=$('#tpy'),b=$('#tvi');if(a)a.onclick=()=>{S.set.lpy=S.set.lpy===false;S.set.upd=Date.now();save();re()};if(b)b.onclick=()=>{S.set.lvi=!S.set.lvi;S.set.upd=Date.now();save();re()}}
function lineHTML(zh,py,vi,key,lab){return '<div class="lline">'+(lab?'<span class="lab">'+lab+'</span>':'')+'<button class="spk sm" data-say="'+esc(key||zh)+'" aria-label="Nghe">'+SPK+'</button><div><div class="zh">'+esc(zh)+'</div>'+(S.set.lpy!==false?'<div class="py">'+esc(py)+'</div>':'')+(S.set.lvi?'<div class="small">'+esc(vi)+'</div>':'')+'</div></div>'}
function lisHead(i,n,lab){return '<div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(i/n*100)+'%"></i></div><div class="combo">'+(i+1)+'/'+n+'</div></div><div class="qlabel"><b>'+lab+'</b></div>'}
function quitLis(){if(L2)L2.tok++;if(L3)L3.tok++;L2=L3=null;$('#game').classList.add('hide');document.body.style.overflow='';save();render()}
/* Part 2 */
function prio(arr,kf){const r=x=>{const v=(S.les||{})[kf(x)];return !v?0:(v.s||0)<100?1:2};return shuffle(arr.slice()).sort((a,b)=>r(a)-r(b))}
function startP2(lv,given){ctx();const pool=given||prio(LIS.q2.filter(x=>x.lv===lv),x=>'q-'+x.id).slice(0,10);if(!pool.length)return;prefetch(pool.slice(0,2).flatMap(p2Clips),true);
  L2={lv,list:pool,i:0,ok:0,xp:0,tok:(TOKN+=1000),res:[]};$('#game').classList.remove('hide');document.body.style.overflow='hidden';showP2()}
async function playP2(){const q=L2.list[L2.i],tok=++L2.tok;const mark=k=>document.querySelectorAll('.abc button').forEach((b,j)=>b.classList.toggle('playing',j===k));
  mark(-1);await say(q.q[0]);for(let k=0;k<3;k++){if(!L2||L2.tok!==tok)return;await sleep(600);if(!L2||L2.tok!==tok)return;mark(k);await say('M|'+q.o[k][0])}if(L2&&L2.tok===tok)mark(-1)}
function p2Clips(q){return q?[q.q[0]].concat(q.o.map(o=>'M|'+o[0])):[]}
function p3Clips(x){return x?x.l.map(l=>(l[4]?'M|':'')+l[1]).concat(x.qs.map(y=>y.q[0])):[]}
function showP2(){const q=L2.list[L2.i];L2.ans=null;prefetch(p2Clips(q).concat(p2Clips(L2.list[L2.i+1])));
  $('#game').innerHTML='<div class="gwrap dict">'+lisHead(L2.i,L2.list.length,'Hỏi đáp · '+esc(LVNAMES[L2.lv]))+
  '<div class="prompt"><button class="spk" id="rp" aria-label="Nghe lại">'+SPK+'</button><div class="sub">Nghe câu hỏi, rồi chọn câu trả lời phù hợp</div></div>'+
  '<div class="abc">'+['A','B','C'].map((l,k)=>'<button data-k="'+k+'"><b>'+l+'</b></button>').join('')+'</div><div class="small dkeys">Phím 1, 2, 3 hoặc A, B, C để chọn · Space: nghe lại</div><div id="dres"></div></div>';
  $('#qx').onclick=quitLis;$('#rp').onclick=()=>playP2();
  document.querySelectorAll('.abc button').forEach(b=>b.onclick=()=>answerP2(+b.dataset.k));playP2()}
function answerP2(k){if(!L2||L2.ans!=null)return;const q=L2.list[L2.i];L2.ans=k;L2.tok++;if(SRC)try{SRC.stop()}catch(e){}
  const ok=k===q.a;inc('ans');let got=[];
  if(ok){L2.st=(L2.st||0)+1;cheer(L2.st);L2.ok++;inc('correct');inc('listenOk');addXP(10);L2.xp+=10;fly('+10');sfx('ok')}else{L2.st=0;sfx('bad');got=thirst(pickWords([q.q[0],q.o[q.a][0]],4,q.lv))}const sown=sow([q.q[0],q.o[q.a][0]],q.lv);
  L2.res.push(ok);{const k='q-'+q.id,o=(S.les||(S.les={}))[k]||{};o.s=Math.max(o.s||0,ok?100:0);o.n=(o.n||0)+1;o.d=dayKey();S.les[k]=o;S.les.upd=Date.now()}checkQuests();save();
  document.querySelectorAll('.abc button').forEach((b,j)=>{b.disabled=true;b.classList.add(j===q.a?'right':j===k?'wrong':'dim')});
  const show=()=>{$('#dres').innerHTML='<div class="dfb '+(ok?'good':'bad')+'"><h3>'+(ok?cheerTxt('Chính xác'):'Đáp án đúng là '+'ABC'[q.a])+'</h3>'+lisToggles()+
    lineHTML(q.q[0],q.q[1],q.q[2],null,'Hỏi')+q.o.map((o,j)=>'<div class="'+(j===q.a?'okline':j===k?'badline':'')+'">'+lineHTML(o[0],o[1],o[2],'M|'+o[0],'ABC'[j])+'</div>').join('')+(got.length?'<div class="srs">'+thirstText(got)+'</div>':'')+sowText(sown)+'</div>'+
    '<div class="btnrow"><button class="btn" id="nx">'+(L2.i+1<L2.list.length?'Câu tiếp (Enter)':'Xem kết quả')+'</button></div>';bindSay($('#dres'));bindToggles(show);$('#nx').onclick=nextP2};
  show();const dr=$('#dres');if(dr&&dr.scrollIntoView)dr.scrollIntoView({block:'nearest',behavior:'smooth'})}
function nextP2(){if(!L2)return;L2.i++;if(L2.i>=L2.list.length)return endLis('l2-'+L2.lv,L2,'Hỏi đáp',()=>startP2(L2.lv));showP2()}
/* Part 3 */
function startP3(list){ctx();list=list.filter(Boolean);if(!list.length)return;prefetch(p3Clips(list[0]),true);
  L3={list,i:0,ok:0,n:0,xp:0,tok:(TOKN+=1000)};$('#game').classList.remove('hide');document.body.style.overflow='hidden';showP3()}
async function playP3(){const x=L3.list[L3.i],tok=++L3.tok;const st=$('#pst');
  for(let k=0;k<x.l.length;k++){if(!L3||L3.tok!==tok)return;const s=$('#pst');if(s)s.textContent='Lượt nói '+(k+1)+' / '+x.l.length;const l=x.l[k];await say((l[4]?'M|':'')+l[1]);await sleep(450)}
  if(L3&&L3.tok===tok){const s=$('#pst');if(s)s.textContent='Đã nghe hết. Trả lời 3 câu hỏi bên dưới.'}}
function showP3(){const x=L3.list[L3.i];L3.pick=[null,null,null];L3.done=false;prefetch(p3Clips(x).concat(p3Clips(L3.list[L3.i+1])));
  const draw=()=>{$('#p3q').innerHTML=x.qs.map((y,qi)=>'<div class="p3"><div class="p3q"><button class="spk sm" data-say="'+esc(y.q[0])+'" aria-label="Nghe câu hỏi">'+SPK+'</button><div><div class="zh">'+(qi+1)+'. '+esc(y.q[0])+'</div>'+(S.set.lpy!==false?'<div class="py">'+esc(y.q[1])+'</div>':'')+(S.set.lvi?'<div class="small">'+esc(y.q[2])+'</div>':'')+'</div></div>'+
    '<div class="p3o">'+y.o.map((o,oi)=>'<button data-q="'+qi+'" data-o="'+oi+'" class="'+(L3.pick[qi]===oi?'sel':'')+(L3.done?(oi===y.a?' right':L3.pick[qi]===oi?' wrong':' dim'):'')+'"'+(L3.done?' disabled':'')+'><b>'+'ABCD'[oi]+'</b><span><span class="zh">'+esc(o[0])+'</span>'+(S.set.lpy!==false?'<small>'+esc(o[1])+'</small>':'')+(S.set.lvi?'<small>'+esc(o[2])+'</small>':'')+'</span></button>').join('')+'</div></div>').join('');
    bindSay($('#p3q'));const tg=$('#p3tog');tg.innerHTML=lisToggles();bindToggles(draw);
    document.querySelectorAll('.p3o button').forEach(b=>b.onclick=()=>{if(L3.done)return;L3.pick[+b.dataset.q]=+b.dataset.o;draw();$('#chk').disabled=L3.pick.some(v=>v==null)})};
  $('#game').innerHTML='<div class="gwrap dict">'+lisHead(L3.i,L3.list.length,'Hội thoại · '+esc(LVNAMES[x.lv]))+
  '<div class="prompt"><button class="spk" id="rp" aria-label="Nghe lại">'+SPK+'</button><div class="sub" id="pst">Nghe hội thoại</div><div class="dbtns"><button id="rs">Nghe chậm</button></div></div>'+
  '<div id="p3tog"></div><div id="p3q"></div><div class="btnrow"><button class="btn" id="chk" disabled>Kiểm tra</button></div><div id="dres"></div></div>';
  $('#qx').onclick=quitLis;$('#rp').onclick=()=>playP3();$('#rs').onclick=async()=>{const tok=++L3.tok;for(const l of x.l){if(!L3||L3.tok!==tok)return;await say((l[4]?'M|':'')+l[1],.8);await sleep(450)}};
  $('#chk').onclick=()=>L3.done?nextP3():checkP3();draw();playP3()}
function checkP3(){const x=L3.list[L3.i];L3.done=true;L3.tok++;if(SRC)try{SRC.stop()}catch(e){}let okn=0;const wrongT=[];
  x.qs.forEach((y,qi)=>{inc('ans');if(L3.pick[qi]===y.a){okn++;inc('correct');inc('listenOk')}else wrongT.push(y.q[0],y.o[y.a][0])});
  L3.ok+=okn;L3.n+=3;const gain=okn*10;if(gain){addXP(gain);L3.xp+=gain;fly('+'+gain)}sfx(okn===3?'ok':okn?'seed':'bad');
  const got=wrongT.length?thirst(pickWords(wrongT,5,x.lv)):[];const sown=sow(x.l.map(l=>l[1]),x.lv,4);
  const sc=(S.les||(S.les={}))['d-'+x.id]||{};sc.s=Math.round(okn/3*100);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les['d-'+x.id]=sc;S.les.upd=Date.now();checkQuests();save();
  const sp=l=>x.g==='MF'?(l[0]==='A'?'Nam':'Nữ'):(l[0]==='A'?'Nữ':'Nam');
  const show=()=>{$('#dres').innerHTML='<div class="dfb '+(okn===3?'good':okn?'mid':'bad')+'"><h3>Đúng '+okn+' / 3 câu</h3><div class="small" style="margin-bottom:6px">Lời thoại</div>'+x.l.map(l=>lineHTML(l[1],l[2],l[3],(l[4]?'M|':'')+l[1],sp(l))).join('')+(got.length?'<div class="srs">'+thirstText(got)+'</div>':'')+sowText(sown)+'</div>';bindSay($('#dres'))};
  showP3draw();show();$('#chk').disabled=false;$('#chk').textContent=L3.i+1<L3.list.length?'Hội thoại tiếp':'Xem kết quả';
  const tg=$('#tpy'),tv=$('#tvi');const re=()=>{showP3draw();show()};if(tg)tg.onclick=()=>{S.set.lpy=S.set.lpy===false;save();re()};if(tv)tv.onclick=()=>{S.set.lvi=!S.set.lvi;save();re()};
  const dr=$('#dres');if(dr&&dr.scrollIntoView)dr.scrollIntoView({block:'start',behavior:'smooth'})}
function showP3draw(){const x=L3.list[L3.i];$('#p3q').innerHTML=x.qs.map((y,qi)=>'<div class="p3"><div class="p3q"><button class="spk sm" data-say="'+esc(y.q[0])+'" aria-label="Nghe câu hỏi">'+SPK+'</button><div><div class="zh">'+(qi+1)+'. '+esc(y.q[0])+'</div>'+(S.set.lpy!==false?'<div class="py">'+esc(y.q[1])+'</div>':'')+(S.set.lvi?'<div class="small">'+esc(y.q[2])+'</div>':'')+'</div></div><div class="p3o">'+y.o.map((o,oi)=>'<button disabled class="'+(oi===y.a?'right':L3.pick[qi]===oi?'wrong':'dim')+'"><b>'+'ABCD'[oi]+'</b><span><span class="zh">'+esc(o[0])+'</span>'+(S.set.lpy!==false?'<small>'+esc(o[1])+'</small>':'')+(S.set.lvi?'<small>'+esc(o[2])+'</small>':'')+'</span></button>').join('')+'</div></div>').join('');bindSay($('#p3q'));$('#p3tog').innerHTML=lisToggles()}
function nextP3(){if(!L3)return;L3.i++;if(L3.i>=L3.list.length)return endLis(null,{ok:L3.ok,list:{length:L3.n},xp:L3.xp},'Hội thoại',()=>startP3(L3.list.slice()));showP3()}
function endLis(key,R,name,again){const n=R.list.length,pct=Math.round(R.ok/n*100);inc(name==='Hội thoại'?'pm_p3':'pm_p2');
  if(key){const sc=(S.les||(S.les={}))[key]||{};sc.s=pct;sc.b=Math.max(sc.b||0,pct);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les[key]=sc;S.les.upd=Date.now()}
  inc('rounds');if(pct===100)inc('perfect');const bonus=10+(pct>=90?15:0);addXP(bonus);R.xp+=bonus;bumpStreak();checkQuests();save();sfx('end');
  $('#game').innerHTML='<div class="gwrap"><div class="end"><div class="hv">Luyện nghe · '+esc(name)+'</div><h2>'+(pct>=90?'Tai rất thính':pct>=60?'Nghe khá tốt rồi':'Nghe thêm vài lần nữa')+'</h2>'+
  '<div class="stats"><div class="stat"><b>'+pct+'%</b><span>đúng</span></div><div class="stat"><b>'+R.ok+'/'+n+'</b><span>câu đúng</span></div><div class="stat"><b>+'+R.xp+'</b><span>XP</span></div></div>'+
  '<div class="btnrow"><button class="btn" id="ag">Làm lại</button><button class="btn ghost" id="bk">Về Luyện nghe</button></div></div></div>';
  $('#ag').onclick=again;$('#bk').onclick=()=>{quitLis();setTab('lis')}}
addEventListener('keydown',e=>{if($('#game').classList.contains('hide'))return;if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;
  if(L2){const m={'1':0,'2':1,'3':2,a:0,b:1,c:2}[e.key.toLowerCase()];if(m!=null&&L2.ans==null){answerP2(m);return}
    if(e.key===' '){e.preventDefault();playP2();return}if(e.key==='Enter'&&L2.ans!=null&&!e.repeat){const b=$('#nx')||$('#ag');if(b){e.preventDefault();b.click()}}}
  else if(L3){if(e.key===' '){e.preventDefault();playP3()}}});

/* ---------- phản xạ: đọc câu tiếng Việt, gõ lại bằng tiếng Trung ---------- */
let RF=null,RFP=null,RFBY={},rfLv=0,R=null;
const SYN=[
 [['很','非常','挺','特别','十分','真','蛮','相当','太'],'很 trung tính; 挺…的 và 蛮 là khẩu ngữ, nghe thân mật; 非常, 十分 mạnh và trang trọng hơn; 太…了 dùng khi cảm thán.'],
 [['但是','可是','不过','但'],'但是 trung tính; 可是 hay dùng khi nói; 不过 nhẹ nhàng, chuyển ý mềm hơn.'],
 [['我们','咱们'],'咱们 bao gồm cả người nghe, rất tự nhiên khi rủ rê: 咱们走吧.'],
 [['喜欢','爱'],'爱 + động từ (爱吃, 爱看) là cách nói rất tự nhiên của người bản xứ.'],
 [['觉得','认为'],'觉得 dùng hằng ngày; 认为 trang trọng hơn, dùng khi nêu quan điểm.'],
 [['想','要','打算','准备'],'想 là muốn; 要 chắc chắn hơn; 打算, 准备 dùng khi nói về kế hoạch.'],
 [['可以','能','能够'],'能 nói về khả năng; 可以 về sự cho phép; 能够 trang trọng hơn.'],
 [['一起','一块儿'],'一块儿 là khẩu ngữ miền Bắc, thân mật hơn 一起.'],
 [['怎么样','如何','怎样'],'怎么样 dùng khi nói; 如何 thuộc văn viết.'],
 [['马上','立刻','立即','赶快','赶紧'],'马上 khẩu ngữ; 立刻, 立即 trang trọng; 赶快, 赶紧 mang ý giục.'],
 [['已经','早就','早已'],'早就 nhấn mạnh việc đã xảy ra từ lâu.'],
 [['刚才','刚刚','刚'],'刚才 chỉ lúc nãy; 刚 / 刚刚 nhấn mạnh vừa mới xảy ra.'],
 [['经常','常常','常','时常','往往','总是','老是'],'经常, 常常 tương đương; 往往 chỉ quy luật; 老是 hơi có ý phàn nàn.'],
 [['大概','可能','也许','或许','恐怕'],'恐怕 dùng khi đoán một điều không mong muốn.'],
 [['一定','肯定'],'肯定 nghe chắc chắn và khẩu ngữ hơn.'],
 [['所以','因此','因而'],'因此 thuộc văn viết; khi nói chuyện người ta hay dùng 所以.'],
 [['如果','要是','假如'],'要是 rất hay dùng khi nói chuyện.'],
 [['虽然','尽管'],'尽管 nhấn mạnh hơn, hơi trang trọng.'],
 [['而且','并且'],'并且 trang trọng hơn 而且.'],
 [['或者','还是'],'还是 dùng trong câu hỏi lựa chọn; 或者 dùng trong câu kể.'],
 [['漂亮','好看','美'],'好看 khẩu ngữ; 漂亮 cho người và vật đẹp; 美 văn vẻ hơn.'],
 [['高兴','开心','快乐','愉快'],'开心 rất khẩu ngữ; 快乐 dùng trong lời chúc; 愉快 trang trọng.'],
 [['明白','懂','理解'],'懂 khẩu ngữ; 理解 là hiểu và thông cảm.'],
 [['帮','帮助'],'帮忙 không mang tân ngữ: nói 帮我一个忙, không nói 帮忙我.'],
 [['看见','看到'],''],[['听见','听到'],''],[['时候','时'],''],
 [['现在','目前'],'目前 trang trọng, hay dùng trong báo cáo.'],
 [['以前','过去','从前'],'从前 dùng khi kể chuyện xưa.'],
 [['以后','之后'],'后来 chỉ dùng cho quá khứ; 以后 dùng được cho tương lai.'],
 [['孩子','小孩儿','小孩'],''],[['爸爸','父亲','爸'],'父亲 trang trọng, khi nói chuyện dùng 爸爸.'],[['妈妈','母亲','妈'],'母亲 trang trọng, khi nói chuyện dùng 妈妈.'],
 [['医生','大夫'],'大夫 là cách gọi khẩu ngữ ở miền Bắc.'],
 [['公共汽车','公交车'],'公交车 phổ biến hơn trong khẩu ngữ.'],
 [['和','跟','与','同'],'跟 rất khẩu ngữ; 与 thuộc văn viết.'],
 [['这儿','这里'],'这儿 khẩu ngữ phương Bắc.'],[['那儿','那里'],''],[['哪儿','哪里'],''],
 [['一点儿','一点'],''],[['有点儿','有点'],''],[['一下','一下儿'],''],[['一会儿','一会'],''],
 [['事情','事'],''],[['应该','该','应当'],''],[['所有','全部','一切'],''],
 [['很多','许多','好多','不少'],'不少 nghe nhẹ nhàng; 好多 khẩu ngữ.'],
 [['照片','相片'],''],[['房子','房屋'],''],[['电脑','计算机'],''],[['生病','病'],''],
 [['再见','拜拜'],''],[['谢谢','多谢'],''],[['没有','没'],'Trước động từ, người bản xứ hay nói gọn 没: 我没去.'],
 [['不要','别'],'别 ngắn gọn, rất tự nhiên khi khuyên ngăn: 别担心.'],[['告诉','通知'],''],[['东西','物品'],'']];
const SYNI={},SYNN={};SYN.forEach(([g,n],i)=>g.forEach(w=>{SYNI[w]=i;}));SYN.forEach(([g,n],i)=>SYNN[i]=n);
const OPTW=new Set(['了','的','地','啊','呀','吧','呢','嘛','哦','啦','着','过','儿','个','一','就','都','也','还']);
const DIG={'0':'零','1':'一','2':'二','3':'三','4':'四','5':'五','6':'六','7':'七','8':'八','9':'九'};
function rfTok(s){s=String(s||'').replace(/[0-9]/g,c=>DIG[c]);const t=normHz(s).replace(/[0-9a-zA-Z]/g,'');const out=[];let i=0;
  while(i<t.length){let hit=null;for(let L=Math.min(6,t.length-i);L>=1;L--){const k=t.slice(i,i+L);if(IDX[k]||SYNI[k]!=null){hit=k;break}}if(!hit)hit=t[i];out.push(hit);i+=hit.length}return out}
const rfCanon=w=>SYNI[w]!=null?'#'+SYNI[w]:w;
function rfLcs(a,b,wt){const n=a.length,m=b.length,dp=Array.from({length:n+1},()=>new Float32Array(m+1));
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=a[i-1]===b[j-1]?dp[i-1][j-1]+wt(a[i-1]):Math.max(dp[i-1][j],dp[i][j-1]);
  const ma=new Array(n).fill(false),mb=new Array(m).fill(false);let i=n,j=m;while(i&&j){if(a[i-1]===b[j-1]){ma[i-1]=mb[j-1]=true;i--;j--}else if(dp[i-1][j]>=dp[i][j-1])i--;else j--}
  return {v:dp[n][m],ma,mb}}
function checkReflex(typed,it){const raw=String(typed||'').trim();if(!raw)return {res:'bad',score:0,empty:true};
  if(!CJK.test(raw)){const a=pyKey(it.py).l,b=pyKey(raw).l;if(!b)return {res:'bad',score:0};const r=lcs([...a],[...b]);const sc=2*r.n/(a.length+b.length);return {res:sc>=.6?'near':'bad',score:sc,py:true}}
  const T=rfTok(it.zh),U=rfTok(raw);const ct=T.map(rfCanon),cu=U.map(rfCanon);
  const keep=(arr,c)=>arr.map((w,i)=>({w,c:c[i]})).filter(x=>!OPTW.has(x.w));
  const kt=keep(T,ct),ku=keep(U,cu);const wt=c=>c[0]==='#'?2:c.length;
  const L=rfLcs(kt.map(x=>x.c),ku.map(x=>x.c),wt);const st=kt.reduce((s,x)=>s+wt(x.c),0)||1,su=ku.reduce((s,x)=>s+wt(x.c),0)||1;
  const P=L.v/su,Rr=L.v/st,F=P+Rr?2*P*Rr/(P+Rr):0;
  const bag={};kt.forEach(x=>bag[x.c]=(bag[x.c]||0)+wt(x.c));let inter=0;ku.forEach(x=>{const w=wt(x.c);if(bag[x.c]>=w){bag[x.c]-=w;inter+=w}});
  const Pb=inter/su,Rb=inter/st,Fb=Pb+Rb?2*Pb*Rb/(Pb+Rb):0;let score=Math.max(F,.55*F+.45*Fb);
  let keyMiss=false;if(it.k){const kc=rfCanon(it.k);const has=cu.includes(kc)||normHz(raw).includes(it.k);if(!has){keyMiss=true;score=Math.min(score,.79)}}
  const missing=kt.filter((x,i)=>!L.ma[i]).map(x=>x.w),extra=ku.filter((x,i)=>!L.mb[i]).map(x=>x.w);
  const syn=[];const seenG=new Set();ku.forEach(x=>{if(x.c[0]!=='#')return;const g=+x.c.slice(1);const tw=kt.find(y=>y.c===x.c);if(tw&&tw.w!==x.w&&!seenG.has(g)){seenG.add(g);syn.push([x.w,tw.w,SYNN[g]])}});
  return {res:score>=.85?'ok':score>=.6?'near':'bad',score,missing,extra,syn,keyMiss,U,mbU:U.map(w=>{const c=rfCanon(w);return OPTW.has(w)||!extra.includes(w)})}}
/* cách nói khác, sinh theo quy tắc an toàn */
const ADJ1=new Set('好 大 小 多 少 贵 冷 热 忙 累 快 慢 远 近 高 长 新 旧 难 容易 方便 漂亮 好看 好吃 好听 高兴 舒服 干净 安静 重要 有意思 不错 简单 清楚 认真 聪明 热情 便宜 健康 年轻 甜 辣 香'.split(' '));
function rfAlts(zh){const out=[];const add=s=>{if(s&&s!==zh&&!out.includes(s))out.push(s)};
  let m=zh.match(/^(.*?)很([\u4e00-\u9fff]{1,3})([。！，？])(.*)$/);if(m&&ADJ1.has(m[2]))add(m[1]+'挺'+m[2]+'的'+m[3]+m[4]);
  m=zh.match(/^(.*?)非常([\u4e00-\u9fff]{1,3})([。！，])(.*)$/);if(m&&ADJ1.has(m[2]))add(m[1]+m[2]+'极了'+m[3]+m[4]);
  if(/我们一起/.test(zh))add(zh.replace('我们一起','咱们一起'));
  if(/，但是/.test(zh))add(zh.replace('，但是','，不过'));
  if(/可以吗？$/.test(zh))add(zh.replace(/可以吗？$/,'行吗？'));
  m=zh.match(/^因为(.+?)，所以(.+)$/);if(m)add(m[1]+'，所以'+m[2]);
  if(/没有(去|来|看|吃|说|做|买|想|到|见|找|听|喝|写|回)/.test(zh))add(zh.replace(/没有(去|来|看|吃|说|做|买|想|到|见|找|听|喝|写|回)/,'没$1'));
  m=zh.match(/^你(去|来|吃|喝|买|要|想|看|喜欢|知道|认识|会)(.*)吗？$/);if(m&&m[1].length===1)add('你'+m[1]+'不'+m[1]+m[2]+'？');else if(m&&m[1].length===2)add('你'+m[1][0]+'不'+m[1]+m[2]+'？');
  if(/^不要/.test(zh))add(zh.replace(/^不要/,'别'));
  if(/很喜欢/.test(zh))add(zh.replace('很喜欢','特别喜欢'));
  return out.slice(0,2)}
function loadReflex(){if(RF)return Promise.resolve(RF);if(!RFP)RFP=dataFetch('data/reflex.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{RF=j.r.map(r=>{const o={};j.cols.forEach((k,i)=>o[k]=r[i]);return o});RFBY={};RF.forEach(x=>{RFBY[x.id]=x;if(x.au!=null&&!IDX[x.zh]&&EXI[x.zh]==null)EXI[x.zh]=x.au});return RF}).catch(e=>{RFP=null;throw e});return RFP}
const rfSt=()=>S.rf||(S.rf={});
function rfPool(lv){const items=RF.filter(x=>x.lv===lv);const now=Date.now();const st=rfSt();
  const idxOf=k=>LESSONS.findIndex(L=>L.key===k);let maxI=-1;LESSONS.forEach((L,i)=>{if(L.lv===lv&&L.ws.some(w=>card(w.hz)))maxI=Math.max(maxI,i)});
  if(maxI<0){const f=LESSONS.findIndex(L=>L.lv===lv);maxI=f}
  const due=items.filter(x=>st[x.id]&&st[x.id][0]<=now).sort((a,b)=>st[a.id][0]-st[b.id][0]);
  const fresh=items.filter(x=>!st[x.id]&&idxOf(x.at)<=maxI);
  return {due,fresh,all:items,done:items.filter(x=>st[x.id]).length,maxI}}
function renderRf(){if(!rfLv)rfLv=pickLv(RFLVS);
  if(!RF){$('#app').innerHTML=topBar()+'<div class="box"><p class="small">Đang tải câu luyện phản xạ…</p></div>';loadReflex().then(()=>{if(tab==='rf')renderRf()}).catch(()=>{$('#app').innerHTML=topBar()+'<div class="box"><p>Chưa tải được câu luyện. Kiểm tra mạng rồi mở lại tab này.</p></div>'});return}
  const pl=rfPool(rfLv);const st=rfSt();const ok=pl.all.filter(x=>st[x.id]&&st[x.id][1]>=7).length;
  $('#app').innerHTML=topBar()+'<section class="hero"><h1>Phản xạ</h1><p>Đọc câu tiếng Việt rồi gõ lại bằng tiếng Trung thật nhanh. Dùng từ đồng nghĩa hay đổi trật tự hợp lý vẫn được tính đúng, kèm gợi ý cách nói tự nhiên như người bản xứ. Câu sai sẽ quay lại ôn.</p></section>'+
  '<div class="chips">'+RFLVS.map(l=>'<button data-rl="'+l+'" class="'+(l===rfLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="box"><div class="stats"><div class="stat"><b>'+pl.all.length+'</b><span>câu ở cấp này</span></div><div class="stat"><b>'+pl.done+'</b><span>câu đã luyện</span></div><div class="stat"><b>'+ok+'</b><span>câu đã vững</span></div></div>'+
  '<div class="lisrow" style="margin-top:12px"><span>'+(pl.due.length?'<b>'+pl.due.length+'</b> câu đến hạn ôn · ':'')+pl.fresh.length+' câu mới mở theo bài đã học</span><button class="btn" id="rgo"'+(pl.due.length+pl.fresh.length?'':' disabled')+'>Luyện '+Math.max(1,Math.min(10,pl.due.length+pl.fresh.length))+' câu</button></div>'+
  '<p class="small" style="margin:10px 0 0">Câu mới chỉ mở khi bạn đã gieo từ của bài đó trong vườn. Gõ bằng bộ gõ tiếng Trung; gõ pinyin cũng được nhưng chỉ tính gần đúng.</p></div>';
  document.querySelectorAll('[data-rl]').forEach(b=>b.onclick=()=>{rfLv=+b.dataset.rl;renderRf()});$('#rgo').onclick=()=>startRf(rfLv)}
function startRf(lv){ctx();const pl=rfPool(lv);let list=pl.due.slice(0,6);list=list.concat(pl.fresh.slice(0,10-list.length));if(list.length<10)list=list.concat(pl.due.slice(6,6+10-list.length));
  if(!list.length){toast('Chưa có câu nào mở. Gieo thêm hạt trong vườn nhé.');return}
  R={lv,list:list.map(it=>({it})),i:0,ok:0,xp:0};$('#game').classList.remove('hide');document.body.style.overflow='hidden';showRf()}
function showRf(){const x=R.list[R.i],it=x.it;x.hint=0;R.answered=false;
  $('#game').innerHTML='<div class="gwrap dict">'+lisHead(R.i,R.list.length,'Phản xạ · '+esc(LVNAMES[R.lv]))+
  '<div class="prompt rfq"><div class="rfvi">'+esc(it.vi)+'</div><div class="dbtns"><button id="hn">Gợi ý</button></div><div id="hint" class="dhint"></div></div>'+
  '<div class="dinwrap"><input id="din" class="din" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" lang="zh-CN" placeholder="Gõ câu tiếng Trung"><button class="btn" id="dok">Kiểm tra</button></div>'+
  '<div class="small dkeys">Enter: kiểm tra · không cần gõ dấu câu</div><div id="dres"></div></div>';
  $('#qx').onclick=quitRf;const inp=$('#din');
  $('#hn').onclick=()=>{x.hint=Math.min(2,x.hint+1);$('#hint').innerHTML=(it.k?'Từ cần dùng: <b>'+esc(it.k)+'</b> '+esc((IDX[it.k]||{}).py||'')+' · ':'')+'Câu có khoảng '+normHz(it.zh).length+' chữ'+(x.hint>=2?'<br><span class="py">'+esc(it.py)+'</span>':'');$('#hn').textContent=x.hint>=2?'Đã hiện hết':'Hiện pinyin';if(x.hint>=2)$('#hn').disabled=true;inp.focus()};
  $('#dok').onclick=()=>R.answered?nextRf():submitRf();
  inp.onkeydown=e=>{if(e.isComposing||e.keyCode===229)return;if(e.key==='Enter'){e.preventDefault();R.answered?nextRf():submitRf()}};
  setTimeout(()=>inp.focus(),50)}
function rfGrade(id,res){const st=rfSt(),now=Date.now(),D1=864e5;const c=st[id]||[0,0,0];let ivl=c[1];
  if(res==='ok')ivl=ivl?Math.min(90,Math.round(ivl*2.5)):1;else if(res==='near')ivl=ivl?Math.max(1,Math.round(ivl/2)):1;else ivl=0;
  st[id]=[res==='bad'?now+10*MIN:now+ivl*D1,ivl,c[2]+1];S.rfu=Date.now()}
function submitRf(){if(!R||R.answered)return;const x=R.list[R.i],it=x.it;const typed=$('#din').value;if(/[a-zA-Z]/.test(typed)&&!/[\u3400-\u9fff]/.test(typed)){toast('Phản xạ chấm theo chữ Hán. Bật bộ gõ tiếng Trung (pinyin) rồi gõ lại nhé');return}let r=checkReflex(typed,it);
  if(x.hint&&r.res==='ok')r.res='near';R.answered=true;x.r=r;x.typed=typed;inc('ans');rfGrade(it.id,r.res);
  let gain=0;R.st=r.res==='ok'?(R.st||0)+1:0;if(R.st)cheer(R.st);if(r.res==='ok'){R.ok++;inc('correct');gain=x.hint?8:15;sfx('ok')}else if(r.res==='near'){gain=6;sfx('seed')}else sfx('bad');if(gain){addXP(gain);R.xp+=gain;fly('+'+gain)}
  let srs='';if(r.res!=='ok'){const got=thirst((r.missing||[]).filter(h=>IDX[h]&&card(h)));if(got.length)srs=thirstText(got)}const sown=sow([it.zh],it.lv);
  checkQuests();save();
  const you=r.U&&!r.py?'<div class="diff you">Bạn gõ: '+r.U.map((w,i)=>'<span class="'+(r.mbU[i]?'':'x')+'">'+esc(w)+'</span>').join('')+'</div>':(typed.trim()?'<div class="diff you">Bạn gõ: '+esc(typed)+'</div>':'');
  const head=r.res==='ok'?cheerTxt(r.score>=.99?'Chính xác':'Đúng, diễn đạt hợp lý'):r.res==='near'?(r.py?'Bạn gõ pinyin, hãy thử gõ chữ Hán':'Gần đúng'):typed.trim()?'Chưa đúng':'Đáp án';
  const alts=rfAlts(it.zh);
  const tips=[];if(r.keyMiss)tips.push('Câu này luyện từ <b>'+esc(it.k)+'</b>, hãy thử dùng từ này.');
  (r.syn||[]).forEach(([a,b,n])=>tips.push('Bạn dùng <b>'+esc(a)+'</b>, câu mẫu dùng <b>'+esc(b)+'</b>. '+esc(n)));
  if(r.missing&&r.missing.length&&r.res!=='ok')tips.push('Còn thiếu: '+r.missing.map(w=>'<b>'+esc(w)+'</b>'+(IDX[w]?' ('+esc(IDX[w].vi)+')':'')).join(', '));
  $('#dres').innerHTML='<div class="dfb '+(r.res==='ok'?'good':r.res==='near'?'mid':'bad')+'"><h3>'+head+'</h3>'+you+
  '<div class="lline"><button class="spk sm" data-say="'+esc(it.zh)+'" aria-label="Nghe">'+SPK+'</button><div><div class="zh">'+esc(it.zh)+'</div><div class="py">'+esc(it.py)+'</div></div></div>'+
  (alts.length?'<div class="rfalt"><div class="small"><b>Cách nói tự nhiên khác</b></div>'+alts.map(a=>'<div class="zh">'+esc(a)+'</div>').join('')+'</div>':'')+
  (tips.length?'<div class="rftip">'+tips.map(t=>'<div>'+t+'</div>').join('')+'</div>':'')+(srs?'<div class="srs">'+srs+'</div>':'')+sowText(sown)+'</div>';
  bindSay($('#dres'));$('#din').readOnly=true;$('#dok').textContent='Tiếp (Enter)';$('#dok').focus();const dr=$('#dres');if(dr&&dr.scrollIntoView)dr.scrollIntoView({block:'nearest',behavior:'smooth'});say(it.zh)}
function nextRf(){if(!R)return;R.i++;if(R.i>=R.list.length)return endRf();showRf()}
function endRf(){const n=R.list.length,pct=Math.round(R.ok/n*100);inc('pm_rf');inc('rounds');if(pct===100)inc('perfect');const bonus=10+(pct>=80?15:0);addXP(bonus);R.xp+=bonus;bumpStreak();checkQuests();save();sfx('end');
  const bad=R.list.filter(x=>x.r&&x.r.res!=='ok');
  $('#game').innerHTML='<div class="gwrap"><div class="end"><div class="hv">Phản xạ · '+esc(LVNAMES[R.lv])+'</div><h2>'+(pct>=80?'Phản xạ rất nhanh':pct>=50?'Đang tiến bộ':'Luyện thêm vài vòng nữa')+'</h2>'+
  '<div class="stats"><div class="stat"><b>'+R.ok+'/'+n+'</b><span>câu đúng</span></div><div class="stat"><b>'+bad.length+'</b><span>câu sẽ ôn lại</span></div><div class="stat"><b>+'+R.xp+'</b><span>XP</span></div></div>'+
  (bad.length?'<div class="box" style="text-align:left;margin-top:12px"><h2>Câu cần ôn</h2>'+bad.map(x=>'<div class="dmiss"><button class="spk sm" data-say="'+esc(x.it.zh)+'" aria-label="Nghe">'+SPK+'</button><div><div class="small">'+esc(x.it.vi)+'</div><div class="zh">'+esc(x.it.zh)+'</div><div class="small">'+esc(x.it.py)+'</div></div></div>').join('')+'</div>':'')+
  '<div class="btnrow"><button class="btn" id="ag">Luyện tiếp 10 câu</button><button class="btn ghost" id="bk">Về Phản xạ</button></div></div></div>';
  bindSay($('#game'));const lv=R.lv;$('#ag').onclick=()=>startRf(lv);$('#bk').onclick=()=>{quitRf();setTab('rf')}}
function quitRf(){R=null;$('#game').classList.add('hide');document.body.style.overflow='';save();render()}
addEventListener('keydown',e=>{if(!R||$('#game').classList.contains('hide'))return;if(e.target.tagName==='INPUT')return;if(e.key==='Enter'&&!e.repeat){const b=$('#ag')||$('#dok');if(b){e.preventDefault();b.click()}}});

/* ---------- viết tay (dữ liệu nét: Make Me a Hanzi / hanzi-writer-data, Arphic Public License) ---------- */
let HW=null,HWP=null;
const HWA='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_',HWI={};[...HWA].forEach((c,i)=>HWI[c]=i);
function loadHW(){if(HW)return Promise.resolve(HW);if(!HWP)HWP=bigFetch('data/hw.txt').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{HW=t.split('\n').map(l=>{const ch=[...l][0],body=l.slice(ch.length),st=[];for(let i=0;i+10<=body.length;i+=10){const p=[];for(let k=0;k<5;k++)p.push([HWI[body[i+2*k]],HWI[body[i+2*k+1]]]);st.push(p)}return {ch,st}});return HW}).catch(e=>{HWP=null;throw e});return HWP}
function hwResample(pts,n){if(pts.length<2)return Array(n).fill(pts[0]);const d=[0];for(let i=1;i<pts.length;i++)d.push(d[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));const L=d[d.length-1]||1,out=[];let j=1;
  for(let k=0;k<n;k++){const t=L*k/(n-1);while(j<d.length-1&&d[j]<t)j++;const a=pts[j-1],b=pts[j],sg=(d[j]-d[j-1])||1,u=Math.min(1,Math.max(0,(t-d[j-1])/sg));out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}return out}
function hwNorm(strokes){const all=strokes.flat();const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);const w=Math.max(x1-x0,y1-y0,1),cx=(x0+x1)/2,cy=(y0+y1)/2;
  return strokes.map(s=>hwResample(s,5).map(([x,y])=>[((x-cx)/w+.5)*63,((y-cy)/w+.5)*63]))}
function hwSD(a,b){let f=0,r=0;for(let k=0;k<5;k++){f+=Math.hypot(a[k][0]-b[k][0],a[k][1]-b[k][1]);r+=Math.hypot(a[k][0]-b[4-k][0],a[k][1]-b[4-k][1])}return Math.min(f,r+15)/5}
function hwRecognize(strokes,top){if(!HW||!strokes.length)return [];const U=hwNorm(strokes),n=U.length,P=22,res=[];
  for(const t of HW){const m=t.st.length;if(Math.abs(m-n)>Math.max(2,Math.round(n*.25)))continue;
    const C=U.map(u=>t.st.map(v=>hwSD(u,v)));
    const dp=Array.from({length:n+1},()=>new Float32Array(m+1));for(let i=1;i<=n;i++)dp[i][0]=i*P;for(let j=1;j<=m;j++)dp[0][j]=j*P;
    for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=Math.min(dp[i-1][j-1]+C[i-1][j-1],dp[i-1][j]+P,dp[i][j-1]+P);
    let g=0;const used=new Set();for(let i=0;i<n;i++){let b=1e9,bj=-1;for(let j=0;j<m;j++)if(!used.has(j)&&C[i][j]<b){b=C[i][j];bj=j}if(bj<0)g+=P;else{used.add(bj);g+=b}}g+=(m-used.size)*P;
    res.push([t.ch,Math.min(dp[n][m],g*1.15+4)/Math.max(n,m)])}
  res.sort((a,b)=>a[1]-b[1]);
  const boost=res.slice(0,60).map(([c,s])=>[c,s-(IDX[c]?1.2:0)-(DIC&&DIC.length&&HZ[c]?0.5:0)]).sort((a,b)=>a[1]-b[1]);
  return boost.slice(0,top||12).map(x=>x[0])}
function hwPad(onPick){const wrap=document.createElement('div');wrap.className='hwpad';
  wrap.innerHTML='<canvas width="600" height="600"></canvas><div class="hwbtn"><button class="btn ghost sm" data-h="undo">Lùi 1 nét</button><button class="btn ghost sm" data-h="clr">Xóa</button></div><div class="hwc small">Viết một chữ vào ô, càng đúng thứ tự nét càng dễ nhận ra.</div>';
  const cv=wrap.querySelector('canvas'),g=cv.getContext('2d'),strokes=[];let cur=null;
  const grid=()=>{g.clearRect(0,0,600,600);g.strokeStyle='rgba(120,120,120,.25)';g.lineWidth=2;g.setLineDash([10,10]);g.beginPath();g.moveTo(300,0);g.lineTo(300,600);g.moveTo(0,300);g.lineTo(600,300);g.moveTo(0,0);g.lineTo(600,600);g.moveTo(600,0);g.lineTo(0,600);g.stroke();g.setLineDash([]);
    g.strokeStyle=getComputedStyle(document.body).color||'#222';g.lineWidth=16;g.lineCap='round';g.lineJoin='round';strokes.concat(cur?[cur]:[]).forEach(s=>{g.beginPath();s.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(s.length===1)g.lineTo(s[0][0]+.1,s[0][1]);g.stroke()})};
  const pos=e=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*600/r.height]};
  const show=()=>{const c=wrap.querySelector('.hwc');if(!strokes.length){c.innerHTML='Viết một chữ vào ô, càng đúng thứ tự nét càng dễ nhận ra.';return}
    if(!HW){c.textContent='Đang tải dữ liệu nét chữ…';loadHW().then(show).catch(()=>{c.textContent='Chưa tải được dữ liệu viết tay.'});return}
    const r=hwRecognize(strokes,12);c.innerHTML=r.length?r.map(ch=>'<button class="hwch" data-c="'+esc(ch)+'">'+esc(ch)+'</button>').join(''):'Chưa nhận ra, viết tiếp nét sau nhé.';
    c.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{strokes.length=0;grid();show();onPick(b.dataset.c)})};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture(e.pointerId);cur=[pos(e)];grid()});
  cv.addEventListener('pointermove',e=>{if(!cur)return;e.preventDefault();const p=pos(e),l=cur[cur.length-1];if(Math.hypot(p[0]-l[0],p[1]-l[1])>4){cur.push(p);grid()}});
  const end=e=>{if(!cur)return;strokes.push(cur);cur=null;grid();show()};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
  cv.style.touchAction='none';
  wrap.querySelector('[data-h="undo"]').onclick=()=>{strokes.pop();grid();show()};wrap.querySelector('[data-h="clr"]').onclick=()=>{strokes.length=0;grid();show()};
  grid();loadHW().catch(()=>{});return wrap}

/* ---------- đọc hiểu (kiểu TOEIC Part 4: đọc đoạn, trả lời 5 câu) ---------- */
let RD=null,RDP=null,docLv=0,RX=null;
const RDK={so:'Số liệu, thời gian',tg:'Số liệu, thời gian',ct:'Chi tiết',y:'Ý chính, nguyên nhân',sl:'Suy luận, đúng sai',tu:'Nghĩa của từ'};
const RDTIP={so:'Gạch chân mọi con số và mốc giờ trong đoạn, ghi chú mỗi số đi với việc gì. Đề hay đặt bẫy bằng một con số khác cũng có trong đoạn.',
 ct:'Tìm từ khóa của câu hỏi (ai, ở đâu, làm gì) rồi dò đúng câu chứa từ đó và đọc hết cả câu, đừng chỉ nhìn vài chữ.',
 y:'Chú ý câu đầu, câu cuối và các từ nối như 因为, 所以, 但是, 可是, 其实. Ý chính và lý do thường nằm ngay sau chúng.',
 sl:'So từng đáp án với đoạn văn và loại đáp án trái với đoạn. Câu hỏi có 不, 没 thì chọn điều KHÔNG được nói tới.',
 tu:'Đoán nghĩa từ ngữ cảnh: đọc câu trước và câu sau, xem từ đó đứng ở vị trí nào và nói về cái gì.'};RDTIP.tg=RDTIP.so;
function loadRead(){if(RD)return Promise.resolve(RD);if(!RDP)RDP=dataFetch('data/reading.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>(RD=j.r)).catch(e=>{RDP=null;throw e});return RDP}
function segBar(on){return '<div class="seg"><button data-seg="lis" class="'+(on==='lis'?'on':'')+'">Nghe</button><button data-seg="doc" class="'+(on==='doc'?'on':'')+'">Đọc hiểu</button><button data-seg="gram" class="'+(on==='gram'?'on':'')+'">Ngữ pháp</button><button data-seg="exam" class="'+(on==='exam'?'on':'')+'">Luyện đề</button><button data-seg="rad" class="'+(on==='rad'?'on':'')+'">Bộ thủ</button><button data-seg="wr" class="'+(on==='wr'?'on':'')+'">Luyện viết</button></div>'}
function bindSeg(){document.querySelectorAll('[data-seg]').forEach(b=>b.onclick=()=>setTab(b.dataset.seg))}
function renderDoc(){if(!docLv)docLv=pickLv(DOCLVS);
  if(!RD){$('#app').innerHTML=topBar()+segBar('doc')+'<div class="box"><p class="small">Đang tải bài đọc…</p></div>';bindSeg();loadRead().then(()=>{if(tab==='doc')renderDoc()}).catch(()=>{$('#app').innerHTML=topBar()+segBar('doc')+'<div class="box"><p>Chưa tải được bài đọc. Kiểm tra mạng rồi mở lại.</p></div>';bindSeg()});return}
  const list=prio(RD.filter(x=>x.lv===docLv),x=>'r-'+x.id);const done=list.filter(x=>(S.les||{})['r-'+x.id]).length;
  $('#app').innerHTML=topBar()+segBar('doc')+'<section class="hero"><h1>Đọc hiểu</h1><p>Đọc một đoạn chữ Hán rồi trả lời 5 câu hỏi như phần đọc của đề thi. Nộp bài xong, mỗi câu sai được chỉ rõ đáp án nằm ở câu nào trong đoạn, vì sao sai và cách làm tốt hơn lần sau.</p></section>'+
  '<div class="chips">'+DOCLVS.map(l=>'<button data-dl="'+l+'" class="'+(l===docLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="box"><div class="lisrow"><span>'+list.length+' bài · đã làm '+done+'</span>'+(list.length?'<button class="btn" id="dgo">Làm bài tiếp</button>':'')+'</div>'+
  list.map(x=>{const sc=(S.les||{})['r-'+x.id];return '<button class="lrow" data-rd="'+x.id+'"><span>'+esc(x.t)+'<small>'+x.s.length+' câu · 5 câu hỏi</small></span><b>'+(sc?(sc.b||sc.s)+'%':'Mới')+'</b></button>'}).join('')+'</div>';
  bindSeg();document.querySelectorAll('[data-dl]').forEach(b=>b.onclick=()=>{docLv=+b.dataset.dl;renderDoc()});
  const g=$('#dgo');if(g)g.onclick=()=>startRead(list[0]);document.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>startRead(RD.find(x=>x.id===b.dataset.rd)))}
function startRead(r){if(!r)return;ctx();RX={r,pick:[],done:false,py:false,vi:false};$('#game').classList.remove('hide');document.body.style.overflow='hidden';showRead()}
function showRead(){const {r,pick,done}=RX;const evs=new Set();if(done)r.qs.forEach((q,i)=>{if(pick[i]!==q.a)evs.add(q.ev)});
  const ok=done?r.qs.filter((q,i)=>pick[i]===q.a).length:0;
  const passage='<div class="rpass">'+r.s.map(([zh,p],i)=>'<span class="rs'+(evs.has(i+1)?' ev':'')+'">'+(done?'<sup>'+(i+1)+'</sup>':'')+esc(zh)+(RX.py?'<small class="py">'+esc(p)+'</small>':'')+'</span>').join('')+'</div>'+(RX.vi?'<div class="rvi small">'+esc(r.vi)+'</div>':'');
  const qs=r.qs.map((q,i)=>{const right=done&&pick[i]===q.a;return '<div class="rq'+(done?(right?' good':' bad'):'')+'"><div class="rqh"><b>'+(i+1)+'.</b> '+esc(q.q[0])+(RX.py?' <small class="py">'+esc(q.q[1])+'</small>':'')+(RX.vi||done?'<div class="small">'+esc(q.q[2])+'</div>':'')+'</div>'+
    '<div class="p3o">'+q.o.map((o,j)=>'<button data-q="'+i+'" data-o="'+j+'" class="'+(pick[i]===j?'sel ':'')+(done?(j===q.a?'right':pick[i]===j?'wrong':'dim'):'')+'"'+(done?' disabled':'')+'><span class="k">'+'ABCD'[j]+'</span><span><span class="zh">'+esc(o[0])+'</span>'+(RX.py?'<small class="py">'+esc(o[1])+'</small>':'')+(done||RX.vi?'<small>'+esc(o[2])+'</small>':'')+'</span></button>').join('')+'</div>'+
    (done?'<div class="rexp">'+(right?'Đúng. ':'Đáp án đúng là <b>'+'ABCD'[q.a]+'</b>. ')+'<span class="small">Dạng câu: '+esc(RDK[q.k]||'')+' · dẫn chứng ở câu '+q.ev+' của đoạn</span><div>'+esc(q.x)+'</div></div>':'')+'</div>'}).join('');
  let tips='';if(done){const wk={};r.qs.forEach((q,i)=>{if(pick[i]!==q.a){const k=q.k==='tg'?'so':q.k;wk[k]=(wk[k]||0)+1}});
    tips=Object.keys(wk).length?'<div class="box rtips"><h2>Gợi ý cho lần sau</h2>'+Object.keys(wk).map(k=>'<div><b>'+esc(RDK[k])+' (sai '+wk[k]+')</b>: '+esc(RDTIP[k])+'</div>').join('')+(RX.srs?'<div class="srs">'+RX.srs+'</div>':'')+'</div>':'<div class="box rtips"><h2>Làm rất tốt</h2><div>Đúng cả 5 câu. Thử đọc lại một lượt không bật pinyin để luyện đọc nhanh hơn.</div>'+(RX.srs?'<div class="srs">'+RX.srs+'</div>':'')+'</div>'}
  $('#game').innerHTML='<div class="gwrap">'+'<div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(done?100:pick.filter(x=>x!=null).length/5*100)+'%"></i></div><div class="combo">'+(done?ok+'/5':'')+'</div></div>'+
  '<div class="qlabel"><b>Đọc hiểu · '+esc(LVNAMES[r.lv])+'</b> · '+esc(r.t)+'</div><div class="ltog"><button id="tpy" class="'+(RX.py?'on':'')+'">Pinyin</button><button id="tvi2" class="'+(RX.vi?'on':'')+'">Tiếng Việt</button></div>'+passage+
  (done?'<div class="dfb '+(ok===5?'good':ok>=3?'mid':'bad')+'"><h3>Đúng '+ok+' / 5 câu</h3><div class="small">Câu có nền vàng trong đoạn là nơi chứa đáp án của các câu bạn làm sai.</div></div>':'')+qs+tips+
  '<div class="btnrow">'+(done?'<button class="btn" id="rnext">Bài tiếp</button><button class="btn ghost" id="rback">Về danh sách</button>':'<button class="btn" id="rsub"'+(pick.filter(x=>x!=null).length<5?' disabled':'')+'>Nộp bài</button>')+'</div></div>';
  $('#qx').onclick=quitRead;$('#tpy').onclick=()=>{RX.py=!RX.py;showRead()};$('#tvi2').onclick=()=>{RX.vi=!RX.vi;showRead()};
  if(!done){document.querySelectorAll('.rq [data-q]').forEach(b=>b.onclick=()=>{RX.pick[+b.dataset.q]=+b.dataset.o;const y=$('#game').scrollTop;showRead();$('#game').scrollTop=y});const sb=$('#rsub');if(sb)sb.onclick=submitRead}
  else{$('#rnext').onclick=()=>{const L=prio(RD.filter(x=>x.lv===r.lv&&x.id!==r.id),x=>'r-'+x.id);if(L.length)startRead(L[0]);else quitRead()};$('#rback').onclick=quitRead}}
function submitRead(){const {r,pick}=RX;if(RX.done)return;RX.done=true;let ok=0,wrongT=[];
  inc('pm_rd');r.qs.forEach((q,i)=>{inc('ans');if(pick[i]===q.a){ok++;inc('correct')}else wrongT.push(r.s[q.ev-1][0])});
  const gain=ok*10+(ok===5?15:0);addXP(gain);fly('+'+gain);sfx(ok===5?'end':ok>=3?'ok':'bad');
  const got=wrongT.length?thirst(pickWords(wrongT,5,r.lv)):[];const sown=sow(r.s.map(x=>x[0]),r.lv,4);
  RX.srs=(got.length?thirstText(got):'')+(sown.length?(got.length?'<br>':'')+plant(1)+'Gieo vào vườn: '+sown.map(h=>'<b>'+esc(h)+'</b> '+esc(IDX[h].vi)).join(', '):'');
  const pct=ok*20,k='r-'+r.id,sc=(S.les||(S.les={}))[k]||{};sc.s=pct;sc.b=Math.max(sc.b||0,pct);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les[k]=sc;S.les.upd=Date.now();
  inc('rounds');if(ok===5)inc('perfect');bumpStreak();checkQuests();save();showRead();$('#game').scrollTop=0}
function quitRead(){RX=null;$('#game').classList.add('hide');document.body.style.overflow='';save();if(tab==='doc')renderDoc();else render()}

/* ---------- bộ thủ (214 bộ, dữ liệu từ web Luyện Nói HSK, chữ ví dụ lấy từ từ vựng của vườn) ---------- */
let RA=null,RAP=null,RAC=null,radQ='',radF='common',radSel=-1,radCh='',RQ=null;
function loadRad(){if(RA)return Promise.resolve(RA);if(!RAP)RAP=dataFetch('data/radicals.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{RA=j.r;RAC=j.c;return RA}).catch(e=>{RAP=null;throw e});return RAP}
const radSt=()=>S.rad||(S.rad={k:{},n:0,best:0});
const radKnown=()=>{const k=radSt().k||{};return Object.keys(k).filter(n=>(k[n][0]||0)>=2).length};
const radOth=r=>[r.r,...r.v].filter((v,i,a)=>v!==r.p&&a.indexOf(v)===i);
const capV=s=>String(s||'').replace(/(^|\s)(\S)/g,(m,a,b)=>a+b.toUpperCase());
const unmk=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'d').toLowerCase();
function radOfC(c){if(!RA)return -1;for(let i=0;i<RA.length;i++)if(RA[i].ex.includes(c))return i;return -1}
function wordsWith(c,max){return W.filter(w=>w.hz.includes(c)).sort((a,b)=>a.hz.length-b.hz.length||a.lv-b.lv).slice(0,max||6)}
function renderRad(){
  if(!RA){$('#app').innerHTML=topBar()+segBar('rad')+'<div class="box"><p class="small">Đang tải bộ thủ…</p></div>';bindSeg();loadRad().then(()=>{if(tab==='rad')renderRad()}).catch(()=>{$('#app').innerHTML=topBar()+segBar('rad')+'<div class="box"><p>Chưa tải được bộ thủ. Kiểm tra mạng rồi mở lại.</p></div>';bindSeg()});return}
  if(radSel>=0)return renderRadOne();
  const st=radSt(),q=unmk(radQ.trim());let L=RA.map((r,i)=>[r,i]);
  if(q)L=L.filter(([r])=>unmk(r.hv).includes(q)||unmk(r.vi).includes(q)||r.p===radQ.trim()||r.r===radQ.trim()||r.v.includes(radQ.trim())||r.ex.includes(radQ.trim())||String(r.n)===q);
  else if(radF==='common')L=L.filter(([r])=>r.cnt>=3).sort((a,b)=>b[0].cnt-a[0].cnt);
  const kk=st.k||{};
  const tile=([r,i])=>{const c=(kk[r.n]||[0])[0];return '<button class="rtile'+(c>=2?' known':'')+'" data-ri="'+i+'"><span class="zh">'+esc(r.p)+(radOth(r).length?'<i>'+esc(radOth(r).join(' '))+'</i>':'')+'</span><b>'+esc(capV(r.hv))+'</b><small>'+esc(r.vi.replace(/\s*\(.*\)/,''))+'</small></button>'};
  const grid=a=>'<div class="rgrid">'+a.map(tile).join('')+'</div>';
  let body;if(!q&&radF==='stroke'){const ss=[...new Set(RA.map(r=>r.s))];body=ss.map(s=>'<div class="rsub">'+s+' nét</div>'+grid(L.filter(([r])=>r.s===s))).join('')}else body=L.length?grid(L):'<p class="small">Không thấy bộ nào khớp.</p>';
  $('#app').innerHTML=topBar()+segBar('rad')+'<section class="hero"><h1>Bộ thủ</h1><p>214 bộ thủ với tên Hán Việt và nghĩa. Mỗi bộ kèm các chữ trong vườn có bộ đó. Chơi 10 câu để nhớ bộ; chữ nào làm sai sẽ đưa từ đó về vườn để tưới lại.</p></section>'+
   '<div class="box"><h2>Luyện 10 câu</h2><div class="rmodes"><button class="btn" data-rq="r2m">Nhìn bộ, chọn tên và nghĩa</button><button class="btn" data-rq="c2r">Nhìn chữ, tìm bộ của chữ</button><button class="btn" data-rq="r2c">Nhìn bộ, chọn chữ có bộ đó</button></div>'+
   '<p class="small" style="margin:8px 0 0">Đã thuộc '+radKnown()+'/214 bộ (đúng từ 2 lần trở lên)'+(st.n?' · đã chơi '+st.n+' lượt, tốt nhất '+Math.round((st.best||0)*100)+'%':'')+'.</p></div>'+
   '<div class="box" style="margin-top:12px"><input class="search" id="rq" type="search" placeholder="Tìm theo tên Hán Việt, nghĩa, chữ hoặc số thứ tự" value="'+esc(radQ)+'">'+
   '<div class="chips"><button data-rf="common" class="'+(radF==='common'?'on':'')+'">Hay gặp ('+RA.filter(r=>r.cnt>=3).length+')</button><button data-rf="stroke" class="'+(radF==='stroke'?'on':'')+'">Đủ 214 bộ theo số nét</button></div>'+
   '<p class="small" style="margin:0 0 8px">Chữ to là dạng hay gặp trong chữ giản thể, chữ nhỏ là dạng gốc hoặc biến thể. Ô viền xanh là bộ đã thuộc.</p><div id="rbody">'+body+'</div></div>';
  bindSeg();document.querySelectorAll('[data-rf]').forEach(b=>b.onclick=()=>{radF=b.dataset.rf;radQ='';renderRad()});
  document.querySelectorAll('[data-ri]').forEach(b=>b.onclick=()=>{radSel=+b.dataset.ri;radCh='';renderRad();scrollTo(0,0)});
  document.querySelectorAll('[data-rq]').forEach(b=>b.onclick=()=>startRadQ(b.dataset.rq));
  const inp=$('#rq');inp.oninput=()=>{radQ=inp.value;clearTimeout(inp._t);inp._t=setTimeout(()=>{const p=inp.selectionStart;renderRad();const n=$('#rq');n.focus();try{n.setSelectionRange(p,p)}catch(e){}},250)}}
function renderRadOne(){const r=RA[radSel],kk=(radSt().k||{})[r.n];
  const chars=r.ex.map(c=>{const d=RAC[c]||[];return '<button class="rch'+(c===radCh?' on':'')+'" data-rc="'+esc(c)+'"><span class="zh">'+esc(c)+'</span><b>'+esc(d[0]||'')+'</b><small>'+esc(d[2]||'')+'</small></button>'}).join('');
  let det='';if(radCh){const d=RAC[radCh]||[],h=HZ[radCh]||[],ws=wordsWith(radCh,6);
    det='<div class="rdet"><div class="rdh"><span class="zh">'+esc(radCh)+'</span><span><b>'+esc(d[0]||'')+'</b> · '+esc(d[1]||'')+'<br>'+esc(d[2]||'')+'</span>'+(IDX[radCh]?'<button class="spk sm" data-say="'+esc(radCh)+'" aria-label="Nghe">'+SPK+'</button>':'')+'</div>'+
     (h[1]?'<div class="small">Thành phần: '+esc(h[1])+'</div>':'')+(h[2]?'<div class="small">Cách nhớ: '+esc(h[2])+'</div>':'')+
     (ws.length?'<div class="rws">'+ws.map(w=>'<span><b>'+esc(w.hz)+'</b> '+esc(w.py)+' · '+esc(w.vi)+(card(w.hz)?' '+plant(2):'')+'</span>').join('')+'</div>':'')+'</div>'}
  $('#app').innerHTML=topBar()+segBar('rad')+'<div class="box rone"><div class="lisrow"><button class="btn ghost" id="rback">← Danh sách</button><span class="small">Bộ số '+r.n+' · '+r.s+' nét</span></div>'+
   '<div class="rbig"><div class="zh">'+esc(r.p)+'</div><h2>BỘ '+esc(r.hv.toUpperCase())+'</h2><div>'+esc(r.vi)+'</div>'+
   (radOth(r).length||r.t?'<div class="small">'+(radOth(r).length?'Các dạng khác: <b class="zh2">'+esc(radOth(r).join(' '))+'</b>':'')+(r.t?' · Phồn thể: <b class="zh2">'+esc(r.t)+'</b>':'')+'</div>':'')+
   (kk?'<div class="small">Bạn đã trả lời đúng bộ này '+(kk[0]||0)+' lần.</div>':'')+'</div>'+
   '<h2 style="margin-top:12px">Chữ trong vườn có bộ này ('+r.cnt+')</h2>'+(r.ex.length?'<p class="small" style="margin:0 0 8px">Bấm một chữ để xem cách nhớ và các từ có chữ đó.</p><div class="rgrid">'+chars+'</div>'+det:'<p class="small">Chưa có chữ nào trong '+W.length.toLocaleString('vi-VN')+' từ của vườn dùng bộ này.</p>')+'</div>';
  bindSeg();bindSay($('#app'));$('#rback').onclick=()=>{radSel=-1;radCh='';renderRad()};
  document.querySelectorAll('[data-rc]').forEach(b=>b.onclick=()=>{radCh=radCh===b.dataset.rc?'':b.dataset.rc;renderRadOne();const d=document.querySelector('.rdet');if(d)d.scrollIntoView({block:'nearest',behavior:'smooth'})})}
function pk(a,n,ex){return shuffle(a.filter(x=>!(ex||[]).includes(x))).slice(0,n)}
function startRadQ(kind){if(!RA)return;ctx();
  const pool=RA.map((r,i)=>i).filter(i=>radF==='stroke'||RA[i].cnt>=3),withEx=pool.filter(i=>RA[i].ex.length>=1),Q=[];
  const exOf=i=>{const e=RA[i].ex.slice(0,Math.max(4,Math.min(12,RA[i].ex.length)));return e[Math.floor(Math.random()*e.length)]};
  let guard=0;while(Q.length<10&&guard++<200){
    if(kind==='r2m'){const i=pool[Math.floor(Math.random()*pool.length)];if(Q.some(q=>q.ri===i))continue;const o=shuffle([i,...pk(pool,3,[i])]);
      Q.push({ri:i,o,a:o.indexOf(i),kind})}
    else if(kind==='c2r'){const i=withEx[Math.floor(Math.random()*withEx.length)],c=exOf(i);if(Q.some(q=>q.c===c))continue;const o=shuffle([i,...pk(withEx,3,[i])]);Q.push({ri:i,c,o,a:o.indexOf(i),kind})}
    else{const i=withEx[Math.floor(Math.random()*withEx.length)],c=exOf(i);if(Q.some(q=>q.ri===i))continue;const others=pk(withEx,3,[i]).map(exOf).filter(x=>x!==c&&radOfC(x)!==i);if(others.length<3)continue;const o=shuffle([c,...others]);Q.push({ri:i,c,o,a:o.indexOf(c),kind})}}
  RQ={kind,Q,i:0,pick:null,ok:0,wrong:[],seen:[],done:false};$('#game').classList.remove('hide');document.body.style.overflow='hidden';showRadQ()}
const RQN={r2m:'Nhìn bộ, chọn tên và nghĩa',c2r:'Nhìn chữ, tìm bộ của chữ',r2c:'Nhìn bộ, chọn chữ có bộ đó'};
function showRadQ(){const Z=RQ;let h;
  if(Z.done){const pct=Math.round(Z.ok/Z.Q.length*100);
    h='<div class="dfb '+(Z.ok>=9?'good':Z.ok>=7?'mid':'bad')+'"><h3>Đúng '+Z.ok+' / '+Z.Q.length+' câu</h3><div class="small">'+(Z.ok>=9?'Rất tốt!':Z.ok>=7?'Khá tốt, xem lại các câu sai bên dưới.':'Mở danh sách bộ thủ xem lại rồi chơi lượt mới nhé.')+'</div></div>'+
     (Z.wrong.length?'<div class="box"><h2>Câu làm sai</h2>'+Z.wrong.map(e=>'<div class="small" style="margin:4px 0">✗ '+esc(e)+'</div>').join('')+'</div>':'')+(Z.srs?'<div class="box srs" style="margin-top:10px">'+Z.srs+'</div>':'')+
     '<div class="lisrow" style="margin-top:12px"><button class="btn" id="rqagain">Chơi lượt mới</button><button class="btn ghost" id="rqout">Về danh sách</button></div>'}
  else{const q=Z.Q[Z.i],r=RA[q.ri],d=q.c?(RAC[q.c]||[]):[];let p,sub,opts;
    const big=s=>'<div class="rqbig">'+s+'</div>';
    if(q.kind==='r2m'){p=big(esc(r.p)+(radOth(r).length?'<i>'+esc(radOth(r).join(' '))+'</i>':''));sub='Bộ này tên gì, nghĩa là gì?';opts=q.o.map(j=>'<span><b>'+esc(capV(RA[j].hv))+'</b><small>'+esc(RA[j].vi)+'</small></span>')}
    else if(q.kind==='c2r'){p=big(esc(q.c));sub=esc((d[0]||'')+' · '+(d[1]||'')+' · '+(d[2]||''))+'<br>Chữ này thuộc bộ nào?';opts=q.o.map(j=>'<span><span class="zh">'+esc(RA[j].p)+'</span><small>Bộ '+esc(capV(RA[j].hv))+'</small></span>')}
    else{p=big(esc(r.p));sub='Bộ '+esc(capV(r.hv))+' ('+esc(r.vi)+'): chữ nào có bộ này?';opts=q.o.map(c=>'<span><span class="zh">'+esc(c)+'</span><small>'+esc((RAC[c]||[])[0]||'')+'</small></span>')}
    const done=Z.pick!=null;
    h='<div class="qlabel"><b>Bộ thủ</b> · '+esc(RQN[q.kind])+'</div><div class="box" style="text-align:center">'+p+'<div class="small">'+sub+'</div></div>'+
     '<div class="p3o rad">'+opts.map((t,k)=>'<button data-ro="'+k+'" class="'+(done?(k===q.a?'right':k===Z.pick?'wrong':'dim'):'')+'"'+(done?' disabled':'')+'><b>'+(k+1)+'</b>'+t+'</button>').join('')+'</div>'+
     (done?'<div class="rqexp">'+(Z.pick===q.a?'<b>Đúng.</b> ':'<b>Chưa đúng.</b> ')+esc(radExp(q))+(q.c&&IDX[q.c]?' <button class="spk sm" data-say="'+esc(q.c)+'" aria-label="Nghe">'+SPK+'</button>':'')+'</div><button class="btn" id="rqnext" style="width:100%;margin-top:12px">'+(Z.i+1<Z.Q.length?'Câu tiếp':'Xem kết quả')+'</button>':'')}
  $('#game').innerHTML='<div class="gwrap"><div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(Z.done?100:Z.i/Z.Q.length*100)+'%"></i></div><div class="combo">'+(Z.done?'':Z.ok+'/'+Z.Q.length)+'</div></div>'+h+'</div>';
  bindSay($('#game'));$('#qx').onclick=quitRadQ;
  document.querySelectorAll('[data-ro]').forEach(b=>b.onclick=()=>pickRad(+b.dataset.ro));
  const n=$('#rqnext');if(n){n.onclick=nextRad;n.focus()}const ag=$('#rqagain');if(ag)ag.onclick=()=>startRadQ(Z.kind);const ou=$('#rqout');if(ou)ou.onclick=quitRadQ}
function radExp(q){const r=RA[q.ri],d=q.c?(RAC[q.c]||[]):[];
  if(q.kind==='r2m')return 'Bộ '+capV(r.hv)+' (số '+r.n+', '+r.s+' nét): '+r.vi+'.';
  const h=HZ[q.c]||[];return q.c+' ('+(d[0]||'')+', '+(d[1]||'')+'): '+(d[2]||'')+'. Thuộc bộ '+capV(r.hv)+' ('+r.vi+').'+(h[2]?' Cách nhớ: '+h[2]:'')}
function pickRad(k){const Z=RQ;if(!Z||Z.pick!=null||Z.done)return;Z.pick=k;const q=Z.Q[Z.i],st=radSt(),kk=st.k||(st.k={}),n=RA[q.ri].n,cur=kk[n]||[0,0];
  inc('ans');if(k===q.a){Z.ok++;inc('correct');kk[n]=[cur[0]+1,Date.now()];sfx('ok')}else{Z.wrong.push(radExp(q));kk[n]=[Math.max(0,cur[0]-1),Date.now()];sfx('bad');if(q.c)Z.bad=(Z.bad||[]).concat(q.c);if(q.kind==='r2c'){const w=q.o[k];if(w)Z.bad=(Z.bad||[]).concat(w)}}
  if(q.c)Z.seen.push(q.c);if(q.c&&IDX[q.c])say(q.c);showRadQ()}
function nextRad(){const Z=RQ;if(!Z||Z.pick==null)return;Z.i++;Z.pick=null;
  if(Z.i>=Z.Q.length){Z.done=true;const st=radSt();st.n=(st.n||0)+1;st.best=Math.max(st.best||0,Z.ok/Z.Q.length);st.at=Date.now();
    const gain=Z.ok*5+(Z.ok===Z.Q.length?15:0);addXP(gain);if(gain)fly('+'+gain);sfx(Z.ok>=9?'end':Z.ok>=7?'ok':'bad');
    /* nối với vườn: chữ làm sai thì các từ có chữ đó trong vườn cần tưới lại; chữ đã gặp gieo thêm từ mới (theo giới hạn mỗi ngày) */
    const badW=[];(Z.bad||[]).forEach(c=>wordsWith(c,8).forEach(w=>badW.push(w.hz)));const got=thirst(badW);
    const sown=sow(Z.seen.filter(c=>IDX[c]),plotLv||1,3);
    Z.srs=(got.length?thirstText(got):'')+(sown.length?(got.length?'<br>':'')+plant(1)+'Gieo vào vườn: '+sown.map(h=>'<b>'+esc(h)+'</b> '+esc(IDX[h].vi)).join(', '):'');
    inc('rounds');if(Z.ok===Z.Q.length)inc('perfect');bumpStreak();checkQuests();save()}
  showRadQ();$('#game').scrollTop=0}
function quitRadQ(){RQ=null;$('#game').classList.add('hide');document.body.style.overflow='';save();if(tab==='rad')renderRad();else render()}
/* ---------- luyện viết tay: chữ viết HSK 3.0 (手写汉字); Hanzi Writer (MIT), dữ liệu nét hanzi-writer-data (Arphic Public License) ---------- */
let WRD=null,WRDP=null,WRC=[],WRSP={},HWLP=null,wrLv=0,WL=null,WWR=null;
const WRLVS=[2,3,4,5,8];
function loadWR(){if(WRD)return Promise.resolve(WRD);if(!WRDP)WRDP=dataFetch('data/write.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{const D={};WRC=j.c.map(a=>{const o={c:a[0],lv:a[1],py:a[2],hv:a[3],vi:a[4],rad:a[5],rn:a[6],rv:a[7],n:a[8],comp:a[9],mn:a[10]};D[o.c]=o;return o});WRD=D;return D}).catch(e=>{WRDP=null;throw e});return WRDP}
const WRS={};
function loadStk(lv){if(WRS[lv])return Promise.resolve(WRS[lv]);if(!WRSP[lv])WRSP[lv]=dataFetch('data/stk/s'+lv+'.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>(WRS[lv]=j)).catch(e=>{WRSP[lv]=null;throw e});return WRSP[lv]}
function loadHWL(){if(window.HanziWriter)return Promise.resolve();if(!HWLP)HWLP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=vq('lib/hanzi-writer.min.js');s.onload=()=>res();s.onerror=()=>{HWLP=null;s.remove();rej(new Error('hw'))};document.head.appendChild(s)});return HWLP}
const wrSt=()=>S.wr||(S.wr={k:{},d:'',n:0});
const WRIV=[0,1,2,4,8,16,32,64];
const wrDay=(t=Date.now())=>Math.round(dayStart(t)/864e5);
/* thẻ viết: [hộp 0–7, ngày đến hạn, số lần viết, ít lỗi nhất, lần cuối] */
function wrCard(c){return (wrSt().k||{})[c]||null}
function wrDue(c,t){const k=wrCard(c);return !!k&&k[1]<=(t==null?wrDay():t)}
function wrNewLeft(){const s=wrSt(),np=S.set.wrNew==null?5:S.set.wrNew;return s.d===dayKey()?Math.max(0,np-(s.n||0)):np}
function wrLevel(){if(wrLv)return wrLv;const l=S.set.wrLv;if(WRLVS.includes(l))return l;const p=plotLv===8?8:Math.min(5,Math.max(2,plotLv||2));return p}
function wrQueue(){const t=wrDay(),lv=wrLevel();const k=wrSt().k||{};
  const due=Object.keys(k).filter(c=>WRD[c]&&k[c][1]<=t).sort((a,b)=>k[a][1]-k[b][1]||k[a][0]-k[b][0]);
  const fresh=WRC.filter(o=>RK(o.lv)<=RK(lv)&&!k[o.c]).sort((a,b)=>RK(a.lv)-RK(b.lv)).slice(0,wrNewLeft()).map(o=>o.c);
  return {due,fresh}}
/* 0 lỗi: lên 2 hộp · 1–2 lỗi: lên 1 hộp · 3–5 lỗi: giữ hộp, ôn mai · trên 5 lỗi hoặc xem đáp án: về hộp 0, ôn lại hôm nay */
function wrGrade(m,gave){return gave||m>5?0:m>=3?1:m>=1?2:3}
const WRGN=['Cần viết lại','Còn lỗi','Được','Rất tốt'];
function wrRecord(c,g,m){const s=wrSt(),k=s.k||(s.k={}),old=k[c],isNew=!old;const td=today();td.wrc=(td.wrc||0)+1;td.pm_wr=Math.floor(td.wrc/5);
  if(isNew){if(s.d!==dayKey()){s.d=dayKey();s.n=0}s.n=(s.n||0)+1}
  let b=old?old[0]:0;b=g===0?0:g===1?Math.max(1,b):g===2?b+1:b+2;b=Math.min(7,b);
  const iv=g===0?0:g===1?1:WRIV[b];k[c]=[b,wrDay()+iv,(old?old[2]:0)+1,old?Math.min(old[3],m):m,Date.now()];return {box:b,iv,isNew}}
function wrStats(){const k=wrSt().k||{},t=wrDay();let learned=0,due=0,solid=0;for(const c in k){learned++;if(k[c][1]<=t)due++;if(k[c][0]>=5)solid++}return {learned,due,solid}}
function wrTile(o){const k=wrCard(o.c),t=wrDay();const cls=!k?'':k[1]<=t?' due':k[0]>=5?' solid':' lrn';return '<button class="wrt'+cls+'" data-wc="'+esc(o.c)+'" title="'+esc(o.py+' · '+o.hv+' · '+o.vi)+'">'+esc(o.c)+'</button>'}
function renderWrite(){
  if(!WRD){$('#app').innerHTML=topBar()+segBar('wr')+'<div class="box"><p class="small">Đang tải chữ luyện viết…</p></div>';bindSeg();loadWR().then(()=>{if(tab==='wr')renderWrite()}).catch(()=>{if(tab!=='wr')return;$('#app').innerHTML=topBar()+segBar('wr')+'<div class="box"><p>Chưa tải được dữ liệu luyện viết. Kiểm tra mạng rồi bấm thử lại.</p><button class="btn" id="wre">Thử lại</button></div>';bindSeg();$('#wre').onclick=renderWrite});return}
  const lv=wrLevel(),{due,fresh}=wrQueue(),st=wrStats(),np=S.set.wrNew==null?5:S.set.wrNew;
  const list=WRC.filter(o=>o.lv===lv),byLv=l=>WRC.filter(o=>o.lv===l).length;
  const mine=list.filter(o=>wrCard(o.c)).length;
  $('#app').innerHTML=topBar()+segBar('wr')+'<section class="hero"><h1>Luyện viết chữ Hán</h1><p>'+WRC.length+' chữ trong danh sách chữ viết tay chính thức của HSK 3.0 (HSK 1 không thi viết). Mỗi chữ học qua 5 bước: hiểu chữ, xem nét, tô theo, viết có gợi ý, viết nhớ. Viết sai nhiều thì các từ có chữ đó trong vườn sẽ cần tưới lại.</p></section>'+
   '<div class="box"><div class="wrkpi"><div><b>'+due.length+'</b><span>chữ đến hạn ôn</span></div><div><b>'+fresh.length+'</b><span>chữ mới hôm nay</span></div><div><b>'+st.learned+'</b><span>chữ đã tập viết</span></div><div><b>'+st.solid+'</b><span>chữ viết vững</span></div></div>'+
   '<button class="btn" id="wrgo" style="width:100%;margin-top:10px">'+(due.length+fresh.length?'Bắt đầu: ôn '+due.length+' chữ, học '+fresh.length+' chữ mới':'Hôm nay đã xong')+'</button>'+
   '<div class="lisrow" style="margin-top:10px"><label class="small">Chữ mới mỗi ngày <select id="wrnp">'+[3,5,8,10,15].map(n=>'<option'+(n===np?' selected':'')+'>'+n+'</option>').join('')+'</select></label><span class="small">Chữ mới lấy từ HSK 2 đến cấp đang chọn.</span></div></div>'+
   '<div class="box" style="margin-top:12px"><div class="chips">'+WRLVS.map(l=>'<button data-wl="'+l+'" class="'+(l===lv?'on':'')+'">'+LVNAMES[l]+' ('+byLv(l)+')</button>').join('')+'</div>'+
   '<p class="small" style="margin:0 0 8px">Đã tập '+mine+'/'+list.length+' chữ '+LVNAMES[lv]+'. Bấm một chữ để học riêng chữ đó. <span class="wrlg"><i class="lrn"></i>đang học <i class="due"></i>đến hạn <i class="solid"></i>viết vững (ôn cách 16 ngày trở lên)</span></p>'+
   '<div class="wrgrid">'+list.map(wrTile).join('')+'</div></div>';
  bindSeg();$('#wrgo').onclick=()=>wrSession(false);
  $('#wrnp').onchange=e=>{S.set.wrNew=+e.target.value;S.set.upd=Date.now();save();renderWrite()};
  document.querySelectorAll('[data-wl]').forEach(b=>b.onclick=()=>{wrLv=+b.dataset.wl;S.set.wrLv=wrLv;S.set.upd=Date.now();save();renderWrite()});
  document.querySelectorAll('[data-wc]').forEach(b=>b.onclick=()=>{const c=b.dataset.wc;wrStart([{c,rev:false}],false)})}
/* một lượt: chữ đến hạn trước, rồi chữ mới trong hạn mỗi ngày; hết thì (khi force) ôn thêm 5 chữ đã học lâu nhất chưa viết */
function wrSession(force){const q=wrQueue();let items=q.due.slice(0,10).map(c=>({c,rev:true})).concat(q.fresh.map(c=>({c,rev:false})));
  if(!items.length&&force){const k=wrSt().k||{};items=Object.keys(k).filter(c=>WRD[c]).sort((a,b)=>k[a][4]-k[b][4]).slice(0,5).map(c=>({c,rev:true}));
    if(!items.length)items=WRC.filter(o=>RK(o.lv)<=RK(wrLevel())&&!k[o.c]).slice(0,5).map(o=>({c:o.c,rev:false}))}
  if(!items.length){toast('Hôm nay đã xong. Bấm vào một chữ để học thêm.');return}wrStart(items,true)}
function wrStart(items,session){ctx();WL={q:items,i:0,step:0,session,stats:[]};$('#game').classList.remove('hide');document.body.style.overflow='hidden';
  $('#game').innerHTML='<div class="gwrap"><p class="small" style="margin-top:30px">Đang tải nét chữ…</p></div>';
  const lvs=[...new Set(items.map(x=>WRD[x.c].lv))];
  Promise.all([loadHWL()].concat(lvs.map(loadStk))).then(()=>{if(WL)showWr()}).catch(()=>{if(!WL)return;$('#game').innerHTML='<div class="gwrap"><div class="box" style="margin-top:30px"><p>Chưa tải được nét chữ. Kiểm tra mạng rồi thử lại.</p><button class="btn" id="wrx2">Đóng</button></div></div>';$('#wrx2').onclick=quitWr})}
function quitWr(){if(WWR)try{WWR.cancelQuiz()}catch(e){}WWR=null;WL=null;$('#game').classList.add('hide');document.body.style.overflow='';save();if(tab==='wr')renderWrite();else render()}
const WRSTEPS=['Hiểu chữ','Xem nét','Tô theo','Có gợi ý','Viết nhớ'];
function wrCol(n){const e=document.createElement('i');e.style.color='var('+n+')';e.style.display='none';document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return /^rgb/.test(c)?c:'#888'}
function wrSize(){return Math.max(220,Math.min(320,(innerWidth||360)-76))}
function wrMount(c,opt){const box=$('#wrbox');if(!box)return null;const sz=wrSize(),ln=wrCol('--line');
  box.style.width=box.style.height=sz+'px';
  box.innerHTML='<svg width="'+sz+'" height="'+sz+'" class="wrgridsvg" aria-hidden="true"><rect x="1" y="1" width="'+(sz-2)+'" height="'+(sz-2)+'" fill="none" stroke="'+ln+'" stroke-width="2"/><g stroke="'+ln+'" stroke-dasharray="6 6"><line x1="'+sz/2+'" y1="0" x2="'+sz/2+'" y2="'+sz+'"/><line x1="0" y1="'+sz/2+'" x2="'+sz+'" y2="'+sz/2+'"/></g></svg><div id="wrtg"></div>';
  ['touchstart','touchmove'].forEach(ev=>box.addEventListener(ev,e=>{if(e.cancelable)e.preventDefault()},{passive:false}));
  const lv=WRD[c].lv;
  try{WWR=HanziWriter.create($('#wrtg'),c,Object.assign({width:sz,height:sz,padding:Math.round(sz*.07),strokeColor:wrCol('--ink'),radicalColor:wrCol('--leaf'),outlineColor:wrCol('--line'),highlightColor:wrCol('--sun'),drawingColor:wrCol('--ink'),drawingWidth:Math.max(8,Math.round(sz/32)),strokeAnimationSpeed:1,delayBetweenStrokes:250,
    charDataLoader:(ch,ok,err)=>{const d=(WRS[lv]||{})[ch];if(d)ok(d);else err()}},opt))}catch(e){WWR=null}
  return WWR}
function wrSayC(c){const ws=wordsWith(c,1);if(IDX[c])say(c);else if(ws[0])say(ws[0].hz)}
function showWr(){const L=WL;if(!L)return;if(WWR){try{WWR.cancelQuiz()}catch(e){}WWR=null}
  if(L.i>=L.q.length)return wrDone();
  const it=L.q[L.i],c=it.c,d=WRD[c];if(!L.step)L.step=it.rev?5:1;const step=L.step,N=L.q.length;
  const head='<div class="ghead"><button class="x" id="wrx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(L.i/N*100)+'%"></i></div><div class="combo">'+(L.i+1)+'/'+N+'</div></div>'+
   '<div class="qlabel"><b>Luyện viết</b> · '+(it.rev?'ôn lại chữ đã học':'chữ mới')+' · '+LVNAMES[d.lv]+'</div>'+
   '<div class="wrsteps">'+WRSTEPS.map((n,k)=>'<button data-ws="'+(k+1)+'" class="'+(k+1===step?'on':'')+'"'+(it.rev&&k<4&&!L.peek?' disabled':'')+'>'+(k+1)+'. '+n+'</button>').join('')+'</div>';
  const ws0=wordsWith(c,5),ws=(ws0.filter(w=>w.hz!==c).length?ws0.filter(w=>w.hz!==c):ws0).slice(0,4);let body='';
  if(step===1){body='<div class="box wrcard"><div class="wrhd"><span class="zh wrbig">'+esc(c)+'</span><div><b class="wrpy">'+esc(d.py)+'</b> <button class="spk sm" id="wrsay" aria-label="Nghe">'+SPK+'</button><div class="wrhv">'+esc(d.hv)+'</div><div>'+esc(d.vi)+'</div></div></div>'+
    '<div class="wrinfo small"><span>Bộ thủ</span><span><b class="zh2">'+esc(d.rad)+'</b> bộ '+esc(d.rn)+(d.rv?' · '+esc(d.rv):'')+'</span><span>Số nét</span><span>'+d.n+'</span>'+(d.comp?'<span>Thành phần</span><span>'+esc(d.comp)+'</span>':'')+(d.mn?'<span>Cách nhớ</span><span>'+esc(d.mn)+'</span>':'')+'</div>'+
    (ws.length?'<div class="rws">'+ws.map(w=>'<span><b>'+esc(w.hz)+'</b> '+esc(w.py)+' · '+esc(w.vi)+' <button class="spk sm" data-say="'+esc(w.hz)+'" aria-label="Nghe">'+SPK+'</button></span>').join('')+'</div>':'')+
    '</div><button class="btn" id="wrnext" style="width:100%;margin-top:12px">Xem thứ tự nét</button>'}
  else{const tip={2:'Xem thứ tự '+d.n+' nét. Phần bộ thủ '+esc(d.rad)+' tô màu xanh.',3:'Tô lên nét mờ theo đúng thứ tự. Viết sai nét nào sẽ được chỉ nét đúng.',4:'Viết khi không có nét mờ. Sai 2 lần ở một nét sẽ hiện gợi ý.',5:'Viết từ trí nhớ, không có gợi ý.'}[step];
    const w0=ws.find(w=>w.hz.length>1);
    const cue=step===5?'<div class="wrcue"><b class="wrpy">'+esc(d.py)+'</b> <button class="spk sm" id="wrsay" aria-label="Nghe">'+SPK+'</button><div>'+esc(d.vi)+(w0?' <span class="small" style="white-space:nowrap">· trong từ <b class="zh2">'+esc(w0.hz.split(c).join('＿'))+'</b></span> <span class="small">('+esc(w0.vi)+')</span>':'')+'</div></div>'
      :'<div class="wrcue"><b class="zh2">'+esc(c)+'</b> <b class="wrpy">'+esc(d.py)+'</b> <span class="wrhv">'+esc(d.hv)+'</span> <button class="spk sm" id="wrsay" aria-label="Nghe">'+SPK+'</button><div class="small">'+esc(d.vi)+'</div></div>';
    body='<div class="box wrpad">'+cue+'<p class="small" style="text-align:center;margin:4px 0 8px">'+tip+'</p><div id="wrbox"></div><div id="wrfb" class="small"></div><div class="lisrow wracts" id="wracts"></div></div>'}
  $('#game').innerHTML='<div class="gwrap">'+head+body+'</div>';
  bindSay($('#game'));$('#wrx').onclick=quitWr;
  document.querySelectorAll('[data-ws]').forEach(b=>b.onclick=()=>{L.step=+b.dataset.ws;showWr()});
  const sb=$('#wrsay');if(sb)sb.onclick=()=>wrSayC(c);
  const nx=()=>{L.step++;showWr();$('#game').scrollTop=0};
  if(step===1){$('#wrnext').onclick=nx;wrSayC(c);return}
  const acts=$('#wracts'),fb=$('#wrfb');
  if(step===2){const w=wrMount(c,{showCharacter:false,showOutline:true});if(!w){fb.textContent='Thiết bị này chưa vẽ được nét chữ.';return}
    acts.innerHTML='<button class="btn ghost" id="wrplay">Xem lại</button><button class="btn ghost" id="wrone">Từng nét</button><button class="btn" id="wrnext">Tô theo</button>';
    let k=0;const play=()=>{k=0;w.hideCharacter();w.animateCharacter()};$('#wrplay').onclick=play;
    $('#wrone').onclick=()=>{if(k===0||k>=d.n){k=0;w.hideCharacter()}w.animateStroke(k);fb.textContent='Nét '+(k+1)+'/'+d.n;k++};
    $('#wrnext').onclick=nx;setTimeout(play,250);return}
  const cfg={3:{showOutline:true,showHintAfterMisses:1,highlightOnComplete:true},4:{showOutline:false,showHintAfterMisses:2},5:{showOutline:false,showHintAfterMisses:false}}[step];
  const w=wrMount(c,Object.assign({showCharacter:false},cfg));if(!w){fb.textContent='Thiết bị này chưa vẽ được nét chữ.';return}
  let miss=0,done=false;
  const finish=gave=>{if(done)return;done=true;
    if(step<5){fb.innerHTML=miss?'Xong, sai '+miss+' lần.':'<b class="okc">Chính xác!</b>';sfx(miss?'seed':'ok');
      acts.innerHTML='<button class="btn ghost" id="wragain">Làm lại</button><button class="btn" id="wrnext">'+(step===3?'Viết có gợi ý':'Viết nhớ')+'</button>';$('#wragain').onclick=showWr;$('#wrnext').onclick=nx;return}
    const g=wrGrade(miss,gave),r=wrRecord(c,g,miss);L.stats.push({c,g,m:miss});inc('ans');
    if(g>=2){inc('correct');addXP(g===3?6:4);fly('+'+(g===3?6:4));sfx('ok')}else sfx('bad');
    if(gave){try{w.cancelQuiz()}catch(e){}w.showCharacter();w.animateCharacter()}
    fb.innerHTML='<b class="'+(g>=2?'okc':'badc')+'">'+WRGN[g]+'</b> · '+(gave?'đã xem đáp án':'sai '+miss+' nét')+' · ôn lại '+(r.iv===0?'trong hôm nay':r.iv===1?'ngày mai':'sau '+r.iv+' ngày');
    acts.innerHTML='<button class="btn ghost" id="wragain">Viết lại</button><button class="btn" id="wrnext">'+(L.i<N-1?'Chữ tiếp':'Xem kết quả')+'</button>';
    $('#wragain').onclick=()=>{L.step=5;showWr()};$('#wrnext').onclick=()=>{L.i++;L.step=0;L.peek=false;showWr();$('#game').scrollTop=0};save()};
  w.quiz({onMistake:s=>{miss++;fb.innerHTML='<span class="badc">Chưa đúng nét '+(s.strokeNum+1)+'</span> · sai '+miss},onCorrectStroke:s=>{fb.innerHTML='<span class="okc">Nét '+(s.strokeNum+1)+'/'+d.n+' ✓</span>'+(miss?' · sai '+miss:'')},onComplete:()=>finish(false)});
  acts.innerHTML=step===5?'<button class="btn ghost" id="wrgive">Không nhớ, xem đáp án</button>':'<button class="btn ghost" id="wrshow">Xem lại nét</button>';
  const gb=$('#wrgive');if(gb)gb.onclick=()=>finish(true);const sh=$('#wrshow');if(sh)sh.onclick=()=>{L.step=2;showWr()}}
function wrDone(){const L=WL,Sx=L.stats,cnt=[0,0,0,0];Sx.forEach(x=>cnt[x.g]++);
  /* nối với vườn: chữ viết sai nhiều thì các từ có chữ đó cần tưới lại; chữ mới học gieo thêm từ có chữ đó */
  if(!L.fin){L.fin=true;const bad=Sx.filter(x=>x.g===0).map(x=>x.c),badW=[];bad.forEach(c=>wordsWith(c,8).forEach(w=>badW.push(w.hz)));
    const got=thirst(badW),sown=sow(Sx.filter(x=>x.g>=2).map(x=>x.c).filter(c=>IDX[c]),wrLevel(),3);
    L.srs=(got.length?thirstText(got):'')+(sown.length?(got.length?'<br>':'')+plant(1)+'Gieo vào vườn: '+sown.map(h=>'<b>'+esc(h)+'</b> '+esc(IDX[h].vi)).join(', '):'');
    if(Sx.length){inc('rounds');if(!cnt[0]&&!cnt[1])inc('perfect');bumpStreak();checkQuests()}save()}
  $('#game').innerHTML='<div class="gwrap"><div class="ghead"><button class="x" id="wrx" aria-label="Thoát">×</button><div class="prog"><i style="width:100%"></i></div><div class="combo"></div></div>'+
   '<div class="dfb '+(cnt[0]?'mid':'good')+'"><h3>Đã viết '+Sx.length+' chữ</h3><div class="small">'+WRGN.map((n,g)=>n+': <b>'+cnt[g]+'</b>').join(' · ')+'</div></div>'+
   (cnt[0]?'<div class="box"><p class="small" style="margin:0">Chữ cần viết lại hôm nay: <span class="zh2">'+Sx.filter(x=>x.g===0).map(x=>esc(x.c)).join(' ')+'</span></p></div>':'')+
   (L.srs?'<div class="box srs" style="margin-top:10px">'+L.srs+'</div>':'')+
   '<div class="lisrow" style="margin-top:12px"><button class="btn" id="wrmore">Tiếp tục</button><button class="btn ghost" id="wrout">Về danh sách chữ</button></div></div>';
  $('#wrx').onclick=quitWr;$('#wrout').onclick=quitWr;
  $('#wrmore').onclick=()=>wrSession(true)}
document.addEventListener('keydown',e=>{if(!RQ||$('#game').classList.contains('hide'))return;if(RQ.done)return;
  if(['1','2','3','4'].includes(e.key)&&RQ.pick==null){e.preventDefault();pickRad(+e.key-1)}else if((e.key==='Enter'||e.key===' ')&&RQ.pick!=null){e.preventDefault();nextRad()}});

/* ---------- ngữ pháp theo bài ---------- */
let GR=null,GRP=null,grLv=0,GX=null;
function loadGram(){if(GR)return Promise.resolve(GR);if(!GRP)GRP=dataFetch('data/grammar.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>(GR=j.g)).catch(e=>{GRP=null;throw e});return GRP}
let G30=null,G30P=null,g30Open=false;
function loadG30(){if(G30)return Promise.resolve(G30);if(!G30P)G30P=dataFetch('data/gram30.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>(G30=j.g)).catch(e=>{G30P=null;throw e});return G30P}
function g30HTML(lv){if(!G30)return '<div class="box"><h2>Đề cương ngữ pháp HSK 3.0</h2><p class="small">Đang tải…</p></div>';const it=G30.filter(x=>x.lv===lv);const nl=it.filter(x=>x.gp.length).length,nw=it.filter(x=>!x.gp.length&&x.w.length).length;
  let h='<div class="box"><h2>Đề cương ngữ pháp HSK 3.0</h2><p class="small">'+it.length+' mục ngữ pháp '+esc(LVNAMES[lv])+' trong đề cương chính thức (2025). '+nl+' mục có bài ngữ pháp liên quan (ghép tự động theo từ khóa), '+nw+' mục học qua từ vựng, '+(it.length-nl-nw)+' mục chưa có bài riêng.</p><div class="btnrow"><button class="btn ghost sm" id="g30t">'+(g30Open?'Thu gọn':'Xem từng mục')+'</button></div>';
  if(g30Open){let cat='';it.forEach(x=>{if(x.c!==cat){cat=x.c;h+='<div class="ghd">'+esc(cat)+'</div>'}
    const tag=x.gp.length?'<span class="dtag">có bài</span>':x.w.length?'<span class="dtag soft">qua từ vựng</span>':'<span class="small">chưa có bài riêng</span>';
    h+='<div class="g30"><div><b class="zh">'+esc(x.t)+'</b> '+tag+'</div>'+(x.s?'<small>'+esc(x.s)+'</small>':'')+(x.ex.length?'<div class="zh g30ex">'+x.ex.map(esc).join(' ｜ ')+'</div>':'')+
      (x.gp.length?'<div class="g30l">'+x.gp.map(id=>{const gp=GR.find(p=>p.id===id);return gp?'<button class="btn ghost sm" data-gp="'+id+'">'+esc(gp.t)+'</button>':''}).join('')+'</div>':x.w.length?'<div class="small">Từ: <span class="zh">'+x.w.map(esc).join('、')+'</span></div>':'')+'</div>'})}
  return h+'<p class="small">Nguồn: 《HSK 考试大纲》, Trung tâm Hợp tác Giao lưu Ngôn ngữ Trung – Ngoại, 11/2025.</p></div>'}
function grN(){return Object.keys(S.les||{}).filter(k=>k.startsWith('g-')).length}
function grCurLesson(lv){const ls=LESSONS.filter(L=>L.lv===lv&&!L.sup);for(const L of ls){if(L.ws.filter(w=>card(w.hz)).length/Math.max(1,L.ws.length)<.9)return L.no}return ls.length+1}
function grNext(lv){if(!GR)return null;const sc=p=>(S.les||{})['g-'+p.id];const av=GR.filter(p=>RK(p.lv)<RK(lv)||(p.lv===lv&&p.lno<=grCurLesson(lv)));
  return av.find(p=>!sc(p))||av.slice().sort((a,b)=>(sc(a).b||0)-(sc(b).b||0))[0]||GR.find(p=>p.lv===lv)||null}
function renderGram(){if(!grLv)grLv=pickLv(HL);
  if(!GR){$('#app').innerHTML=topBar()+segBar('gram')+'<div class="box"><p class="small">Đang tải ngữ pháp…</p></div>';bindSeg();Promise.all([loadGram(),loadReflex()]).then(()=>{if(tab==='gram')renderGram()}).catch(()=>{$('#app').innerHTML=topBar()+segBar('gram')+'<div class="box"><p>Chưa tải được ngữ pháp. Kiểm tra mạng rồi mở lại.</p></div>';bindSeg()});return}
  const ps=GR.filter(p=>p.lv===grLv);const cl=grCurLesson(grLv);const done=ps.filter(p=>(S.les||{})['g-'+p.id]).length;const nx=ps.find(p=>p.lno<=cl&&!(S.les||{})['g-'+p.id])||ps.find(p=>!(S.les||{})['g-'+p.id])||ps[0];
  const groups=[];ps.forEach(p=>{let g=groups.find(x=>x.lno===p.lno);if(!g){g={lno:p.lno,lt:p.lt,ps:[]};groups.push(g)}g.ps.push(p)});groups.sort((a,b)=>a.lno-b.lno);
  $('#app').innerHTML=topBar()+segBar('gram')+'<section class="hero"><h1>Ngữ pháp</h1><p>Mỗi điểm ngữ pháp gắn với một bài học: cấu trúc, giải thích, lỗi hay gặp, ví dụ, rồi 6 câu luyện tập. Câu sai đưa từ về vườn để tưới lại.</p></section>'+
  '<div class="chips">'+HL.map(l=>'<button data-gl="'+l+'" class="'+(l===grLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="box"><div class="lisrow"><span>'+ps.length+' điểm · đã học '+done+'</span>'+(nx?'<button class="btn" id="ggo">Học tiếp</button>':'')+'</div>'+
  groups.map(g=>'<div class="ghd'+(g.lno===cl?' cur':'')+'">Bài '+g.lno+' · '+esc(g.lt)+(g.lno===cl?' <span class="dtag">bạn đang học</span>':g.lno>cl?' <span class="small">chưa tới</span>':'')+'</div>'+g.ps.map(p=>{const sc=(S.les||{})['g-'+p.id];return '<button class="lrow" data-gp="'+p.id+'"><span>'+esc(p.t)+'<small>'+esc(p.p)+'</small></span><b>'+(sc?sc.b+'%':'Mới')+'</b></button>'}).join('')).join('')+'</div>'+g30HTML(grLv);
  if(!G30)loadG30().then(()=>{if(tab==='gram')renderGram()}).catch(()=>{});
  bindSeg();document.querySelectorAll('[data-gl]').forEach(b=>b.onclick=()=>{grLv=+b.dataset.gl;renderGram()});
  const g=$('#ggo');if(g)g.onclick=()=>openGram(nx);const gt=$('#g30t');if(gt)gt.onclick=()=>{g30Open=!g30Open;const y=scrollY;renderGram();scrollTo(0,y)};document.querySelectorAll('[data-gp]').forEach(b=>b.onclick=()=>openGram(GR.find(p=>p.id===b.dataset.gp)))}
function openGram(p){if(!p)return;ctx();Promise.all([loadGram(),loadReflex()]).then(()=>{GX={p,mode:'learn'};$('#game').classList.remove('hide');document.body.style.overflow='hidden';showGramLearn()}).catch(()=>toast('Chưa tải được dữ liệu'))}
function grHL(zh,m){if(!m)return esc(zh);return esc(zh).split(esc(m)).join('<b class="gm">'+esc(m)+'</b>')}
function showGramLearn(){const p=GX.p;const sc=(S.les||{})['g-'+p.id];
  $('#game').innerHTML='<div class="gwrap"><div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:0"></i></div><div class="combo"></div></div>'+
  '<div class="qlabel"><b>Ngữ pháp · '+esc(LVNAMES[p.lv])+'</b> · Bài '+p.lno+' · '+esc(p.lt)+'</div>'+
  '<div class="box"><h2>'+esc(p.t)+'</h2><div class="gpat">'+esc(p.p)+'</div><p>'+esc(p.x)+'</p>'+(p.mis?'<div class="gmis"><b>Lỗi hay gặp:</b> '+esc(p.mis)+'</div>':'')+'</div>'+
  '<div class="box"><h2>Ví dụ</h2>'+p.ex.map(e=>'<div class="exl"><div><span class="zh">'+grHL(e[0],p.m)+'</span><small class="py">'+esc(e[1])+'</small><small>'+esc(e[2])+'</small></div></div>').join('')+'</div>'+
  '<div class="btnrow"><button class="btn" id="gstart">Làm bài tập (6 câu)</button></div>'+(sc?'<p class="small" style="text-align:center">Điểm cao nhất: '+sc.b+'% · đã làm '+sc.n+' lần</p>':'')+'</div>';
  $('#qx').onclick=quitGram;$('#gstart').onclick=startGramEx}
function grItems(p){const r=Math.random;const pool=(p.pool||[]).map(id=>RFBY[id]).filter(Boolean);const exs=p.ex.map(e=>({zh:e[0],py:e[1],vi:e[2],lv:p.lv}));
  const items=[];if(p.m)shuffle(exs).forEach(e=>{const o=shuffle([p.m,...p.d.slice(0,3)]);items.push({k:'f',s:e,opts:o,ans:o.indexOf(p.m)})});
  const src=shuffle(pool.length>=3?pool:pool.concat(exs));const used=new Set();
  for(const s of src){if(items.filter(x=>x.k==='o').length>=(p.m?2:4))break;const ch=exChunks(s.zh,p.lv<=2?3:4);if(ch.length<3)continue;let ord=shuffle(ch.map((_,i)=>i));for(let t=0;t<5&&ord.every((v,i)=>v===i);t++)ord=shuffle(ord);items.push({k:'o',s,ch,ord,pick:[]});used.add(s.zh)}
  const tr=src.find(s=>!used.has(s.zh))||src[0];if(tr)items.push({k:'t',s:tr});return items}
function startGramEx(){const p=GX.p;GX={p,mode:'ex',list:grItems(p),i:0,ok:0,pts:0,st:0,wrong:[]};showGramEx()}
function showGramEx(){const p=GX.p,q=GX.list[GX.i],n=GX.list.length,done=q.done;let body='';
  if(q.k==='f')body='<div class="rqh">Chọn từ điền vào chỗ trống</div><div class="zh exwc">'+esc(q.s.zh).split(esc(p.m)).join('<span class="blank">（　　）</span>')+'</div><div class="p3o exo">'+q.opts.map((o,j)=>'<button data-o="'+j+'" class="'+(done?(j===q.ans?'right':q.u===j?'wrong':'dim'):'')+'"'+(done?' disabled':'')+'><span class="k">'+'ABCD'[j]+'</span><span class="zh">'+esc(o)+'</span></button>').join('')+'</div>';
  else if(q.k==='o'){const used=new Set(q.pick);body='<div class="rqh">Sắp xếp thành câu đúng</div><div class="small">'+esc(q.s.vi)+'</div><div class="exans">'+(q.pick.length?q.pick.map((ci,j)=>'<button data-wr="'+j+'"'+(done?' disabled':'')+'>'+esc(q.ch[ci])+'</button>').join(''):'<span class="small">Bấm các cụm bên dưới theo thứ tự</span>')+'</div>'+(done?'':'<div class="exchips">'+q.ord.map(ci=>'<button data-wa="'+ci+'"'+(used.has(ci)?' disabled class="used"':'')+'>'+esc(q.ch[ci])+'</button>').join('')+'</div><div class="btnrow"><button class="btn" id="gchk"'+(q.pick.length<q.ch.length?' disabled':'')+'>Kiểm tra</button></div>')}
  else body='<div class="rqh">Dịch sang tiếng Trung, dùng điểm ngữ pháp vừa học</div><div class="exst">'+esc(q.s.vi)+'</div>'+(done?'<div class="small">Bạn viết: <span class="zh">'+esc(q.u||'')+'</span></div>':'<input class="search exin" id="gin" lang="zh-CN" autocomplete="off" placeholder="Gõ câu bằng chữ Hán"><div class="btnrow"><button class="btn" id="gchk">Kiểm tra</button></div>');
  const fb=done?'<div class="dfb '+(q.ok===1?'good':q.ok>0?'mid':'bad')+'"><h3>'+(q.ok===1?cheerTxt('Chính xác'):q.ok>0?'Gần đúng':'Chưa đúng')+'</h3><div class="exl"><div><span class="zh">'+grHL(q.s.zh,p.m)+'</span><small class="py">'+esc(q.s.py)+'</small><small>'+esc(q.s.vi)+'</small></div></div>'+(q.ok<1?'<div class="small">'+esc(p.p)+'</div>':'')+(q.srs?'<div class="srs">'+q.srs+'</div>':'')+'</div><div class="btnrow"><button class="btn" id="gnx">'+(GX.i+1<n?'Câu tiếp':'Xem kết quả')+'</button></div>':'';
  $('#game').innerHTML='<div class="gwrap"><div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+((GX.i+(done?1:0))/n*100)+'%"></i></div><div class="combo">'+(GX.i+1)+'/'+n+'</div></div>'+
  '<div class="qlabel"><b>'+esc(p.t)+'</b></div><div class="rq exq">'+body+'</div>'+fb+'</div>';
  $('#qx').onclick=quitGram;
  if(!done){if(q.k==='f')document.querySelectorAll('.exo [data-o]').forEach(b=>b.onclick=()=>grAnswer(+b.dataset.o));
    if(q.k==='o'){document.querySelectorAll('[data-wa]').forEach(b=>b.onclick=()=>{q.pick.push(+b.dataset.wa);showGramEx()});document.querySelectorAll('[data-wr]').forEach(b=>b.onclick=()=>{q.pick.splice(+b.dataset.wr,1);showGramEx()});$('#gchk').onclick=()=>grAnswer(q.pick)}
    if(q.k==='t'){const i=$('#gin');setTimeout(()=>i.focus(),50);i.onkeydown=e=>{if(e.key==='Enter')grAnswer(i.value)};$('#gchk').onclick=()=>grAnswer(i.value)}}
  else $('#gnx').onclick=()=>{GX.i++;if(GX.i>=n)return endGram();showGramEx()}}
const GR_TW=/^(今天|明天|昨天|现在|每天|晚上|早上|下午|上午|中午|周末|最近|刚才|星期.|去年|今年|明年|后来|以后|以前)$/;
function grOrdOk(q,u){const j=a=>a.join('').replace(exPunct,''),want=q.s.zh.replace(exPunct,'');const w=u.map(i=>q.ch[i]);if(j(w)===want)return true;
  // chấp nhận đổi chỗ trạng ngữ thời gian với chủ ngữ ở đầu câu (今天我… / 我今天…)
  if(w.length>2){const a=w[0],b=w[1],pr=/^(我|你|您|他|她|它|我们|你们|他们|她们|咱们|大家)$/;if((GR_TW.test(a)&&pr.test(b))||(pr.test(a)&&GR_TW.test(b))){if(j([b,a,...w.slice(2)])===want)return true}}return false}
function grAnswer(u){const p=GX.p,q=GX.list[GX.i];if(q.done)return;q.done=true;q.u=u;let ok=0;
  if(q.k==='f')ok=u===q.ans?1:0;else if(q.k==='o')ok=grOrdOk(q,u)?1:0;
  else{const c=checkReflex(u,q.s);const has=normHz(u).includes(p.m.replace(exPunct,''));ok=c.res==='ok'&&has?1:(c.res==='ok'||c.res==='near')?.5:0}
  q.ok=ok;GX.pts+=ok;inc('ans');if(ok===1){GX.ok++;inc('correct');GX.st++;cheer(GX.st);addXP(8);fly('+8');sfx('ok')}else{GX.st=0;sfx(ok?'seed':'bad');const got=thirst(pickWords([q.s.zh],3,p.lv));if(got.length)q.srs=thirstText(got)}
  save();showGramEx()}
function endGram(){const p=GX.p,n=GX.list.length,pct=Math.round(GX.pts/n*100);inc('pm_gr');inc('rounds');if(pct===100)inc('perfect');const bonus=10+(pct>=80?10:0);addXP(bonus);
  const sown=sow(GX.list.map(q=>q.s.zh),p.lv,4);const k='g-'+p.id,sc=(S.les||(S.les={}))[k]||{};sc.s=pct;sc.b=Math.max(sc.b||0,pct);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les[k]=sc;S.les.upd=Date.now();
  bumpStreak();checkQuests();save();sfx('end');const nx=grNext(p.lv);
  $('#game').innerHTML='<div class="gwrap"><div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:100%"></i></div><div class="combo">'+pct+'%</div></div>'+
  '<div class="dfb '+(pct>=80?'good':pct>=50?'mid':'bad')+'"><h3>'+esc(p.t)+': '+pct+'%</h3><div class="small">'+GX.ok+'/'+n+' câu đúng hoàn toàn. '+(pct>=80?'Bạn đã nắm được điểm này.':'Đọc lại phần giải thích rồi làm lại nhé.')+'</div>'+sowText(sown)+'</div>'+
  '<div class="btnrow"><button class="btn" id="gnext">'+(pct<80?'Học lại':'Điểm tiếp theo')+'</button><button class="btn ghost" id="gback">Về danh sách</button></div></div>';
  $('#qx').onclick=quitGram;$('#gback').onclick=quitGram;$('#gnext').onclick=()=>{if(pct<80){GX={p,mode:'learn'};showGramLearn()}else if(nx&&nx.id!==p.id){GX={p:nx,mode:'learn'};showGramLearn()}else quitGram()}}
function quitGram(){GX=null;$('#game').classList.add('hide');document.body.style.overflow='';save();if(tab==='gram')renderGram();else render()}
/* ---------- lời khen khi đúng liên tiếp ---------- */
const CHEER=[[1,['Chuẩn không cần chỉnh!','Đúng rồi nha bạn iu!','Ủa alo, đúng luôn kìa!','Xịn xò quá trời!','Ét ô ét, sao giỏi dữ vậy!']],
 [2,['Hai câu liền, mlem mlem kiến thức!','Đỉnh nóc, kịch trần, bay phấp phới!','Ê ê, đang lên tay rồi đó nha!']],
 [3,['Ba phát ăn ba, xin vía với!','Ba câu liền, đúng là trùm cuối!','Ba câu liền, não bạn chạy bằng pin full à?']],
 [4,['Bốn câu liền, bạn đang thành con nhà người ta đó nha!','Đỉnh của chóp, không cãi được!','Bốn câu liền, chữ Hán tự tìm đến bạn luôn rồi!']],
 [5,['Combo 5! Bạn đang thành trùm chữ Hán khu phố','Combo 5! Cả vườn đang quẩy tưng bừng vì bạn','Combo 5! Chạy đâu cho thoát, giỏi quá trời']],
 [6,['Combo {n}! Ai cho bạn giỏi dữ vậy, xin vía!','Combo {n}! Bạn đang flex kiến thức đấy à?','Combo {n}! Đúng như ăn cơm bữa luôn','Combo {n}! Thầy giáo tiếng Trung mà thấy chắc cảm động rơi nước mắt']],
 [10,['Combo {n}! Bạn đang thành idol chữ Hán rồi','Combo {n}! Pinyin nhìn thấy bạn còn phải cúi chào','Combo {n}! Gọi bạn là thần đồng được chưa?']],
 [15,['Combo {n}! Trùm cuối xuất hiện, cả server run sợ','Combo {n}! Ủa bạn là người hay từ điển biết đi?','Combo {n}! Nóng quá, ai bật quạt giùm cái']],
 [20,['Combo {n}! Huyền thoại sống của Vườn Chữ Hán','Combo {n}! Khổng Tử mà gặp chắc xin chữ ký','Combo {n}! Tới công chuyện luôn, không ai cản nổi']]];
let CHL=null;
function cheer(n,extra){if(!n){CHL=null;return}let t=CHEER[0][1];for(const [k,a] of CHEER)if(n>=k)t=a;const msg=t[Math.floor(Math.random()*t.length)].replace('{n}',n);
  const ic=n>=20?'👑':n>=10?'🏆':n>=5?'🔥':n>=3?'⭐':'🌱';CHL={t:Date.now(),html:'<span class="chw'+(n>=5?' big':'')+'"><span class="ci">'+ic+'</span>'+esc(msg)+(extra?' <small>'+esc(extra)+'</small>':'')+'</span>'}}
function cheerTxt(def){return CHL&&Date.now()-CHL.t<8000?CHL.html:def}
/* ---------- hồ sơ: tiến độ so với mục tiêu ---------- */
function pathAnchor(){const st=pathStats(),c=st.c;const sig=c.lv+'|'+c.by;let a=S.set.pa;if(!a||a.sig!==sig){a={sig,d:dayKey(),pl:st.pl};S.set.pa=a;S.set.upd=Date.now();save()}return a}
function renderProf(){const st=pathStats(),c=st.c,a=pathAnchor();const li=lvlInfo(S.xp);const sn=streakAlive();
  const tot=dayDiff(a.d,c.by),el=Math.max(0,dayDiff(a.d,dayKey()));const learnTot=Math.max(1,tot-Math.min(30,Math.floor(tot*.2)));
  const exp=Math.min(st.T,Math.round(a.pl+(st.T-a.pl)*Math.min(1,el/learnTot)));const diff=st.pl-exp;
  const keys=[];for(let i=13;i>=0;i--)keys.push(dayKey(addDays(Date.now(),-i)));const lg=k=>(S.log||{})[k]||{};
  const mx=(f)=>Math.max(1,...keys.map(k=>lg(k)[f]||0));const mn=mx('n'),mr=mx('r');
  const a14=keys.reduce((s,k)=>s+(lg(k).a||0),0),c14=keys.reduce((s,k)=>s+(lg(k).c||0),0);const act=keys.filter(k=>(lg(k).x||0)>0).length;
  const lvRows=[];for(let l=1;l<=Math.max(c.lv,1);l++){const ws=BYLV[l]||[];const p=ws.filter(w=>card(w.hz)).length,m=ws.filter(w=>stage(card(w.hz))>=4).length;
    lvRows.push('<div class="exbar"><span>'+LVNAMES[l]+'</span><div class="bar dual"><i style="width:'+(ws.length?p/ws.length*100:0)+'%"></i><i class="m" style="width:'+(ws.length?m/ws.length*100:0)+'%"></i></div><b>'+Math.round(ws.length?p/ws.length*100:0)+'%</b><small>'+p+'/'+ws.length+'</small></div>')}
  const L=S.les||{};const cntP=pre=>Object.keys(L).filter(k=>k.startsWith(pre)).length;
  const dictN=LESSONS.filter(x=>lesScore(x).s!=null).length;const rdN=cntP('r-');const exRows=[];for(const l of HL){if(!EXB[l])continue;const sc=[...Array(10)].map((_,i)=>L[exKey(l,i+1)]).filter(Boolean);if(sc.length)exRows.push('<div class="pfx"><span>Thi thử '+LVNAMES[l]+'</span><b>'+Math.max(...sc.map(x=>x.b))+'/'+EXB[l].sec.length*100+'</b><small>'+sc.length+' đề'+(Math.max(...sc.map(x=>x.b))>=EXB[l].pass?' · đã đỗ':'')+'</small></div>')}
  const rfN=Object.keys(S.rf||{}).length;const d=today();const pp=c.on?pathPlan():null;const pd=pp?pp.items.filter(pathDone).length:0;
  $('#app').innerHTML=topBar()+'<section class="hero"><h1>Hồ sơ</h1><p>'+esc(USER&&uName(USER)?uName(USER):'Người làm vườn')+' · cấp '+li.l+' '+esc(li.title)+' · '+S.xp+' XP · chuỗi '+sn+' ngày</p></section>'+
  '<div class="box"><h2>Mục tiêu '+LVNAMES[c.lv]+' trước '+c.by.split('-').reverse().join('/')+'</h2>'+
  '<div class="stats"><div class="stat"><b>'+st.pl+'</b><span>/'+st.T+' từ đã gieo</span></div><div class="stat"><b>'+st.ms+'</b><span>từ đã vững</span></div><div class="stat"><b>'+st.days+'</b><span>ngày còn lại</span></div></div>'+
  '<div class="pgoal"><div class="bar big"><i style="width:'+(st.pl/st.T*100)+'%"></i><span class="mark" style="left:'+(exp/st.T*100)+'%"></span></div><div class="small">Vạch đen là số từ theo kế hoạch đến hôm nay: '+exp+' từ. '+(diff>=0?'Bạn đang <b class="ok">vượt '+diff+' từ</b> so với kế hoạch.':'Bạn đang <b class="no">chậm '+(-diff)+' từ</b>, khoảng '+Math.ceil(-diff/Math.max(1,st.nw))+' ngày học.')+'</div></div>'+
  (pp?'<div class="small" style="margin-top:8px">Lộ trình hôm nay: '+pd+'/'+pp.items.length+' bước · cần khoảng '+st.nw+' từ mới mỗi ngày</div>':'')+'</div>'+
  '<div id="lbx"></div>'+'<div class="box"><h2>Từ vựng theo cấp</h2>'+lvRows.join('')+'<div class="small">Màu nhạt: đã gieo · màu đậm: đã vững (ôn cách nhau từ 10 ngày)</div></div>'+
  '<div class="box"><h2>14 ngày qua</h2><div class="stats"><div class="stat"><b>'+act+'</b><span>ngày có học</span></div><div class="stat"><b>'+(a14?Math.round(c14/a14*100):0)+'%</b><span>câu đúng</span></div><div class="stat"><b>'+keys.reduce((s,k)=>s+(lg(k).n||0),0)+'</b><span>từ mới</span></div></div>'+
  '<h3>Từ mới mỗi ngày</h3><div class="bars">'+keys.map(k=>{const v=lg(k).n||0;return '<div style="height:'+(v/mn*100)+'%" title="'+v+'"><span>'+(+k.slice(8))+'</span></div>'}).join('')+'</div><div style="height:20px"></div>'+
  '<h3>Lượt ôn mỗi ngày</h3><div class="bars rv">'+keys.map(k=>{const v=lg(k).r||0;return '<div style="height:'+(v/mr*100)+'%" title="'+v+'"><span>'+(+k.slice(8))+'</span></div>'}).join('')+'</div><div style="height:20px"></div></div>'+
  '<div class="box"><h2>Các module</h2><div class="pfx"><span>Chép chính tả</span><b>'+dictN+'</b><small>bài đã chép</small></div><div class="pfx"><span>Đọc hiểu</span><b>'+rdN+'</b><small>bài đã đọc</small></div><div class="pfx"><span>Phản xạ</span><b>'+rfN+'</b><small>câu đã luyện</small></div>'+(typeof grN==='function'?'<div class="pfx"><span>Ngữ pháp</span><b>'+grN()+'</b><small>bài đã học</small></div>':'')+exRows.join('')+'</div>'+
  '<div class="btnrow"><button class="btn ghost" id="pfw">Danh sách từ đã gieo</button><button class="btn ghost" id="pfs">Đổi mục tiêu</button></div>';
  $('#pfw').onclick=()=>setTab('col');$('#pfs').onclick=()=>setTab('set');lbRender()}
/* ---------- bảng xếp hạng nhóm (tự chọn tham gia, chỉ hiện tên tự đặt, chuỗi ngày và XP) ---------- */
let LBD=null,lbTab='w',lbPushT=0,lbEdit=false;
function wkKey(){const d=new Date();const day=(d.getDay()+6)%7;return dayKey(addDays(Date.now(),-day))}
function weekXP(){const k0=wkKey();let s=0;for(const k in (S.log||{}))if(k>=k0)s+=((S.log[k]||{}).x||0);return Math.round(s)}
function lbCfg(){return S.set.lb||{}}
function lbCol(c){return FS.collection('boards').doc(c).collection('m')}
function lbMine(){return {n:String(lbCfg().n||'').slice(0,24),st:streakAlive()|0,xp:Math.round(S.xp||0),wx:weekXP(),wk:wkKey(),at:Date.now()}}
let lbLast='';
function lbPush(now){const c=lbCfg();if(!c.on||!c.c||!FS||!UID)return;clearTimeout(lbPushT);lbPushT=setTimeout(()=>{try{const m=lbMine(),sig=c.c+'|'+m.n+'|'+m.st+'|'+m.xp+'|'+m.wk;if(sig===lbLast)return;lbLast=sig;lbCol(c.c).doc(UID).set(m).catch(e=>{lbLast='';console.warn('lb',e)})}catch(e){}},now?0:120000)}
function newCode(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';const r=crypto.getRandomValues(new Uint32Array(6));for(const x of r)s+=A[x%A.length];return s}
let lbAt=0;
function lbCache(c){try{const o=JSON.parse(localStorage.getItem('vch-lb')||'null');if(o&&o.c===c&&o.u===UID&&Date.now()-o.t<300000){lbAt=o.t;return o.d}}catch(e){}return null}
async function lbLoad(force){const c=lbCfg();if(!c.on||!c.c||!FS||!UID)return;
  // mỗi lần tải bảng tốn 1 lượt đọc Firestore cho mỗi người trong nhóm, nên giữ kết quả 5 phút
  if(!force){const hit=lbCache(c.c);if(hit){LBD=hit;lbRender();return}}
  try{const q=await lbCol(c.c).limit(100).get();const k=wkKey();
  LBD=q.docs.map(d=>{const x=d.data()||{};return {id:d.id,n:String(x.n||'?').slice(0,24),st:x.st|0,xp:x.xp|0,wx:x.wk===k?(x.wx|0):0}});lbAt=Date.now();try{localStorage.setItem('vch-lb',JSON.stringify({c:c.c,u:UID,t:lbAt,d:LBD}))}catch(e){}}catch(e){console.warn('lb',e);LBD={err:1}}lbRender()}
function lbShare(c){return 'Vào nhóm học tiếng Trung của mình trên Vườn Chữ Hán nhé: mở vuon-chu-han.web.app, đăng nhập, vào Hồ sơ, mục Bảng xếp hạng nhóm, nhập mã '+c}
function lbRender(){const box=document.getElementById('lbx');if(!box)return;const c=lbCfg();const H='<h2>Bảng xếp hạng nhóm</h2>';
  if(!FS||!UID){box.innerHTML='<div class="box">'+H+'<p class="small">Đăng nhập tài khoản để thi đua với bạn bè: tạo nhóm, gửi mã nhóm cho bạn, rồi cùng xem chuỗi ngày và điểm XP của nhau.</p></div>';return}
  if(!c.on||lbEdit){box.innerHTML='<div class="box">'+H+'<p class="small">Thi đua trong một nhóm riêng với bạn bè. Bạn tự đặt tên hiển thị. Người trong nhóm chỉ thấy tên đó, chuỗi ngày và điểm XP của bạn, không thấy email hay từ bạn đang học. Bạn rời nhóm lúc nào cũng được.</p>'+
    '<label class="small" for="lbn">Tên hiển thị</label><input id="lbn" class="lbin" maxlength="24" value="'+esc(c.n||'')+'" placeholder="Ví dụ: Joe">'+
    (lbEdit?'<div class="btnrow"><button class="btn" id="lbsv">Lưu tên</button><button class="btn ghost" id="lbcx">Hủy</button></div>':
    '<div class="btnrow"><button class="btn" id="lbnew">Tạo nhóm mới</button></div><label class="small" for="lbc">Hoặc nhập mã nhóm bạn bè gửi</label><input id="lbc" class="lbin" maxlength="8" placeholder="Mã 6 ký tự" autocapitalize="characters">'+
    '<div class="btnrow"><button class="btn ghost" id="lbjoin">Vào nhóm</button></div>')+'<p class="small" id="lbm" role="status"></p></div>';
    const nm=()=>{const n=($('#lbn').value||'').replace(/\s+/g,' ').trim().slice(0,24);if(n.length<2){$('#lbm').textContent='Nhập tên hiển thị, ít nhất 2 ký tự.';return null}return n};
    if(lbEdit){$('#lbsv').onclick=()=>{const n=nm();if(!n)return;S.set.lb=Object.assign({},c,{n});S.set.upd=Date.now();lbEdit=false;save();lbPush(true);if(Array.isArray(LBD)){const me=LBD.find(x=>x.id===UID);if(me)me.n=n}lbRender()};$('#lbcx').onclick=()=>{lbEdit=false;lbRender()};return}
    const go=code=>{const n=nm();if(!n)return;if(!/^[A-Z2-9]{6}$/.test(code)){$('#lbm').textContent='Mã nhóm gồm 6 chữ hoặc số, ví dụ K7P2QX.';return}
      S.set.lb={on:true,n,c:code};S.set.upd=Date.now();save();lbPush(true);LBD=null;lbRender();setTimeout(()=>lbLoad(true),900)};
    $('#lbnew').onclick=()=>go(newCode());$('#lbjoin').onclick=()=>go(($('#lbc').value||'').trim().toUpperCase());return}
  let rows=Array.isArray(LBD)?LBD.filter(x=>x.id!==UID):[];const mine=lbMine();rows.push({id:UID,n:mine.n,st:mine.st,xp:mine.xp,wx:mine.wx});
  const key=lbTab==='w'?'wx':'xp';rows.sort((a,b)=>b[key]-a[key]||b.st-a.st);
  box.innerHTML='<div class="box">'+H+'<p class="small">Mã nhóm <b class="lbcode">'+esc(c.c)+'</b> · '+rows.length+' người · bạn tên <b>'+esc(c.n)+'</b></p>'+
    '<div class="chips lbt"><button data-lbt="w" class="'+(lbTab==='w'?'on':'')+'">XP tuần này</button><button data-lbt="a" class="'+(lbTab==='a'?'on':'')+'">Tổng XP</button></div>'+
    (LBD&&LBD.err?'<p class="small">Chưa tải được bảng của nhóm. Kiểm tra mạng rồi bấm Tải lại.</p>':LBD==null?'<p class="small">Đang tải bảng của nhóm…</p>':'')+
    '<div class="lbl">'+rows.map((r,i)=>'<div class="lbr'+(r.id===UID?' me':'')+'"><span class="lbk">'+(i+1)+'</span><span class="lbnm">'+esc(r.n)+(r.id===UID?' <small>(bạn)</small>':'')+'</span><span class="lbst" title="Chuỗi ngày">'+FLAME+r.st+'</span><b>'+r[key]+' XP</b></div>').join('')+'</div>'+
    '<div class="lbbtn"><button class="btn ghost" id="lbsh">Chép lời mời</button><button class="btn ghost" id="lbrf">Tải lại</button><button class="btn ghost" id="lbed">Đổi tên</button><button class="btn ghost" id="lblv">Rời nhóm</button></div></div>';
  document.querySelectorAll('[data-lbt]').forEach(b=>b.onclick=()=>{lbTab=b.dataset.lbt;lbRender()});
  $('#lbrf').onclick=()=>{if(Date.now()-lbAt<30000){toast('Bảng vừa được tải, thử lại sau ít giây nhé');return}lbPush(true);LBD=null;lbRender();setTimeout(()=>lbLoad(true),600)};$('#lbed').onclick=()=>{lbEdit=true;lbRender()};
  $('#lbsh').onclick=async()=>{const t=lbShare(c.c);try{await navigator.clipboard.writeText(t);toast('Đã chép lời mời có mã nhóm')}catch(e){prompt('Chép lời mời này',t)}};
  $('#lblv').onclick=async()=>{if(!confirm('Rời nhóm '+c.c+'? Tên và điểm của bạn sẽ biến mất khỏi bảng của nhóm.'))return;try{await lbCol(c.c).doc(UID).delete()}catch(e){}
    S.set.lb={on:false,n:c.n};S.set.upd=Date.now();save();LBD=null;lbRender()};
  if(LBD==null)lbLoad()}
/* ---------- lộ trình học mỗi ngày ---------- */
function pathCfg(){const s=S.set;return {on:s.pon!==false,lv:s.pl||4,by:s.pd||'2027-06-30',min:s.pm||120}}
function pathDays(by){const end=new Date(by+'T23:59:59').getTime();return Math.max(0,Math.ceil((end-Date.now())/864e5))}
function pathStats(){const c=pathCfg();const T=W.filter(w=>RK(w.lv)<=RK(c.lv));const pl=T.filter(w=>card(w.hz)).length,ms=T.filter(w=>stage(card(w.hz))>=4).length;
  const days=pathDays(c.by),reserve=Math.min(30,Math.floor(days*.2)),learn=Math.max(1,days-reserve);const rem=T.length-pl;const nw=rem?Math.max(5,Math.ceil(rem/learn)):0;
  let cur=c.lv;for(const l of HL.filter(l=>RK(l)<=RK(c.lv))){const ws=BYLV[l]||[];if(ws.length&&ws.filter(w=>card(w.hz)).length/ws.length<.9){cur=l;break}}
  let n7=0;for(let i=0;i<7;i++){const k=dayKey(Date.now()-i*864e5);n7+=((S.log||{})[k]||{}).n||0}const pace=n7/7;
  const eta=pace>0?Math.ceil(rem/pace):null;
  return {c,T:T.length,pl,ms,rem,days,reserve,learn,nw,cur,pace,eta,phase:days<=0?'het':days<=reserve||rem===0?'de':'hoc'}}
const PMOD={gr:['Ngữ pháp','1 điểm ngữ pháp',8],dict:['Chép chính tả','1 bài',10],p2:['Nghe hỏi đáp','10 câu',6],rd:['Đọc hiểu','1 bài',8],rf:['Phản xạ','10 câu',8],p3:['Nghe hội thoại','3 bài',8],wr:['Luyện viết','5 chữ',8]};
function pathPlan(){const d=today(),st=pathStats(),c=st.c;const sig=[c.lv,c.by,c.min,'v4'].join('|');
  if(!d.pp||d.pp.sig!==sig){const cn=counts();const due0=cn.due+cn.learn;const nw=st.phase==='hoc'?Math.min(40,st.nw):Math.min(10,st.nw);const items=[];let left=c.min;
    if(due0>0){const m=Math.max(3,Math.ceil(due0*7/60));items.push({k:'rev',n:due0,m});left-=m}
    if(nw>0){const m=Math.ceil(nw*.6);items.push({k:'new',n:nw,m});left-=m}
    const dow=new Date().getDay();const exL=pathExamLv(st);
    const exDue=exL&&(st.phase==='de'?(Math.floor(Date.now()/864e5)%2===0):dow===0);
    if(exDue&&left>=EXB[exL].min){const m=EXB[exL].min;items.push({k:'ex',n:1,m,L:exL});left-=m}
    else if(dow===0&&left>=10){items.push({k:'wk',n:1,m:10});left-=10}
    const cyc=c.lv>=2&&c.lv<=5||c.lv===8?['gr','dict','p2','wr','rd','rf','p3','wr','rd','rf','p2','dict','p3']:['gr','dict','p2','rd','rf','p3','rd','rf','p2','dict','p3'];const cnt={};let i=0;while(left>=6&&i<30){const k=cyc[i%cyc.length];i++;const m=PMOD[k][2];if(m>left)continue;cnt[k]=(cnt[k]||0)+1;left-=m}
    Object.keys(PMOD).forEach(k=>{if(cnt[k])items.push({k,n:cnt[k],m:cnt[k]*PMOD[k][2]})});
    d.pp={sig,lv:st.cur,items,start:{rev:d.rev||0,newc:d.newc||0}};d.bonusNew=Math.max(d.bonusNew||0,nw-S.set.newPer);save()}
  return d.pp}
function lvFrac(l){const ws=BYLV[l]||[];return ws.length?ws.filter(w=>card(w.hz)).length/ws.length:0}
function pathExamLv(st){const top=st.c.lv;for(const L of HL.filter(l=>RK(l)<=RK(top)).reverse()){if(!EXB[L]||lvFrac(L)<.8)continue;const best=Math.max(0,...[...Array(10)].map((_,i)=>((S.les||{})[exKey(L,i+1)]||{}).b||0));
    if(L===top&&st.phase==='de')return L;if(best<EXB[L].pass||(HNEXT(L)&&lvFrac(HNEXT(L))>=.8)||L===top)return best<EXB[L].pass||L===top?L:0;return 0}return 0}
function knownFrac(texts){let n=0,k=0;texts.forEach(t=>wordsIn(t).forEach(([h])=>{n++;if(card(h))k++}));return n?k/n:1}
function pickKnown(arr,kf,txt,c){const sc=arr.map(x=>({x,f:knownFrac(txt(x)),r:(S.les||{})[kf(x)]?1:0}));const good=sc.filter(o=>o.f>=.75);const use=(good.length>=c?good:sc).sort((a,b)=>a.r-b.r||b.f-a.f);return use.slice(0,c).map(o=>o.x)}
function pathDone(it){const d=today(),pp=d.pp;if(it.k==='rev'){const cn=counts();return cn.due+cn.learn===0||(d.rev||0)-(pp.start.rev||0)>=it.n}
  if(it.k==='new')return (d.newc||0)>=it.n;if(it.k==='ex')return (d.pm_ex||0)>=1;if(it.k==='wk')return (d.pm_wk||0)>=1;return (d['pm_'+it.k]||0)>=it.n}
function pathProg(it){const d=today();if(it.k==='rev')return Math.min(it.n,Math.max(0,(d.rev||0)-(d.pp.start.rev||0)));if(it.k==='new')return Math.min(it.n,d.newc||0);if(it.k==='ex')return Math.min(1,d.pm_ex||0);if(it.k==='wk')return Math.min(1,d.pm_wk||0);return Math.min(it.n,d['pm_'+it.k]||0)}
function pathLabel(it,lv){if(it.k==='rev')return ['Tưới cây','Ôn '+it.n+' từ đến hạn'];if(it.k==='new')return ['Gieo hạt mới',it.n+' từ mới'];if(it.k==='ex')return ['Thi thử','1 đề '+LVNAMES[it.L]+' (bạn đã gieo đủ từ cấp này)'];if(it.k==='wk')return ['Ôn tập tuần','1 vòng luyện từ yếu trong số từ đã học'];
  const p=PMOD[it.k];return [p[0],(it.n>1?it.n+' lượt × ':'')+p[1]+' · dùng từ bạn đã học']}
let pathBusy=0;
function pathGo(it,lv){if(it.k==='wk')return startRound('weak');if(it.k==='rev'||it.k==='new')return startRound(it.k==='new'&&counts().due+counts().learn===0?'new':undefined);
  if(it.k==='ex'){const L=it.L;let n=1,b=1e9;for(let i=1;i<=10;i++){const sc=(S.les||{})[exKey(L,i)];if(!sc){n=i;b=-1;break}if(sc.b<b){b=sc.b;n=i}}return startExam(L,n)}
  if(it.k==='dict'){const ls=LESSONS.filter(L=>RK(L.lv)<=RK(lv)&&L.ss.length&&!L.sup);const kn=L=>L.ws.filter(w=>card(w.hz)).length/Math.max(1,L.ws.length);
    const L=ls.find(L=>kn(L)>=.9&&lesScore(L).s==null)||ls.filter(L=>kn(L)>=.9).sort((a,b)=>(lesScore(a).s||0)-(lesScore(b).s||0))[0]||ls.sort((a,b)=>kn(b)-kn(a))[0];if(L)return startDict(L.key,'s');return}
  if(it.k==='wr')return loadWR().then(()=>wrSession(true)).catch(()=>toast('Chưa tải được dữ liệu'));
  if(it.k==='rf')return loadReflex().then(()=>startRf(lv)).catch(()=>toast('Chưa tải được dữ liệu'));
  if(it.k==='gr')return Promise.all([loadGram(),loadReflex()]).then(()=>openGram(grNext(Math.min(5,lv)))).catch(()=>toast('Chưa tải được dữ liệu'));
  if(pathBusy&&Date.now()-pathBusy<2500)return;pathBusy=Date.now();
  loadListen().then(()=>{if(it.k==='p2')return startP2(lv,pickKnown(shuffle(LIS.q2.filter(x=>RK(x.lv)<=RK(lv))),x=>'q-'+x.id,x=>[x.q[0],x.o[x.a][0]],10));
    if(it.k==='p3')return startP3(pickKnown(shuffle(LIS.q3.filter(x=>RK(x.lv)<=RK(lv))),x=>'d-'+x.id,x=>x.l.map(l=>l[1]),3));
    if(it.k==='rd')return loadRead().then(()=>{startRead(pickKnown(shuffle(RD.filter(x=>RK(x.lv)<=RK(lv))),x=>'r-'+x.id,x=>x.s.map(y=>y[0]),1)[0])})}).catch(()=>toast('Chưa tải được dữ liệu'))}
function pathInfo(){const st=pathStats();return st.phase==='het'?'Ngày đã đặt đã qua, hãy chọn ngày mới.':'Còn '+st.days+' ngày. Cần khoảng '+st.nw+' từ mới mỗi ngày ('+st.rem+' từ '+LVNAMES[st.c.lv]+' trở xuống chưa gieo), '+st.reserve+' ngày cuối để luyện đề.'}
function pathCard(){const c=pathCfg();if(!c.on)return '';const st=pathStats();const pp=pathPlan();const its=pp.items;const done=its.filter(pathDone);
  const tm=its.reduce((a,x)=>a+x.m,0),dm=done.reduce((a,x)=>a+x.m,0);const nx=its.find(x=>!pathDone(x));
  const head=st.phase==='het'?'Đã qua ngày thi đã đặt. Đặt ngày mới trong Cài đặt.':LVNAMES[c.lv]+' trước '+c.by.split('-').reverse().join('/')+' · còn '+st.days+' ngày';
  return '<div class="box path"><div class="ph"><div><h2>Lộ trình hôm nay</h2><div class="small">'+esc(head)+'</div></div>'+ringSVG(tm?dm/tm:1)+'</div>'+
  '<div class="small">Đã làm '+done.length+'/'+its.length+' bước · khoảng '+dm+'/'+tm+' phút · '+(st.phase==='de'?'giai đoạn luyện đề':'đang học '+LVNAMES[pp.lv])+'</div>'+
  its.map((it,i)=>{const dn=pathDone(it),[t,s]=pathLabel(it,pp.lv);return '<button class="pstep'+(dn?' done':'')+'" data-pi="'+i+'"><span class="tick">'+(dn?'✓':'')+'</span><span class="pt">'+esc(t)+'<small>'+esc(s)+' · ~'+it.m+' phút'+(dn||it.k==='ex'?'':' · '+pathProg(it)+'/'+it.n)+'</small></span></button>'}).join('')+
  (nx?'<button class="btn" id="pgo" style="width:100%;margin-top:10px">Làm bước tiếp: '+esc(pathLabel(nx,pp.lv)[0])+'</button>':'<div class="dfb good" style="margin-top:10px"><h3>Xong lộ trình hôm nay</h3><div class="small">Bạn đã đủ tiến độ cho hôm nay. Giờ bạn tự chọn module bất kỳ để học thêm.</div></div>')+
  '<button class="btn ghost sm" id="pmore" style="width:100%;margin-top:8px">Xem tiến độ cả lộ trình</button></div>'}
function bindPath(){const pp=today().pp;if(!pp)return;document.querySelectorAll('[data-pi]').forEach(b=>b.onclick=()=>pathGo(pp.items[+b.dataset.pi],pp.lv));
  const g=$('#pgo');if(g)g.onclick=()=>{const it=pp.items.find(x=>!pathDone(x));if(it)pathGo(it,pp.lv)};const m=$('#pmore');if(m)m.onclick=pathSheet}
function pathSheet(){const st=pathStats(),c=st.c;const sh=document.createElement('div');sh.className='sheet';
  const etaD=st.eta!=null?dayKey(Date.now()+st.eta*864e5).split('-').reverse().join('/'):null;const ok=st.eta!=null&&st.eta<=st.learn;
  const lvRows=[];for(let l=1;l<=c.lv;l++){const ws=BYLV[l]||[];const p=ws.filter(w=>card(w.hz)).length,m=ws.filter(w=>stage(card(w.hz))>=4).length;lvRows.push('<div class="exbar"><span>'+LVNAMES[l]+'</span><div class="bar"><i style="width:'+(ws.length?p/ws.length*100:0)+'%"></i></div><b>'+Math.round(ws.length?p/ws.length*100:0)+'%</b><small>'+p+'/'+ws.length+'</small></div>')}
  const exs=[];for(let l=1;l<=Math.min(5,c.lv);l++){const sc=[...Array(10)].map((_,i)=>(S.les||{})[exKey(l,i+1)]).filter(Boolean);if(sc.length)exs.push(LVNAMES[l]+': '+sc.length+' đề, cao nhất '+Math.max(...sc.map(x=>x.b))+'/'+EXB[l].sec.length*100)}
  sh.innerHTML='<div class="in"><h2>Lộ trình '+LVNAMES[c.lv]+'</h2><p class="small">Thi trước '+c.by.split('-').reverse().join('/')+' · '+c.min+' phút mỗi ngày · đổi trong Cài đặt</p>'+
  '<div class="stats"><div class="stat"><b>'+st.pl+'</b><span>/'+st.T+' từ đã gieo</span></div><div class="stat"><b>'+st.ms+'</b><span>từ đã vững</span></div><div class="stat"><b>'+st.days+'</b><span>ngày còn lại</span></div></div>'+
  '<p>Cần gieo khoảng <b>'+st.nw+' từ mới mỗi ngày</b> trong '+st.learn+' ngày học, rồi dành '+st.reserve+' ngày cuối để ôn và luyện đề '+LVNAMES[c.lv]+'.</p>'+
  '<p class="small">'+(st.pace>0?'7 ngày qua bạn gieo trung bình '+(Math.round(st.pace*10)/10)+' từ/ngày. '+(ok?'Với nhịp này bạn gieo xong vào khoảng '+etaD+', kịp kế hoạch.':'Với nhịp này phải tới khoảng '+etaD+' mới gieo xong, chậm hơn kế hoạch. Làm đủ lộ trình mỗi ngày để bắt kịp.'):'Chưa có số liệu 7 ngày qua. Làm lộ trình mỗi ngày để có dự báo.')+'</p>'+
  '<h3>Từ vựng theo cấp</h3>'+lvRows.join('')+(exs.length?'<h3>Thi thử</h3><div class="small">'+exs.map(esc).join('<br>')+'</div>':'')+
  '<h3>Mỗi ngày gồm</h3><div class="small">Tưới hết từ đến hạn, gieo đủ từ mới, rồi các bài nghe, đọc, chép chính tả và phản xạ ở cấp bạn đang học cho đủ thời gian. Bài nghe, đọc và chép chính tả được chọn theo từ bạn đã gieo. Đề thi thử chỉ được xếp vào Chủ nhật khi bạn đã gieo từ 80% từ của cấp đó; trước đó Chủ nhật là một vòng ôn từ yếu. Trong '+st.reserve+' ngày cuối, cứ 2 ngày làm một đề '+LVNAMES[c.lv]+'.</div>'+
  '<div class="btnrow"><button class="btn ghost" id="pc">Đóng</button></div></div>';document.body.appendChild(sh);sh.onclick=e=>{if(e.target===sh)sh.remove()};sh.querySelector('#pc').onclick=()=>sh.remove()}
/* ---------- luyện đề HSK (đề tự soạn theo cấu trúc HSK 2.0) ---------- */
let EX=null,exLv=0,EXT=null;
const EXB={
 1:{min:35,pass:120,sec:[['L','Nghe',[['lw',5],['lq',5],['lp',5],['lm',5]]],['R','Đọc',[['rw',5],['rm',5],['rq',5],['rf',5]]]]},
 2:{min:55,pass:180,sec:[['L','Nghe',[['lsp',5],['lp',10],['ld',10]]],['R','Đọc',[['rm',5],['rf',5],['rt',10],['rq',5]]],['W','Viết',[['wc',5],['wp',5]]]]},
 3:{min:78,pass:180,sec:[['L','Nghe',[['lp',10],['ltf',10],['ld',10]]],['R','Đọc',[['rq',10],['rf',10],['rp',10]]],['W','Viết',[['wc',5],['wp',5]]]]},
 4:{min:80,pass:180,sec:[['L','Nghe',[['ls',14],['lpq',18]]],['R','Đọc',[['rf',10],['rp',15],['rc',7]]],['W','Viết',[['wp',5],['we',1]]]]},
 5:{min:105,pass:180,sec:[['L','Nghe',[['ls',19],['lpq',16]]],['R','Đọc',[['rf',10],['rc',10],['rp',15]]],['W','Viết',[['we',2]]]]},
 8:{min:120,pass:180,sec:[['L','Nghe',[['ls',8],['lpq',32]]],['R','Đọc',[['rf',10],['rc',10],['rp',20]]],['W','Viết',[['we',2]]]]}};
const EXWT={we:5};const EXMIN={4:80,5:100,8:120};
const EXK={lw:'Nghe từ, đúng hay sai',lp:'Nghe câu, chọn hình',lm:'Nghe câu, chọn nghĩa',lq:'Nghe hỏi, chọn câu đáp',ld:'Nghe hội thoại',ltf:'Nghe câu, phán đoán đúng sai',
 rw:'Nhìn hình, đúng hay sai',rm:'Đọc câu, chọn nghĩa',rq:'Chọn câu đáp phù hợp',rf:'Chọn từ điền chỗ trống',rt:'Đọc câu, phán đoán đúng sai',ro:'Sắp xếp thứ tự câu',rp:'Đọc đoạn văn',
 wo:'Sắp xếp thành câu',wc:'Nhìn pinyin viết chữ',wt:'Viết câu theo nghĩa',
 lsp:'Nghe câu, đúng hay sai với hình',ls:'Nghe hội thoại ngắn, trả lời câu hỏi',lpq:'Nghe đoạn văn, trả lời câu hỏi',rc:'Chọn từ điền vào đoạn văn',wp:'Nhìn hình, viết câu với từ cho sẵn',we:'Viết đoạn văn ngắn'};
const EXTIP={lw:'Nghe kỹ thanh điệu: nhiều từ chỉ khác nhau ở thanh. Lặp lại từ trong đầu trước khi nhìn hình.',
 lp:'Trước khi nghe, nhìn nhanh 3 hình và đoán từ tiếng Trung của từng hình, rồi chờ nghe đúng từ đó.',
 lm:'Bắt từ khóa (ai, làm gì, khi nào) thay vì cố dịch từng chữ. Loại đáp án có chi tiết không khớp.',
 lq:'Chú ý từ để hỏi: 什么 hỏi cái gì, 哪儿 hỏi nơi, 几/多少 hỏi số, 什么时候 hỏi thời gian, 为什么 hỏi lý do. Câu đáp phải trả lời đúng loại câu hỏi đó.',
 ld:'Đọc trước câu hỏi và đáp án trước khi nghe. Đề hay hỏi lượt nói cuối, và hay đặt bẫy bằng chi tiết được nhắc đến nhưng bị đổi ý.',
 ltf:'So từng ý của câu ★ với câu nghe được. Chỉ cần một chi tiết khác (người, số, thời gian, phủ định 不/没) là sai.',
 rw:'Nhớ từ qua hình ảnh: khi ôn trong vườn, hình dung đồ vật thay vì chỉ nhớ nghĩa tiếng Việt.',
 rm:'Tìm động từ chính và chủ ngữ trước, rồi mới xét trạng ngữ. Đáp án sai thường đổi một chi tiết nhỏ.',
 rq:'Đọc câu hỏi, xác định nó cần loại thông tin gì, rồi tìm câu đáp chứa đúng loại thông tin đó.',
 rf:'Đọc cả câu trước khi chọn. Xét vị trí chỗ trống: trước danh từ thường là động từ hoặc lượng từ, sau 很 thường là tính từ.',
 rt:'Đối chiếu từng chi tiết của câu ★ với câu gốc, đặc biệt là số lượng, thời gian và từ phủ định.',
 ro:'Tìm câu mở đầu (thường có chủ ngữ đầy đủ, không bắt đầu bằng 但是, 所以, 然后, 他). Sau đó nối các cặp từ nối như 因为…所以…, 虽然…但是….',
 rp:'Đọc câu hỏi trước, rồi tìm đoạn chứa từ khóa. Đáp án đúng thường diễn đạt lại ý trong bài bằng từ khác.',
 wo:'Xếp theo khung: Chủ ngữ + Thời gian + Nơi chốn + Động từ + Tân ngữ. Trạng từ (都, 也, 很, 已经) đứng trước động từ.',
 wc:'Nhìn pinyin và nghĩa của cả câu để đoán từ, rồi viết chữ. Ôn chữ hay quên bằng viết tay trong Từ điển.',
 wt:'Dùng đúng từ được cho, viết câu đơn giản và chắc chắn đúng ngữ pháp trước, rồi mới thêm chi tiết.',
 lsp:'Nghe cả câu, rồi so với hình: chỉ cần một chi tiết không khớp (người, đồ vật, hành động) là Sai.',
 ls:'Đọc lướt 4 đáp án trước khi nghe để biết cần bắt thông tin gì. Câu hỏi thường rơi vào lượt nói cuối.',
 lpq:'Đoạn văn chỉ nghe một lần. Đọc trước các đáp án, nghe ý chính ở câu đầu và câu cuối, ghi nhanh con số và lý do.',
 rc:'Đọc cả câu có chỗ trống, xét từ loại cần điền (động từ, danh từ, liên từ). Điền từ chắc chắn trước, loại dần các từ còn lại.',
 wp:'Dùng đúng từ cho sẵn, tả đúng hình. Câu đơn giản và đúng ngữ pháp tốt hơn câu dài mà sai.',
 we:'Dàn ý 3 phần: mở (chuyện gì), thân (diễn biến, lý do), kết (cảm nghĩ). Dùng đủ các từ cho sẵn và viết đủ số chữ.'};
function seedRng(s){let h=2166136261;for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return ()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}
function sShuf(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function slice10(pool,n,c,seed){if(!pool.length)return [];const p=sShuf(pool,seedRng(seed));const out=[];for(let i=0;i<c;i++)out.push(p[(n*c+i)%p.length]);return out}
function slice10u(pool,n,c,seed,key){if(!pool.length)return [];const p=sShuf(pool,seedRng(seed));const out=[],seen=new Set();for(let i=0;i<p.length&&out.length<c;i++){const x=p[(n*c+i)%p.length];const k=key(x);if(seen.has(k))continue;seen.add(k);out.push(x)}for(let i=0;out.length<c&&i<c;i++)out.push(p[(n*c+i)%p.length]);return out}
const exPunct=/[。！？，、；：“”"…!?,.\s]/g;
function exWords(L,need){const a=(BYLV[L]||[]).filter(need),b=L>1?(BYLV[HL[HL.indexOf(L)-1]]||[]).filter(need):[];return a.concat(b.filter((x,i)=>i%2===0))}
const EX_NOFILL=/^(希望|觉得|认为|喜欢|想|要|打算|决定|同意|知道|以为|担心|怕|害怕|开始|继续|准备|愿意|需要|应该|可以|能|会|敢|爱|习惯|记得|忘记|忘|发现|感觉|感到|相信|建议|允许|注意|学习|学|试|努力|坚持|希望|计划|记|讨厌|适合|必须|得|让|叫|请|帮|帮助|受到|加以|进行|结束|停止|禁止|负责|提醒|要求|鼓励|表示|说明|证明|接着|来得及|来不及)$|(今天|明天|昨天|现在|以前|以后|后来|最近|时候|周末|星期.|晚上|早上|上午|下午|中午|年|月|天|夜|刚才|当时|将来|过去|从前|平时|那时|小时候)$/;
function posOf(h){const v=POS&&POS[h];return v?v.split(','):null}
function exDis(pool,w,r,k,bad){const out=[],seen=new Set([w.hz]);for(const x of sShuf(pool,r)){if(out.length>=k)break;if(seen.has(x.hz)||(bad&&bad(x)))continue;seen.add(x.hz);out.push(x)}return out}
function exChunks(zh,L){const s=zh.replace(/[。！？!?]+$/,'');const tok=[];let i=0;while(i<s.length){if(/[，、]/.test(s[i])&&tok.length){tok[tok.length-1]+=s[i];i++;continue}let hit=s[i];for(let n=Math.min(6,s.length-i);n>=2;n--){const k=s.slice(i,i+n);if(IDX[k]){hit=k;break}}tok.push(hit);i+=hit.length}
  const want=L<=3?5:L===4?5:6;while(tok.length>want){let bi=0,bl=1e9;for(let j=0;j<tok.length-1;j++){const l=tok[j].length+tok[j+1].length;if(l<bl&&!/[，、]$/.test(tok[j])){bl=l;bi=j}}tok.splice(bi,2,tok[bi]+tok[bi+1])}return tok}
function buildExam(L,n){const r=seedRng('ex'+L+'-'+n),bp=EXB[L],pages=[];const sd=k=>'hsk'+L+k;
  const em=w=>w.em&&w.ex&&w.exv,emW=exWords(L,em),exW=exWords(L,w=>w.ex&&w.exv&&w.ex.length>=4);
  const q2=(LIS.q2||[]).filter(x=>RK(x.lv)<=RK(L)&&(L>=3||RK(x.lv)>=RK(L)-1)),q3=(LIS.q3||[]).filter(x=>RK(x.lv)<=RK(L)&&RK(x.lv)>=Math.max(1,RK(L)-2)),rds=(RD||[]).filter(x=>RK(x.lv)<=RK(L)&&RK(x.lv)>=Math.max(1,RK(L)-2));
  const rfs=(RF||[]).filter(x=>x.lv===L||(L>1&&RK(x.lv)===RK(L)-1));
  const rfByK={};rfs.forEach(x=>(rfByK[x.k]||(rfByK[x.k]=[])).push(x));
  const tf=(w,kind)=>{const truth=r()<.5;let st=w.exv;if(!truth){const alt=(rfByK[w.hz]||[]).filter(x=>x.zh!==w.ex&&x.vi!==w.exv);st=alt.length?alt[Math.floor(r()*alt.length)].vi:exDis(exW,w,r,1)[0].exv}return {k:kind,w,st,ans:truth?0:1,opts:['Đúng','Sai']}};
  for(const [sec,sname,parts] of bp.sec)for(const [k,c] of parts){
    if(k==='lw'||k==='rw')slice10(emW,n,c,sd(k)).forEach(w=>{const t=r()<.5;const o=t?w:exDis(emW,w,r,1,x=>x.em===w.em)[0];pages.push({sec,qs:[{k,w,show:o,ans:t?0:1,opts:['Đúng','Sai']}]})});
    else if(k==='lp')slice10(emW,n,c,sd(k)).forEach(w=>{const ds=exDis(emW,w,r,2,x=>x.em===w.em||w.ex.includes(x.hz));const o=sShuf([w,...ds],r);pages.push({sec,qs:[{k,w,cards:o,ans:o.indexOf(w)}]})});
    else if(k==='lsp')slice10(emW.filter(w=>w.ex.length>=4),n,c,sd(k)).forEach(w=>{const t=r()<.5;const o=t?w:exDis(emW,w,r,1,x=>x.em===w.em)[0];pages.push({sec,qs:[{k,w,show:o,ans:t?0:1,opts:['Đúng','Sai']}]})});
    else if(k==='ls'){const pairs=[];q3.filter(x=>RK(x.lv)>=RK(L)-1).forEach(x=>x.qs.forEach((y,i)=>pairs.push({x,y,i})));slice10u(pairs,n,c,sd(k),e=>e.y.q[0]).forEach(({x,y})=>pages.push({sec,au:x,qs:[{k,x,y,ans:y.a,opts:y.o.map(o=>o[0])}]}))}
    else if(k==='lpq'){const lp=(LIS.p||[]).filter(p=>p.qs&&p.qs.length&&RK(p.lv)<=RK(L)&&RK(p.lv)>=RK(L)-1);let left=c;for(const p of slice10(lp,n,Math.ceil(c/2),sd(k))){if(left<=0)break;const qs=p.qs.slice(0,Math.min(p.qs.length,left)).map(y=>({k,lp:p,y,ans:y.a,opts:y.o.map(o=>o[0])}));left-=qs.length;pages.push({sec,lp:p,qs})}}
    else if(k==='rc'){let left=c;const cz=rcPool(L),usedW=new Set();for(const z of slice10(cz,n,Math.ceil(c/4)+2,sd(k))){if(left<=0)break;const zb=z.bl.filter(b=>!usedW.has(b.w));if(zb.length<2)continue;const m=Math.min(left,zb.length,L>=5?5:4);const bl=zb.slice(0,m);bl.forEach(b=>usedW.add(b.w));const bank=sShuf(bl.map(b=>b.w).concat(z.extra?[z.extra]:[]),r);
        const qs=bl.map(b=>({k,z,b,w:IDX[b.w],opts:bank,ans:bank.indexOf(b.w),tt:[z.s[b.i][0]]}));left-=qs.length;pages.push({sec,cz:{z,bl},qs})}}
    else if(k==='wp'){const ec={};W.forEach(w=>{if(w.em)ec[w.em]=(ec[w.em]||0)+1});slice10(emW.filter(w=>(w.lv===L||RK(w.lv)===RK(L)-1)&&ec[w.em]<=2),n,c,sd(k)).forEach(w=>pages.push({sec,qs:[{k,w,wt:1}]}))}
    else if(k==='we'){const src=rds.filter(p=>p.lv===L||RK(p.lv)===RK(L)-1).concat((LIS.p||[]).filter(p=>p.lv===L));slice10(src,n,c,sd(k)).forEach(p=>{const kw=weKeys(p,L,r);pages.push({sec,qs:[{k,ps:p,kw,wt:EXWT.we,min:EXMIN[L]||80,tt:p.s.slice(0,2).map(s=>s[0])}]})})}
    else if(k==='lm'||k==='rm')slice10(exW,n,c,sd(k)).forEach(w=>{const ds=exDis(exW,w,r,3,x=>x.exv===w.exv);const o=sShuf([w,...ds],r);pages.push({sec,qs:[{k,w,opts:o.map(x=>x.exv),ans:o.indexOf(w)}]})});
    else if(k==='ltf'||k==='rt')slice10(exW,n,c,sd(k)).forEach(w=>pages.push({sec,qs:[tf(w,k)]}));
    else if(k==='lq'||k==='rq')slice10(q2,n,c,sd(k)).forEach(x=>pages.push({sec,qs:[{k,x,ans:x.a,opts:x.o.map(o=>o[0])}]}));
    else if(k==='rf'){const pool=exW.filter(w=>w.ex.split(w.hz).length===2&&w.ex.replace(exPunct,'').length>=(L<=1?5:7));slice10(pool,n,c,sd(k)).forEach(w=>{const base=x=>w.ex.includes(x.hz)||x.hz.includes(w.hz)||w.hz.includes(x.hz)||Math.abs(x.hz.length-w.hz.length)>1;const pw=posOf(w.hz),st=w.ex.indexOf(w.hz)===0;let ds=exDis((BYLV[w.lv]||[]),w,r,3,x=>{if(base(x))return true;const px=posOf(x.hz);if(!px||!pw)return true;if(px.some(t=>pw.includes(t)))return true;if(px.some(t=>'副连代介助'.includes(t))||EX_NOFILL.test(x.hz))return true;return false});if(ds.length<3)ds=ds.concat(exDis((BYLV[w.lv]||[]),w,r,3-ds.length,x=>base(x)||ds.includes(x)));const o=sShuf([w,...ds],r);pages.push({sec,qs:[{k,w,opts:o.map(x=>x.hz),ans:o.indexOf(w)}]})})}
    else if(k==='ld'){let left=c;const ds=slice10(q3,n,Math.ceil(c/3)+3,sd(k)),seenQ=new Set();for(const x of ds){if(left<=0)break;const qs=x.qs.filter(y=>!seenQ.has(y.q[0])).slice(0,Math.min(3,left)).map(y=>({k,x,y,ans:y.a,opts:y.o.map(o=>o[0])}));qs.forEach(q=>seenQ.add(q.y.q[0]));if(!qs.length)continue;left-=qs.length;pages.push({sec,au:x,qs})}}
    else if(k==='rp'){let left=c;const cap=L>=5?3:L>=3?2:5;const ps=slice10(rds,n,Math.ceil(c/cap)+1,sd(k));for(const p of ps){if(left<=0)break;const qs=sShuf(p.qs,r).slice(0,Math.min(cap,left)).map(y=>({k,p,y,ans:y.a,opts:y.o.map(o=>o[0])}));left-=qs.length;pages.push({sec,psg:p,qs})}}
    else if(k==='ro'){const wins=[];(LIS.p||[]).filter(p=>RK(p.lv)<=RK(L)&&RK(p.lv)>=RK(L)-2).forEach(p=>{for(let i=0;i+3<=p.s.length;i+=3)wins.push({ss:p.s.slice(i,i+3).map(s=>[s[0],s[1],s[2]]),src:p.t})});rds.forEach(p=>{for(let i=0;i+3<=p.s.length;i+=3)wins.push({ss:p.s.slice(i,i+3).map(s=>[s[0],s[1],'']),src:p.t})});
      slice10(wins.filter(w=>w.ss.every(s=>s[0].length>=5)),n,c,sd(k)).forEach(w=>{const lab=sShuf([0,1,2],r);const shown=lab.map(i=>w.ss[i]);const corr=[0,1,2].map(i=>'ABC'[lab.indexOf(i)]).join('');
        const perms=['ABC','ACB','BAC','BCA','CAB','CBA'].filter(p=>p!==corr);const o=sShuf([corr,...sShuf(perms,r).slice(0,3)],r);pages.push({sec,qs:[{k,win:w,shown,opts:o,ans:o.indexOf(corr)}]})})}
    else if(k==='wo'){const lim=L<=3?[6,14]:L===4?[8,18]:[10,24];const pool=rfs.filter(x=>x.lv===L&&x.zh.replace(exPunct,'').length>=lim[0]&&x.zh.replace(exPunct,'').length<=lim[1]&&!/[“”"]/.test(x.zh));
      slice10(pool,n,c,sd(k)).forEach(x=>{const ch=exChunks(x.zh,L);let o=sShuf(ch.map((t,i)=>i),r);for(let t=0;t<5&&o.every((v,i)=>v===i);t++)o=sShuf(o,r);pages.push({sec,qs:[{k,x,ch,ord:o,pick:[]}]})})}
    else if(k==='wc'){const pool=exWords(L,w=>w.hz.length===1&&w.ex&&w.ex.split(w.hz).length===2&&!/\s/.test(w.py));slice10(pool,n,c,sd(k)).forEach(w=>pages.push({sec,qs:[{k,w}]}))}
    else if(k==='wt')slice10(rfs.filter(x=>x.lv===L&&x.zh.replace(exPunct,'').length>=7),n,c,sd(k)).forEach(x=>pages.push({sec,qs:[{k,x}]}));
  }
  let no=0;pages.forEach(p=>p.qs.forEach(q=>{q.no=++no;q.sec=p.sec;q.u=null}));return pages}
function rcPool(L){const out=[];(RD||[]).filter(p=>RK(p.lv)<=RK(L)&&RK(p.lv)>=RK(L)-1).forEach(p=>{const bl=[],used=new Set();p.s.forEach((s,i)=>{if(bl.length>=6||i===0)return;const ws=wordsIn(s[0]).map(x=>x[0]).filter(h=>h.length>=2&&IDX[h]&&IDX[h].lv>=2&&RK(IDX[h].lv)<=RK(L)&&!used.has(h)&&s[0].split(h).length===2&&p.s.filter(t=>t[0].includes(h)).length===1);if(ws.length){const h=ws.sort((a,b)=>RK(IDX[b].lv)-RK(IDX[a].lv)||b.length-a.length)[0];used.add(h);bl.push({i,w:h})}});
    if(bl.length>=3){const cand=(BYLV[L]||[]).filter(w=>w.hz.length>=2&&!used.has(w.hz)&&!p.s.some(t=>t[0].includes(w.hz)));out.push({p,s:p.s,bl,extra:cand.length?cand[(p.id.length*7+bl.length)%cand.length].hz:null})}});return out}
function weKeys(p,L,r){const seen=new Set(),c=[];p.s.forEach(s=>wordsIn(s[0]).forEach(([h])=>{if(h.length>=2&&IDX[h]&&RK(IDX[h].lv)<=RK(L)&&IDX[h].lv>=2&&!seen.has(h)){seen.add(h);c.push(h)}}));return sShuf(c,r).slice(0,L>=5?5:4)}
function exWriteScore(q){const u=normHz(q.u||'');if(!u)return 0;const cover=(()=>{const hit=wordsIn(u).reduce((a,[h])=>a+h.length,0);return hit/u.length})();
  if(q.k==='wp'){const need=EX.L<=2?4:EX.L===3?5:6;const has=u.includes(q.w.hz);q.why=[has?'':'chưa dùng từ '+q.w.hz,u.length>=need?'':'câu ngắn hơn '+need+' chữ',cover>=.8?'':'có chữ hoặc từ lạ'].filter(Boolean);return has&&u.length>=need&&cover>=.8?1:has?.5:0}
  const kwHit=q.kw.filter(h=>u.includes(h)).length/Math.max(1,q.kw.length);const len=Math.min(1,u.length/q.min);q.why=[u.length>=q.min?'':'mới '+u.length+'/'+q.min+' chữ',kwHit>=1?'':'thiếu từ: '+q.kw.filter(h=>!u.includes(h)).join('、'),cover>=.85?'':'có chữ hoặc từ lạ'].filter(Boolean);
  return Math.round((len*.4+kwHit*.4+(cover>=.85?.2:cover>=.7?.1:0))*10)/10}
let POS=null;function loadPOS(){if(POS)return Promise.resolve(POS);return dataFetch('data/pos.json').then(r=>r.json()).then(j=>POS=j).catch(()=>POS={})}
function exNeed(L){return Promise.all([loadListen(),loadRead(),loadReflex(),loadPOS()])}
function exKey(L,n){return 'e'+L+'-'+n}
function renderExam(){if(!exLv)exLv=pickLv(HL.filter(l=>EXB[l]));
  const bp=EXB[exLv];const tot=bp.sec.reduce((a,s)=>a+s[2].reduce((b,p)=>b+p[1],0),0);const max=bp.sec.length*100;
  const rows=[...Array(10)].map((_,i)=>{const sc=(S.les||{})[exKey(exLv,i+1)];return '<button class="lrow" data-ex="'+(i+1)+'"><span>Đề '+(i+1)+'<small>'+(sc?'Lần gần nhất '+sc.s+' · đã làm '+sc.n+' lần':'Chưa làm')+'</small></span><b class="'+(sc?(sc.b>=bp.pass?'pass':'fail'):'')+'">'+(sc?sc.b+'/'+max:'Mới')+'</b></button>'}).join('');
  $('#app').innerHTML=topBar()+segBar('exam')+'<section class="hero"><h1>Luyện đề HSK</h1><p>Mỗi cấp có 10 đề tự soạn theo cấu trúc đề HSK 3.0 (thi từ 12/2026): đủ phần thi, số câu, thời gian và điểm đỗ. Chỗ đề thật dùng tranh thì đề ở đây dùng hình biểu tượng. Nộp bài xong có điểm từng phần, đáp án, lời giải và gợi ý ôn.</p></section>'+
  '<div class="chips">'+HL.filter(l=>EXB[l]).map(l=>'<button data-el="'+l+'" class="'+(l===exLv?'on':'')+'">'+LVNAMES[l]+'</button>').join('')+'</div>'+
  '<div class="box"><h2>Cấu trúc đề '+LVNAMES[exLv]+'</h2><div class="small">'+tot+' câu · '+bp.min+' phút · đỗ từ '+bp.pass+'/'+max+' điểm · mỗi bài nghe được nghe '+(exLv<=3?'2 lần':'1 lần')+'</div>'+
  bp.sec.map(([s,nm,parts])=>'<div class="exsec"><b>'+nm+'</b> ('+parts.reduce((b,p)=>b+p[1],0)+' câu, 100 điểm): '+parts.map(p=>esc(EXK[p[0]])+' '+p[1]).join(' · ')+'</div>').join('')+'</div>'+
  '<div class="box">'+rows+'</div>';
  bindSeg();document.querySelectorAll('[data-el]').forEach(b=>b.onclick=()=>{exLv=+b.dataset.el;renderExam()});
  document.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>startExam(exLv,+b.dataset.ex))}
function startExam(L,n){ctx();$('#game').classList.remove('hide');document.body.style.overflow='hidden';$('#game').innerHTML='<div class="gwrap"><p class="small" style="margin:40px 0;text-align:center">Đang chuẩn bị đề…</p></div>';
  exNeed(L).then(()=>{const pages=buildExam(L,n);EX={L,n,pages,pi:0,tok:(TOKN+=1000),done:false,plays:{},py:L<=2,end:Date.now()+EXB[L].min*60000,grid:false};clearInterval(EXT);EXT=setInterval(exTick,1000);showExam()}).catch(()=>{$('#game').innerHTML='<div class="gwrap"><p style="margin:40px 0">Chưa tải được dữ liệu đề. Kiểm tra mạng rồi thử lại.</p><button class="btn" id="qx">Đóng</button></div>';$('#qx').onclick=quitExam})}
function exTick(){if(!EX||EX.done){clearInterval(EXT);return}const left=EX.end-Date.now();const t=$('#etm');if(t){const m=Math.max(0,Math.floor(left/60000)),s=Math.max(0,Math.floor(left/1000)%60);t.textContent=m+':'+String(s).padStart(2,'0');t.classList.toggle('warn',left<300000)}if(left<=0){toast('Hết giờ, bài được nộp tự động');submitExam()}}
function exAll(){return EX.pages.flatMap(p=>p.qs)}
function exClips(p){const q=p&&p.qs&&p.qs[0];if(!q)return [];if(q.k==='lw')return [q.w.hz];if(q.k==='lp'||q.k==='lm'||q.k==='ltf'||q.k==='lsp')return [q.w.ex];if(q.k==='lpq')return p.lp.s.map(s=>s[0]).concat(p.qs.map(y=>y.y.q[0]));if(q.k==='lq')return [q.x.q[0]];if((q.k==='ld'||q.k==='ls')&&p.au)return p.au.l.map(l=>(l[4]?'M|':'')+l[1]);return []}
async function exPlay(){const p=EX.pages[EX.pi];prefetch(exClips(p).concat(exClips(EX.pages[EX.pi+1])));const lim=EX.L<=3?2:1;const k=EX.pi;if(!EX.done&&(EX.plays[k]||0)>=lim){toast('Đã nghe đủ '+lim+' lần như đề thật');return}
  if(!EX.done)EX.plays[k]=(EX.plays[k]||0)+1;const tok=EX.tok=(EX.tok||0)+1;const b=$('#eplay');if(b)b.classList.add('playing');exPlayInfo();
  const q=p.qs[0];try{if(q.k==='lw')await say(q.w.hz);else if(q.k==='lp'||q.k==='lm'||q.k==='ltf'||q.k==='lsp')await say(q.w.ex);
    else if(q.k==='lpq'){for(const s of p.lp.s){if(!EX||EX.tok!==tok)break;await say(s[0]);await sleep(350)}for(const y of p.qs){if(!EX||EX.tok!==tok)break;await sleep(700);await say(y.y.q[0])}}else if(q.k==='lq')await say(q.x.q[0]);
    else if(q.k==='ld'||q.k==='ls'){for(const l of p.au.l){if(!EX||EX.tok!==tok)break;await say((l[4]?'M|':'')+l[1]);await sleep(400)}}}catch(e){}
  if(EX&&EX.tok===tok){const b2=$('#eplay');if(b2)b2.classList.remove('playing')}}
function exPlayInfo(){const lim=EX.L<=3?2:1,u=EX.plays[EX.pi]||0;const i=$('#eplayn');if(i)i.textContent=EX.done?'Nghe lại':'Đã nghe '+u+'/'+lim+' lần'}
function exQHTML(q){const done=EX.done,py=EX.py;const pyS=t=>py&&t?'<small class="py">'+esc(t)+'</small>':'';
  const opt=(labels,sub)=>'<div class="p3o exo">'+labels.map((t,j)=>'<button data-q="'+q.no+'" data-o="'+j+'" class="'+(q.u===j?'sel ':'')+(done?(j===q.ans?'right':q.u===j?'wrong':'dim'):'')+'"'+(done?' disabled':'')+'><span class="k">'+(labels.length===2?(j?'✗':'✓'):'ABCDEFG'[j])+'</span><span><span class="zh">'+t+'</span>'+(sub&&sub[j]?sub[j]:'')+'</span></button>').join('')+'</div>';
  const head=t=>'<div class="rqh"><b>'+q.no+'.</b> '+t+'</div>';let h='';
  if(q.k==='lw')h=head('<span class="small">Nghe một từ. Từ đó có khớp với hình không?</span>')+'<div class="exem">'+q.show.em+'<small>'+esc(q.show.vi)+'</small></div>'+opt(['Đúng','Sai']);
  else if(q.k==='lsp')h=head('<span class="small">Nghe một câu. Câu đó có khớp với hình không?</span>')+'<div class="exem">'+q.show.em+'<small>'+esc(q.show.vi)+'</small></div>'+opt(['Đúng','Sai']);
  else if(q.k==='ls'||q.k==='lpq')h=head('<span class="zh">'+esc(q.y.q[0])+'</span>'+pyS(q.y.q[1]))+opt(q.y.o.map(o=>esc(o[0])),q.y.o.map(o=>pyS(o[1])));
  else if(q.k==='rc')h=head('<span class="small">Chỗ trống</span> <b>('+q.no+')</b>')+opt(q.opts.map(esc),q.opts.map(t=>pyS(IDX[t]&&IDX[t].py)));
  else if(q.k==='wp')h=head('<span class="small">Nhìn hình, viết một câu có dùng từ</span> <b class="zh">'+esc(q.w.hz)+'</b>'+pyS(q.w.py))+'<div class="exem">'+q.w.em+'</div>'+(done?'':'<input class="search exin" data-wi="'+q.no+'" lang="zh-CN" autocomplete="off" placeholder="Gõ câu bằng chữ Hán" value="'+esc(q.u||'')+'">');
  else if(q.k==='we')h=head('<span class="small">Viết một đoạn văn từ '+q.min+' chữ trở lên về chủ đề:</span> <b>'+esc(q.ps.t)+'</b>')+'<div class="small">Phải dùng đủ các từ: <b class="zh">'+q.kw.map(esc).join('、')+'</b></div>'+(done?'':'<textarea class="search exin exta" data-wi="'+q.no+'" data-cnt="'+q.no+'" lang="zh-CN" rows="6" placeholder="Gõ đoạn văn bằng chữ Hán">'+esc(q.u||'')+'</textarea><div class="small" id="wcn'+q.no+'">'+normHz(q.u||'').length+' / '+q.min+' chữ</div>');
  else if(q.k==='rw')h=head('<span class="zh">'+esc(q.w.hz)+'</span>'+pyS(q.w.py)+' <span class="small">khớp với hình không?</span>')+'<div class="exem">'+q.show.em+'<small>'+esc(q.show.vi)+'</small></div>'+opt(['Đúng','Sai']);
  else if(q.k==='lp')h=head('<span class="small">Nghe câu, chọn hình phù hợp</span>')+'<div class="excards">'+q.cards.map((w,j)=>'<button data-q="'+q.no+'" data-o="'+j+'" class="'+(q.u===j?'sel ':'')+(done?(j===q.ans?'right':q.u===j?'wrong':'dim'):'')+'"'+(done?' disabled':'')+'><span class="k">'+'ABC'[j]+'</span><span class="e">'+w.em+'</span><small>'+esc(w.vi)+'</small></button>').join('')+'</div>';
  else if(q.k==='lm')h=head('<span class="small">Nghe câu, chọn nghĩa đúng</span>')+opt(q.opts.map(esc));
  else if(q.k==='rm')h=head('<span class="zh">'+esc(q.w.ex)+'</span>'+pyS(q.w.exp))+opt(q.opts.map(esc));
  else if(q.k==='ltf')h=head('<span class="small">Nghe câu, rồi cho biết câu ★ đúng hay sai</span>')+'<div class="exst">★ '+esc(q.st)+'</div>'+opt(['Đúng','Sai']);
  else if(q.k==='rt')h=head('<span class="zh">'+esc(q.w.ex)+'</span>'+pyS(q.w.exp))+'<div class="exst">★ '+esc(q.st)+'</div>'+opt(['Đúng','Sai']);
  else if(q.k==='lq')h=head('<span class="small">Nghe câu hỏi, chọn câu đáp phù hợp</span>')+opt(q.x.o.map(o=>esc(o[0])),q.x.o.map(o=>pyS(o[1])));
  else if(q.k==='rq')h=head('<span class="zh">'+esc(q.x.q[0])+'</span>'+pyS(q.x.q[1]))+opt(q.x.o.map(o=>esc(o[0])),q.x.o.map(o=>pyS(o[1])));
  else if(q.k==='rf')h=head('<span class="zh">'+esc(q.w.ex).replace(esc(q.w.hz),'<span class="blank">（　　）</span>')+'</span>')+opt(q.opts.map(esc),q.opts.map(t=>pyS(IDX[t]&&IDX[t].py)));
  else if(q.k==='ld')h=head('<span class="zh">'+esc(q.y.q[0])+'</span>'+pyS(q.y.q[1]))+opt(q.y.o.map(o=>esc(o[0])),q.y.o.map(o=>pyS(o[1])));
  else if(q.k==='rp')h=head('<span class="zh">'+esc(q.y.q[0])+'</span>'+pyS(q.y.q[1]))+opt(q.y.o.map(o=>esc(o[0])),q.y.o.map(o=>pyS(o[1])));
  else if(q.k==='ro')h=head('<span class="small">Sắp xếp 3 câu thành đoạn văn đúng thứ tự</span>')+'<div class="exro">'+q.shown.map((s,j)=>'<div><b>'+'ABC'[j]+'</b> <span class="zh">'+esc(s[0])+'</span>'+pyS(s[1])+'</div>').join('')+'</div>'+opt(q.opts.map(t=>t.split('').join(' → ')));
  else if(q.k==='wo'){const used=new Set(q.pick);h=head('<span class="small">Bấm các cụm theo đúng thứ tự để tạo thành câu</span>')+'<div class="exans">'+(q.pick.length?q.pick.map((ci,j)=>'<button data-wr="'+q.no+'" data-j="'+j+'"'+(done?' disabled':'')+'>'+esc(q.ch[ci])+'</button>').join(''):'<span class="small">Câu của bạn hiện ở đây</span>')+'</div>'+
    (done?'':'<div class="exchips">'+q.ord.map(ci=>'<button data-wa="'+q.no+'" data-c="'+ci+'"'+(used.has(ci)?' disabled class="used"':'')+'>'+esc(q.ch[ci])+'</button>').join('')+'</div>')}
  else if(q.k==='wc'){const [a,b]=q.w.ex.split(q.w.hz);h=head('<span class="small">Viết chữ Hán đúng vào chỗ trống</span>')+'<div class="zh exwc">'+esc(a)+'<span class="blank"><small>'+esc(q.w.py)+'</small>（　）</span>'+esc(b)+'</div>'+(done?'':'<input class="search exin" data-wi="'+q.no+'" maxlength="2" lang="zh-CN" autocomplete="off" placeholder="Gõ 1 chữ Hán" value="'+esc(q.u||'')+'">')}
  else if(q.k==='wt')h=head('<span class="small">Viết câu tiếng Trung có nghĩa:</span> <b>'+esc(q.x.vi)+'</b>')+'<div class="small">Phải dùng từ: <b class="zh">'+esc(q.x.k)+'</b></div>'+(done?'':'<input class="search exin" data-wi="'+q.no+'" lang="zh-CN" autocomplete="off" placeholder="Gõ câu bằng chữ Hán" value="'+esc(q.u||'')+'">');
  if(done)h+=exExplain(q);
  return '<div class="rq exq'+(done?(q.ok===1?' good':q.ok>0?' mid':' bad'):'')+'">'+h+'</div>'}
function exLine(zh,py,vi,au){return '<div class="exl">'+(au?'<button class="spk sm" data-say="'+esc(au)+'" aria-label="Nghe">'+SPK+'</button>':'')+'<div><span class="zh">'+esc(zh)+'</span>'+(py?'<small class="py">'+esc(py)+'</small>':'')+(vi?'<small>'+esc(vi)+'</small>':'')+'</div></div>'}
function exExplain(q){const R=q.ok===1?'Đúng. ':q.ok>0?'Đúng một phần. ':'';const A=i=>q.opts&&q.opts.length===2?(i?'Sai':'Đúng'):'ABCDEFG'[i];
  const lead=(q.k==='wo'||q.k==='wc'||q.k==='wt'||q.k==='wp'||q.k==='we')?R:R+(q.ok===1?'':'Đáp án đúng là <b>'+A(q.ans)+'</b>. ');let b='';const w=q.w;
  if(q.k==='lw'||q.k==='rw')b=exLine(w.hz,w.py,w.vi,w.hz)+'<div>'+(q.ans===0?'Hình đúng là '+esc(q.show.vi)+'.':'Hình là '+esc(q.show.vi)+' ('+esc(q.show.hz)+'), còn từ '+esc(w.hz)+' nghĩa là '+esc(w.vi)+'.')+'</div>';
  else if(q.k==='lp')b=exLine(w.ex,w.exp,w.exv,w.ex)+'<div>Từ khóa: <b>'+esc(w.hz)+'</b> '+esc(w.py)+' · '+esc(w.vi)+'.</div>';
  else if(q.k==='lm'||q.k==='rm')b=exLine(w.ex,w.exp,w.exv,w.ex);
  else if(q.k==='ltf'||q.k==='rt')b=exLine(w.ex,w.exp,w.exv,w.ex)+'<div>'+(q.ans===0?'Câu ★ đúng với nghĩa câu gốc.':'Câu ★ không khớp với câu gốc, nên là Sai.')+'</div>';
  else if(q.k==='lq'||q.k==='rq')b=exLine(q.x.q[0],q.x.q[1],q.x.q[2],q.x.q[0])+exLine(q.x.o[q.ans][0],q.x.o[q.ans][1],q.x.o[q.ans][2],'M|'+q.x.o[q.ans][0]);
  else if(q.k==='rf')b=exLine(w.ex,w.exp,w.exv,w.ex)+'<div><b>'+esc(w.hz)+'</b> '+esc(w.py)+' · '+esc(w.vi)+'.</div>';
  else if(q.k==='lsp')b=exLine(w.ex,w.exp,w.exv,w.ex)+'<div>'+(q.ans===0?'Hình đúng là '+esc(q.show.vi)+'.':'Hình là '+esc(q.show.vi)+', còn câu nói về '+esc(w.vi)+' ('+esc(w.hz)+').')+'</div>';
  else if(q.k==='ls'||q.k==='lpq')b='<div class="small">'+esc(q.y.q[2])+' → '+esc(q.y.o[q.ans][2])+'</div>';
  else if(q.k==='rc')b='<div>Từ đúng: <b class="zh">'+esc(q.b.w)+'</b> '+esc(w?w.py:'')+' · '+esc(w?w.vi:'')+'</div>'+exLine(q.z.s[q.b.i][0],q.z.s[q.b.i][1],'');
  else if(q.k==='wp')b=(q.u?'<br>Bạn viết: <span class="zh">'+esc(q.u)+'</span><br>':'')+(q.why&&q.why.length?'<div class="small">Chưa đạt: '+esc(q.why.join('; '))+'.</div>':'')+'Câu tham khảo:'+exLine(w.ex,w.exp,w.exv,w.ex)+'<div class="small">Chấm tự động: có dùng từ cho sẵn, đủ độ dài, không có chữ lạ. Hãy tự so với câu tham khảo.</div>';
  else if(q.k==='we')b='<div>Bạn viết '+normHz(q.u||'').length+' chữ, được '+Math.round(q.ok*100)+'% số điểm câu này.</div>'+(q.why&&q.why.length?'<div class="small">Cần sửa: '+esc(q.why.join('; '))+'.</div>':'')+'<div class="small">Chấm tự động theo độ dài, các từ bắt buộc và chữ viết đúng, không chấm được ý và ngữ pháp. Đoạn văn tham khảo:</div>'+q.ps.s.map(x=>exLine(x[0],x[1],x[2]||'')).join('');
  else if(q.k==='ld')b='<div class="small">'+esc(q.y.q[2])+' → '+esc(q.y.o[q.ans][2])+'</div>';
  else if(q.k==='rp')b='<div class="small">'+esc(q.y.q[2])+' → '+esc(q.y.o[q.ans][2])+' · dẫn chứng ở câu '+q.y.ev+' của đoạn</div><div>'+esc(q.y.x)+'</div>';
  else if(q.k==='ro')b=q.win.ss.map(s=>exLine(s[0],s[1],s[2])).join('');
  else if(q.k==='wo')b=(q.ok===1?'':'Câu đúng:')+exLine(q.x.zh,q.x.py,q.x.vi);
  else if(q.k==='wc')b=(q.ok===1?'':'Chữ đúng là <b class="zh">'+esc(w.hz)+'</b> ('+esc(w.vi)+').')+exLine(w.ex,w.exp,w.exv,w.ex);
  else if(q.k==='wt')b=(q.u?'Bạn viết: <span class="zh">'+esc(q.u)+'</span><br>':'')+'Câu tham khảo:'+exLine(q.x.zh,q.x.py,'')+(q.alt?'<div class="small">'+q.alt+'</div>':'');
  return '<div class="rexp">'+lead+'<span class="small">'+esc(EXK[q.k])+'</span>'+b+'</div>'}
function showExam(){if(!EX)return;const {pages,done}=EX;if(done&&EX.pi<0)return showExamRes();const p=pages[EX.pi];const all=exAll();const ans=all.filter(q=>exAnswered(q)).length;
  const secN={L:'Nghe',R:'Đọc',W:'Viết'}[p.sec];const ctxH=p.cz?rcHTML(p):p.psg?'<div class="rpass">'+p.psg.s.map(([zh,py],i)=>'<span class="rs">'+(done?'<sup>'+(i+1)+'</sup>':'')+esc(zh)+(EX.py?'<small class="py">'+esc(py)+'</small>':'')+'</span>').join('')+'</div>':'';
  const ld=done&&p.au?'<div class="box exscript">'+p.au.l.map(l=>exLine(l[0]+'：'+l[1],l[2],l[3],(l[4]?'M|':'')+l[1])).join('')+'</div>':done&&p.lp?'<div class="box exscript">'+p.lp.s.map(l=>exLine(l[0],l[1],l[2],l[0])).join('')+'</div>':'';
  const play=p.sec==='L'?'<div class="prompt"><button class="spk" id="eplay" aria-label="Nghe">'+SPK+'</button><div class="sub" id="eplayn"></div></div>':'';
  const grid=EX.grid?'<div class="exgrid">'+all.map(q=>{const pi=pages.findIndex(pp=>pp.qs.includes(q));return '<button data-gp="'+pi+'" class="'+(pi===EX.pi?'cur ':'')+(done?(q.ok===1?'right':q.ok>0?'mid':'wrong'):exAnswered(q)?'sel':'')+'">'+q.no+'</button>'}).join('')+'</div>':'';
  $('#game').innerHTML='<div class="gwrap">'+'<div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:'+(ans/all.length*100)+'%"></i></div><div class="combo" id="etm">'+(done?EX.total+'đ':'')+'</div></div>'+
  '<div class="qlabel"><b>'+esc(LVNAMES[EX.L])+' · Đề '+EX.n+'</b> · Phần '+secN+' · câu '+p.qs[0].no+(p.qs.length>1?'–'+p.qs[p.qs.length-1].no:'')+' / '+all.length+'</div>'+
  '<div class="ltog"><button id="epy" class="'+(EX.py?'on':'')+'">Pinyin</button><button id="egrid" class="'+(EX.grid?'on':'')+'">Danh sách câu</button>'+(done?'<button id="eres">Xem điểm</button>':'')+'</div>'+grid+play+ld+ctxH+p.qs.map(exQHTML).join('')+
  '<div class="btnrow"><button class="btn ghost" id="eprev"'+(EX.pi===0?' disabled':'')+'>Câu trước</button>'+(EX.pi<pages.length-1?'<button class="btn" id="enext">Câu tiếp</button>':done?'<button class="btn" id="eres2">Xem điểm</button>':'<button class="btn" id="esub">Nộp bài</button>')+'</div>'+
  (!done&&EX.pi<pages.length-1?'<div class="btnrow"><button class="btn ghost sm" id="esub">Nộp bài sớm</button></div>':'')+'</div>';
  exTick();bindSay($('#game'));$('#qx').onclick=()=>{if(EX.done||confirm('Thoát đề? Bài đang làm sẽ không được lưu.'))quitExam()};
  $('#epy').onclick=()=>{EX.py=!EX.py;showExam()};$('#egrid').onclick=()=>{EX.grid=!EX.grid;showExam()};
  document.querySelectorAll('[data-gp]').forEach(b=>b.onclick=()=>exGo(+b.dataset.gp));
  const pv=$('#eprev');if(pv)pv.onclick=()=>exGo(EX.pi-1);const nx=$('#enext');if(nx)nx.onclick=()=>exGo(EX.pi+1);
  const sb=$('#esub');if(sb)sb.onclick=()=>{const left=all.filter(q=>!exAnswered(q)).length;if(!left||confirm('Còn '+left+' câu chưa làm. Nộp bài luôn?'))submitExam()};
  ['#eres','#eres2'].forEach(id=>{const e=$(id);if(e)e.onclick=()=>{EX.pi=-1;showExamRes()}});
  if(p.sec==='L'){prefetch(exClips(p).concat(exClips(pages[EX.pi+1])));$('#eplay').onclick=exPlay;exPlayInfo();if(!done&&!EX.plays[EX.pi])setTimeout(()=>{if(EX&&EX.pages[EX.pi]===p)exPlay()},350)}
  if(!done){const byNo=n=>all.find(q=>q.no===n);
    document.querySelectorAll('[data-q][data-o]').forEach(b=>b.onclick=()=>{byNo(+b.dataset.q).u=+b.dataset.o;const y=$('#game').scrollTop;showExam();$('#game').scrollTop=y});
    document.querySelectorAll('[data-wa]').forEach(b=>b.onclick=()=>{const q=byNo(+b.dataset.wa);q.pick.push(+b.dataset.c);q.u=q.pick.length===q.ch.length?q.pick.slice():null;const y=$('#game').scrollTop;showExam();$('#game').scrollTop=y});
    document.querySelectorAll('[data-wr]').forEach(b=>b.onclick=()=>{const q=byNo(+b.dataset.wr);q.pick.splice(+b.dataset.j,1);q.u=null;const y=$('#game').scrollTop;showExam();$('#game').scrollTop=y});
    document.querySelectorAll('[data-wi]').forEach(i=>i.oninput=()=>{byNo(+i.dataset.wi).u=i.value.trim()||null;if(i.dataset.cnt){const c=$('#wcn'+i.dataset.cnt),q=byNo(+i.dataset.cnt);if(c)c.textContent=normHz(i.value).length+' / '+q.min+' chữ'}})}}
function rcHTML(p){const by={};p.qs.forEach(q=>by[q.b.i]=q);return '<div class="rpass">'+p.cz.z.s.map(([zh,py],i)=>{const q=by[i];let t=esc(zh);if(q)t=t.replace(esc(q.b.w),'<span class="blank">（'+q.no+'）'+(EX.done?'<b>'+esc(q.b.w)+'</b>':'')+'</span>');return '<span class="rs">'+t+(EX.py&&!q?'<small class="py">'+esc(py)+'</small>':'')+'</span>'}).join('')+'</div>'+'<div class="small">Từ cho sẵn: <b class="zh">'+p.qs[0].opts.map(esc).join('　')+'</b></div>'}
function exAnswered(q){return q.u!=null&&q.u!==''}
function exGo(i){if(i<0||i>=EX.pages.length)return;EX.tok=(EX.tok||0)+1;if(SRC)try{SRC.stop()}catch(e){}EX.pi=i;showExam();$('#game').scrollTop=0}
function submitExam(){if(!EX||EX.done)return;EX.done=true;clearInterval(EXT);EX.tok=(EX.tok||0)+1;if(SRC)try{SRC.stop()}catch(e){}
  inc('pm_ex');const all=exAll(),wrongT=[],seenT=[];let nOk=0;
  all.forEach(q=>{inc('ans');let ok=0;
    if(q.k==='wo')ok=q.u&&q.u.map(i=>q.ch[i]).join('').replace(exPunct,'')===q.x.zh.replace(exPunct,'')?1:0;
    else if(q.k==='wc')ok=q.u&&normHz(q.u)===q.w.hz?1:0;
    else if(q.k==='wp'||q.k==='we')ok=exWriteScore(q);
    else if(q.k==='wt'){const c=checkReflex(q.u||'',q.x);const has=normHz(q.u||'').includes(q.x.k);ok=c.res==='ok'&&has?1:(c.res==='ok'||c.res==='near')&&has?.5:0;const alts=rfAlts(q.x.zh);if(alts.length)q.alt='Cách nói khác: '+alts.slice(0,2).map(esc).join(' / ')}
    else ok=q.u===q.ans?1:0;q.ok=ok;if(ok===1){nOk++;inc('correct')}
    const t=q.tt?q.tt:q.w?[q.w.ex||q.w.hz]:q.x&&q.x.q?[q.x.q[0],q.x.o[q.x.a][0]]:q.x&&q.x.zh?[q.x.zh]:q.y&&q.p?[q.p.s[q.y.ev-1][0]]:q.y?[q.y.q[0],q.y.o[q.y.a][0]]:q.win?q.win.ss.map(s=>s[0]):[];
    seenT.push(...t);if(ok<1)wrongT.push(...t)});
  const bp=EXB[EX.L];EX.secs=bp.sec.map(([s,nm])=>{const qs=all.filter(q=>q.sec===s);const wt=q=>q.wt||1;const pts=Math.round(qs.reduce((a,q)=>a+q.ok*wt(q),0)/qs.reduce((a,q)=>a+wt(q),0)*100);return {s,nm,pts,ok:qs.filter(q=>q.ok===1).length,n:qs.length}});
  EX.total=EX.secs.reduce((a,x)=>a+x.pts,0);EX.max=bp.sec.length*100;EX.pass=EX.total>=bp.pass;EX.used=Math.min(bp.min*60000,Date.now()-(EX.end-bp.min*60000));
  const kinds={};all.forEach(q=>{const k=kinds[q.k]||(kinds[q.k]={n:0,ok:0});k.n++;k.ok+=q.ok});EX.kinds=kinds;
  const gain=nOk*3+(EX.pass?60:0);addXP(gain);fly('+'+gain);sfx(EX.pass?'end':'ok');
  const got=wrongT.length?thirst(pickWords(wrongT,10,EX.L)):[];const sown=sow(seenT,EX.L,6);
  EX.srs=(got.length?thirstText(got):'')+(sown.length?(got.length?'<br>':'')+plant(1)+'Gieo vào vườn: '+sown.map(h=>'<b>'+esc(h)+'</b> '+esc(IDX[h].vi)).join(', '):'');
  const key=exKey(EX.L,EX.n),sc=(S.les||(S.les={}))[key]||{};sc.s=EX.total;sc.b=Math.max(sc.b||0,EX.total);sc.n=(sc.n||0)+1;sc.d=dayKey();S.les[key]=sc;S.les.upd=Date.now();
  inc('rounds');bumpStreak();checkQuests();save();EX.pi=-1;showExamRes()}
function showExamRes(){const bp=EXB[EX.L];const weak=Object.entries(EX.kinds).map(([k,v])=>[k,v.ok/v.n,v]).sort((a,b)=>a[1]-b[1]);const tips=weak.filter(x=>x[1]<.8).slice(0,4);
  const mm=Math.round(EX.used/60000);
  $('#game').innerHTML='<div class="gwrap"><div class="ghead"><button class="x" id="qx" aria-label="Thoát">×</button><div class="prog"><i style="width:100%"></i></div><div class="combo">'+EX.total+'đ</div></div>'+
  '<div class="qlabel"><b>'+esc(LVNAMES[EX.L])+' · Đề '+EX.n+'</b> · làm trong '+mm+' phút</div>'+
  '<div class="dfb '+(EX.pass?'good':EX.total>=bp.pass*.8?'mid':'bad')+'"><h3>'+EX.total+' / '+EX.max+' điểm · '+(EX.pass?'Đạt':'Chưa đạt')+'</h3><div class="small">Điểm đỗ '+bp.pass+'. '+(EX.pass?'Bạn đã qua ngưỡng đỗ của đề này.':'Còn thiếu '+(bp.pass-EX.total)+' điểm để đỗ.')+'</div></div>'+
  '<div class="box">'+EX.secs.map(x=>'<div class="exbar"><span>'+x.nm+'</span><div class="bar"><i style="width:'+x.pts+'%"></i></div><b>'+x.pts+'</b><small>'+x.ok+'/'+x.n+' câu</small></div>').join('')+'</div>'+
  '<div class="box"><h2>Theo dạng câu</h2>'+weak.map(([k,f,v])=>'<div class="exbar"><span>'+esc(EXK[k])+'</span><div class="bar"><i style="width:'+Math.round(f*100)+'%"></i></div><b>'+Math.round(f*100)+'%</b><small>'+(Math.round(v.ok*10)/10)+'/'+v.n+'</small></div>').join('')+'</div>'+
  '<div class="box rtips"><h2>Gợi ý ôn</h2>'+(tips.length?tips.map(([k])=>'<div><b>'+esc(EXK[k])+'</b>: '+esc(EXTIP[k])+'</div>').join(''):'<div>Bạn làm tốt đều các dạng. Thử đề tiếp theo, hoặc lên cấp cao hơn.</div>')+(EX.srs?'<div class="srs">'+EX.srs+'</div>':'')+'</div>'+
  '<div class="btnrow"><button class="btn" id="erev">Xem lại từng câu</button><button class="btn ghost" id="eback">Về danh sách đề</button></div></div>';
  $('#qx').onclick=quitExam;$('#eback').onclick=quitExam;$('#erev').onclick=()=>{const i=EX.pages.findIndex(p=>p.qs.some(q=>q.ok<1));EX.grid=true;exGo(i<0?0:i)};$('#game').scrollTop=0}
function quitExam(){clearInterval(EXT);if(EX){EX.tok=(EX.tok||0)+1}if(SRC)try{SRC.stop()}catch(e){}EX=null;$('#game').classList.add('hide');document.body.style.overflow='';save();if(tab==='exam')renderExam();else render()}
/* ---------- từ điển (CVDICT, CC BY-SA 4.0) ---------- */
let DIC=null,DICP=null,dicQ='',dicLim=40,dicHW=false;
const deAcc=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
function loadDict(){if(DIC)return Promise.resolve(DIC);if(!DICP)DICP=bigFetch('data/dict.tsv').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>{DIC=t.split('\n').map(l=>{const a=l.split('\t');return {s:a[0],t:a[1],p:a[2],v:a[3]||'',pk:plain(a[2]||''),vl:(a[3]||'').toLowerCase()}});const have=new Set(DIC.map(e=>e.s));W.forEach(w=>{if(!have.has(w.hz)){DIC.push({s:w.hz,t:'',p:w.py,v:w.vi,pk:plain(w.py),vl:String(w.vi).toLowerCase()});have.add(w.hz)}});return DIC}).catch(e=>{DICP=null;throw e});return DICP}
function dicSearch(q){q=q.trim();if(!q)return [];const out=[],seen=new Set();const add=e=>{const k=e.s+'|'+e.p;if(!seen.has(k)){seen.add(k);out.push(e)}};
  const boost=a=>a.sort((x,y)=>(IDX[y.s]?1:0)-(IDX[x.s]?1:0)||x.s.length-y.s.length);
  if(CJK.test(q)){const h=normHz(q);boost(DIC.filter(e=>e.s===h||e.t.split(',').includes(h))).forEach(add);
    if(out.length<dicLim)boost(DIC.filter(e=>e.s.startsWith(h)&&e.s!==h).slice(0,400)).forEach(add);
    if(out.length<dicLim&&h.length<=4)boost(DIC.filter(e=>e.s.includes(h)&&!e.s.startsWith(h)).slice(0,300)).forEach(add);
    if(out.length===0&&h.length>1)[...h].forEach(ch=>DIC.filter(e=>e.s===ch).forEach(add))}
  else{const ql=q.toLowerCase(),qp=plain(q);const isPy=!/[ăâđêôơưạảãẹẻẽịỉĩọỏõụủũỳỵỷỹýấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]/i.test(q)&&/^[a-zü\s0-9āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ']+$/i.test(q);
    if(isPy&&qp){boost(DIC.filter(e=>e.pk===qp)).forEach(add);if(out.length<dicLim)boost(DIC.filter(e=>e.pk.startsWith(qp)&&e.pk!==qp).slice(0,400)).forEach(add)}
    const segHit=e=>e.vl.split(/[;|]/).some(x=>x.trim()===ql);const wre=new RegExp('(^|[\\s;,(|])'+ql.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[\\s;,)|])');
    if(out.length<dicLim){const a=DIC.filter(e=>e.vl.includes(ql));const ex=a.filter(segHit),wd=a.filter(e=>!segHit(e)&&wre.test(e.vl)),rest=a.filter(e=>!segHit(e)&&!wre.test(e.vl));
      boost(ex).forEach(add);boost(wd).slice(0,200).forEach(add);boost(rest).slice(0,100).forEach(add)}
    if(out.length===0){const qa=deAcc(q);DIC.filter(e=>deAcc(e.v).includes(qa)).slice(0,dicLim).forEach(add)}}
  return out}
function dicRow(e){const w=IDX[e.s],c=w&&card(e.s);const hv=hvOf(e.s);const chars=[...e.s].filter(ch=>CJK.test(ch));
  const tag=w?'<span class="dtag">'+esc(LVNAMES[w.lv])+'</span>':'';
  const act=w?(c?'<span class="small">'+plant(stage(c)).replace('<svg','<svg width="18" height="18" style="vertical-align:-4px"')+' '+STN[stage(c)]+'</span>':'<button class="btn sm" data-sow="'+esc(e.s)+'">Gieo vào vườn</button>'):'';
  return '<div class="drow"><div class="dh"><button class="spk sm" data-say="'+esc(e.s)+'" aria-label="Nghe">'+SPK+'</button><div><div class="dz">'+chars.map(ch=>'<span data-dq="'+esc(ch)+'">'+esc(ch)+'</span>').join('')+(e.t?' <small class="dtr">'+esc(e.t)+'</small>':'')+' '+tag+'</div><div class="py">'+esc(e.p)+(hv?' · <span class="hv">'+esc(hv)+'</span>':'')+'</div></div></div>'+
  '<div class="dv">'+esc(e.v).split(' | ').map(x=>'<div>'+x+'</div>').join('')+'</div>'+(w&&w.ex?'<div class="small dex">'+esc(w.ex)+' · '+esc(w.exv)+'</div>':'')+(act?'<div class="dact">'+act+'</div>':'')+'</div>'}
function renderDic(){if(!DIC){$('#app').innerHTML=topBar()+'<div class="box"><p class="small">Đang tải từ điển (khoảng 4 MB, chỉ tải lần đầu)…</p></div>';loadDict().then(()=>{if(tab==='dic')renderDic()}).catch(()=>{$('#app').innerHTML=topBar()+'<div class="box"><p>Chưa tải được từ điển. Kiểm tra mạng rồi mở lại.</p></div>'});return}
  $('#app').innerHTML=topBar()+'<section class="hero"><h1>Từ điển</h1><p>Tra chữ Hán, pinyin (có dấu hoặc không) hoặc nghĩa tiếng Việt. Từ có trong game thì gieo được vào vườn ngay.</p></section>'+
  '<div class="dqrow"><input class="search" id="dq" placeholder="Ví dụ: 旅游, lvyou, du lịch" value="'+esc(dicQ)+'" autocomplete="off" lang="zh-CN"><button class="btn ghost sm" id="dhw">✍ Viết tay</button></div><div id="hwbox"></div>'+'<div id="dres2"></div>'+
  '<p class="small" style="margin:14px 4px">Viết tay dùng dữ liệu nét chữ của Make Me a Hanzi (giấy phép Arphic Public License). Dữ liệu từ điển: <a href="https://github.com/ph0ngp/CVDICT" target="_blank" rel="noopener">CVDICT</a> của Phong Phan, dựa trên CC-CEDICT, giấy phép <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>. Nghĩa được dịch bằng máy và có thể còn sai sót.</p>';
  const inp=$('#dq');const draw=()=>{const r=dicSearch(dicQ);const box=$('#dres2');
    box.innerHTML=!dicQ.trim()?'<p class="small" style="margin:10px 4px">Gõ để tra. Bấm vào từng chữ trong kết quả để tra riêng chữ đó.</p>':r.length?r.slice(0,dicLim).map(dicRow).join('')+(r.length>dicLim?'<button class="btn ghost" id="dmore" style="width:100%;margin-top:8px">Xem thêm</button>':''):'<p class="small" style="margin:10px 4px">Không tìm thấy. Thử gõ ngắn hơn hoặc gõ chữ Hán.</p>';
    bindSay(box);box.querySelectorAll('[data-dq]').forEach(s=>s.onclick=()=>{dicQ=s.dataset.dq;dicLim=40;inp.value=dicQ;draw();scrollTo(0,0)});
    box.querySelectorAll('[data-sow]').forEach(b=>b.onclick=()=>{const hz=b.dataset.sow;if(!card(hz)){S.cards[hz]=[1,0,Date.now(),0,2.5,0,0,dayKey()];dirty(hz);inc('newc');sfx('seed');save();toast('Đã gieo '+hz+' vào vườn')}draw()});
    const m=$('#dmore');if(m)m.onclick=()=>{dicLim+=40;draw()}};
  inp.oninput=()=>{dicQ=inp.value;dicLim=40;clearTimeout(inp._t);inp._t=setTimeout(draw,200)};draw();
  const hb=$('#hwbox');const openHW=()=>{if(hb.firstChild){hb.innerHTML='';dicHW=false;return}dicHW=true;hb.appendChild(hwPad(ch=>{dicQ=(CJK.test(dicQ)?dicQ:'')+ch;dicLim=40;inp.value=dicQ;draw()}))};$('#dhw').onclick=openHW;if(dicHW)openHW();else if(!dicQ)setTimeout(()=>inp.focus(),50)}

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
function metaObj(){return JSON.parse(JSON.stringify({xp:S.xp,streak:S.streak,day:S.day,log:pruneLog(),les:S.les||{},rf:S.rf||{},rad:S.rad||{},wr:S.wr||{},set:S.set,resetAt:S.resetAt||0,upd:S.upd,name:(USER&&USER.displayName)||''}))}
function pruneLog(){const k=Object.keys(S.log).sort();const o={};k.slice(-60).forEach(x=>o[x]=S.log[x]);return o}
let pushFirst=0;
function schedulePush(){if(!DB||!syncReady)return;clearTimeout(pushT);const now=Date.now();if(!pushFirst)pushFirst=now;pushT=setTimeout(()=>{pushFirst=0;push()},Math.max(1000,Math.min(60000,180000-(now-pushFirst))))}
function push(){if(!DB||!syncReady)return;const base='users/'+UID+'/data/';const chs=[...dirtyC];dirtyC.clear();const meta=metaObj();
  chain=chain.then(async()=>{try{for(const i of chs)await DB.doc(base+'c'+i).set({d:encChunk(i)});await DB.doc(base+'meta').set(meta);syncAt=Date.now();syncErr=''}catch(e){chs.forEach(i=>dirtyC.add(i));syncErr=(e&&e.code==='permission-denied')?'máy chủ từ chối quyền ghi (kiểm tra Rules của Firestore)':'lỗi mạng, sẽ thử lại';clearTimeout(pushT);pushT=setTimeout(push,15000)}updSyn()});return chain}
function updSyn(){const e=$('#syn');if(e)e.textContent=syncTxt()}
function mergeMeta(r){if(!r)return;
  if((r.resetAt||0)>(S.resetAt||0)&&r.resetAt>S.upd){const keep=S.set;S=blank();S.set=Object.assign(keep,r.set||{});S.resetAt=r.resetAt;return 'reset'}
  S.xp=Math.max(S.xp,r.xp||0);
  const a=S.streak,b=r.streak||{};if((b.last||'')>(a.last||'')||(b.last===a.last&&(b.n||0)>a.n))S.streak=Object.assign({},a,b);S.streak.best=Math.max(a.best||0,b.best||0);
  const rd=r.day||{};if(rd.d===S.day.d){for(const k in rd)if(typeof rd[k]==='number')S.day[k]=Math.max(S.day[k]||0,rd[k]);S.day.qd=[...new Set([...(S.day.qd||[]),...(rd.qd||[])])]}else if((rd.d||'')>S.day.d)S.day=rd;
  for(const k in (r.log||{})){const x=r.log[k],y=S.log[k]||(S.log[k]={});for(const f in x)y[f]=Math.max(y[f]||0,x[f])}
  {const rr=r.rf||{};S.rf=S.rf||{};for(const k in rr){const a=S.rf[k],b=rr[k];if(!a||(b[2]>a[2])||(b[2]===a[2]&&b[0]>a[0]))S.rf[k]=b}}
  {const rr=(r.wr||{}).k||{},m=wrSt(),a3=m.k||(m.k={});for(const c in rr){if(!a3[c]||(rr[c][4]||0)>(a3[c][4]||0))a3[c]=rr[c]}if((r.wr||{}).d===m.d)m.n=Math.max(m.n||0,r.wr.n||0);else if((r.wr||{}).d>(m.d||'')){m.d=r.wr.d;m.n=r.wr.n||0}}
  {const rr=r.rad||{},m=radSt();m.n=Math.max(m.n||0,rr.n||0);m.best=Math.max(m.best||0,rr.best||0);m.at=Math.max(m.at||0,rr.at||0);const a2=m.k||(m.k={});for(const k in (rr.k||{})){const b=rr.k[k];if(!a2[k]||(b[1]||0)>(a2[k][1]||0))a2[k]=b}}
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
    S=blank();load();try{localStorage.removeItem('vuonchu.guest')}catch(e){}buildOrder();renderLoading('Đang tải vườn của '+(uName(u)||'bạn')+'…');startSync()}
  else{KEY='vuonchu.v1';S=blank();load();buildOrder();render()}}
function renderLoading(m){$('#nav').classList.add('hide');$('#app').innerHTML='<div class="loading"><div class="hz">种</div><p>'+esc(m)+'</p></div>'}
function authErr(e){const c=e&&e.code||'';return ({'auth/invalid-email':'Email không hợp lệ.','auth/missing-password':'Bạn chưa nhập mật khẩu.','auth/weak-password':'Mật khẩu cần ít nhất 6 ký tự.','auth/email-already-in-use':'Email này đã có tài khoản. Bấm Đăng nhập.','auth/invalid-credential':'Sai email hoặc mật khẩu.','auth/wrong-password':'Sai email hoặc mật khẩu.','auth/user-not-found':'Chưa có tài khoản với email này. Bấm Tạo tài khoản.','auth/too-many-requests':'Thử quá nhiều lần, đợi vài phút rồi thử lại.','auth/popup-closed-by-user':'Bạn đã đóng cửa sổ đăng nhập.','auth/unauthorized-domain':'Tên miền trang này chưa được thêm vào Firebase (Authentication, Settings, Authorized domains).','auth/network-request-failed':'Lỗi mạng, thử lại.','auth/operation-not-allowed':'Cách đăng nhập này chưa được bật trong Firebase.'})[c]||('Không đăng nhập được ('+(c||'lỗi')+').')}
/* ---------- đăng nhập / tạo tài khoản ----------
   Tài khoản bằng tên đăng nhập: Firebase chỉ nhận email, nên tên "lan.anh" được lưu thành lan.anh@id.vuon-chu-han.web.app
   (địa chỉ không có hộp thư, không gửi thư tới đâu). Đăng nhập nhận cả tên đăng nhập lẫn email thật. */
const UDOM='@id.vuon-chu-han.web.app';
const uMail=n=>n.toLowerCase()+UDOM;
function uName(u){if(!u)return '';const e=u.email||'';if(e.endsWith(UDOM))return e.slice(0,-UDOM.length);return u.displayName||e}
function uSub(u){const e=(u&&u.email)||'';return e.endsWith(UDOM)?'Tên đăng nhập: '+e.slice(0,-UDOM.length):e}
function chkUser(n){if(!n)return 'Bạn chưa nhập tên đăng nhập.';if(n.length<3||n.length>20)return 'Tên đăng nhập dài từ 3 đến 20 ký tự.';
  if(!/^[a-z0-9._]+$/.test(n))return 'Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm hoặc gạch dưới.';if(/^[._]|[._]$|\.\./.test(n))return 'Tên đăng nhập không bắt đầu hay kết thúc bằng dấu chấm, gạch dưới.';return ''}
/* mã xác thực vẽ trên canvas: 5 ký tự dễ đọc, xoay lệch, có nhiễu */
let CAP='',capTry=0;
function crnd(n){const a=new Uint32Array(1);(window.crypto||{}).getRandomValues?crypto.getRandomValues(a):(a[0]=Math.random()*4294967295);return a[0]%n}
function capNew(){const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';CAP='';for(let i=0;i<5;i++)CAP+=A[crnd(A.length)];capTry=0;
  const c=$('#capc'),inp=$('#capi');if(inp)inp.value='';if(!c||!c.getContext)return;const x=c.getContext('2d');if(!x)return;const W2=c.width,H2=c.height;
  x.fillStyle='#f3efe4';x.fillRect(0,0,W2,H2);
  for(let i=0;i<6;i++){x.strokeStyle='hsl('+crnd(360)+',45%,'+(45+crnd(25))+'%)';x.lineWidth=1+crnd(2);x.beginPath();x.moveTo(crnd(W2),crnd(H2));x.bezierCurveTo(crnd(W2),crnd(H2),crnd(W2),crnd(H2),crnd(W2),crnd(H2));x.stroke()}
  for(let i=0;i<5;i++){x.save();x.translate(18+i*(W2-30)/5,H2/2+crnd(9)-4);x.rotate((crnd(50)-25)*Math.PI/180);x.font='bold '+(24+crnd(8))+'px Georgia,serif';
    x.fillStyle='hsl('+crnd(360)+',60%,'+(22+crnd(18))+'%)';x.textBaseline='middle';x.fillText(CAP[i],0,0);x.restore()}
  for(let i=0;i<40;i++){x.fillStyle='rgba(0,0,0,'+(0.15+crnd(30)/100)+')';x.fillRect(crnd(W2),crnd(H2),2,2)}}
function renderLogin(mode){$('#nav').classList.add('hide');const up=mode==='up';
  const tabs='<div class="atabs" role="tablist"><button type="button" role="tab" id="t-in" aria-selected="'+!up+'" class="'+(up?'':'on')+'">Đăng nhập</button><button type="button" role="tab" id="t-up" aria-selected="'+up+'" class="'+(up?'on':'')+'">Tạo tài khoản</button></div>';
  const fIn='<form id="ef" class="box set af" novalidate><label class="small" for="em">Tên đăng nhập hoặc email</label><input class="search" id="em" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Tên đăng nhập hoặc email">'+
    '<input class="search" id="pw" type="password" autocomplete="current-password" placeholder="Mật khẩu"><p class="aerr" id="lm" role="alert"></p>'+
    '<button class="btn" type="submit" id="si" style="width:100%">Đăng nhập</button><button class="small" type="button" id="fp" style="text-align:left;text-decoration:underline;min-height:40px">Quên mật khẩu?</button></form>';
  const fUp='<form id="uf" class="box set af" novalidate><label class="small" for="un">Tên đăng nhập</label><input class="search" id="un" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" placeholder="ví dụ: lan.anh"><p class="small ahint">3 đến 20 ký tự: chữ thường không dấu, số, dấu chấm, gạch dưới.</p>'+
    '<label class="small" for="p1">Mật khẩu</label><input class="search" id="p1" type="password" autocomplete="new-password" placeholder="Ít nhất 6 ký tự"><input class="search" id="p2" type="password" autocomplete="new-password" placeholder="Nhập lại mật khẩu">'+
    '<label class="small" for="capi">Mã xác thực</label><div class="capr"><canvas id="capc" width="170" height="54" aria-label="Mã xác thực, 5 ký tự"></canvas><button type="button" class="btn ghost" id="capn" aria-label="Đổi mã khác">↻</button></div>'+
    '<input class="search" id="capi" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="5" placeholder="Nhập 5 ký tự trong ảnh">'+
    '<input id="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">'+
    '<p class="aerr" id="lm" role="alert"></p><button class="btn" type="submit" id="suo" style="width:100%">Tạo tài khoản</button><p class="small ahint">Tài khoản bằng tên đăng nhập không gắn email, nên nếu quên mật khẩu sẽ không lấy lại được. Hãy ghi nhớ mật khẩu.</p></form>';
  $('#app').innerHTML='<div class="end" style="text-align:left"><div class="hero"><h1>Vườn Chữ Hán</h1><p>Mỗi từ là một cây. Trả lời đúng thì cây lớn lên, tới hạn ôn thì cây khát nước. 5.468 từ HSK 1–6, đủ giọng đọc.</p>'+plotDemo()+'</div>'+
  '<h2 style="font-size:24px;margin:6px 0 4px">Đăng nhập để giữ vườn của bạn</h2><p class="small" style="margin:0 0 10px">Mỗi tài khoản có vườn, lịch ôn và chuỗi ngày riêng, dùng được trên cả điện thoại và máy tính.</p>'+
  '<button class="btn" id="gg" style="width:100%">Đăng nhập bằng Google</button>'+tabs+(up?fUp:fIn)+
  '<button class="btn ghost" id="gu" style="width:100%;margin-top:14px">Chơi thử không đăng nhập</button><p class="small">Mở trang trong Chrome hoặc Safari. Trình duyệt bên trong Zalo hay Facebook có thể chặn đăng nhập Google.</p></div>';
  const msg=(t,ok)=>{const m=$('#lm');if(!m)return;m.textContent=t;m.classList.toggle('ok',!!ok);if(t&&!ok)m.scrollIntoView({block:'nearest',behavior:'smooth'})};
  const busy=(id,on,txt)=>{const b=$('#'+id);if(!b)return;if(on){b.dataset.t=b.textContent;b.textContent=txt;b.disabled=true}else{b.textContent=b.dataset.t||b.textContent;b.disabled=false}};
  const bad=(id,t)=>{const el=$('#'+id);if(el){el.classList.add('ebad');el.focus()}msg(t)};
  document.querySelectorAll('.af input').forEach(i=>i.addEventListener('input',()=>{i.classList.remove('ebad');msg('')}));
  $('#t-in').onclick=()=>renderLogin('in');$('#t-up').onclick=()=>renderLogin('up');
  $('#gg').onclick=async()=>{msg('Đang mở Google…',1);const pv=new firebase.auth.GoogleAuthProvider();try{await AUTH.signInWithPopup(pv)}catch(e){if(/popup-blocked|operation-not-supported/.test(e.code||'')){try{await AUTH.signInWithRedirect(pv)}catch(e2){msg(authErr(e2))}}else msg(authErr(e))}};
  $('#gu').onclick=()=>{try{localStorage.setItem('vuonchu.guest','1')}catch(e){}render()};
  if(!up){const em=()=>$('#em').value.trim(),pw=()=>$('#pw').value;
    $('#ef').onsubmit=async e=>{e.preventDefault();let id=em();if(!id)return bad('em','Bạn chưa nhập tên đăng nhập hoặc email.');if(!pw())return bad('pw','Bạn chưa nhập mật khẩu.');
      if(!id.includes('@')){id=id.toLowerCase();const er=chkUser(id);if(er)return bad('em',er);id=uMail(id)}
      busy('si',1,'Đang đăng nhập…');msg('');try{await AUTH.signInWithEmailAndPassword(id,pw())}catch(x){busy('si',0);const c=x&&x.code||'';msg(/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)?'Sai tên đăng nhập, email hoặc mật khẩu.':authErr(x))}};
    $('#fp').onclick=async()=>{const id=em();if(!id.includes('@')){msg(id?'Tài khoản bằng tên đăng nhập không có email nên không gửi thư đặt lại được. Tài khoản bằng email thì nhập email rồi bấm lại.':'Nhập email của bạn trước, rồi bấm lại.');return}
      try{await AUTH.sendPasswordResetEmail(id);msg('Đã gửi thư đặt lại mật khẩu tới '+id+'.',1)}catch(x){msg(authErr(x))}};
    return}
  capNew();$('#capn').onclick=()=>{capNew();$('#capi').focus()};
  $('#uf').onsubmit=async e=>{e.preventDefault();if($('#hp').value)return;
    const n=$('#un').value.trim().toLowerCase(),p1=$('#p1').value,p2=$('#p2').value,cp=$('#capi').value.trim().toUpperCase();
    const er=chkUser(n);if(er)return bad('un',er);if(p1.length<6)return bad('p1','Mật khẩu cần ít nhất 6 ký tự.');if(p2!==p1)return bad('p2','Hai lần nhập mật khẩu chưa giống nhau.');
    if(!cp)return bad('capi','Bạn chưa nhập mã xác thực.');
    if(cp!==CAP){capTry++;const t=capTry;capNew();capTry=t;return bad('capi','Mã xác thực chưa đúng, mình đã đổi mã mới. Thử lại nhé.')}
    busy('suo',1,'Đang tạo tài khoản…');msg('');
    try{const r=await AUTH.createUserWithEmailAndPassword(uMail(n),p1);try{await r.user.updateProfile({displayName:n})}catch(x){}}
    catch(x){busy('suo',0);capNew();const c=x&&x.code||'';if(c==='auth/email-already-in-use')return bad('un','Tên đăng nhập "'+n+'" đã có người dùng. Chọn tên khác, hoặc chuyển sang Đăng nhập.');msg(authErr(x))}};
  setTimeout(()=>{const u=$('#un');if(u&&matchMedia('(pointer:fine)').matches)u.focus()},50)}
function accountUI(){if(!FBCFG)return '';return '<div class="box set" style="margin-top:12px"><h2>Tài khoản</h2>'+(USER?'<div class="row"><label>'+esc(uName(USER))+'<small>'+esc(uSub(USER))+'</small></label><button class="btn ghost" id="so" style="min-height:44px;font-size:15px;padding:0 14px">Đăng xuất</button></div>':'<div class="row"><label>Chưa đăng nhập<small>Đăng nhập để giữ tiến độ trên mọi máy. Vườn đang chơi sẽ được chuyển vào tài khoản nếu tài khoản đó còn trống.</small></label><button class="btn ghost" id="li" style="min-height:44px;font-size:15px;padding:0 14px">Đăng nhập</button></div>')+'</div>'}
function bindAccount(){const so=$('#so');if(so)so.onclick=async()=>{clearTimeout(pushT);try{await push()}catch(e){}await AUTH.signOut()};const li=$('#li');if(li)li.onclick=()=>{try{localStorage.removeItem('vuonchu.guest')}catch(e){}render()}}
addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&DB&&syncReady){clearTimeout(pushT);pushFirst=0;push();try{lbPush(true)}catch(e){}}});

/* ---------- boot ---------- */
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
function checkUpd(){if(/[?&]test/.test(location.search))return;fetch('version.json?t='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(!j||!j.v||j.v===APP_VER||document.querySelector('.updbar'))return;const d=document.createElement('div');d.className='updbar';d.innerHTML='<span>Đã có bản mới '+esc(j.v)+'</span><button>Cập nhật ngay</button>';d.querySelector('button').onclick=()=>{try{save()}catch(e){}location.reload()};document.body.appendChild(d)}).catch(()=>{})}
setTimeout(checkUpd,8000);setInterval(checkUpd,600000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkUpd()});
async function boot(){
  try{const [wd,hz]=await Promise.all([getJSON('data/words.json','Đang tải từ vựng…'),getJSON('data/hanzi.json')]);
    const cols=wd.cols;W=wd.w.map(r=>{const o={};cols.forEach((k,i)=>o[k]=r[i]);return o});HZ=hz;EV=wd.ev;
    W.forEach(w=>{IDX[w.hz]=w;(BYLV[w.lv]||(BYLV[w.lv]=[])).push(w);if(w.ex&&EXI[w.ex]==null)EXI[w.ex]=w.au});
    BYLV[6]=EV.map(h=>IDX[h]).filter(Boolean);buildLessons(wd.evg);
    try{quoteSides();const ft=document.getElementById('foot');if(ft)ft.outerHTML=footHTML();loadListen().catch(()=>{})}catch(e){}
  }catch(e){$('#app').innerHTML='<div class="loading"><p>Không tải được dữ liệu từ vựng. Kiểm tra mạng rồi tải lại trang.</p></div>';return}
  if(FBCFG&&window.firebase){try{firebase.initializeApp(FBCFG);
      /* App Check: reCAPTCHA (chấm điểm ẩn, không hiện ô tích) chứng minh yêu cầu đến từ trang thật; khóa đặt ở window.APPCHECK_KEY trong config.js */
      if(window.APPCHECK_KEY&&firebase.appCheck){try{firebase.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(window.APPCHECK_KEY),true)}catch(e){console.warn('appcheck',e)}}
      AUTH=firebase.auth();FS=firebase.firestore();
      AUTH.onAuthStateChanged(u=>{authKnown=true;if(G)quitSilently();useAccount(u)});renderLoading('Đang kiểm tra đăng nhập…');return}
    catch(e){console.error(e)}}
  authKnown=true;load();buildOrder();plotLv=Math.min(5,S.set.start||1);colLv=plotLv;render()}
function quitSilently(){$('#game').classList.add('hide');document.body.style.overflow='';G=null;hideFb()}
boot();
}
