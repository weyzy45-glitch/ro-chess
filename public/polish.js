document.head.insertAdjacentHTML('beforeend',`<style>
:root{--bg:#14191f;--panel:#1e2630;--text:#eef2f5;--mute:#8b9bab;--accent:#f2b84b}
.col{width:min(94vw,calc(100vh - 150px),760px);min-width:min(94vw,360px)}.col h1{display:none}
main{align-items:flex-start;padding:10px}aside{width:min(94vw,340px);border-radius:12px;padding:16px}
#board{border-radius:6px;overflow:hidden}button,select,input{border-radius:8px}button{font-weight:600}
.pl{display:flex;align-items:center;gap:10px;padding:7px 0}.av{width:36px;height:36px;border-radius:8px;background:var(--panel);display:grid;place-items:center;font-weight:700;color:var(--accent)}
.pl .who{flex:1;line-height:1.2;font-weight:700}.pl small{display:block;color:var(--mute);font-size:15px;min-height:18px;font-weight:400}
.pl .ck{background:var(--panel);border-radius:8px;padding:2px 14px;min-width:100px;font-size:28px}.pl .ck:empty{display:none}.pl .ck.run{background:var(--accent);color:#14191f}
#opp,#home+p{display:none}#st{font-size:18px;text-align:center;padding:10px;background:#ffffff0d;border-radius:8px;margin:10px 0}
#mv{background:#0003;border-radius:8px;padding:6px 10px;min-height:120px}
#again{width:100%;background:var(--accent);color:#14191f;font-size:17px}
.scr{max-width:760px}.card{border-radius:12px}#tiles button{border-radius:12px}</style>`);
let my='w',lastTC='',wasOnline=false,heard=0,ac=null,mute=false;
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){}return null};
for(const [c,id] of [['t','ct'],['b','cb']]){const d=document.createElement('div');d.className='pl';d.innerHTML=`<div class="av" id="a${c}"></div><div class="who"><span id="n${c}"></span><small id="x${c}"></small></div>`;$(id).before(d);d.append($(id))}
function beep(f){if(mute)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),v=ac.createGain();o.frequency.value=f;o.type='triangle';v.gain.setValueAtTime(.15,ac.currentTime);v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.09);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.1)}catch(e){}}
$('mv').insertAdjacentHTML('afterend','<div class="row"><button id="again" hidden>Новый соперник</button></div><div class="row"><select id="theme" aria-label="Доска"></select><button id="snd">Звук: вкл</button></div>');
const TH={Океан:['#dce5ea','#6d8a9e'],Дерево:['#ecd8b4','#a97a50'],Лес:['#ebecd0','#6f9453'],Графит:['#c9ced4','#66707b']};
const theme=n=>{if(!TH[n])n='Океан';const s=document.documentElement.style;s.setProperty('--light',TH[n][0]);s.setProperty('--dark',TH[n][1]);$('theme').value=n;store('theme',n)};
for(const n in TH)$('theme').add(new Option(n));$('theme').onchange=()=>theme($('theme').value);theme(store('theme'));
$('snd').onclick=()=>{mute=!mute;$('snd').textContent='Звук: '+(mute?'выкл':'вкл')};
const G={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛'},VAL={p:1,n:3,b:3,r:5,q:9};
const start0=start;start=(c,t)=>{my=c;lastTC=t;wasOnline=online;heard=0;start0(c,t)};
const draw1=draw;
draw=()=>{draw1();
  const h=g.history({verbose:true}),top=flip?'w':'b',opp=$('opp').textContent.replace('Соперник: ','');
  const score={w:0,b:0};h.forEach(m=>m.captured&&(score[m.color]+=VAL[m.captured]));
  for(const [s,c] of [['t',top],['b',top=='w'?'b':'w']]){
    const name=c==my?(user?`${user.name} (${user.rating})`:'Вы'):opp,diff=score[c]-score[c=='w'?'b':'w'];
    $('n'+s).textContent=name;$('a'+s).textContent=(name[0]||'?').toUpperCase();
    $('x'+s).textContent=h.filter(m=>m.color==c&&m.captured).map(m=>G[m.captured]).join('')+(diff>0?' +'+diff:'');
    $(s=='t'?'ct':'cb').classList.toggle('run',!over()&&h.length>0&&g.turn()==c);
  }
  if(!review&&h.length>heard){const m=h[h.length-1];beep(g.in_check()?880:m.captured?220:440)}
  heard=h.length;
  const done=over();$('res').hidden=done;$('an').hidden=!done||h.length<2;$('again').hidden=!(done&&wasOnline&&!review&&user);
};
$('again').onclick=()=>{const tc=lastTC;$('home').click();seek(tc)};
const resign=$('res').onclick;let sure=0;
$('res').onclick=()=>{if(Date.now()-sure<3000){sure=0;$('res').textContent='Сдаться';resign()}else{sure=Date.now();$('res').textContent='Точно сдаться?';setTimeout(()=>$('res').textContent='Сдаться',3000)}};

// Окно конца партии
document.head.insertAdjacentHTML('beforeend',`<style>#end{position:fixed;inset:0;z-index:50;background:#000a;display:flex;align-items:center;justify-content:center;padding:16px}
#end>div{width:min(100%,380px);background:var(--panel);border:2px solid var(--accent);border-radius:16px;padding:24px;text-align:center}
#end .ic{font-size:64px;line-height:1}#end h2{margin:8px 0;font-size:30px;color:var(--accent)}#end button{width:100%;margin-top:8px;padding:11px}</style>`);
document.body.insertAdjacentHTML('beforeend',`<div id="end" hidden><div role="dialog" aria-modal="true" aria-labelledby="eh"><div class="ic" id="ei"></div><h2 id="eh"></h2><p id="ep"></p>
<button id="enext"></button><button id="ean">Анализ партии</button><button id="ex">Посмотреть доску</button><button id="em">В меню</button></div></div>`);
let shown=false;
const start1=start;start=(c,t)=>{shown=false;$('end').hidden=true;start1(c,t)};
const draw2=draw;
draw=()=>{draw2();
  if(review||main.hidden||!over()||(ended&&!ended.trim()))return;
  let icon='🏁',title='Партия окончена',text=ended;
  if(g.in_checkmate()){const lost=g.turn()==my;icon=lost?'♚':'🏆';title=lost?'Вам поставили мат':'Вы поставили мат!';text=lost?'Поражение':'Победа'}
  else if(g.in_stalemate()){icon='🤝';title='Пат';text='Ничья'}
  else if(g.in_draw()||g.in_threefold_repetition()){icon='🤝';title='Ничья';text=g.in_threefold_repetition()?'Троекратное повторение':''}
  else if(/Вы победили/.test(ended)){icon='🏆';title='Победа!'}
  else if(/Вы проиграли|Вы сдались|проиграли/.test(ended)){title='Партия окончена'}
  if(wasOnline&&user&&!online)text+=` Ваш рейтинг: ${user.rating}.`;
  $('ei').textContent=icon;$('eh').textContent=title;$('ep').textContent=text;
  $('enext').textContent=wasOnline?'Новый соперник':'Сыграть ещё';$('ean').hidden=g.history().length<2;
  if(!shown){shown=true;$('end').hidden=false;$('enext').focus()}
};
const close=()=>$('end').hidden=true;
$('ex').onclick=close;
$('em').onclick=()=>{close();$('home').click()};
$('ean').onclick=()=>{close();$('an').click()};
$('enext').onclick=()=>{close();wasOnline?$('again').onclick():$('new').click()};
