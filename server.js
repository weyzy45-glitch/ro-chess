const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws'),{Chess}=require('chess.js');
const DB=path.join(__dirname,'users.json');
const users=new Map(fs.existsSync(DB)?Object.entries(JSON.parse(fs.readFileSync(DB))):[]);
const save=()=>fs.writeFileSync(DB,JSON.stringify(Object.fromEntries(users)));
const TC=['1+0','2+0','3+0','3+2','5+0','5+2','10+0'],queue={},tokens=new Map();
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css'};
const server=http.createServer((q,r)=>{
  const f=path.basename(q.url.split('?')[0])||'index.html';
  fs.readFile(path.join(__dirname,'public',f),(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain; charset=utf-8'});r.end(d)});
});
const send=(ws,o)=>ws&&ws.readyState==1&&ws.send(JSON.stringify(o));
const hash=(p,salt)=>new Promise((ok,no)=>crypto.scrypt(p,salt,32,(e,k)=>e?no(e):ok(k.toString('hex'))));
function login(ws,key){const u=users.get(key),token=crypto.randomBytes(24).toString('hex');tokens.set(token,key);ws.key=key;send(ws,{t:'auth',name:u.name,rating:u.rating,token})}
const unqueue=ws=>{for(const k in queue)if(queue[k]==ws)delete queue[k]};
function arm(G){const c=G.chess.turn();G.timer=setTimeout(()=>end(G,c=='w'?'b':'w','Время вышло'),Math.max(0,G.clk[c]))}
function end(G,winner,why){
  if(G.done)return;G.done=true;clearTimeout(G.timer);
  const w=users.get(G.p.w.key),b=users.get(G.p.b.key),s=winner=='w'?1:winner=='b'?0:.5;
  const d=Math.round(32*(s-1/(1+10**((b.rating-w.rating)/400))));w.rating+=d;b.rating-=d;save();
  for(const c of ['w','b']){const res=!winner?'Ничья':winner==c?'Вы победили':'Вы проиграли';
    send(G.p[c],{t:'end',why:`${why}. ${res}.`,rating:users.get(G.p[c].key).rating});G.p[c].game=null}
}
function match(a,b,tc){
  const [m,i]=tc.split('+').map(Number),[w,bl]=Math.random()<.5?[a,b]:[b,a];
  const G={chess:new Chess(),p:{w,b:bl},clk:{w:m*60000,b:m*60000},inc:i*1000,n:0,stamp:Date.now()};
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
        if(users.has(key))send(ws,{t:'err',why:'Этот ник занят.'});else{users.set(key,{name,salt,h,rating:1200});save();login(ws,key)}}
      else{const u=users.get(key),h=await hash(pass,u?u.salt:'x');
        if(u&&h==u.h)login(ws,key);else{await new Promise(r=>setTimeout(r,1000));send(ws,{t:'err',why:'Неверный ник или пароль.'})}}
      busy=false;return;
    }
    if(!ws.key)return;
    const G=ws.game;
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
server.listen(process.env.PORT||3000,()=>console.log('Ro.chess: http://localhost:'+(process.env.PORT||3000)));
