const canvas = document.getElementById("world");
const ctx = canvas.getContext("2d");
const TILE_W = 64, TILE_H = 32, COLS = 14, ROWS = 14;
const origin = { x: canvas.width / 2, y: 78 };
const icons = { centro:"⌂", casa:"⌂", deposito:"▤", laboratorio:"⚗", torre:"♜" };
const speciesEmoji = { lumifox:"🦊", mossling:"🌿", aquafin:"🐟", embercub:"🐾", crystowl:"🦉", starwhisp:"✨" };
let state = null, speciesData = {}, world = {players:[]}, tool = "select", selected = null;
let socket;
const playerId = localStorage.getItem("he_player_id") || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
localStorage.setItem("he_player_id", playerId);
const playerName = localStorage.getItem("he_player_name") || prompt("Escolha o nome da sua colônia:", "Explorador") || "Explorador";
localStorage.setItem("he_player_name", playerName.slice(0,18));

function connect(){
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(`${protocol}//${location.host}`);
  socket.onopen = () => {
    document.getElementById("connection").textContent = "Conectado ao servidor";
    document.getElementById("connection").classList.add("online");
    socket.send(JSON.stringify({type:"join", id:playerId, name:playerName}));
  };
  socket.onmessage = event => {
    const msg = JSON.parse(event.data);
    if(msg.type==="state"){state=msg.player;world=msg.world;speciesData=msg.species;renderUI();draw();}
    if(msg.type==="world"){world=msg.world;renderPlayers();}
    if(msg.type==="notice") notice(msg.message);
  };
  socket.onclose = () => {
    document.getElementById("connection").textContent = "Desconectado — tentando reconectar";
    document.getElementById("connection").classList.remove("online");
    setTimeout(connect,2000);
  };
}
function sendAction(action){if(socket && socket.readyState===1)socket.send(JSON.stringify({type:"action",action}));else notice("Sem conexão com o servidor.");}
function notice(text){document.getElementById("notice").textContent=text;}
function iso(x,y){return {x:origin.x+(x-y)*TILE_W/2,y:origin.y+(x+y)*TILE_H/2};}
function tileAt(px,py){
  const dx=(px-origin.x)/(TILE_W/2),dy=(py-origin.y)/(TILE_H/2);
  const x=Math.floor((dx+dy)/2),y=Math.floor((dy-dx)/2);
  return {x,y};
}
function polygon(points,fill,stroke="#ffffff55"){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=stroke;ctx.stroke();}
function drawTile(x,y){
  const p=iso(x,y);
  polygon([{x:p.x,y:p.y},{x:p.x+TILE_W/2,y:p.y+TILE_H/2},{x:p.x,y:p.y+TILE_H},{x:p.x-TILE_W/2,y:p.y+TILE_H/2}],(x+y)%2?"#b9d8a9":"#c5dfb3");
}
function drawBuilding(b){
  const p=iso(b.x,b.y), h=b.type==="centro"?52:b.type==="laboratorio"?43:35;
  const color={centro:"#d7a85d",casa:"#d88c75",deposito:"#9bafaa",laboratorio:"#9a83c9",torre:"#8295a6"}[b.type]||"#b6a";
  polygon([{x:p.x,y:p.y+TILE_H/2-h},{x:p.x+22,y:p.y+TILE_H/2-h+13},{x:p.x,y:p.y+TILE_H/2-h+26},{x:p.x-22,y:p.y+TILE_H/2-h+13}],color);
  polygon([{x:p.x-22,y:p.y+TILE_H/2-h+13},{x:p.x,y:p.y+TILE_H/2-h+26},{x:p.x,y:p.y+TILE_H/2+14},{x:p.x-22,y:p.y+TILE_H/2+1}],"#a96f55");
  polygon([{x:p.x+22,y:p.y+TILE_H/2-h+13},{x:p.x,y:p.y+TILE_H/2-h+26},{x:p.x,y:p.y+TILE_H/2+14},{x:p.x+22,y:p.y+TILE_H/2+1}],"#805e54");
  ctx.fillStyle="#fff";ctx.font="bold 18px Nunito";ctx.textAlign="center";ctx.fillText(icons[b.type]||"⌂",p.x,p.y+TILE_H/2-4);
}
function draw(){
  if(!state)return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for(let s=0;s<COLS+ROWS-1;s++)for(let x=0;x<COLS;x++){const y=s-x;if(y>=0&&y<ROWS)drawTile(x,y);}
  state.buildings.slice().sort((a,b)=>(a.x+a.y)-(b.x+b.y)).forEach(drawBuilding);
  state.creatures.forEach((c,i)=>{
    const b=state.buildings[(i+1)%state.buildings.length],p=iso(Math.min(13,b.x+(i%3)-1),Math.min(13,b.y+1+Math.floor(i/3)));
    const meta=speciesData[c.species]||{color:"#83b99a"};
    ctx.fillStyle=meta.color;ctx.beginPath();ctx.arc(p.x,p.y+7,10,0,Math.PI*2);ctx.fill();
    ctx.font="16px sans-serif";ctx.textAlign="center";ctx.fillText(speciesEmoji[c.species]||"✦",p.x,p.y+2);
  });
}
function renderUI(){
  if(!state)return;
  document.getElementById("level").textContent=`NÍVEL ${state.level} · ${state.xp} XP`;
  const labels={madeira:["🪵","Madeira"],pedra:["🪨","Pedra"],agua:["💧","Água"],polen:["🌼","Pólen"],cristal:["💎","Cristal"]};
  document.getElementById("resources").innerHTML=Object.entries(labels).map(([k,v])=>`<div class="resource"><span>${v[0]}</span>${v[1]}: ${state.resources[k]||0}</div>`).join("");
  document.getElementById("creature-count").textContent=state.creatures.length;
  document.getElementById("creatures").innerHTML=state.creatures.map(c=>{const s=speciesData[c.species]||{};return `<div class="creature"><div class="creature-icon" style="background:${s.color||'#ddd'}33">${speciesEmoji[c.species]||"✦"}</div><div><strong>${s.name||c.species}</strong><small>${c.role} · nível ${c.level} · ${s.rarity||"?"}</small></div></div>`}).join("");
  const options=state.creatures.map(c=>{const s=speciesData[c.species]||{};return `<option value="${c.id}">${s.name||c.species} (${c.role})</option>`}).join("");
  const a=document.getElementById("parent-a"),b=document.getElementById("parent-b"),oldA=a.value,oldB=b.value;
  a.innerHTML=options;b.innerHTML=options;
  if([...a.options].some(o=>o.value===oldA))a.value=oldA;
  if([...b.options].some(o=>o.value===oldB))b.value=oldB;
  renderPlayers();
}
function renderPlayers(){
  document.getElementById("players").innerHTML=(world.players||[]).map(p=>`<div class="player"><span>${p.name}${p.id===playerId?" (você)":""}</span><em>${p.online?"● online":"offline"} · Nv. ${p.level}</em></div>`).join("")||'<span class="muted">Aguardando jogadores...</span>';
}
canvas.addEventListener("click",e=>{
  if(!state||tool==="select")return;
  const rect=canvas.getBoundingClientRect(),px=(e.clientX-rect.left)*canvas.width/rect.width,py=(e.clientY-rect.top)*canvas.height/rect.height;
  const t=tileAt(px,py);
  if(t.x>=0&&t.y>=0&&t.x<COLS&&t.y<ROWS)sendAction({type:"build",x:t.x,y:t.y,building:tool});
});
document.querySelectorAll("[data-tool]").forEach(btn=>btn.addEventListener("click",()=>{
  tool=btn.dataset.tool;document.querySelectorAll("[data-tool]").forEach(b=>b.classList.toggle("active",b===btn));
  notice(tool==="select"?"Modo de seleção.":`Selecione um quadrado vazio para construir: ${tool}.`);
}));
document.getElementById("collect").addEventListener("click",()=>sendAction({type:"collect"}));
document.getElementById("fuse").addEventListener("click",()=>{
  sendAction({type:"fuse",first:document.getElementById("parent-a").value,second:document.getElementById("parent-b").value});
});
connect();
