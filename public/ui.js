document.head.insertAdjacentHTML('beforeend',`<style>[hidden]{display:none!important}
.scr{max-width:680px;margin:0 auto;padding:24px 16px}.scr h2{font-size:40px;margin:0 0 4px}
.scr input{display:block;width:100%;margin:8px 0}.card{background:var(--panel);border-radius:6px;padding:16px;margin-top:16px}
#tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
#tiles button{padding:18px 0;font-size:28px;font-weight:700;border-bottom:4px solid var(--accent)}#tiles small{display:block;font-size:13px;font-weight:400;color:var(--mute)}
#tiles .on{background:var(--accent);color:#000}#tiles .on small{color:#000}</style>`);
const main=document.querySelector('main');
main.insertAdjacentHTML('beforebegin',`<section class="scr" id="auth"><h2>♞ Ro.chess</h2><p class="stats" role="status"></p><div class="card">
<input id="nm" placeholder="Ник" maxlength="16" autocomplete="username"><input id="pw" type="password" placeholder="Пароль (от 6 символов)" autocomplete="current-password">
<div class="row"><button id="in">Войти</button><button id="reg">Зарегистрироваться</button><button id="guest">Только бот, без входа</button></div><div id="err" role="alert"></div></div></section>
<section class="scr" id="menu" hidden><h2>♞ Ro.chess</h2><p class="stats" role="status"></p><div class="row"><b id="who"></b><button id="out">Выйти</button></div>
<div class="card"><h3>Играть онлайн</h3><div id="tiles"></div><p id="wait" role="status"></p></div>
<div class="card" id="bots"><h3>Играть с ботом</h3></div></section>`);
const KIND={'1+0':'Пуля','2+0':'Пуля','3+0':'Блиц','3+2':'Блиц','5+0':'Блиц','5+2':'Блиц','10+0':'Рапид'};
const row=document.createElement('div');row.className='row';
$('bots').append($('lv').previousElementSibling,$('lv'),row);row.append($('side'),$('tc'));
row.insertAdjacentHTML('beforeend','<button id="play">Начать партию</button>');
document.querySelector('aside').insertAdjacentHTML('afterbegin','<button id="home">← В меню</button><p id="opp"></p>');
$('side').onchange=$('tc').onchange=null;
let user=null,seeking='';
const screen_=n=>{$('auth').hidden=n!='auth';$('menu').hidden=n!='menu';main.hidden=n!='game'};
function mark(tc){seeking=tc;for(const b of $('tiles').children)b.className=b.dataset.tc==tc?'on':'';
  $('wait').textContent=tc?'Ищем соперника… Нажмите ещё раз, чтобы отменить.':''}
function seek(tc){if(!user){$('wait').textContent='Для игры онлайн войдите в аккаунт.';return}
  mark(seeking==tc?'':tc);send(seeking?{t:'seek',tc}:{t:'cancel'})}
for(const tc in KIND){const b=document.createElement('button');b.dataset.tc=tc;b.innerHTML=`${tc}<small>${KIND[tc]}</small>`;b.onclick=()=>seek(tc);$('tiles').append(b)}
const who=()=>$('who').textContent=user?`${user.name}, рейтинг ${user.rating}`:'Гость';
function game(bot_){screen_('game');$('new').hidden=!bot_;$('res').hidden=false}
function connect(){
  if(!location.protocol.startsWith('http')){$('err').textContent='Для входа и онлайна запустите сервер (см. README).';return}
  ws=new WebSocket(location.origin.replace('http','ws'));
  ws.onopen=()=>{$('err').textContent='';const k=localStorage.getItem('tk');if(k)send({t:'resume',token:k})};
  ws.onclose=()=>{if(online&&!over())finish('Связь с сервером потеряна.');mark('');user=null;who();$('err').textContent='Нет связи с сервером. Подключаемся снова…';setTimeout(connect,3000)};
  ws.onmessage=e=>{const d=JSON.parse(e.data);
    if(d.t=='auth'){user=d;localStorage.setItem('tk',d.token);$('pw').value='';who();if(!$('auth').hidden)screen_('menu')}
    if(d.t=='loggedout')location.reload();
    if(d.t=='relogin'){localStorage.removeItem('tk');screen_('auth')}
    if(d.t=='stats')for(const el of document.querySelectorAll('.stats'))el.textContent=`🟢 Сейчас онлайн: ${d.online} · ♟ Партий сыграно: ${d.games}`;
    window.onSite&&onSite(d);
    if(d.t=='err')$('err').textContent=d.why;
    if(d.t=='start'){mark('');send({t:'cancel'});game(false);online=true;$('opp').textContent='Соперник: '+d.opp;start(d.color,d.tc)}
    if(d.t=='move'&&online&&g.move(d.m)){clk=d.clk;cn=g.history().length;stamp=Date.now();shapes=[];draw()}
    if(d.t=='clk'){clk=d.clk;stamp=Date.now();clocks()}
    if(d.t=='end'){user.rating=d.rating;who();if(online){finish(d.why);online=false}}};
}
const auth=t=>{$('err').textContent='';send({t,name:$('nm').value,pass:$('pw').value})};
$('in').onclick=()=>auth('login');$('reg').onclick=()=>auth('register');
$('guest').onclick=()=>{who();screen_('menu')};
$('out').onclick=()=>{localStorage.removeItem('tk');if(!user)return location.reload();send({t:'logout'});setTimeout(()=>location.reload(),1500)};
$('play').onclick=()=>{if(seeking)seek(seeking);game(true);$('opp').textContent='Бот, уровень '+level;$('new').onclick()};
$('home').onclick=()=>{if(online&&!over()&&!confirm('Выйти и сдаться?'))return;leave();gen++;cancel();if(aw){aw.terminate();aw=null}ended=' ';screen_('menu')};
screen_('auth');connect();
