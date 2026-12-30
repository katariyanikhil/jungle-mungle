// Jungle Mungle party server. No dependencies: live updates go out as server-sent events.
const http=require('http'),fs=require('fs'),path=require('path'),{randomUUID}=require('crypto');
const page=path.join(__dirname,'index.html'),rooms=new Map(),PORT=process.env.PORT||3000;
const share=room=>{const data=JSON.stringify({peers:[...room.values()].map(c=>({peer:c.id,presence:c.presence}))});room.forEach(c=>c.res.write(`data: ${data}\n\n`));};
const files={'/icon-192.png':'image/png','/icon-512.png':'image/png','/mumbai-voice.mp3':'audio/mpeg'};
// Online play: who is on the site, and a lobby of up to 4 players for each map (plus Auto).
const MAPS=['jungle','mumbai','bengaluru','chennai','delhi','newyork','london','tokyo','paris','dubai'];
const online=new Map(),queues=new Map(),matched=new Map(),WAIT=30000;
const sweep=(map,age)=>map.forEach((v,k)=>Date.now()-v.seen>age&&map.delete(k));
function match(id,size,map){
  const now=Date.now();sweep(matched,30000);
  // Auto players join whichever map already has the most people waiting.
  if(map==='auto'){let best=0;queues.forEach((other,k)=>{if(k==='auto')return;sweep(other.people,6000);const n=other.people.size-(other.people.has(id)?1:0);if(n>best){best=n;map=k;}});}
  if(!queues.has(map))queues.set(map,{people:new Map(),readyAt:0});
  const q=queues.get(map);queues.forEach((other,k)=>k!==map&&other.people.delete(id));sweep(q.people,6000);
  if(!matched.has(id)){
    if(q.people.size<1000)q.people.set(id,{seen:now});
    if(q.people.size<2)q.readyAt=0;else q.readyAt=q.readyAt||now;
    // start when full, or 30 seconds after a second player joins
    if(q.people.size>=size||(q.readyAt&&now-q.readyAt>=WAIT)){
      const ids=[...q.people.keys()].slice(0,size),room='jm-'+randomUUID().replace(/-/g,'').slice(0,5),
        played=map==='auto'?MAPS[Math.floor(Math.random()*MAPS.length)]:map;
      ids.forEach((k,i)=>{q.people.delete(k);matched.set(k,{room,map:played,host:i===0,players:ids.length,size,seen:now});});
      q.readyAt=0;
    }
  }
  const found=matched.get(id);
  if(found){matched.delete(id);return{room:found.room.slice(3),map:found.map,host:found.host,players:found.players,size:found.size};}
  return{map,waiting:q.people.size,need:size,startsIn:q.readyAt?Math.max(0,Math.ceil((WAIT-(now-q.readyAt))/1000)):null};
}
const json=(res,body)=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body));};
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://x'),code=url.searchParams.get('room')||'';
  const valid=/^jm-[a-z0-9]{5}$/.test(code);
  if(url.pathname==='/health')return res.end('ok');
  const id=url.searchParams.get('id')||'',known=/^[a-f0-9]{24}$/.test(id);
  if(url.pathname==='/ping'){
    sweep(online,70000);
    if(known&&online.size<10000)online.set(id,{seen:Date.now(),playing:url.searchParams.get('playing')==='1'});
    const waiting={};queues.forEach((q,k)=>{sweep(q.people,6000);if(q.people.size<2)q.readyAt=0;waiting[k]=q.people.size});
    return json(res,{waiting,online:online.size,playing:[...online.values()].filter(v=>v.playing).length});
  }
  if(url.pathname==='/match'){if(!known){res.writeHead(400);return res.end();}const map=url.searchParams.get('map')||'auto';return json(res,match(id,4,MAPS.includes(map)||map==='auto'?map:'auto'));}
  if(Object.hasOwn(files,url.pathname)){
    res.writeHead(200,{'Content-Type':files[url.pathname],'Cache-Control':'no-cache'});
    return fs.createReadStream(path.join(__dirname,url.pathname.slice(1))).pipe(res);
  }
  if(url.pathname==='/events'){
    const room=rooms.get(code)||new Map();
    if(!valid||room.size>=12){res.writeHead(403);return res.end();}
    rooms.set(code,room);
    const me={id:randomUUID(),key:randomUUID(),presence:{},res};
    room.set(me.key,me);
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','X-Accel-Buffering':'no'});
    res.write(`data: ${JSON.stringify({you:me.id,key:me.key})}\n\n`);
    share(room);
    const beat=setInterval(()=>res.write(': keep-alive\n\n'),20000);
    req.on('close',()=>{clearInterval(beat);room.delete(me.key);room.size?share(room):rooms.delete(code);});
    return;
  }
  if(url.pathname==='/presence'&&req.method==='POST'){
    const me=rooms.get(code)?.get(url.searchParams.get('key'));
    let body='';
    req.on('data',d=>{body+=d;if(body.length>16384)req.destroy();});
    req.on('end',()=>{
      try{const patch=JSON.parse(body);if(me&&patch&&typeof patch==='object'){Object.assign(me.presence,patch);share(rooms.get(code));}}catch{}
      res.writeHead(me?204:404);res.end();
    });
    return;
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-cache'});
  fs.createReadStream(page).pipe(res);
}).listen(PORT,()=>console.log('Jungle Mungle on http://localhost:'+PORT));
