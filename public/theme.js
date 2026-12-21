document.head.insertAdjacentHTML('beforeend',`<style>
:root{--bg:#eceae6;--accent:#5f9e3a;--side:#262522}
body{background:linear-gradient(180deg,#dfe9d6 0,var(--bg) 320px) fixed}
.card,aside{border:0;border-radius:14px;box-shadow:0 6px 22px #2625221f}
#tabs{position:fixed;left:0;top:0;bottom:0;width:210px;flex-direction:column;flex-wrap:nowrap;background:var(--side);margin:0;border:0;padding:16px 10px;gap:6px;z-index:20}
#tabs::before{content:'♞ Ro.chess';color:#fff;font-size:24px;font-weight:800;padding:0 10px 18px}
#tabs button{color:#cfcdc9;text-align:left;font-size:17px;border:0;border-radius:8px;padding:13px 14px;display:flex;gap:12px;align-items:center}
#tabs button:hover{background:#ffffff14}#tabs button.on{background:#ffffff1f;color:#fff}#tabs i{font-style:normal;font-size:22px;width:26px;text-align:center}
#menu{margin-left:210px;max-width:1060px;padding:20px 28px}#menu>h2{display:none}
#menu>.row{justify-content:flex-end;align-items:center;background:#fff;border-radius:12px;padding:10px 16px}#who{margin-right:auto;font-size:18px}
.stats{color:var(--mute)}.card{margin-top:14px;padding:22px}.card h3{font-size:22px}
.home{display:grid;grid-template-columns:1fr 280px;gap:22px}
#tiles{grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:12px}
#tiles button{color:#fff;border:0;border-bottom:5px solid #0003;font-size:32px;padding:24px 0;transition:transform .12s}
#tiles button small{color:#fff;font-size:14px}#tiles button:hover{transform:translateY(-3px);filter:brightness(1.08)}
#tiles button:nth-child(-n+2){background:#e8833a}#tiles button:nth-child(n+3){background:#3d86c6}#tiles button:last-child{background:#5f9e3a}
#tiles button.on{background:#262522;outline:4px solid #f2c14e}
#play,#again,#enext,.big{background:#81b64c;color:#fff;border:0;border-bottom:4px solid #537a30;font-size:18px;font-weight:800}
.big{width:100%;margin-top:10px;padding:13px}.big.b{background:#8b6fc0;border-bottom-color:#5d478a}
#mini{position:relative;aspect-ratio:1;border-radius:8px;overflow:hidden;cursor:pointer;background:conic-gradient(#b58863 25%,#f0d9b5 0 50%,#b58863 0 75%,#f0d9b5 0) 0 0/25% 25%}
#mini piece{transition:none}
.pzb{border:0;border-left:6px solid #e8833a;font-size:18px}#d2{border-left-color:#8b6fc0}
#lv button{font-weight:800}#top .it:nth-of-type(-n+3){background:#fff6dc;border-radius:8px;padding:10px}
aside #home{background:var(--side);color:#fff;border:0}
@media(max-width:760px){#tabs{top:auto;width:100%;flex-direction:row;justify-content:space-around;padding:4px 2px calc(4px + env(safe-area-inset-bottom))}#tabs::before{display:none}
#tabs button{flex-direction:column;gap:0;font-size:11px;padding:6px}#menu{margin-left:0;padding:12px 12px 90px}.home{grid-template-columns:1fr}}</style>`);
const ICON={'Играть':'♟️','Боты':'🤖','Задачи':'🧩','Профиль':'👤','Лидеры':'🏆'};
for(const b of $('tabs').children){const n=b.textContent;b.innerHTML=`<i>${ICON[n]}</i>${n}`;b.dataset.n=n}
// tab() сравнивает по тексту, поэтому подсветку и переход делаем по data-n
function go(n){tab(n);for(const b of $('tabs').children)b.className=b.dataset.n==n?'on':'';if(n=='Лидеры')askTop()}
for(const b of $('tabs').children)b.onclick=()=>go(b.dataset.n);
const playCard=$('tiles').parentElement;
const home=document.createElement('div');home.className='home';const left=document.createElement('div');
left.append(...playCard.childNodes);home.append(left);playCard.append(home);
home.insertAdjacentHTML('beforeend','<div><h3>Задача дня</h3><div id="mini" class="cg-wrap" role="button" tabindex="0" aria-label="Решить задачу дня"></div><button class="big" id="hpz">Решить: мат в 1</button><button class="big b" id="hbot">Играть с ботом</button></div>');
new Chess(PUZZLES[1][today()%PUZZLES[1].length]).board().forEach((r,y)=>r.forEach((c,x)=>{if(!c)return;const p=document.createElement('piece');p.className=NAMES[c.type]+' '+(c.color=='w'?'white':'black');p.style.transform=`translate(${x*100}%,${y*100}%)`;$('mini').append(p)}));
$('mini').onclick=$('hpz').onclick=()=>$('d1').click();$('hbot').onclick=()=>go('Боты');
go('Играть');
