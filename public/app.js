'use strict';
let LANG=localStorage.lang||((navigator.language||'ru').startsWith('uk')?'uk':(navigator.language||'').startsWith('en')?'en':'ru');
const t=(k,p)=>{let s=(I18N[LANG]&&I18N[LANG][k])||I18N.ru[k]||k;if(p)for(const x in p)s=s.replace('{'+x+'}',p[x]);return s};
const ic=n=>`<svg class="ic"><use href="#i-${n}"/></svg>`,esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num=n=>Number(n).toLocaleString(LANG=='en'?'en-US':'ru-RU').replace(/\u00a0/g,' ');
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h};
const avatar=(n,cls='')=>`<span class="av ${cls}" style="background:hsl(${hue(n)} 38% 38%)">${esc((n||'?')[0].toUpperCase())}</span>`;
const pv=on=>on?`<abbr class="pv" data-act="pvtip" title="${t('provTip')}">?</abbr>`:'';
const badge=ti=>ti?`<span class="tb ${ti}">${ti}</span>`:'';
const GROUPS=[['bullet','bullet',['1+0','2+0']],['blitz','bolt',['3+0','3+2','5+0','5+2']],['rapid','clock',['10+0','10+5']]];
const catOf=tc=>{const[m,i]=tc.split('+').map(Number),x=m*60+40*i;return x<180?'bullet':x<480?'blitz':'rapid'};
const S={user:null,stats:{online:0,games:0,users:0},ws:null,view:'home',ready:false,guestNote:false};
const store={get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const today=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*60000)/864e5);
function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2600)}
/* ---------- сеть ---------- */
const send=o=>{if(S.ws&&S.ws.readyState==1){S.ws.send(JSON.stringify(o));return true}return false};
function connect(){
  if(!location.protocol.startsWith('http')){S.ready=true;return}
  const ws=S.ws=new WebSocket(location.origin.replace('http','ws'));
  ws.onopen=()=>{const k=localStorage.tk;if(k)send({t:'resume',token:k});S.ready=true;$('#offl')&&$('#offl').remove()};
  ws.onmessage=e=>onMsg(JSON.parse(e.data));
  ws.onclose=()=>{if(Game.mode=='online'&&!Game.ended)Game.finish({reason:'disconnect',result:'loss',local:true});if(!$('#offl'))$('#hd').insertAdjacentHTML('afterend',`<div id="offl" class="hint bad" style="text-align:center">${t('offline')}</div>`);setTimeout(connect,2500)};
}
function onMsg(d){
  if(d.t=='stats'){S.stats=d;paintStats()}
  else if(d.t=='auth'){S.user=d;localStorage.tk=d.token;closeOv();hdr();if(S.view=='home'||S.view=='profile'||S.view=='leaders')go(S.view)}
  else if(d.t=='relogin'){localStorage.removeItem('tk')}
  else if(d.t=='loggedout'){localStorage.removeItem('tk');location.reload()}
  else if(d.t=='err')Auth.error(d.code);
  else if(d.t=='avail')Auth.avail(d);
  else if(d.t=='start'){Search.stop();Game.startOnline(d)}
  else if(d.t=='move')Game.remoteMove(d);
  else if(d.t=='clk')Game.syncClk(d.clk);
  else if(d.t=='end')Game.finish(d);else if(d.t=='draw')Game.drawAsk();else if(d.t=='drawno'){Game.offered=false;toast(t('drawNo'))}else if(d.t=='drawx'){Game.offered=false;const e=$('#dr');if(e)e.innerHTML=''}
  else if(d.t=='top')Leaders.data(d);
  else if(d.t=='user')Profile.data(d.u);
}
/* ---------- шапка и маршруты ---------- */
function hdr(){const nav=[['home','home'],['bots','bots'],['puzzles','puzzles'],['profile','profile'],['leaders','leaders']];
  $('#hd').innerHTML=`<div class="logo" data-act="nav" data-v="home"><i>♜</i><span>Ro.chess</span></div><nav class="nav">${nav.map(([v,k])=>`<button data-act="nav" data-v="${v}" class="${S.view==v?'on':''}">${t(k)}</button>`).join('')}</nav>
  <div class="hr"><select class="sel" id="lang" aria-label="Language"><option value="ru">RU</option><option value="uk">UK</option><option value="en">EN</option></select>
  ${S.user?`<div class="chip" data-act="nav" data-v="profile">${avatar(S.user.name)}<span>${badge(S.user.title)}${esc(S.user.name)}</span></div><button class="btn sm" data-act="logout">${t('logout')}</button>`:`<button class="btn sm" data-act="auth" data-m="register">${t('register')}</button><button class="btn pri sm" data-act="auth" data-m="login">${t('login')}</button>`}</div>`;
  $('#lang').value=LANG;$('#lang').onchange=e=>{LANG=e.target.value;localStorage.lang=LANG;document.documentElement.lang=LANG;hdr();go(S.view)}}
function paintStats(){const s=S.stats;$$('[data-st]').forEach(e=>e.textContent=num(s[e.dataset.st]))}
function go(v,arg){S.view=v;Ana.stop();if(v!='game'){Game.leave()}hdr();const V=$('#view');V.className='';scrollTo(0,0);
  ({home:Home,bots:Bots,puzzles:Puzzles,profile:Profile,leaders:Leaders,analysis:Review}[v]).show(V,arg);paintStats()}
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(!a)return;const x=ACT[a.dataset.act];if(x)x(a,e)});
const ACT={pvtip:()=>toast(t('provTip')),nav:a=>go(a.dataset.v),auth:a=>Auth.open(a.dataset.m),logout:()=>{localStorage.removeItem('tk');send({t:'logout'});setTimeout(()=>location.reload(),1200)},
  seek:a=>Search.start(a.dataset.tc),quick:()=>Search.start(store.get('lastTc')||'5+0'),puzzle:a=>Puzzle.open(+a.dataset.n,today(),true)};
/* ---------- главная ---------- */
const Home={show(V){const pz=PUZZLES[1][today()%PUZZLES[1].length],done=(store.get('pz')||{}).m1==today();
  V.innerHTML=`<section class="hero"><div class="bgking cg-wrap"><piece class="king black"></piece></div><div style="position:relative"><h1>Ro.chess</h1><p class="tag">${t('tagline')}</p>
  <div class="kpis"><div class="kpi"><small><span class="dot"></span>${t('online')}</small><b data-st="online">0</b></div><div class="kpi"><small>${ic('grid')}${t('gamesPlayed')}</small><b data-st="games">0</b></div><div class="kpi"><small>${ic('users')}${t('usersCount')}</small><b data-st="users">0</b></div></div>
  <h3 style="margin-bottom:14px">${t('timeControl')}</h3>${GROUPS.map(([c,i,l])=>`<div class="grp"><h3>${ic(i)}${t(c)}</h3><div class="tiles">${l.map(x=>`<button class="tile" data-act="seek" data-tc="${x}">${x}</button>`).join('')}</div></div>`).join('')}
  <button class="btn pri lg" data-act="quick">${ic('play')}${t('quick')}</button></div>
  <div class="side"><div class="pvb"><div class="bd mini" id="pv"><div id="sq"></div><div id="ps" class="cg-wrap"></div><svg id="ar" viewBox="0 0 8 8"></svg><div id="pr"></div></div></div>
  <div class="card row"><div class="sp"><h3>${t('daily')}</h3><div style="margin-top:4px;font-weight:600">${t('mate1')}${done?' · '+t('solved'):''}</div></div><button class="btn pri" data-act="puzzle" data-n="1">${t('solve')}</button></div></div></section>`;
  Bd.mount($('#pv'),new Chess(pz),false)}};
/* ---------- вход / регистрация ---------- */
const Auth={mode:'login',open(m){this.mode=m||'login';const r=this.mode=='register';
  $('#ov').innerHTML=`<div class="bk" data-act="bk"><div class="card modal"><button class="x" data-act="close" aria-label="${t('close')}">${ic('x')}</button><h2>${r?t('register'):t('login')}</h2><p class="mu" style="margin:4px 0 6px">${r?t('regSub'):t('loginSub')}</p>
  <div class="field">${ic('user')}<input id="an" placeholder="${t('nick')}" maxlength="16" autocomplete="username" autocapitalize="off"></div><div class="hint" id="ah"></div>
  <div class="field">${ic('lock')}<input id="ap" type="password" placeholder="${t('pass')}" autocomplete="${r?'new-password':'current-password'}"><button type="button" data-act="eye" aria-label="show">${ic('eye')}</button></div>
  ${r?`<div class="field">${ic('lock')}<input id="ap2" type="password" placeholder="${t('pass2')}" autocomplete="new-password"><button type="button" data-act="eye" aria-label="show">${ic('eye')}</button></div>
  <div class="meter" id="mt"><span>${t('strength')}</span><b></b><b></b><b></b><b></b></div>`:''}
  <div class="hint bad" id="ae"></div><button class="btn pri lg" id="as" style="width:100%;margin-top:8px">${r?t('register'):t('login')}</button>
  <p class="mu" style="text-align:center;margin:16px 0 0">${r?t('haveAcc'):t('noAcc')} <a href="#" data-act="auth" data-m="${r?'login':'register'}" style="color:var(--ac);text-decoration:none;font-weight:600">${r?t('login'):t('register')}</a></p></div></div>`;
  const nn=$('#an'),p=$('#ap');nn.focus();let tm;
  if(r){nn.oninput=()=>{clearTimeout(tm);const v=nn.value.trim(),h=$('#ah');if(!v){h.textContent='';return}if(!/^[\p{L}\p{N}_-]{3,16}$/u.test(v)){h.className='hint bad';h.textContent=t('e_badnick');return}tm=setTimeout(()=>send({t:'check',name:v}),350)};
    p.oninput=()=>{const v=p.value;let s=0;if(v.length>=6)s++;if(v.length>=10)s++;if(/[a-z]/.test(v)&&/[A-Z]/.test(v))s++;if(/\d/.test(v)&&/[^\w]|_/.test(v)||/\d/.test(v)&&v.length>=10)s++;$('#mt').className='meter s'+s}}
  $('#as').onclick=()=>this.submit();$$('#ov input').forEach(i=>i.onkeydown=e=>{if(e.key=='Enter')this.submit()})},
  avail(d){const h=$('#ah');if(!h||d.name!=$('#an').value.trim())return;h.className='hint '+(d.ok?'ok':'bad');h.textContent=d.ok?t('nickFree'):t('nickBusy')},
  submit(){const r=this.mode=='register',name=$('#an').value.trim(),pass=$('#ap').value,e=$('#ae');e.textContent='';
    if(!/^[\p{L}\p{N}_-]{3,16}$/u.test(name))return e.textContent=t('e_badnick');if(pass.length<6)return e.textContent=t('e_badpass');if(r&&pass!=$('#ap2').value)return e.textContent=t('e_match');
    if(!send({t:this.mode,name,pass}))return e.textContent=t('e_server');const b=$('#as');b.disabled=true;b.innerHTML='<span class="spin"></span>'},
  error(code){const e=$('#ae'),b=$('#as');if(b){b.disabled=false;b.textContent=this.mode=='register'?t('register'):t('login')}if(e)e.textContent=t('e_'+code)}};
Object.assign(ACT,{close:closeOv=>closeOv,bk:(a,e)=>{if(e.target==a)closeOv()},eye:a=>{const i=a.parentElement.querySelector('input'),h=i.type=='password';i.type=h?'text':'password';a.innerHTML=ic(h?'eyeoff':'eye')}});
ACT.close=()=>closeOv();function closeOv(){$('#ov').innerHTML=''}
/* ---------- поиск соперника ---------- */
const Search={tc:null,t0:0,iv:null,
  start(tc){if(!S.user){Auth.open('login');return toast(t('loginFirst'))}if(!send({t:'seek',tc}))return toast(t('offline'));this.tc=tc;store.set('lastTc',tc);this.t0=Date.now();
    $('#ov').innerHTML=`<div class="bk"><div class="card srch"><div class="kn"><div class="cg-wrap"><piece class="knight white"></piece></div></div><h2>${t('searching')}</h2>
    <p class="mu" style="margin:6px 0">${t(catOf(tc))} · ${tc}</p><div class="t" id="st">0:00</div><button class="btn" id="sc">${t('cancel')}</button></div></div>`;
    $('#sc').onclick=()=>{send({t:'cancel'});this.stop()};clearInterval(this.iv);this.iv=setInterval(()=>{const s=Math.floor((Date.now()-this.t0)/1000),e=$('#st');if(e)e.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`},500)},
  stop(){clearInterval(this.iv);this.tc=null;closeOv()}};
/* ---------- партия ---------- */
const LVL=[1,2,3,4,5,6,7,8];
const Game={mode:null,g:null,me:'w',tc:null,inc:0,clk:{w:0,b:0},stamp:0,ended:null,opp:{},lv:0,gen:0,timer:null,sure:0,busy:false,pz:null,
  leave(){this.gen++;clearInterval(this.timer);Eng.stop();Ana.stop();this.mode=null;this.ended=null},
  template(side){return`<div class="game"><div class="gcol"><div class="pbar" id="pt"></div><div class="bd" id="board"><div id="sq"></div><div id="ps" class="cg-wrap"></div><svg id="ar" viewBox="0 0 8 8"></svg><div id="pr"></div><div id="rs" hidden></div></div><div class="pbar" id="pb"></div></div><aside class="gside">${side}</aside></div>`},
  bars(){const o=this.opp,me=S.user,top=Bd.flip?'w':'b',mk=(c)=>{const mine=c==this.me,nm=mine?(me?me.name:t('you')):(o.name||'');const ti=mine?(me&&this.mode=='online'?me.title:''):o.title,r=mine?this.myRating:(o.rating?o.rating.r+pv(o.rating.p):'');
      return`${avatar(nm)}<div class="pn"><b>${badge(ti)}${esc(nm)}</b><small>${r?t('rating')+' '+r:''}${this.cap(c)}</small></div><div class="clk" id="clk-${c}"></div>`};
    if(this.mode=='puzzle'||this.mode=='analysis'){$('#pt').hidden=$('#pb').hidden=true;return}$('#pt').innerHTML=mk(top);$('#pb').innerHTML=mk(top=='w'?'b':'w');this.clocks()},
  cap(c){const V={p:1,n:3,b:3,r:5,q:9},G={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛'};let h=this.g.history({verbose:true}),mine=h.filter(m=>m.color==c&&m.captured),oth=h.filter(m=>m.color!=c&&m.captured);
    const d=mine.reduce((a,m)=>a+V[m.captured],0)-oth.reduce((a,m)=>a+V[m.captured],0);return mine.length?` · ${mine.map(m=>G[m.captured]).join('')}${d>0?' +'+d:''}`:''},
  clocks(){for(const c of['w','b']){const e=$('#clk-'+c);if(!e)continue;if(!this.tc){e.textContent='';continue}const ms=Math.max(0,this.clk[c]),s=ms/1000;e.textContent=s<20?s.toFixed(1):`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
      e.classList.toggle('run',!this.ended&&this.g.history().length>0&&this.g.turn()==c);e.classList.toggle('low',this.tc&&ms<10000&&!this.ended&&this.g.turn()==c&&this.g.history().length>0)}},
  side(){return`<div class="card"><div class="stt" id="stt"></div><div id="dr"></div><div class="row" style="margin-top:12px" id="ctl"></div></div><div class="card mv" id="mvl"></div>`},
  begin({mode,color,tc,opp,fen,lv}){this.leave();this.mode=mode;this.me=color;this.opp=opp||{};this.lv=lv||0;this.g=new Chess(fen);this.ended=null;this.tc=tc?tc.split('+').map((v,i)=>+v*(i?1000:60000)):null;this.inc=this.tc?this.tc[1]:0;
    this.clk={w:this.tc?this.tc[0]:0,b:this.tc?this.tc[0]:0};this.stamp=0;this.offered=false;S.view='game';hdr();const V=$('#view');V.innerHTML=this.template(this.side());scrollTo(0,0);
    Bd.flip=color=='b';Bd.mount($('#board'),this.g);Bd.ctrl={color,canMove:()=>this.canMove(),canPre:()=>this.canPre(),move:(a,b)=>this.tryMove(a,b),pre:(a,b)=>{Bd.pre.push({from:a,to:b})}};
    const my=this.myRating;this.bars();this.ctl();this.status();this.moves();Snd.start();clearInterval(this.timer);this.timer=setInterval(()=>this.tick(),100);
    if(mode=='bot')this.botTurn()},
  startOnline(d){this.tcs=d.tc;this.myRating=d.cat&&S.user?S.user.ratings[d.cat].r+pv(S.user.ratings[d.cat].p):'';this.cat=d.cat;this.begin({mode:'online',color:d.color,tc:d.tc,opp:{name:d.opp.name,title:d.opp.title,rating:d.opp.rating}})},
  startBot(o){this.myRating='';this.begin({mode:'bot',color:o.color,tc:o.tc,opp:{name:'Stockfish '+o.lv,rating:null},lv:o.lv})},
  canMove(){return !this.ended&&this.g.turn()==this.me&&!this.busy&&!['analysis'].includes(this.mode)},
  canPre(){return !this.ended&&this.g.turn()!=this.me&&this.mode!='puzzle'&&this.mode!='analysis'},
  tryMove(from,to){const m=this.g.moves({square:from,verbose:true}).find(m=>m.to==to);if(!m)return;
    if(m.flags.includes('p'))return Bd.askPromo(this.me,p=>{if(p)this.play({from,to,promotion:p},true);else Bd.render()});this.play({from,to,promotion:m.promotion},true)},
  play(m,mine){if(this.mode=='puzzle')return this.pz.attempt(m);const n=this.g.history().length;
    if(this.tc&&n>=1){this.clk[this.g.turn()]+=this.inc}const mv=this.g.move(m);if(!mv)return false;this.stamp=Date.now();Bd.sel=null;Bd.user=[];
    Mv.after(mv);if(mine&&this.mode=='online')send({t:'move',m:{from:mv.from,to:mv.to,promotion:mv.promotion}});this.after(mv);return true},
  after(mv){Bd.render();this.bars();this.status();this.moves();
    if(this.mode=='bot'){const g=this.g;if(g.in_checkmate())return this.finish({reason:'mate',result:g.turn()==this.me?'loss':'win',local:true});if(g.in_stalemate()||g.in_draw())return this.finish({reason:'draw',result:'draw',local:true});this.botTurn()}
    if((this.mode=='online'||this.mode=='bot')&&this.g.turn()==this.me&&Bd.pre.length){const p=Bd.pre.shift();setTimeout(()=>{if(this.ended)return;const mm=this.g.moves({square:p.from,verbose:true}).find(x=>x.to==p.to);if(mm)this.play({from:p.from,to:p.to,promotion:mm.promotion?'q':undefined},true);else{Bd.pre=[];Bd.render()}},40)}},
  remoteMove(d){if(this.mode!='online'||this.ended)return;if(this.tc&&this.g.history().length>=1){}const mv=this.g.move(d.m);if(!mv)return;this.clk=d.clk;this.stamp=Date.now();Mv.after(mv);this.after(mv)},
  syncClk(c){this.clk=c;this.stamp=Date.now();this.clocks()},
  botTurn(){if(this.ended||this.g.turn()==this.me)return;const k=this.gen,lv=BOT[this.lv-1],fen=this.g.fen(),t0=Date.now();this.status();
    Eng.ask(fen,lv).then(u=>{const wait=Math.max(0,350-(Date.now()-t0));setTimeout(()=>{if(k!=this.gen||this.ended)return;let m;
      m={from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]};
      if(this.g.turn()!=this.me)this.play({from:m.from,to:m.to,promotion:m.promotion||'q'})},wait)})},
  tick(){if(!this.tc||this.ended||this.g.history().length<1)return;const n=Date.now(),c=this.g.turn();this.clk[c]-=n-this.stamp;this.stamp=n;this.clocks();
    if(this.clk[c]<=0&&this.mode=='bot')this.finish({reason:'time',result:c==this.me?'loss':'win',local:true});
    if(this.tc&&this.clk[this.me]<10000&&this.clk[this.me]>9800&&this.g.turn()==this.me)Snd.low()},
  ctl(){const bot=this.mode=='bot';$('#ctl').innerHTML=`<button class="btn" id="bres">${ic('flag')}${t('resign')}</button><button class="btn" id="bdr">${t('drawOffer')}</button><button class="btn" id="bflip">${ic('flip')}${t('flip')}</button><button class="btn" id="bsnd">${ic(Snd.on?'vol':'mute')}</button>${bot?`<button class="btn" id="bnew">${t('newGame')}</button>`:''}`;
    $('#bres').onclick=()=>{if(this.ended)return;if(Date.now()-this.sure<3000){this.sure=0;this.resign()}else{this.sure=Date.now();$('#bres').lastChild.textContent=t('resignSure');setTimeout(()=>{const b=$('#bres');if(b)b.lastChild.textContent=t('resign')},3000)}};
    $('#bdr').onclick=()=>this.offerDraw();$('#bflip').onclick=()=>{Bd.setFlip(!Bd.flip);this.bars()};$('#bsnd').onclick=()=>{Snd.on=!Snd.on;localStorage.snd=Snd.on?1:0;this.ctl()};if(bot)$('#bnew').onclick=()=>Bots.restart()},
  resign(){if(this.mode=='online')send({t:'end'});else this.finish({reason:'resign',result:'loss',local:true})},
  status(){const e=$('#stt');if(!e)return;e.textContent=this.ended?'':this.g.turn()==this.me?t('yourTurn'):(this.mode=='bot'?t('thinking'):t('theirTurn'))},
  moves(){const e=$('#mvl');if(!e)return;const h=this.g.history();e.innerHTML=h.map((m,i)=>(i%2?'':`<i>${i/2+1}.</i>`)+`<span>${m}</span>`).join('');e.scrollTop=1e6},
  finish(d){if(this.ended)return;if(this.mode=='online'&&d.local&&d.reason!='disconnect')return;this.ended=d;Bd.sel=null;Bd.pre=[];Bd.pf=null;const dr=$('#dr');if(dr)dr.innerHTML='';
    if(d.ratings&&S.user){S.user.ratings=d.ratings;S.user.title=d.title||'';hdr()}
    const mate=d.reason=='mate';if(mate){const tt=this.g.turn();this.g.board().forEach((r,y)=>r.forEach((c,x)=>{if(c&&c.type=='k'&&c.color==tt)Bd.mateSq=F[x]+(8-y)}))}
    Bd.render();this.clocks();this.status();if(d.reason!='abort')Snd.end();const k=this.gen;
    if(mate){const r=$('#rs');r.className='res hash';r.hidden=false;r.innerHTML='<b>#</b>'}
    setTimeout(()=>{if(k!=this.gen||this.ended!==d)return;this.dialog(d)},mate?3000:350)},
  dialog(d){const w=d.result=='win'?'win':d.result=='loss'?'loss':'draw',online=this.mode=='online',r=$('#rs');if(!r)return;
    const rb=d.delta!=null&&d.cat&&d.reason!='abort'?`<p class="${d.delta>=0?'up':'dn'}" style="font-weight:700;margin:8px 0">${t('ratingChange',{c:t(d.cat),d:(d.delta>=0?'+':'')+d.delta})}</p>`:'';
    r.className='res '+w;r.hidden=false;r.innerHTML=`<div><h2>${d.reason=='abort'?t('draw'):t(w)}</h2><p class="mu">${t('r_'+d.reason)}</p>${rb}<button class="btn pri" id="rn">${online?t('newOpp'):t('rematch')}</button>${this.g.history().length>=2?`<button class="btn" id="ra">${ic('chart')}${t('analysis')}</button>`:''}<button class="btn" id="rm">${t('menu')}</button><button class="btn" id="rc">${t('close')}</button></div>`;
    $('#rn').onclick=()=>{if(online){go('home');if(this.tcs)Search.start(this.tcs)}else Bots.restart()};const ra=$('#ra');if(ra)ra.onclick=()=>Review.fromGame();$('#rm').onclick=()=>go('home');$('#rc').onclick=()=>r.hidden=true},
  offerDraw(){if(this.ended)return;if(this.mode=='online'){if(this.offered)return;this.offered=true;send({t:'draw'});return toast(t('drawSent'))}
    if(this.mode!='bot'||this.g.turn()!=this.me)return;if(this.g.history().length<20)return toast(t('drawNo'));const k=this.gen;
    Eng.ask(this.g.fen(),{skill:20,depth:10,ms:400}).then(()=>{if(k!=this.gen||this.ended)return;if(Eng.cp>=-30)this.finish({reason:'agreed',result:'draw',local:true});else toast(t('drawNo'))})},
  drawAsk(){const e=$('#dr');if(!e||this.ended)return;e.innerHTML=`<div class="stt">${t('drawAsk')}</div><div class="row"><button class="btn pri sm" id="da">${t('accept')}</button><button class="btn sm" id="dn">${t('decline')}</button></div>`;
    $('#da').onclick=()=>{send({t:'drawok'});e.innerHTML=''};$('#dn').onclick=()=>{send({t:'drawno'});e.innerHTML=''}}};
const Mv={after(mv){Snd.move(!!mv.captured);if(Game.g&&Game.g.in_check())setTimeout(()=>Snd.check(),120)}};
/* ---------- боты ---------- */
const Bots={lv:3,col:'w',tc:'',show(V){V.innerHTML=`<h2>${t('botsTitle')}</h2><h3 style="margin:18px 0 10px">${t('level')}</h3>
  <div class="grid4">${LVL.map(i=>`<button class="lvc ${i==this.lv?'on':''}" data-lv="${i}"><b>Stockfish ${i}</b></button>`).join('')}</div>
  <div class="row" style="margin-top:22px;gap:22px"><div><h3 style="margin-bottom:8px">${t('color')}</h3><div class="seg" id="sc">${[['w','white'],['b','black'],['r','random']].map(([v,k])=>`<button data-v="${v}" class="${v==this.col?'on':''}">${t(k)}</button>`).join('')}</div></div>
  <div><h3 style="margin-bottom:8px">${t('time')}</h3><div class="seg" id="st2">${['','1+0','3+0','3+2','5+0','10+0'].map(v=>`<button data-v="${v}" class="${v==this.tc?'on':''}">${v||t('noclock')}</button>`).join('')}</div></div></div>
  <button class="btn pri lg" id="bgo" style="margin-top:26px">${ic('cpu')}${t('start')}</button>`;
  $$('.lvc',V).forEach(b=>b.onclick=()=>{this.lv=+b.dataset.lv;$$('.lvc',V).forEach(x=>x.classList.toggle('on',x==b))});
  const seg=(id,k)=>$$('#'+id+' button',V).forEach(b=>b.onclick=()=>{this[k]=b.dataset.v;$$('#'+id+' button',V).forEach(x=>x.classList.toggle('on',x==b))});seg('sc','col');seg('st2','tc');$('#bgo').onclick=()=>this.restart()},
  restart(){const c=this.col=='r'?(Math.random()<.5?'w':'b'):this.col;Game.startBot({color:c,tc:this.tc,lv:this.lv})}};
/* ---------- задачи ---------- */
const forces=(c,m)=>{c.move(m);const r=c.moves(),ok=r.length>0&&r.every(x=>{c.move(x);const y=c.moves().some(z=>z.endsWith('#'));c.undo();return y});c.undo();return ok};
const Puzzles={show(V){const s=store.get('pz')||{},d=today(),st=s.last>=d-1?s.streak:0;
  V.innerHTML=`<h2>${t('puzzles')}</h2><p class="mu" style="margin:4px 0 20px">${t('streak',{n:st||0})}</p><div class="grid3">${[1,2].map(n=>`<div class="card"><h3>${t('daily')}</h3><h2 style="margin:8px 0 14px;font-size:22px">${t('mate'+n)}</h2>
  <button class="btn ${s['m'+n]==d?'':'pri'}" data-act="puzzle" data-n="${n}">${s['m'+n]==d?t('solved'):t('solve')}</button></div>`).join('')}<div class="card"><h3>${t('randomPuzzle')}</h3><h2 style="margin:8px 0 14px;font-size:22px">${t('mate1')} / ${t('mate2')}</h2><button class="btn" id="prn">${t('solve')}</button></div></div>`;
  $('#prn').onclick=()=>Puzzle.open(1+(Math.random()*2|0),Math.random()*1e4|0,false)}};
const Puzzle={open(n,i,daily){const list=PUZZLES[n],fen=list[i%list.length],side=fen.split(' ')[1];Game.begin({mode:'puzzle',color:side,tc:'',fen});
  const p=Game.pz={n,i,daily,left:n,fen,msg:t(side=='w'?'pzWhite':'pzBlack')+t('mate'+n),done:false,
    attempt(m){if(Game.busy||p.done)return false;const g=Game.g,mm=g.moves({verbose:true}).find(x=>x.from==m.from&&x.to==m.to&&(!m.promotion||x.promotion==m.promotion));if(!mm)return false;
      const good=p.left==1?mm.san.endsWith('#'):forces(g,mm.san);g.move(mm);Mv.after(mm);Bd.sel=null;Bd.render();
      if(!good){Game.busy=true;p.msg=t('pzWrong');p.paint();setTimeout(()=>{if(Game.pz!=p)return;g.undo();Game.busy=false;Bd.render();p.paint()},750)}
      else if(p.left==1){p.done=true;p.msg=t('pzDone');p.paint();if(daily){const s=store.get('pz')||{},d=today();s['m'+n]=d;if(s.last!=d){s.streak=s.last==d-1?(s.streak||0)+1:1;s.last=d}store.set('pz',s)}}
      else{p.left--;Game.busy=true;p.msg=t('pzOk')+' '+t('pzOpp');p.paint();setTimeout(()=>{if(Game.pz!=p)return;const r=g.moves({verbose:true}),o=r[Math.random()*r.length|0];g.move(o);Mv.after(o);Game.busy=false;p.msg=t('mate1');Bd.render();p.paint()},650)}return true},
    paint(){const e=$('#stt');if(e)e.textContent=p.msg}};
  $('#ctl').innerHTML=`<button class="btn" id="z1">${t('pzRetry')}</button><button class="btn" id="z2">${t('pzShow')}</button><button class="btn" id="z3">${t('pzNext')}</button>`;
  $('#z1').onclick=()=>Puzzle.open(n,i,daily);$('#z3').onclick=()=>Puzzle.open(1+(Math.random()*2|0),Math.random()*1e4|0,false);
  $('#z2').onclick=()=>{if(Game.busy||p.done)return;const g=Game.g,m=p.left==1?g.moves({verbose:true}).find(x=>x.san.endsWith('#')):g.moves({verbose:true}).find(x=>forces(g,x.san));if(m){Bd.ext=[{from:m.from,to:m.to}];Bd.arrows();p.msg=m.san;p.paint()}};
  Game.bars();p.paint()}};
Game.pz=null;
/* ---------- профиль ---------- */
const Profile={show(V,name){name=name||(S.user&&S.user.name);if(!name){V.innerHTML=`<div class="card" style="max-width:420px"><p>${t('profileLogin')}</p><button class="btn pri" data-act="auth" data-m="login">${t('login')}</button></div>`;return}
  V.innerHTML=`<div class="card" id="pf"><span class="mu">${t('connecting')}</span></div>`;send({t:'user',name})},
  data(u){const V=$('#pf');if(!V)return;if(!u){V.textContent=t('notFound');return}const g=u.w+u.l+u.d,R=u.ratings;this.u=u;
    V.outerHTML=`<div class="card"><div class="row" style="gap:18px">${avatar(u.name,'xl')}<div><h2>${badge(u.title)}${esc(u.name)}</h2><div class="mu">${g} ${t('games').toLowerCase()}</div></div></div>
    <div class="grid3" style="margin-top:20px">${['bullet','blitz','rapid'].map((c,i)=>`<div class="card stat" style="background:var(--p2)"><small>${ic(GROUPS[i][1])} ${t(c)}</small><b>${R[c].r}${pv(R[c].p)}</b><small>${R[c].n} ${t('games').toLowerCase()}</small></div>`).join('')}</div>
    <div class="row" style="gap:32px;margin:14px 0"><div class="stat"><b>${u.w}</b><small>${t('wins')}</small></div><div class="stat"><b>${u.d}</b><small>${t('draws')}</small></div><div class="stat"><b>${u.l}</b><small>${t('losses')}</small></div><div class="stat"><b>${g?Math.round(u.w/g*100):0}%</b><small>${t('winrate')}</small></div></div>
    <h3 style="margin:22px 0 6px">${t('history')}</h3>${u.games.length?u.games.map((x,i)=>`<div class="hist"><span class="rs ${x.res=='w'?'up':x.res=='l'?'dn':''}">${x.res=='w'?'+':x.res=='l'?'−':'='}</span>${avatar(x.opp)}<span class="sp">${esc(x.opp)} <span class="mu">· ${x.tc}</span></span><span class="${x.d>=0?'up':'dn'}">${x.d>0?'+':''}${x.d}</span>${x.san?`<button class="btn sm" data-i="${i}">${t('replay')}</button>`:''}</div>`).join(''):`<p class="mu">${t('noGames')}</p>`}</div>`;
    $$('.hist button').forEach(b=>b.onclick=()=>Review.fromHistory(u.games[+b.dataset.i]))}};
/* ---------- лидеры ---------- */
const Leaders={cat:'all',lim:50,q:'',tm:null,show(V){V.innerHTML=`<h2>${t('leaders')}</h2><div class="row" style="margin:16px 0;gap:14px"><div class="seg" id="lc">${['all','bullet','blitz','rapid'].map(c=>`<button data-v="${c}" class="${c==this.cat?'on':''}">${t(c)}</button>`).join('')}</div>
  
  <div class="field" style="margin:0;padding:0 10px;min-width:220px">${ic('search')}<input id="lq" placeholder="${t('searchPh')}" value="${esc(this.q)}"></div></div><div class="card tw" id="lt" style="padding:6px">${t('connecting')}</div>`;
  $$('#lc button',V).forEach(b=>b.onclick=()=>{this.cat=b.dataset.v;$$('#lc button').forEach(x=>x.classList.toggle('on',x==b));this.ask()});
  $('#lq').oninput=e=>{this.q=e.target.value;clearTimeout(this.tm);this.tm=setTimeout(()=>this.ask(),250)};this.ask();clearInterval(this.iv);this.iv=setInterval(()=>{if(S.view=='leaders')this.ask();else clearInterval(this.iv)},15000)},
  ask(){send({t:'top',cat:this.cat,limit:this.lim,q:this.q.trim()})},
  data(d){const e=$('#lt');if(!e||d.cat!=this.cat)return;
    e.innerHTML=d.list.length?`<table class="tbl"><thead><tr><th>${t('place')}</th><th>${t('player')}</th><th class="num">${t('rating')}</th><th class="num">${t('gamesCol')}</th><th class="num">${t('winsCol')}</th><th class="num">${t('wrCol')}</th><th class="num">${t('change')}</th></tr></thead><tbody>${d.list.map(r=>`<tr class="lk r${r.n<=3?r.n:''} ${S.user&&S.user.name==r.name?'me':''}" data-n="${esc(r.name)}"><td>${r.n}</td><td><div class="pl">${avatar(r.name)}<span>${badge(r.title)}${esc(r.name)}</span>${r.on?'<span class="dot"></span>':''}</div></td><td class="num"><b>${r.rating}${pv(r.prov)}</b></td><td class="num">${r.games}</td><td class="num">${r.wins}</td><td class="num">${r.wr}%</td><td class="num ${r.delta>0?'up':r.delta<0?'dn':''}">${r.delta>0?'+':''}${r.delta}</td></tr>`).join('')}</tbody></table>`:`<p class="mu" style="padding:16px">${t('empty')}</p>`;
    $$('tr.lk',e).forEach(tr=>tr.onclick=()=>go('profile',tr.dataset.n))}};
/* ---------- анализ ---------- */
const Review={ev:null,i:0,fens:[],sans:[],mv:[],cls:null,color:'w',opp:'',timer:null,speed:1,
  fromGame(){const g=Game.g;this.open(g.history(),Game.me,Game.opp.name||'')},fromHistory(x){this.open(x.san,x.c,x.opp)},
  open(sans,color,opp){Game.leave();S.view='analysis';this.sans=sans;this.color=color;this.opp=opp;const c=new Chess();this.fens=[c.fen()];this.mv=[];sans=sans.filter(s=>{const m=c.move(s);if(!m)return false;this.mv.push(m);this.fens.push(c.fen());return true});this.sans=sans;this.ev=null;this.cls=null;this.i=0;hdr();
    const V=$('#view');V.innerHTML=Game.template(`<div class="card"><div class="row"><h3>${t('analysis')}</h3><span class="sp"></span><button class="btn sm" id="rr">${t('reanalyze')}</button></div><div class="eb" style="margin:12px 0 6px"><i id="eb" style="width:50%"></i></div><div class="mu" id="et" style="font-size:13px"></div><div id="prg" class="mu" style="margin-top:8px"></div></div>
    <div class="card"><div id="sm"></div><h3 style="margin:14px 0 6px">${t('evalGraph')}</h3><svg id="gr" class="gr" viewBox="0 0 200 60" preserveAspectRatio="none"></svg></div><div class="card"><div class="lines" id="ln"></div></div>
    <div class="card"><div class="row"><button class="btn sm" id="p1">${ic('prev')}</button><button class="btn sm" id="p2">${ic('play')}</button><button class="btn sm" id="p3">${ic('next')}</button><span class="sp"></span><span class="mu">${t('speed')}</span><select class="sel" id="p4"><option value="2">0.5×</option><option value="1" selected>1×</option><option value=".5">2×</option></select><button class="btn sm" id="p5">${ic('flip')}</button></div></div><div class="card mv" id="mvl"></div>`);
    Game.mode='analysis';Game.g=new Chess();Bd.flip=color=='b';Bd.mount($('#board'),new Chess(this.fens[0]));Bd.ctrl=null;$('#pt').hidden=$('#pb').hidden=true;
    $('#p1').onclick=()=>this.show(this.i-1);$('#p3').onclick=()=>this.show(this.i+1);$('#p5').onclick=()=>Bd.setFlip(!Bd.flip);$('#p2').onclick=()=>this.auto();$('#p4').onchange=e=>this.speed=+e.target.value;$('#rr').onclick=()=>this.run();
    $('#mvl').onclick=e=>{const s=e.target.closest('[data-i]');if(s)this.show(+s.dataset.i)};$('#gr').onclick=e=>{const r=e.currentTarget.getBoundingClientRect();this.show(Math.round((e.clientX-r.left)/r.width*(this.fens.length-1)))};
    addEventListener('keydown',this.key);this.list();this.show(0);this.run()},
  key:e=>{if(S.view!='analysis')return removeEventListener('keydown',Review.key);if(e.key=='ArrowLeft')Review.show(Review.i-1);if(e.key=='ArrowRight')Review.show(Review.i+1)},
  async run(){this.ev=null;this.cls=null;this.paint();let r;try{r=await Ana.run(this.fens,(n,m)=>{const e=$('#prg');if(e)e.textContent=t('analyzing',{n,m})})}catch(e){console.error('analysis',e);return}if(!r||S.view!='analysis')return;this.ev=r;try{this.cls=Ana.classify(r,this.mv,this.fens)}catch(e){console.error('classify',e);return}$('#prg').textContent='';this.list();this.paint();this.show(this.i)},
  auto(){if(this.timer){clearInterval(this.timer);this.timer=null;$('#p2').innerHTML=ic('play');return}$('#p2').innerHTML=ic('pause');if(this.i>=this.fens.length-1)this.show(0);
    this.timer=setInterval(()=>{if(this.i>=this.fens.length-1||S.view!='analysis'){clearInterval(this.timer);this.timer=null;const b=$('#p2');if(b)b.innerHTML=ic('play');return}this.show(this.i+1)},this.speed*900)},
  list(){const e=$('#mvl');if(!e)return;const Q={br:['!!','q-br'],gr:['!','q-gr'],i:['?!','q-i'],m:['?','q-m'],b:['??','q-b']};e.innerHTML=`<i></i><span data-i="0" class="${this.i==0?'cur':''}" style="grid-column:2/4">${t('startPos')}</span>`+this.sans.map((s,j)=>{const q=this.cls&&Q[this.cls.q[j]];return(j%2?'':`<i>${j/2+1}.</i>`)+`<span data-i="${j+1}" class="${this.i==j+1?'cur':''}">${s}${q?` <b class="${q[1]}">${q[0]}</b>`:''}</span>`}).join('')},
  show(i){i=Math.max(0,Math.min(this.fens.length-1,i));this.i=i;const g=new Chess(this.fens[i]);Bd.g=g;const m=this.mv[i-1];Bd.lm=m?{from:m.from,to:m.to}:null;Bd.sel=null;Bd.user=[];
    const e=this.ev&&this.ev[i],b=e&&e.lines[0]&&e.lines[0].pv[0];Bd.ext=b?[{from:b.slice(0,2),to:b.slice(2,4)}]:[];const qq=this.cls&&m&&this.cls.q[i-1],BG={br:['!!','br'],gr:['!','gr'],best:['★','best'],i:['?!','qi'],m:['?','qm'],b:['??','qb']};Bd.badge=qq&&BG[qq]?{sq:m.to,sym:BG[qq][0],cls:BG[qq][1]}:null;Bd.render();if(m)Mv.after(m);this.list();this.paint();const ml=$('#mvl'),cur=$('#mvl .cur');if(ml&&cur)ml.scrollTop=cur.offsetTop-ml.clientHeight/2},
  paint(){const e=this.ev&&this.ev[this.i];if(!$('#eb'))return;const cp=e?e.cp:0,w=winPct(cp);$('#eb').style.width=w+'%';
    const f=c=>Math.abs(c)>=9000?'M':(c/100>0?'+':'')+(c/100).toFixed(1);$('#et').textContent=e?f(cp):'';
    const ln=$('#ln');ln.innerHTML=e&&e.lines.length?`<h3 style="margin-bottom:6px">${t('lines')}</h3>`+e.lines.map(l=>{const c=new Chess(this.fens[this.i]),out=[];for(const u of l.pv){const r=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!r)break;out.push(r.san)}return`<div><b>${f(l.cp)}</b>${out.slice(0,5).join(' ')}</div>`}).join(''):'';
    const sm=$('#sm');if(this.cls){const C=this.cls;sm.innerHTML=`<div class="row" style="gap:26px">${['w','b'].map(c=>`<div class="stat"><small>${t(c=='w'?'white':'black')}</small><b>${C.acc[c]==null?'—':C.acc[c]+'%'}</b><small>!! ${C.cnt[c].br} · ! ${C.cnt[c].gr} · ${t('inacc')} ${C.cnt[c].i} · ${t('mistakes')} ${C.cnt[c].m} · ${t('blunders')} ${C.cnt[c].b}</small></div>`).join('')}</div>`;
      const pts=this.ev.map((x,j)=>`${j/(this.ev.length-1||1)*200},${60-winPct(x.cp)*.6}`).join(' ');$('#gr').innerHTML=`<rect width="200" height="60" fill="#2a2f36"/><polygon points="0,60 ${pts} 200,60" fill="#e6e9ed" opacity=".85"/><line x1="0" x2="200" y1="30" y2="30" stroke="#8a94a0" stroke-width=".4"/><line x1="${this.i/(this.fens.length-1||1)*200}" x2="${this.i/(this.fens.length-1||1)*200}" y1="0" y2="60" stroke="#3b82f6" stroke-width="1.2"/>`}
    else if(sm)sm.innerHTML=`<div class="mu">${t('analyzing',{n:'…',m:this.fens.length})}</div>`}};
/* ---------- старт ---------- */
document.documentElement.lang=LANG;hdr();connect();go('home');
