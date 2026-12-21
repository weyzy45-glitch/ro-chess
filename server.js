const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws'),{Chess}=require('chess.js');
const DB=path.join(__dirname,'users.json');
const users=new Map(fs.existsSync(DB)?Object.entries(JSON.parse(fs.readFileSync(DB))):[]);
let pool=null;
if(process.env.DATABASE_URL){const {Pool}=require('pg');pool=new Pool({connectionString:process.env.DATABASE_URL,max:3});pool.on('error',e=>console.error('БД:',e.message))}
const put=(k,v)=>pool.query('insert into kv(k,v) values($1,$2) on conflict(k) do update set v=excluded.v',[k,JSON.stringify(v)]);
async function save(...keys){
  if(!pool)return fs.writeFileSync(DB,JSON.stringify(Object.fromEntries(users)));
  for(const k of keys)await put('user:'+k,users.get(k));
}
const SF=path.join(__dirname,'stats.json');let games=0;try{games=JSON.parse(fs.readFileSync(SF)).games||0}catch(e){}
const TC=['1+0','2+0','3+0','3+2','5+0','5+2','10+0'],queue={};
const sha=t=>crypto.createHash('sha256').update(String(t)).digest('hex');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.wasm':'application/wasm'};
const server=http.createServer((q,r)=>{
  const f=path.basename(q.url.split('?')[0])||'index.html';
  fs.readFile(path.join(__dirname,'public',f),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain; charset=utf-8'});r.end(d)});
});
const send=(ws,o)=>ws&&ws.readyState==1&&ws.send(JSON.stringify(o));
const hash=(p,salt)=>new Promise((ok,no)=>crypto.scrypt(p,salt,32,(e,k)=>e?no(e):ok(k.toString('hex'))));
function login(ws,key){const u=users.get(key),token=crypto.randomBytes(24).toString('hex');u.tokens=[...(u.tokens||[]),sha(token)].slice(-5);save(key).catch(e=>console.error('БД:',e.message));ws.key=key;ws.th=sha(token);send(ws,{t:'auth',name:u.name,rating:u.rating,token})}
const unqueue=ws=>{for(const k in queue)if(queue[k]==ws)delete queue[k]};
function arm(G){const c=G.chess.turn();G.timer=setTimeout(()=>end(G,c=='w'?'b':'w','Время вышло'),Math.max(0,G.clk[c]))}
function end(G,winner,why){
  if(G.done)return;G.done=true;clearTimeout(G.timer);
  if(G.n<2&&!G.chess.game_over()){for(const c of ['w','b']){send(G.p[c],{t:'end',why:'Партия отменена: оба игрока ещё не сделали ход. Рейтинг не изменён.',rating:users.get(G.p[c].key).rating});G.p[c].game=null}return}
  const w=users.get(G.p.w.key),b=users.get(G.p.b.key),s=winner=='w'?1:winner=='b'?0:.5;
  games++;if(pool)put('games',games).catch(e=>console.error('БД:',e.message));else fs.writeFileSync(SF,JSON.stringify({games}));
  const d=Math.round(32*(s-1/(1+10**((b.rating-w.rating)/400))));w.rating+=d;b.rating-=d;
  for(const [u,o,c] of [[w,b,'w'],[b,w,'b']]){const r=!winner?'d':winner==c?'w':'l';u[r]=(u[r]||0)+1;
    u.games=[{c,opp:o.name,res:{w:'Победа',l:'Поражение',d:'Ничья'}[r],tc:G.tc,san:G.chess.history()},...(u.games||[])].slice(0,30)}save(G.p.w.key,G.p.b.key).catch(e=>console.error('БД:',e.message));
  for(const c of ['w','b']){const res=!winner?'Ничья':winner==c?'Вы победили':'Вы проиграли';
    send(G.p[c],{t:'end',why:`${why}. ${res}.`,rating:users.get(G.p[c].key).rating});G.p[c].game=null}
}
function match(a,b,tc){
  const [m,i]=tc.split('+').map(Number),[w,bl]=Math.random()<.5?[a,b]:[b,a];
  const G={tc,chess:new Chess(),p:{w,b:bl},clk:{w:m*60000,b:m*60000},inc:i*1000,n:0,stamp:Date.now()};
  for(const c of ['w','b']){const ws=G.p[c],o=users.get(G.p[c=='w'?'b':'w'].key);ws.game=G;ws.color=c;send(ws,{t:'start',color:c,tc,opp:`${o.name} (${o.rating})`})}
  G.timer=setTimeout(()=>end(G,null,'Партия не началась'),60000);
}
const wss=new WebSocketServer({server,maxPayload:2048});
wss.on('connection',ws=>{
  let busy=false;
  ws.on('message',async raw=>{try{
    const d=JSON.parse(raw);
    if(d.t=='register'||d.t=='login'){
      if(busy||ws.key)return;busy=true;
      const name=String(d.name||'').trim(),pass=String(d.pass||''),key=name.toLowerCase();
      if(!/^[\p{L}\p{N}_-]{3,16}$/u.test(name)||pass.length<6||pass.length>64)send(ws,{t:'err',why:'Ник: 3–16 букв или цифр. Пароль: от 6 символов.'});
      else if(d.t=='register'){const salt=crypto.randomBytes(16).toString('hex'),h=await hash(pass,salt);
        if(users.has(key))send(ws,{t:'err',why:'Этот ник занят.'});else{users.set(key,{name,salt,h,rating:1200});
          try{await save(key);login(ws,key)}catch(e){users.delete(key);console.error('БД:',e.message);send(ws,{t:'err',why:'Не удалось сохранить аккаунт. Попробуйте позже.'})}}}
      else{const u=users.get(key),h=await hash(pass,u?u.salt:'x');
        if(u&&h==u.h)login(ws,key);else{await new Promise(r=>setTimeout(r,1000));send(ws,{t:'err',why:'Неверный ник или пароль.'})}}
      busy=false;return;
    }
    if(d.t=='resume'){const th=sha(d.token),f=[...users].find(([,x])=>(x.tokens||[]).includes(th));if(!f)return send(ws,{t:'relogin'});const [k,u]=f;ws.key=k;ws.th=th;return send(ws,{t:'auth',name:u.name,rating:u.rating,token:d.token})}
    if(d.t=='top'){const on=new Set([...wss.clients].map(c=>c.key));
      const all=[...users].sort((a,b)=>b[1].rating-a[1].rating).map(([k,u],i)=>({n:i+1,k,name:u.name,rating:u.rating,games:(u.w||0)+(u.l||0)+(u.d||0),on:on.has(k)}));
      return send(ws,{t:'top',db:!!pool,list:all.filter(u=>u.n<=50||u.k==ws.key).map(({k,...u})=>u)})}
    if(!ws.key)return;
    if(d.t=='logout'){const u=users.get(ws.key);u.tokens=(u.tokens||[]).filter(x=>x!=ws.th);await save(ws.key);return send(ws,{t:'loggedout'})}
    const G=ws.game;
    if(d.t=='profile'){const u=users.get(ws.key);return send(ws,{t:'profile',me:{name:u.name,rating:u.rating,w:u.w||0,l:u.l||0,d:u.d||0,games:u.games||[]}})}
    if(d.t=='seek'&&!G&&TC.includes(d.tc)){unqueue(ws);const o=queue[d.tc];
      if(o&&o.readyState==1&&o.key!=ws.key){unqueue(o);match(o,ws,d.tc)}else queue[d.tc]=ws}
    if(d.t=='cancel')unqueue(ws);
    if(!G)return;
    const other=ws.color=='w'?'b':'w';
    if(d.t=='end')end(G,other,'Сдача');
    if(d.t=='move'&&G.chess.turn()==ws.color){
      const now=Date.now(),used=G.n?now-G.stamp:0;
      if(used>=G.clk[ws.color])return end(G,other,'Время вышло');
      if(!G.chess.move(d.m))return;
      clearTimeout(G.timer);G.clk[ws.color]-=used;if(G.n)G.clk[ws.color]+=G.inc;G.n++;G.stamp=now;
      send(G.p[other],{t:'move',m:d.m,clk:G.clk});send(ws,{t:'clk',clk:G.clk});
      if(G.chess.game_over()){const mate=G.chess.in_checkmate();end(G,mate?ws.color:null,mate?'Мат':'Ничья на доске')}else arm(G);
    }
  }catch(e){busy=false}});
  ws.on('close',()=>{unqueue(ws);if(ws.game)end(ws.game,ws.color=='w'?'b':'w','Соперник отключился')});
});
setInterval(()=>wss.clients.forEach(c=>{if(c.dead)return c.terminate();c.dead=true;c.ping()}),30000);
wss.on('connection',c=>c.on('pong',()=>c.dead=false));
const stats=()=>({t:'stats',online:wss.clients.size,games});
const broadcast=()=>wss.clients.forEach(c=>send(c,stats()));
setInterval(broadcast,5000);
wss.on('connection',c=>broadcast());
(async()=>{
  if(pool){await pool.query('create table if not exists kv(k text primary key,v jsonb not null)');
    for(const {k,v} of (await pool.query('select k,v from kv')).rows){if(k=='games')games=v;else users.set(k.slice(5),v)}
    console.log('База подключена, аккаунтов:',users.size)}
  else console.log('DATABASE_URL не задан: данные в файлах');
  server.listen(process.env.PORT||3000,()=>console.log('Ro.chess: http://localhost:'+(process.env.PORT||3000)));
})().catch(e=>{console.error('Не удалось подключить базу:',e.message);process.exit(1)});
