const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, "..", "client");
const players = new Map();
const sockets = new Map();

const SPECIES = {
  lumifox: { name: "Lumifox", color: "#f5c85b", rarity: "Comum", genes: ["luz", "raposa"] },
  mossling: { name: "Musguito", color: "#78bd79", rarity: "Comum", genes: ["natureza", "musgo"] },
  aquafin: { name: "Aquafin", color: "#65b9dc", rarity: "Comum", genes: ["agua", "nadador"] },
  embercub: { name: "Brasecub", color: "#ed8658", rarity: "Incomum", genes: ["fogo", "felino"] },
  crystowl: { name: "Cristalume", color: "#b69be8", rarity: "Rara", genes: ["cristal", "ave"] },
  starwhisp: { name: "Estelisco", color: "#f3e7ff", rarity: "Lendária", genes: ["luz", "cosmico"] }
};
const recipes = {
  "lumifox+mossling": "embercub",
  "aquafin+mossling": "crystowl",
  "aquafin+embercub": "starwhisp"
};

function newPlayer(id, name) {
  return {
    id, name: String(name || "Explorador").slice(0, 18),
    resources: { madeira: 120, pedra: 90, agua: 80, polen: 60, cristal: 8 },
    buildings: [{ type: "centro", x: 6, y: 6, level: 1 }],
    creatures: [
      { id: crypto.randomUUID(), species: "lumifox", role: "trabalhador", level: 1 },
      { id: crypto.randomUUID(), species: "mossling", role: "trabalhador", level: 1 },
      { id: crypto.randomUUID(), species: "aquafin", role: "reprodutor", level: 1 }
    ],
    xp: 0, level: 1, lastAction: Date.now()
  };
}
function publicState() {
  return {
    players: [...players.values()].map(p => ({
      id: p.id, name: p.name, level: p.level,
      creatureCount: p.creatures.length,
      online: sockets.has(p.id)
    }))
  };
}
function send(ws, data) {
  if (ws.readyState === 1) ws.send(JSON.stringify(data));
}
function sendPlayer(id) {
  const ws = sockets.get(id);
  const p = players.get(id);
  if (ws && p) send(ws, { type: "state", player: p, world: publicState(), species: SPECIES });
}
function broadcastWorld() {
  const world = publicState();
  for (const ws of sockets.values()) send(ws, { type: "world", world });
}
function fail(ws, message) { send(ws, { type: "notice", message }); }

function handleAction(id, action) {
  const p = players.get(id);
  const ws = sockets.get(id);
  if (!p || !ws) return;
  if (action.type === "build") {
    const { x, y, building } = action;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= 14 || y >= 14) return fail(ws, "Posição inválida.");
    if (p.buildings.some(b => b.x === x && b.y === y)) return fail(ws, "Esse espaço já está ocupado.");
    const costs = {
      casa: { madeira: 35, pedra: 10 },
      deposito: { madeira: 25, pedra: 25 },
      laboratorio: { madeira: 50, pedra: 35, cristal: 3 },
      torre: { madeira: 30, pedra: 40 }
    };
    const cost = costs[building];
    if (!cost) return fail(ws, "Construção desconhecida.");
    for (const [k, v] of Object.entries(cost)) if (p.resources[k] < v) return fail(ws, "Recursos insuficientes.");
    for (const [k, v] of Object.entries(cost)) p.resources[k] -= v;
    p.buildings.push({ type: building, x, y, level: 1 });
    p.xp += 10;
  } else if (action.type === "collect") {
    const amount = Math.min(20, 8 + p.creatures.filter(c => c.role === "trabalhador").length * 2);
    p.resources.madeira += amount;
    p.resources.pedra += Math.ceil(amount / 2);
    p.resources.polen += 3;
    p.xp += 2;
  } else if (action.type === "fuse") {
    const a = p.creatures.find(c => c.id === action.first);
    const b = p.creatures.find(c => c.id === action.second);
    if (!a || !b || a.id === b.id) return fail(ws, "Selecione duas criaturas diferentes.");
    if (!p.buildings.some(b => b.type === "laboratorio")) return fail(ws, "Construa um laboratório primeiro.");
    if (p.resources.cristal < 2 || p.resources.polen < 15) return fail(ws, "A fusão exige 2 cristais e 15 pólen.");
    p.resources.cristal -= 2;
    p.resources.polen -= 15;
    const key = [a.species, b.species].sort().join("+");
    const recipe = recipes[key];
    const roll = Math.random() * 100;
    let species = "mossling";
    if (roll < 0.2) species = "starwhisp";
    else if (recipe && roll < 35) species = recipe;
    else if (roll < 8) species = "crystowl";
    p.creatures.push({ id: crypto.randomUUID(), species, role: "trabalhador", level: 1 });
    p.xp += 25;
    send(ws, { type: "notice", message: `Nasceu uma nova criatura: ${SPECIES[species].name}!` });
  }
  while (p.xp >= p.level * 100) { p.xp -= p.level * 100; p.level += 1; }
  p.lastAction = Date.now();
  sendPlayer(id);
  broadcastWorld();
}

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  const target = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const file = path.normalize(path.join(ROOT, target));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(file);
    const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server });
wss.on("connection", ws => {
  let playerId = null;
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === "join") {
      const id = String(msg.id || crypto.randomUUID()).slice(0, 64);
      playerId = id;
      if (!players.has(id)) players.set(id, newPlayer(id, msg.name));
      else players.get(id).name = String(msg.name || players.get(id).name).slice(0, 18);
      sockets.set(id, ws);
      sendPlayer(id);
      broadcastWorld();
    } else if (msg.type === "action" && playerId) {
      handleAction(playerId, msg.action || {});
    }
  });
  ws.on("close", () => {
    if (playerId && sockets.get(playerId) === ws) {
      sockets.delete(playerId);
      broadcastWorld();
    }
  });
});

setInterval(() => {
  for (const p of players.values()) {
    const workers = p.creatures.filter(c => c.role === "trabalhador").length;
    if (workers) {
      p.resources.madeira += workers;
      p.resources.pedra += Math.floor(workers / 2);
      p.resources.polen += Math.max(1, Math.floor(workers / 2));
    }
  }
  for (const id of sockets.keys()) sendPlayer(id);
}, 10000);

server.listen(PORT, () => console.log(`Habitarium Evolution rodando em http://localhost:${PORT}`));
