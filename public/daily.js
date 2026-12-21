let puzzle=null,loading=false,msg='';
document.head.insertAdjacentHTML('beforeend',`<style>body.pz .pl,body.pz #mv,body.pz #res,body.pz #an,body.pz #again,body.pz #new,body.pz #opp,body:not(.pz) #pzr{display:none!important}
.scr{max-width:900px}#menu{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:0 16px;align-content:start}#menu>h2,#menu>.stats,#menu>.row{grid-column:1/-1}
.pzb{width:100%;margin-top:8px;padding:14px;text-align:left}.card h3{margin-top:0}button:active{transform:translateY(1px)}</style>`);
$('menu').insertAdjacentHTML('beforeend','<div class="card"><h3>Задачи дня</h3><button class="pzb" id="d1"></button><button class="pzb" id="d2"></button><p id="streak"></p></div>');
$('st').insertAdjacentHTML('afterend','<div class="row" id="pzr"><button id="pretry">Заново</button><button id="pshow">Решение</button><button id="pnext">Ещё задача</button></div>');
const today=()=>Math.floor((Date.now()-new Date().getTimezoneOffset()*60000)/864e5);
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function labels(){const s=load('pz')||{},d=today();
  for(const n of [1,2])$('d'+n).textContent=`${s['m'+n]==d?'✅':'🧩'} Мат в ${n} ${n==1?'ход':'хода'}`;
  $('streak').textContent=`Дней подряд: ${s.last>=d-1?s.streak:0}`}
const mates1=c=>c.moves().filter(m=>m.endsWith('#'));
const forces=(c,m)=>{c.move(m);const r=c.moves(),ok=r.length>0&&r.every(x=>{c.move(x);const y=mates1(c).length;c.undo();return y});c.undo();return ok};
function paint(){document.body.classList.toggle('pz',!!puzzle);if(puzzle){$('st').textContent=msg;$('end').hidden=true}}
const draw3=draw;draw=()=>{draw3();paint()};
const bot0=bot;bot=()=>{if(!puzzle)bot0()};
const start2=start;start=(c,t)=>{if(!loading){puzzle=null;document.body.classList.remove('pz')}start2(c,t)};
function open_(n,i,daily){
  const list=PUZZLES[n],fen=list[i%list.length],side=fen.split(' ')[1];
  leave();screen_('game');puzzle={n,i,daily,left:n,fen,busy:false};
  msg=`${side=='w'?'Белые':'Чёрные'} начинают. Мат в ${n}.`;
  loading=true;start(side,'');loading=false;g=new Chess(fen);cn=0;draw();
}
function solved(){msg='✅ Решено! Отличный ход.';
  if(puzzle.daily){const s=load('pz')||{},d=today();s['m'+puzzle.n]=d;if(s.last!=d){s.streak=s.last==d-1?s.streak+1:1;s.last=d}keep('pz',s);labels()}}
const play0=play;
play=(from,to,promo)=>{
  if(!puzzle)return play0(from,to,promo);
  if(puzzle.busy)return false;
  const m=g.moves({square:from,verbose:true}).find(m=>m.to==to&&(!promo||m.promotion==promo));if(!m)return false;
  if(m.flags.includes('p')&&!promo)return play0(from,to);
  const good=puzzle.left==1?m.san.endsWith('#'):forces(g,m.san),p=puzzle;
  play0(from,to,promo);
  if(!good){p.busy=true;msg='❌ Не то. Попробуйте ещё раз.';paint();setTimeout(()=>{if(puzzle!=p)return;g.undo();cn=g.history().length;p.busy=false;draw()},800)}
  else if(p.left==1){solved();paint()}
  else{p.left--;p.busy=true;msg='Верно! Соперник отвечает…';paint();setTimeout(()=>{if(puzzle!=p)return;const r=g.moves();g.move(r[Math.random()*r.length|0]);p.busy=false;msg='Теперь поставьте мат.';draw()},600)}
  return true;
};
$('d1').onclick=()=>open_(1,today(),true);$('d2').onclick=()=>open_(2,today(),true);
$('pretry').onclick=()=>open_(puzzle.n,puzzle.i,puzzle.daily);
$('pnext').onclick=()=>open_(puzzle.n,puzzle.i+1+(Math.random()*40|0),false);
$('pshow').onclick=()=>{const m=puzzle.left==1?mates1(g)[0]:g.moves().find(x=>forces(g,x));if(!m||puzzle.busy)return;
  const v=g.move(m,{sloppy:true});g.undo();shapes=[{from:v.from,to:v.to}];msg='Решение: '+m;arrows();paint()};
$('home').addEventListener('click',()=>{if(main.hidden){puzzle=null;document.body.classList.remove('pz');labels()}});
labels();
