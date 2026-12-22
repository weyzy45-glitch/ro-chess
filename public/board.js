'use strict';
const F='abcdefgh',NAMES={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'};
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
/* ---------- Звук: клики из move.mp3 (файл содержит 9 ударов, берём нужные фрагменты) ---------- */
const Snd={ac:null,buf:null,on:localStorage.snd!=='0',
  init(){if(this.ac)return;try{this.ac=new(window.AudioContext||window.webkitAudioContext)();fetch('move.mp3').then(r=>r.arrayBuffer()).then(b=>this.ac.decodeAudioData(b)).then(b=>this.buf=b).catch(()=>{})}catch(e){}},
  clip(at,dur,vol,rate){if(!this.on||!this.ac||!this.buf)return;if(this.ac.state=='suspended')this.ac.resume();const s=this.ac.createBufferSource(),g=this.ac.createGain(),t=this.ac.currentTime;
    s.buffer=this.buf;s.playbackRate.value=rate;g.gain.setValueAtTime(vol,t);g.gain.setValueAtTime(vol,t+dur*.6);g.gain.linearRampToValueAtTime(0,t+dur);s.connect(g).connect(this.ac.destination);s.start(t,at,dur)},
  move(cap){const M=[1.15,2.58,8.14,12.24,14.51];cap?this.clip(18.76,.5,1,1):this.clip(M[Math.random()*M.length|0],.35,.85,1)},
  tone(f,d=0,l=.16){if(!this.on||!this.ac)return;const o=this.ac.createOscillator(),g=this.ac.createGain(),t=this.ac.currentTime+d;o.frequency.value=f;o.type='sine';
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.12,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(g).connect(this.ac.destination);o.start(t);o.stop(t+l)},
  check(){this.tone(740,.05);this.tone(988,.13)},start(){this.tone(523);this.tone(784,.1)},end(){[659,523,392].forEach((f,i)=>this.tone(f,i*.13,.24))},low(){this.tone(1200);this.tone(1200,.15)}};
addEventListener('pointerdown',()=>Snd.init(),{once:true});
/* ---------- Доска: плавная анимация, перетаскивание, премувы, стрелки ---------- */
const Bd={g:null,flip:false,sel:null,pcs:[],user:[],ext:[],pre:[],pf:null,ctrl:null,lm:undefined,lastT:0,drag:null,rs:null,
  mount(root,g,interactive=true){this.root=root;this.sq=$('#sq',root);this.ps=$('#ps',root);this.ar=$('#ar',root);this.pr=$('#pr',root);this.g=g;this.pcs=[];this.sel=null;this.user=[];this.ext=[];this.pre=[];this.pf=null;this.ctrl=null;this.lm=undefined;this.drag=null;
    this.ps.textContent='';this.build();this.render(false);
    if(interactive){root.onpointerdown=e=>this.down(e);root.onpointermove=e=>this.mv(e);root.onpointerup=e=>this.up(e);root.onpointercancel=()=>this.cancel();root.oncontextmenu=e=>e.preventDefault()}},
  build(){this.sq.textContent='';this.cells={};for(let y=0;y<8;y++)for(let x=0;x<8;x++){const s=this.flip?F[7-x]+(y+1):F[x]+(8-y),d=document.createElement('div');
    d.className='c '+((F.indexOf(s[0])+ +s[1])%2?'d':'l');if(x==0)d.insertAdjacentHTML('beforeend',`<i class="r">${s[1]}</i>`);if(y==7)d.insertAdjacentHTML('beforeend',`<i class="f">${s[0]}</i>`);this.sq.append(d);this.cells[s]=d}},
  setFlip(v){this.flip=v;this.build();this.render()},
  xy(s){const x=F.indexOf(s[0]),y=8-s[1];return this.flip?[7-x,7-y]:[x,y]},
  at(e){const r=this.root.getBoundingClientRect();let x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);if(x<0||x>7||y<0||y>7)return null;return this.flip?F[7-x]+(y+1):F[x]+(8-y)},
  legal(){return this.sel?this.g.moves({square:this.sel,verbose:true}):[]},
  render(anim=true){const g=this.g,h=g.history({verbose:true}),l=h[h.length-1],lm=this.lm!==undefined?this.lm:(l&&{from:l.from,to:l.to});
    const L=this.legal(),D=new Set(L.map(m=>m.to)),C=new Set(L.filter(m=>m.captured||m.flags.includes('e')).map(m=>m.to));
    let ck=null;if(g.in_check()){const t=g.turn();g.board().forEach((r,y)=>r.forEach((c,x)=>{if(c&&c.type=='k'&&c.color==t)ck=F[x]+(8-y)}))}
    const pm=new Set([...this.pre.flatMap(m=>[m.from,m.to]),this.pf].filter(Boolean));
    for(const s in this.cells){const c=this.cells[s].classList;c.toggle('last',!!lm&&(lm.from==s||lm.to==s));c.toggle('sel',this.sel==s);c.toggle('to',D.has(s));c.toggle('cap',C.has(s));c.toggle('chk',ck==s);c.toggle('pm',pm.has(s))}
    this.pieces(anim);this.arrows()},
  pieces(anim){const want=[];this.g.board().forEach((r,y)=>r.forEach((c,x)=>c&&want.push({sq:F[x]+(8-y),k:c.color+c.type,c})));
    const old=new Set(this.pcs),next=[],take=(w,p)=>{old.delete(p);p.moved=p.sq!=w.sq;p.sq=w.sq;next.push(p);w.done=1};
    for(const w of want){const p=[...old].find(p=>p.k==w.k&&p.sq==w.sq);if(p)take(w,p)}
    const dist=(a,b)=>Math.abs(a.charCodeAt(0)-b.charCodeAt(0))+Math.abs(a[1]-b[1]);
    for(const w of want.filter(w=>!w.done)){let best=null,bd=99;for(const p of old)if(p.k==w.k){const d=dist(p.sq,w.sq);if(d<bd){bd=d;best=p}}if(best)take(w,best)}
    for(const w of want.filter(w=>!w.done)){let best=null;for(const p of old)if(p.k==w.k[0]+'p'&&Math.abs(p.sq.charCodeAt(0)-w.sq.charCodeAt(0))<=1&&Math.abs(p.sq[1]-w.sq[1])==1)best=p;
      if(best){take(w,best);best.promo=w}else{const el=document.createElement('piece');el.className=NAMES[w.c.type]+' '+(w.c.color=='w'?'white':'black')+(anim&&this.pcs.length?' in':'');
        const p={el,k:w.k,sq:w.sq,moved:false};const[x,y]=this.xy(w.sq);el.style.transform=`translate(${x*100}%,${y*100}%)`;this.ps.append(el);next.push(p);w.done=1}}
    const now=performance.now();let changed=false;
    for(const p of old){p.el.classList.add('out');setTimeout(()=>p.el.remove(),220)}
    for(const p of next){const[x,y]=this.xy(p.sq);p.el.style.transform=`translate(${x*100}%,${y*100}%)`;p.el.classList.remove('drag');
      if(p.moved&&anim){changed=true;p.el.classList.add('mv');setTimeout(()=>p.el.classList.remove('mv'),260)}
      if(p.promo){const w=p.promo;p.promo=null;p.k=w.k;setTimeout(()=>{p.el.className=NAMES[w.c.type]+' '+(w.c.color=='w'?'white':'black')+' pop'},anim?110:0)}}
    this.root.style.setProperty('--dur',(now-this.lastT<380?110:190)+'ms');if(changed)this.lastT=now;this.pcs=next},
  arrows(){const c=s=>this.xy(s).map(v=>v+.5),A=[...this.user.map(a=>({...a,col:'#3b82f6'})),...this.ext.map(a=>({...a,col:'#4ea66b'}))];
    this.ar.innerHTML=A.map(a=>{const[x,y]=c(a.from),[u,v]=c(a.to);if(a.from==a.to)return`<circle cx="${x}" cy="${y}" r=".46" fill="none" stroke="${a.col}" stroke-width=".07"/>`;
      const L=Math.hypot(u-x,v-y)-.32,deg=Math.atan2(v-y,u-x)*180/Math.PI;return`<g transform="translate(${x} ${y}) rotate(${deg})" fill="${a.col}"><rect x=".2" y="-.08" width="${L-.2}" height=".16"/><path d="M${L} -.26L${L+.34} 0L${L} .26Z"/></g>`}).join('')},
  down(e){const c=this.ctrl;if(!c)return;const s=this.at(e);if(!s)return;
    if(e.button==2){if(this.pre.length||this.pf){this.pre=[];this.pf=null;this.render()}else this.rs=s;return}
    this.user=[];const mine=this.g.get(s);
    if(c.canMove()){if(this.sel&&this.sel!=s&&this.legal().some(m=>m.to==s)){const f=this.sel;this.sel=null;c.move(f,s);this.render();return}
      if(mine&&mine.color==c.color){const again=this.sel==s;this.sel=s;this.drag={s,again,p:this.pcs.find(p=>p.sq==s),x:e.clientX,y:e.clientY,moved:false};try{this.root.setPointerCapture(e.pointerId)}catch(_){}}else this.sel=null;
      this.render()}
    else if(c.canPre&&c.canPre()){if(this.pf&&this.pf!=s){c.pre(this.pf,s);this.pf=null}else this.pf=mine&&mine.color==c.color?s:null;this.render()}},
  mv(e){const d=this.drag;if(!d||!d.p)return;if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;d.moved=true;d.p.el.classList.add('drag');
    const r=this.root.getBoundingClientRect(),w=r.width/8;d.p.el.style.transform=`translate(${e.clientX-r.left-w/2}px,${e.clientY-r.top-w/2}px)`},
  up(e){const s=this.at(e);
    if(e.button==2){if(this.rs&&s){const i=this.user.findIndex(a=>a.from==this.rs&&a.to==s);i<0?this.user.push({from:this.rs,to:s}):this.user.splice(i,1);this.arrows()}this.rs=null;return}
    const d=this.drag;if(!d)return;this.drag=null;const ok=d.moved&&s&&s!=d.s&&this.legal().some(m=>m.to==s);
    if(ok){this.sel=null;d.p.el.classList.remove('drag');this.ctrl.move(d.s,s)}else if(!d.moved&&d.again)this.sel=null;
    this.render()},
  cancel(){this.drag=null;this.render()},
  askPromo(color,cb){const p=this.pr;p.className='cg-wrap on';p.innerHTML=['q','r','b','n'].map(t=>`<button data-t="${t}"><piece class="${NAMES[t]} ${color=='w'?'white':'black'}"></piece></button>`).join('');
    p.onclick=e=>{const b=e.target.closest('button');p.className='cg-wrap';p.innerHTML='';cb(b?b.dataset.t:null)}}
};
/* ---------- Stockfish (WASM в браузере, сервер не нагружается) ---------- */
const BOT=[{skill:0,depth:1,ms:60,rand:.35},{skill:3,depth:3,ms:120,rand:.12},{skill:8,depth:6,ms:250,rand:.02},{skill:13,depth:10,ms:500,rand:0},{skill:18,depth:14,ms:1000,rand:0},{skill:20,depth:20,ms:2000,rand:0}];
const Eng={w:null,cur:null,pend:null,
  boot(){this.w=new Worker('sf.js');this.w.onmessage=e=>{const s=String(e.data);if(!s.startsWith('bestmove'))return;const c=this.cur;this.cur=null;if(c)c(s.split(' ')[1]);if(this.pend){const p=this.pend;this.pend=null;this.run(p)}};
    this.w.postMessage('uci');this.w.postMessage('setoption name Threads value 1');this.w.postMessage('setoption name Hash value 16')},
  run(p){this.cur=p.res;const w=this.w;w.postMessage('setoption name Skill Level value '+p.lv.skill);w.postMessage('position fen '+p.fen);w.postMessage(`go depth ${p.lv.depth} movetime ${p.lv.ms}`)},
  ask(fen,lv){if(!this.w)this.boot();return new Promise(res=>{const p={fen,lv,res};if(this.cur){this.pend=p;this.w.postMessage('stop')}else this.run(p)})},
  stop(){if(this.cur)this.w.postMessage('stop')}};
/* ---------- Анализ партии ---------- */
const winPct=cp=>100/(1+Math.exp(-.00368208*cp));
const Ana={w:null,token:0,
  fenEval(fen,w){return new Promise(res=>{const c=new Chess(fen);if(c.game_over())return res({lines:[],cp:c.in_checkmate()?(c.turn()=='w'?-10000:10000):0,over:true});
    const L=[];w.onmessage=e=>{const s=String(e.data),m=s.match(/ multipv (\d+) score (cp|mate) (-?\d+).* pv (.+)/);
      if(m){const k=+m[1]-1,v=+m[3],cp=m[2]=='cp'?v:(v>0?10000-v:-10000-v),sign=c.turn()=='w'?1:-1;L[k]={cp:cp*sign,mate:m[2]=='mate'?v*sign:null,pv:m[4].trim().split(' ').slice(0,6)}}
      if(s.startsWith('bestmove'))res({lines:L.filter(Boolean),cp:L[0]?L[0].cp:0})};
    w.postMessage('position fen '+fen);w.postMessage('go depth 15 movetime 650')})},
  async run(fens,onProg){const tk=++this.token;if(this.w)this.w.terminate();const w=this.w=new Worker('sf.js');w.postMessage('uci');w.postMessage('setoption name MultiPV value 3');w.postMessage('setoption name Hash value 32');
    const out=[];for(let i=0;i<fens.length;i++){onProg(i+1,fens.length);const r=await this.fenEval(fens[i],w);if(tk!=this.token)return null;out.push(r)}w.terminate();this.w=null;return out},
  stop(){this.token++;if(this.w){this.w.terminate();this.w=null}},
  classify(evals,moves){const q=[],acc={w:[],b:[]},cnt={w:{i:0,m:0,b:0},b:{i:0,m:0,b:0}};
    moves.forEach((m,i)=>{const c=m.color,a=winPct(evals[i].cp),b=winPct(evals[i+1].cp),before=c=='w'?a:100-a,after=c=='w'?b:100-b,loss=Math.max(0,before-after);
      const top=evals[i].lines[0]&&evals[i].lines[0].pv[0],best=top==m.from+m.to+(m.promotion||'');
      let t=best||loss<2?'best':loss<5?'good':loss<10?'i':loss<20?'m':'b';if(t=='i')cnt[c].i++;if(t=='m')cnt[c].m++;if(t=='b')cnt[c].b++;q.push(t);
      acc[c].push(Math.max(0,Math.min(100,103.17*Math.exp(-.04354*loss)-3.17)))});
    const av=a=>a.length?Math.round(a.reduce((x,y)=>x+y)/a.length*10)/10:null;return{q,acc:{w:av(acc.w),b:av(acc.b)},cnt}}};
