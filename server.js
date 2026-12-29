// Jungle Mungle party server. No dependencies: live updates go out as server-sent events.
const http=require('http'),fs=require('fs'),path=require('path'),{randomUUID}=require('crypto');
const page=path.join(__dirname,'index.html'),rooms=new Map(),PORT=process.env.PORT||3000;
const share=room=>{const data=JSON.stringify({peers:[...room.values()].map(c=>({peer:c.id,presence:c.presence}))});room.forEach(c=>c.res.write(`data: ${data}\n\n`));};
http.createServer((req,res)=>{
  const url=new URL(req.url,'http://x'),code=url.searchParams.get('room')||'';
  const valid=/^jm-[a-z0-9]{5}$/.test(code);
  if(url.pathname==='/health')return res.end('ok');
  if(url.pathname==='/events'){
    const room=rooms.get(code)||new Map();
    if(!valid||room.size>=10){res.writeHead(403);return res.end();}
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
