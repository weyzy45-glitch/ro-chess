document.head.insertAdjacentHTML('beforeend',`<style>
:root{--bg:#f4f5f7;--panel:#fff;--text:#1f2933;--mute:#6b7785;--accent:#2e7d5b;color-scheme:light}
body{background:var(--bg)}aside,.card,#end>div{background:#fff;border:1px solid #e3e6ea;box-shadow:0 4px 18px #1f29330f}
button,select,input{background:#fff;color:var(--text);border:1px solid #d5dae0;box-shadow:0 1px 2px #1f293314;padding:9px 12px}
button:hover{background:#eef6f2;border-color:var(--accent)}
#tabs{border-color:#e3e6ea}#tabs button{background:none;box-shadow:none;border:0;border-bottom:3px solid transparent}#tabs .on{border-bottom-color:var(--accent)}
#tiles button{padding:26px 0;border:1px solid #e3e6ea;border-radius:10px}#tiles .on,#lv .on,#again,#play,#enext{background:var(--accent);color:#fff}#tiles .on small{color:#fff}
.av,.pl .ck{background:#fff;border:1px solid #e3e6ea}.pl .ck.run{background:var(--accent);color:#fff}
#st,#mv{background:#f4f5f7}#mv span[style]{background:#d8eadf!important}.it{border-color:#e3e6ea}.it.my{background:#e6f3ec;font-weight:700}
.eb{background:#3a3f45}.eb i{background:#dfe3e8}#end{background:#1f293399}#board{box-shadow:0 8px 24px #1f293326}</style>`);
// Звуки: деревянный стук из шума и тоны
function ctx(){ac=ac||new AudioContext();if(ac.state=='suspended')ac.resume();return ac}
addEventListener('pointerdown',()=>{try{ctx()}catch(e){}},{once:true});
function knock(freq,vol,delay=0){const a=ctx(),n=a.sampleRate*.08|0,buf=a.createBuffer(1,n,a.sampleRate),d=buf.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(n*.12));
  const s=a.createBufferSource(),f=a.createBiquadFilter(),v=a.createGain();s.buffer=buf;f.type='bandpass';f.frequency.value=freq;f.Q.value=1.8;v.gain.value=vol;s.connect(f).connect(v).connect(a.destination);s.start(a.currentTime+delay)}
function tone(freq,delay,len=.18){const a=ctx(),o=a.createOscillator(),v=a.createGain(),t=a.currentTime+delay;o.frequency.value=freq;v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(.14,t+.015);v.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(v).connect(a.destination);o.start(t);o.stop(t+len)}
beep=type=>{if(mute)return;try{if(type==880){knock(1100,1.6);tone(740,.03);tone(988,.11)}else if(type==220){knock(700,2.2);knock(1700,1.4,.035)}else knock(950,1.8)}catch(e){}};
let began=false,ended_=false,low=false;
const start4=start;start=(c,t)=>{began=false;ended_=false;low=false;start4(c,t)};
const draw5=draw;draw=()=>{draw5();if(review||puzzle||main.hidden||mute)return;
  try{if(!began&&!over()){began=true;tone(523,0);tone(784,.1)}
  if(over()&&ended.trim()!==''||g.game_over()){if(!ended_){ended_=true;[659,523,392].forEach((f,i)=>tone(f,.15+i*.13,.25))}}}catch(e){}};
setInterval(()=>{if(tc&&!low&&!over()&&!review&&!main.hidden&&g.turn()==me&&clk[me]<10000){low=true;if(!mute)try{tone(1200,0,.1);tone(1200,.15,.1)}catch(e){}}},300);
// Таблица лидеров
const onSite0=window.onSite;
window.onSite=d=>{if(d.t!='top')return onSite0(d);
  const t=$('top');t.textContent='';el('h3','Таблица лидеров',t);
  if(!d.db)el('p','⚠ База данных не подключена: таблица обнулится при перезапуске сервера.',t);
  d.list.forEach(u=>{const r=el('div','',t);r.className='it'+(user&&u.name==user.name?' my':'');el('b',['🥇','🥈','🥉'][u.n-1]||u.n,r);el('span',(u.on?'🟢 ':'⚪ ')+u.name,r);el('small',`игр: ${u.games}`,r);el('b',u.rating,r)});
  if(!d.list.length)el('p','Пока никто не зарегистрирован.',t)};
const askTop=()=>send({t:'top'});
[...$('tabs').children].find(b=>b.textContent=='Лидеры').onclick=()=>{tab('Лидеры');$('top').textContent='Загрузка…';askTop()};
setInterval(()=>{if(!$('menu').hidden&&!$('top').hidden)askTop()},10000);
