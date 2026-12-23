const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws'),{Chess}=require('chess.js');
const DB=path.join(__dirname,'users.json'),SF=path.join(__dirname,'stats.json');
const users=new Map(fs.existsSync(DB)?Object.entries(JSON.parse(fs.readFileSync(DB))):[]);
let games=0;try{games=JSON.parse(fs.readFileSync(SF)).games||0}catch(e){}
let pool=null;
if(process.env.DATABASE_URL){const {Pool}=require('pg');pool=new Pool({connectionString:process.env.DATABASE_URL,max:3});pool.on('error',e=>console.error('БД:',e.message))}
const put=(k,v)=>pool.query('insert into kv(k,v) values($1,$2) on conflict(k) do update set v=excluded.v',[k,JSON.stringify(v)]);
async function save(...keys){if(!pool)return fs.writeFileSync(DB,JSON.stringify(Object.fromEntries(users)));for(const k of keys)await put('user:'+k,users.get(k))}
const logErr=e=>console.error('БД:',e.message);
const TC=['1+0','2+0','3+0','3+2','5+0','5+2','10+0','10+5'],CATS=['bullet','blitz','rapid'],queue={};
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.wasm':'application/wasm','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=http.createServer((q,r)=>{
  const f=path.basename(q.url.split('?')[0])||'index.html';
  fs.readFile(path.join(__dirname,'public',f),(e,d)=>{if(e){r.writeHead(404);return r.end()}
    r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'text/plain; charset=utf-8','Cache-Control':/\.(wasm|mp3)$/.test(f)?'public,max-age=604800':'no-cache'});r.end(d)});
});
const send=(ws,o)=>ws&&ws.readyState==1&&ws.send(JSON.stringify(o));
const sha=t=>crypto.createHash('sha256').update(String(t)).digest('hex');
const hash=(p,salt)=>new Promise((ok,no)=>crypto.scrypt(p,salt,32,(e,k)=>e?no(e):ok(k.toString('hex'))));
const played=u=>(u.w||0)+(u.l||0)+(u.d||0);
const catOf=tc=>{const[m,i]=tc.split('+').map(Number),t=m*60+40*i;return t<180?'bullet':t<480?'blitz':'rapid'};
function rt(u,c){u.rt=u.rt||{};return u.rt[c]||(u.rt[c]={r:u.rating||1500,rd:u.rating?200:350,v:.06,n:0,last:Date.now()})}
const infl=p=>({...p,rd:Math.min(350,Math.sqrt(p.rd**2+625*Math.max(0,(Date.now()-p.last)/864e5)))});
/* Glicko-2 (Glickman), как на Lichess */
function glicko2(p,games,tau=.5){const S=173.7178,mu=(p.r-1500)/S,phi=p.rd/S,sig=p.v,g=x=>1/Math.sqrt(1+3*x*x/Math.PI**2);
  let vi=0,di=0;for(const o of games){const mj=(o.r-1500)/S,pj=o.rd/S,E=1/(1+Math.exp(-g(pj)*(mu-mj)));vi+=g(pj)**2*E*(1-E);di+=g(pj)*(o.s-E)}
  const v=1/vi,delta=v*di,a=Math.log(sig*sig),f=x=>{const ex=Math.exp(x);return ex*(delta*delta-phi*phi-v-ex)/(2*(phi*phi+v+ex)**2)-(x-a)/(tau*tau)};
  let A=a,B;if(delta*delta>phi*phi+v)B=Math.log(delta*delta-phi*phi-v);else{let k=1;while(f(a-k*tau)<0)k++;B=a-k*tau}
  let fA=f(A),fB=f(B);while(Math.abs(B-A)>1e-6){const C=A+(A-B)*fA/(fB-fA),fC=f(C);if(fC*fB<=0){A=B;fA=fB}else fA/=2;B=C;fB=fC}
  const ns=Math.exp(A/2),ps=Math.sqrt(phi*phi+ns*ns),np=1/Math.sqrt(1/(ps*ps)+1/v),nm=mu+np*np*di;return{r:S*nm+1500,rd:S*np,v:ns}}

function overall(u){let sw=0,sr=0,minrd=350;for(const c of CATS){const p=rt(u,c);if(p.n>0){sw+=p.n;sr+=p.r*p.n;minrd=Math.min(minrd,p.rd)}}return sw?{r:Math.round(sr/sw),p:minrd>110,n:sw}:{r:1500,p:true,n:0}}
const R=(u,c)=>{const p=rt(u,c);return{r:Math.round(p.r),p:p.rd>110,n:p.n}};
const ratingsOf=u=>({bullet:R(u,'bullet'),blitz:R(u,'blitz'),rapid:R(u,'rapid'),all:overall(u)});
const ranked=c=>c=='all'?[...users].filter(([,u])=>played(u)>0).sort((a,b)=>overall(b[1]).r-overall(a[1]).r):[...users].filter(([,u])=>u.rt&&u.rt[c]&&u.rt[c].n>0).sort((a,b)=>b[1].rt[c].r-a[1].rt[c].r);
const rankTitle=k=>{let best=9;for(const c of CATS){const i=ranked(c).filter(([,u])=>u.rt[c].n>=5).findIndex(([x])=>x==k);if(i>=0&&i<best)best=i}return ['GC','LC','JC'][best]||''};
const authMsg=(k,token)=>{const u=users.get(k);return{t:'auth',name:u.name,title:rankTitle(k),ratings:ratingsOf(u),token}};
function login(ws,key){const u=users.get(key),token=crypto.randomBytes(24).toString('hex');u.tokens=[...(u.tokens||[]),sha(token)].slice(-5);save(key).catch(logErr);ws.key=key;ws.th=sha(token);send(ws,authMsg(key,token))}
const unqueue=ws=>{for(const k in queue)if(queue[k]==ws)delete queue[k]};
function arm(G){const c=G.chess.turn();G.timer=setTimeout(()=>end(G,c=='w'?'b':'w','time'),Math.max(0,G.clk[c]))}
function end(G,winner,reason){
  if(G.done)return;G.done=true;clearTimeout(G.timer);
  if(G.n<2&&!G.chess.game_over()){for(const c of ['w','b']){send(G.p[c],{t:'end',reason:'abort',result:'draw',delta:0,cat:catOf(G.tc),ratings:ratingsOf(users.get(G.p[c].key))});G.p[c].game=null}return}
  const w=users.get(G.p.w.key),b=users.get(G.p.b.key),s=winner=='w'?1:winner=='b'?0:.5,cat=catOf(G.tc);
  games++;if(pool)put('games',games).catch(logErr);else fs.writeFileSync(SF,JSON.stringify({games}));broadcast();
  const qw=rt(w,cat),qb=rt(b,cat),pw=infl(qw),pb=infl(qb),ow=Math.round(qw.r),ob=Math.round(qb.r);
  const nw=glicko2(pw,[{r:pb.r,rd:pb.rd,s}]),nb=glicko2(pb,[{r:pw.r,rd:pw.rd,s:1-s}]);
  const upd=(q,n,res)=>{Object.assign(q,{r:Math.max(100,n.r),rd:Math.max(45,Math.min(350,n.rd)),v:n.v,n:q.n+1,last:Date.now()});q[res]=(q[res]||0)+1};
  const rw=!winner?'d':winner=='w'?'w':'l',rb=!winner?'d':winner=='b'?'w':'l';
  upd(qw,nw,rw);upd(qb,nb,rb);const dd={w:Math.round(qw.r)-ow,b:Math.round(qb.r)-ob};qw.ld=dd.w;qb.ld=dd.b;
  for(const [u,o,c] of [[w,b,'w'],[b,w,'b']]){const r=!winner?'d':winner==c?'w':'l';u[r]=(u[r]||0)+1;
    u.games=[{c,opp:o.name,res:r,tc:G.tc,d:dd[c],ts:Date.now(),san:G.chess.history()},...(u.games||[])].slice(0,30)}
  save(G.p.w.key,G.p.b.key).catch(logErr);
  for(const c of ['w','b']){const u=users.get(G.p[c].key);
    send(G.p[c],{t:'end',reason,result:!winner?'draw':winner==c?'win':'loss',delta:dd[c],cat,ratings:ratingsOf(u),title:rankTitle(G.p[c].key)});G.p[c].game=null}
}
function match(a,b,tc){
  const [m,i]=tc.split('+').map(Number),[w,bl]=Math.random()<.5?[a,b]:[b,a],cat=catOf(tc);
  const G={tc,chess:new Chess(),p:{w,b:bl},clk:{w:m*60000,b:m*60000},inc:i*1000,n:0,stamp:Date.now()};
  for(const c of ['w','b']){const ws=G.p[c],o=G.p[c=='w'?'b':'w'],ou=users.get(o.key);ws.game=G;ws.color=c;
    send(ws,{t:'start',color:c,tc,cat,opp:{name:ou.name,title:rankTitle(o.key),rating:R(ou,cat)}})}
  G.timer=setTimeout(()=>end(G,null,'abort'),60000);
}
const row=(k,u,c,n,on)=>{if(c=='all'){const o=overall(u),g=played(u),ld=(u.games&&u.games[0]&&u.games[0].d)||0;return{n,name:u.name,title:rankTitle(k),rating:o.r,prov:o.p,games:g,wins:u.w||0,wr:g?Math.round((u.w||0)/g*100):0,delta:ld,on}}
  const p=u.rt[c];return{n,name:u.name,title:rankTitle(k),rating:Math.round(p.r),prov:p.rd>110,games:p.n,wins:p.w||0,wr:p.n?Math.round((p.w||0)/p.n*100):0,delta:p.ld||0,on}};
const wss=new WebSocketServer({server,maxPayload:2048});
const stats=()=>({t:'stats',online:wss.clients.size,games,users:users.size});
const broadcast=()=>wss.clients.forEach(c=>send(c,stats()));
setInterval(()=>{broadcast();wss.clients.forEach(c=>{if(c.dead)return c.terminate();c.dead=true;c.ping()})},15000);
wss.on('connection',ws=>{
  let busy=false,cnt=0;const iv=setInterval(()=>cnt=0,1000);ws.on('pong',()=>ws.dead=false);send(ws,stats());broadcast();
  ws.on('message',async raw=>{if(++cnt>30)return;try{
    const d=JSON.parse(raw);
    if(d.t=='check'){const n=String(d.name||'').trim().toLowerCase();return send(ws,{t:'avail',name:d.name,ok:/^[\p{L}\p{N}_-]{3,16}$/u.test(n)&&!users.has(n)})}
    if(d.t=='top'){const cat=['all',...CATS].includes(d.cat)?d.cat:'all',lim=100,q=String(d.q||'').trim().toLowerCase(),on=new Set([...wss.clients].map(c=>c.key));
      const all=ranked(cat).map(([k,u],i)=>row(k,u,cat,i+1,on.has(k))),list=(q?all.filter(r=>r.name.toLowerCase().includes(q)):all);
      return send(ws,{t:'top',cat,db:!!pool,total:all.length,list:list.slice(0,lim)})}
    if(d.t=='user'){const k=String(d.name||'').toLowerCase(),u=users.get(k);if(!u)return send(ws,{t:'user',u:null});const own=ws.key==k;
      return send(ws,{t:'user',u:{name:u.name,title:rankTitle(k),ratings:ratingsOf(u),w:u.w||0,l:u.l||0,d:u.d||0,own,games:(u.games||[]).slice(0,own?30:10).map(g=>({c:g.c,opp:g.opp,res:g.res,tc:g.tc,d:g.d,ts:g.ts,san:own?g.san:undefined}))}})}
    if(d.t=='register'||d.t=='login'){
      if(busy||ws.key)return;busy=true;
      const name=String(d.name||'').trim(),pass=String(d.pass||''),key=name.toLowerCase();
      if(!/^[\p{L}\p{N}_-]{3,16}$/u.test(name))send(ws,{t:'err',code:'badnick'});
      else if(pass.length<6||pass.length>64)send(ws,{t:'err',code:'badpass'});
      else if(d.t=='register'){const salt=crypto.randomBytes(16).toString('hex'),h=await hash(pass,salt);
        if(users.has(key))send(ws,{t:'err',code:'taken'});else{users.set(key,{name,salt,h});
          try{await save(key);login(ws,key)}catch(e){users.delete(key);logErr(e);send(ws,{t:'err',code:'server'})}}}
      else{const u=users.get(key),h=await hash(pass,u?u.salt:'x');
        if(u&&h==u.h)login(ws,key);else{await new Promise(r=>setTimeout(r,800));send(ws,{t:'err',code:'wrong'})}}
      busy=false;return;
    }
    if(d.t=='resume'){const th=sha(d.token),f=[...users].find(([,x])=>(x.tokens||[]).includes(th));if(!f)return send(ws,{t:'relogin'});ws.key=f[0];ws.th=th;return send(ws,authMsg(f[0],d.token))}
    if(!ws.key)return;
    if(d.t=='logout'){const u=users.get(ws.key);u.tokens=(u.tokens||[]).filter(x=>x!=ws.th);await save(ws.key);ws.key=null;return send(ws,{t:'loggedout'})}
    const G=ws.game;
    if(d.t=='seek'&&!G&&TC.includes(d.tc)){unqueue(ws);const o=queue[d.tc];
      if(o&&o.readyState==1&&o.key!=ws.key){unqueue(o);match(o,ws,d.tc)}else queue[d.tc]=ws}
    if(d.t=='cancel')unqueue(ws);
    if(!G)return;
    const other=ws.color=='w'?'b':'w';
    if(d.t=='end')end(G,other,'resign');
    if(d.t=='draw'&&!G.offer){G.offer=ws.color;send(G.p[other],{t:'draw'})}
    if(d.t=='drawno'&&G.offer==other){G.offer=null;send(G.p[other],{t:'drawno'})}
    if(d.t=='drawok'&&G.offer==other)end(G,null,'agreed');
    if(d.t=='move'&&G.chess.turn()==ws.color){
      const now=Date.now(),used=G.n?now-G.stamp:0;
      if(used>=G.clk[ws.color])return end(G,other,'time');
      if(!G.chess.move(d.m))return;
      if(G.offer){G.offer=null;send(G.p.w,{t:'drawx'});send(G.p.b,{t:'drawx'})}
      clearTimeout(G.timer);G.clk[ws.color]-=used;if(G.n)G.clk[ws.color]+=G.inc;G.n++;G.stamp=now;
      send(G.p[other],{t:'move',m:d.m,clk:G.clk});send(ws,{t:'clk',clk:G.clk});
      if(G.chess.game_over()){const mate=G.chess.in_checkmate();end(G,mate?ws.color:null,mate?'mate':'draw')}else arm(G);
    }
  }catch(e){busy=false}});
  ws.on('close',()=>{clearInterval(iv);unqueue(ws);if(ws.game)end(ws.game,ws.color=='w'?'b':'w','disconnect');broadcast()});
});
(async()=>{
  if(pool){await pool.query('create table if not exists kv(k text primary key,v jsonb not null)');
    for(const {k,v} of (await pool.query('select k,v from kv')).rows){if(k=='games')games=v;else users.set(k.slice(5),v)}
    console.log('База подключена, аккаунтов:',users.size)}
  else console.log('DATABASE_URL не задан: данные в файлах');
  server.listen(process.env.PORT||3000,()=>console.log('Ro.chess: http://localhost:'+(process.env.PORT||3000)));
})().catch(e=>{console.error('Не удалось подключить базу:',e.message);process.exit(1)});
