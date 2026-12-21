let ended='',online=false,ws=null,review=null,tc=null,clk={w:0,b:0},cn=0,stamp=0,gen=0;
document.head.insertAdjacentHTML('beforeend','<style>.ck{font:700 24px monospace;text-align:right;padding:4px}input{font:inherit;width:110px;padding:6px}#mv span{cursor:pointer}.bd{position:absolute;right:-4px;top:-6px;z-index:8;border-radius:12px;min-width:24px;text-align:center;font:700 13px/24px sans-serif;color:#fff}</style>');
$('board').insertAdjacentHTML('beforebegin','<div class="ck" id="ct"></div>');
$('board').insertAdjacentHTML('afterend','<div class="ck" id="cb"></div>');
$('mv').insertAdjacentHTML('beforebegin',`<div class="row"><select id="tc"><option value="">Без часов</option>${['1+0','2+0','3+0','3+2','5+0','5+2','10+0'].map(v=>`<option>${v}</option>`).join('')}</select><button id="res">Сдаться</button><button id="an">Анализ партии</button></div>
<div class="row" id="nav" hidden><button id="prev">◀</button><button id="next">▶</button></div><div id="sum"></div>`);
over=()=>!!ended||g.game_over();
const fmt=ms=>{const s=Math.max(0,ms)/1000;return s<20?s.toFixed(1):Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
function clocks(){const top=flip?'w':'b',bot_=flip?'b':'w';$('ct').textContent=tc?fmt(clk[top]):'';$('cb').textContent=tc?fmt(clk[bot_]):''}
function finish(t){ended=t;sel=null;down=null;$('pr').style.display='none';cancel();draw()}
const send=o=>{if(ws&&ws.readyState==1)ws.send(JSON.stringify(o))};
const draw0=draw;
draw=()=>{
  const n=g.history().length;
  if(!review&&n>cn){const c=n%2?'w':'b';if(tc&&n>1)clk[c]+=tc[1];cn=n;stamp=Date.now();
    if(online&&c==me){const m=g.history({verbose:true})[n-1];send({t:'move',m:{from:m.from,to:m.to,promotion:m.promotion},clk})}}
  draw0();clocks();
  if(ended)$('st').textContent=ended;else if(online&&!g.game_over()&&g.turn()!=me)$('st').textContent='Ход соперника';
};
setInterval(()=>{if(!tc||review||!cn||over())return;const now=Date.now(),t=g.turn();clk[t]-=now-stamp;stamp=now;clocks();
  if(clk[t]<=0&&!online){send({t:'end',why:'У соперника вышло время. Вы победили!'});finish('Время вышло: '+(t=='w'?'белые':'чёрные')+' проиграли.')}},100);
const RND=[.8,.6,.4,.25,.12,0,0,0,0];
bot=()=>{if(online||review||over()||g.turn()==me)return;const k=gen;setTimeout(()=>{if(k!=gen||job||review||over()||g.turn()==me)return;
  if(Math.random()<RND[level-1]){const a=g.moves({verbose:true});g.move(a[Math.random()*a.length|0]);draw()}
  else ask(LV[level-1],m=>{g.move(m);draw()})},400)};
function start(color,time){
  gen++;cancel();if(aw){aw.terminate();aw=null}
  g=new Chess();me=color;flip=me=='b';sel=null;down=null;shapes=[];ended='';review=null;cn=0;
  tc=time?time.split('+').map((v,i)=>v*(i?1000:60000)):null;clk={w:tc?tc[0]:0,b:tc?tc[0]:0};
  $('pr').style.display='none';$('nav').hidden=true;$('sum').textContent='';draw();bot();
}
function leave(){if(online){if(!over())send({t:'end'});online=false}}
$('new').onclick=()=>{leave();start($('side').value,$('tc').value)};
$('res').onclick=()=>{if(over()||review)return;send({t:'end'});if(!online)finish('Вы сдались.')};
// Анализ
let aw=null;
const T={br:['!!','Блестящий','#1baca6'],gr:['!','Отличный','#5c8bb0'],best:['★','Лучший','#81b64c'],ex:['👍','Очень хороший','#81b64c'],ok:['✓','Хороший','#77915f'],in:['?!','Неточность','#d9a520'],mi:['?','Ошибка','#e07a20'],bl:['??','Зевок','#ca3431']};
const win=cp=>100/(1+Math.exp(-.00368208*cp)),V={p:1,n:3,b:3,r:5,q:9,k:99};
function evalPos(fen){return new Promise(done=>{const c=new Chess(fen);
  if(c.game_over())return done({w:[c.in_checkmate()?0:50],best:''});
  const r={w:[],pv:[]};
  aw.onmessage=e=>{const s=String(e.data),m=s.match(/multipv (\d) score (cp|mate) (-?\d+).* pv (\S+)/);
    if(m){r.w[m[1]-1]=m[2]=='cp'?win(+m[3]):+m[3]>0?100:0;r.pv[m[1]-1]=m[4]}
    if(s.startsWith('bestmove')){r.best=s.split(' ')[1];done(r)}};
  aw.postMessage('position fen '+fen);aw.postMessage('go depth 14 movetime 800')})}
function sacrifice(fen,m){const c=new Chess(fen);c.move(m);
  return c.moves({verbose:true}).filter(x=>x.to==m.to&&x.captured).some(x=>{if(V[m.piece]-(V[m.captured]||0)<2)return false;
    if(V[x.piece]<V[m.piece])return true;c.move(x);const re=c.moves({verbose:true}).some(y=>y.to==m.to);c.undo();return !re})}
$('an').onclick=async()=>{
  if(!over()){$('sum').textContent='Анализ доступен после конца партии.';return}
  if(aw||review||!cn)return;
  const moves=g.history({verbose:true}),c=new Chess(),fens=[c.fen()];moves.forEach(m=>{c.move(m.san);fens.push(c.fen())});
  const k=gen,w=aw=new Worker(url);w.postMessage('uci');w.postMessage('setoption name MultiPV value 2');
  const ev=[];for(let i=0;i<fens.length;i++){$('sum').textContent=`Анализ: ${i+1} из ${fens.length}`;ev.push(await evalPos(fens[i]));if(k!=gen)return}
  w.terminate();aw=null;
  const acc={w:[],b:[]},tags=moves.map((m,i)=>{
    const a=ev[i],before=a.w[0],after=100-ev[i+1].w[0],loss=Math.max(0,before-after),best=a.best==m.from+m.to+(m.promotion||'');
    acc[m.color].push(Math.max(0,Math.min(100,103.17*Math.exp(-.0435*loss)-3.17)));
    if((best||loss<2)&&after>=45&&before<97&&m.piece!='p'&&sacrifice(fens[i],m))return'br';
    if(best&&a.w.length>1&&before-a.w[1]>=12)return'gr';
    return best?'best':loss<2?'ex':loss<5?'ok':loss<10?'in':loss<20?'mi':'bl'});
  const avg=a=>a.length?(a.reduce((x,y)=>x+y)/a.length).toFixed(1):'—';
  review={moves,ev,tags,i:0,sum:`Точность: белые ${avg(acc.w)}, чёрные ${avg(acc.b)}`};me='x';$('nav').hidden=false;show(1);
};
function show(i){const r=review;r.i=Math.max(0,Math.min(r.moves.length,i));
  g=new Chess();r.moves.slice(0,r.i).forEach(m=>g.move(m.san));
  const b=r.i&&r.ev[r.i-1].best;shapes=b?[{from:b.slice(0,2),to:b.slice(2,4),color:'#81b64c'}]:[];
  ended=' ';draw();let text='Начальная позиция';
  if(r.i){const m=r.moves[r.i-1],t=T[r.tags[r.i-1]],[x,y]=xy(m.to);text=`${m.san} ${t[0]} ${t[1]}`;
    $('sq').children[y*8+x].insertAdjacentHTML('beforeend',`<span class="bd" style="background:${t[2]};left:auto;bottom:auto;color:#fff">${t[0]}</span>`)}
  $('st').textContent=text;$('sum').textContent=r.sum+'. Зелёная стрелка: лучший ход.';$('ct').textContent=$('cb').textContent='';
  $('mv').innerHTML=r.moves.map((m,j)=>{const t=T[r.tags[j]];return(j%2?'':`<i>${j/2+1}.</i>`)+`<span data-i="${j+1}" style="${j+1==r.i?'background:#4a565e':''}">${m.san} <b style="color:${t[2]}">${t[0]}</b></span>`}).join('');
}
$('prev').onclick=()=>show(review.i-1);$('next').onclick=()=>show(review.i+1);
$('mv').onclick=e=>{const s=e.target.closest('[data-i]');if(review&&s)show(+s.dataset.i)};
$('flip').onclick=()=>{flip=!flip;review?show(review.i):draw()};
