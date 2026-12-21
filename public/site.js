document.head.insertAdjacentHTML('beforeend',`<style>
#menu{display:block;max-width:1000px}#menu:not([hidden]){display:block!important}
#tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:2px solid #ffffff14;margin:12px 0}#tabs button{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;padding:12px 16px}#tabs .on{border-color:var(--accent);color:var(--accent)}
#tiles{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
#sq .pm{box-shadow:inset 0 0 0 99px #c2415a99}
.it{display:flex;gap:12px;align-items:center;padding:8px 0;border-bottom:1px solid #ffffff14}.it span{flex:1}
.eb{height:16px;background:#222;border-radius:8px;overflow:hidden;margin:6px 0}.eb i{display:block;height:100%;background:#eee}</style>`);
const cards=[...$('menu').querySelectorAll(':scope>.card')];
cards[0].insertAdjacentHTML('afterend','<div class="card" id="prof"></div><div class="card" id="top"></div>');
const PAGES={'Играть':cards[0],'Боты':$('bots'),'Задачи':cards[cards.length-1],'Профиль':$('prof'),'Лидеры':$('top')};
cards[0].insertAdjacentHTML('beforebegin','<nav id="tabs"></nav>');
function tab(n){for(const k in PAGES)PAGES[k].hidden=k!=n;for(const b of $('tabs').children)b.className=b.textContent==n?'on':'';
  if(n=='Профиль'){$('prof').textContent=user?'Загрузка…':'Войдите, чтобы увидеть профиль.';if(user)send({t:'profile'})}
  if(n=='Лидеры'){$('top').textContent=user?'Загрузка…':'Войдите, чтобы увидеть лидеров.';if(user)send({t:'top'})}}
for(const n in PAGES){const b=document.createElement('button');b.textContent=n;b.onclick=()=>tab(n);$('tabs').append(b)}
tab('Играть');
const el=(tag,text,to)=>{const e=document.createElement(tag);e.textContent=text;to.append(e);return e};
window.onSite=d=>{
  if(d.t=='top'){const t=$('top');t.textContent='';el('h3','Лучшие игроки',t);d.list.forEach((u,i)=>{const r=el('div','',t);r.className='it';el('b',i+1,r);el('span',u.name,r);el('b',u.rating,r)})}
  if(d.t=='profile'){const p=$('prof'),m=d.me;p.textContent='';el('h3',`${m.name} · ${m.rating}`,p);el('p',`Побед: ${m.w} · Поражений: ${m.l} · Ничьих: ${m.d}`,p);el('h3','Мои партии',p);
    if(!m.games.length)el('p','Пока нет онлайн-партий. Сыграйте первую во вкладке «Играть».',p);
    for(const x of m.games){const r=el('div','',p);r.className='it';el('b',x.res,r);el('span',`${x.opp} · ${x.tc} · ${x.san.length} полуходов`,r);el('button','Разбор',r).onclick=()=>replay(x)}}
};
function replay(x){
  leave();screen_('game');$('opp').textContent='Соперник: '+x.opp;start(x.c,'');
  gen++;x.san.forEach(m=>g.move(m));cn=x.san.length;ended='Сохранённая партия';draw();$('end').hidden=true;$('an').click();
}
// Премувы
let pre=[],from=null;
const virtual=()=>{const v={};g.board().forEach((r,y)=>r.forEach((c,x)=>c&&(v[F[x]+(8-y)]={c,at:F[x]+(8-y)})));for(const m of pre)if(v[m.from]){v[m.to]=v[m.from];delete v[m.from]}return v};
const canPre=()=>!puzzle&&!review&&!over()&&g.turn()!=me&&me!='x';
function mark(){const squares=$('sq').children;const at=s=>{const[x,y]=xy(s);return squares[y*8+x]};
  for(const c of squares)c.classList.remove('pm');for(const m of pre){at(m.from).classList.add('pm');at(m.to).classList.add('pm')}if(from)at(from).classList.add('pm')}
function showPre(){pieces();const v=virtual(),moved=Object.entries(v).filter(([s,o])=>s!=o.at);
  const found=moved.map(([s,o])=>[s,pcs.find(p=>p.sq==o.at)]);const gone=pcs.filter(p=>pre.some(m=>m.to==p.sq)&&!found.some(f=>f[1]==p));
  for(const p of pcs)p.el.style.opacity=gone.includes(p)?0:1;
  for(const[s,p]of found)if(p){const[x,y]=xy(s);p.el.style.transform=`translate(${x*100}%,${y*100}%)`}mark()}
function queue(a,b){pre.push({from:a,to:b});from=null;showPre()}
B.addEventListener('pointerdown',e=>{
  if(!canPre())return;
  if(e.button==2){if(pre.length||from){pre=[];from=null;showPre();e.stopImmediatePropagation()}return}
  const s=sqAt(e);if(!s)return;e.stopImmediatePropagation();
  const own=virtual()[s];
  if(from&&from!=s)queue(from,s);else{from=own&&own.c.color==me&&from!=s?s:null;mark()}
},true);
B.addEventListener('pointerup',e=>{const s=sqAt(e);if(canPre()&&e.button==0&&from&&s&&s!=from)queue(from,s)},true);
const draw4=draw;draw=()=>{draw4();
  for(const p of pcs)p.el.style.opacity=1;
  if(over()||review||puzzle){pre=[];from=null;return}
  if(pre.length||from){if(g.turn()==me){const k=gen;setTimeout(()=>{if(k!=gen||!pre.length||over()||g.turn()!=me)return;
      const m=pre.shift(),pc=g.get(m.from),promo=pc&&pc.type=='p'&&/[18]/.test(m.to[1])?'q':undefined;
      if(!play(m.from,m.to,promo)){pre=[];draw()}},60)}else showPre()}
};
const start3=start;start=(c,t)=>{pre=[];from=null;start3(c,t)};
// Шкала оценки и стрелки клавиатуры
const show0=show;show=i=>{show0(i);const r=review,v=r.ev[r.i].w[0]??50,w=r.i%2?100-v:v;
  $('sum').insertAdjacentHTML('afterbegin',`<div class="eb" title="Шансы белых"><i style="width:${w}%"></i></div><p>Белые ${Math.round(w)}% · чёрные ${Math.round(100-w)}%</p>`)};
addEventListener('keydown',e=>{if(!review||main.hidden)return;if(e.key=='ArrowLeft')show(review.i-1);if(e.key=='ArrowRight')show(review.i+1)});
