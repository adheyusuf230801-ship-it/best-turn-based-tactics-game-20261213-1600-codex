// Emberfall Banner - Main Game Module

// --- CONFIG & CONSTANTS ---
const WIDTH = 1280;
const HEIGHT = 800;
const TILE_SIZE = 64;
const GRID_W = 14;
const GRID_H = 10;
const OFFSET_X = (WIDTH - GRID_W * TILE_SIZE) / 2;
const OFFSET_Y = (HEIGHT - GRID_H * TILE_SIZE) / 2 + 20;

// Colors
const PALETTE = {
    GRASS: '#3a2', GRASS_DARK: '#282',
    FOREST: '#152', FOREST_LEAF: '#2a3',
    HILL: '#765', HILL_DARK: '#543',
    WATER: '#26a', WATER_FOAM: '#6af',
    ROAD: '#986', ROAD_DARK: '#765',
    WOOD: '#753', WOOD_DARK: '#532',
    STONE: '#666', STONE_LIGHT: '#999',
    GOLD: '#fb2', TEAM_P: '#4af', TEAM_E: '#f44',
    DUSK_WASH: 'rgba(255, 120, 0, 0.1)',
    VIGNETTE: 'rgba(20, 10, 0, 0.4)'
};

// --- UTILS ---
let seed = parseInt(new URLSearchParams(window.location.search).get('seed')) || 123456;
function mulberry32(a) {
    return function() {
      let t = a += 0x6D2B79F5;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
}
const rand = mulberry32(seed);
function getTileSeed(x, y) { return (seed + x * 31 + y * 97) % 1000000; }

const TERRAIN = {
    PLAINS: { name: 'Plains', def: 0, mov: 1, color: PALETTE.GRASS },
    FOREST: { name: 'Forest', def: 1, mov: 1, color: PALETTE.FOREST },
    HILL:   { name: 'Hill',   def: 1, mov: 2, color: PALETTE.HILL, rng: 1 },
    RIVER:  { name: 'River',  def: 0, mov: 99, color: PALETTE.WATER },
    ROAD:   { name: 'Road',   def: 0, mov: 1, color: PALETTE.ROAD },
    BRIDGE: { name: 'Bridge', def: 0, mov: 1, color: PALETTE.WOOD },
    FORT:   { name: 'Fort',   def: 2, mov: 1, color: PALETTE.STONE, heal: 20 },
    VILLAGE:{ name: 'Village',def: 1, mov: 1, color: '#a84', heal: 10 }
};

// --- CLASSES ---
class Unit {
    constructor(side, type, x, y, name) {
        this.side = side;
        this.type = type;
        this.x = x;
        this.y = y;
        this.name = name;
        this.hp = type.hp;
        this.maxHp = type.hp;
        this.atk = type.atk;
        this.def = type.def;
        this.mov = type.mov;
        this.rng = type.rng;
        this.moved = false;
        this.acted = false;
        this.id = Math.random().toString(36).substr(2, 9);
        this.animX = x;
        this.animY = y;
        this.facing = side === 'player' ? 1 : -1;
    }
}

const UNIT_TYPES = {
    KNIGHT: { hp: 45, atk: 12, def: 8, mov: 4, rng: [1,1], class: 'Knight' },
    ARCHER: { hp: 30, atk: 10, def: 4, mov: 4, rng: [2,3], class: 'Archer' },
    MAGE:   { hp: 28, atk: 14, def: 3, mov: 3, rng: [1,2], class: 'Mage' },
    CLERIC: { hp: 25, atk: 6,  def: 3, mov: 4, rng: [1,1], class: 'Cleric', heal: true },
    SCOUT:  { hp: 32, atk: 11, def: 5, mov: 6, rng: [1,1], class: 'Scout' },
    BRUTE:  { hp: 40, atk: 11, def: 6, mov: 3, rng: [1,1], class: 'Brute' },
    ASHEN_ARCHER: { hp: 28, atk: 9, def: 3, mov: 4, rng: [2,2], class: 'Archer' },
    SHAMAN: { hp: 32, atk: 12, def: 4, mov: 3, rng: [1,2], class: 'Shaman' },
    WARLORD:{ hp: 80, atk: 16, def: 10, mov: 3, rng: [1,1], class: 'Warlord' }
};

// --- GAME STATE ---
const state = {
    grid: [],
    units: [],
    turn: 1,
    phase: 'player',
    selected: null,
    target: null,
    validMoves: [],
    validAttacks: [],
    hovered: { x: -1, y: -1 },
    log: [],
    particles: [],
    damageNumbers: [],
    cameraShake: 0,
    animating: false,
    gameOver: false,
    victory: false,
    shotMode: new URLSearchParams(window.location.search).get('shot'),
    showDanger: false,
    frame: 0
};

// --- INITIALIZATION ---
function init() {
    createMap();
    spawnUnits();
    setupUI();
    setupInput();
    if (state.shotMode) setupShot(state.shotMode);
    requestAnimationFrame(gameLoop);
    window.__shotReady = true;
}

function createMap() {
    for (let y = 0; y < GRID_H; y++) {
        state.grid[y] = [];
        for (let x = 0; x < GRID_W; x++) {
            let t = TERRAIN.PLAINS;
            if (x === 6 || x === 7) {
                t = TERRAIN.RIVER;
                if (y === 4 || y === 5) t = TERRAIN.BRIDGE;
            }
            if (y === 5 || (x === 11 && y > 5)) t = TERRAIN.ROAD;
            if ((x < 5 && y < 3) || (x > 8 && y < 4)) if (rand() > 0.4) t = TERRAIN.FOREST;
            if (x > 10 && y < 3) t = TERRAIN.HILL;
            if (x === 12 && y === 1) t = TERRAIN.FORT;
            if (x === 2 && y === 7) t = TERRAIN.VILLAGE;
            state.grid[y][x] = t;
        }
    }
}

function spawnUnits() {
    state.units.push(new Unit('player', UNIT_TYPES.KNIGHT, 2, 4, 'Sir Alaric'));
    state.units.push(new Unit('player', UNIT_TYPES.ARCHER, 1, 5, 'Lyra'));
    state.units.push(new Unit('player', UNIT_TYPES.MAGE,   2, 6, 'Kaelen'));
    state.units.push(new Unit('player', UNIT_TYPES.CLERIC, 1, 3, 'Elowen'));
    state.units.push(new Unit('player', UNIT_TYPES.SCOUT,  3, 5, 'Finn'));
    state.units.push(new Unit('enemy', UNIT_TYPES.BRUTE, 8, 4, 'Ashen Brute'));
    state.units.push(new Unit('enemy', UNIT_TYPES.ASHEN_ARCHER, 10, 5, 'Ashen Archer'));
    state.units.push(new Unit('enemy', UNIT_TYPES.SHAMAN, 11, 2, 'Cursed Shaman'));
    state.units.push(new Unit('enemy', UNIT_TYPES.WARLORD, 12, 1, 'Warlord Malphas'));
}

function setupUI() {
    document.getElementById('btn-wait').onclick = () => { if(state.selected && !state.selected.acted) actionWait(); };
    document.getElementById('btn-end').onclick = () => { if(state.phase === 'player') endPlayerPhase(); };
    document.getElementById('btn-restart').onclick = () => location.reload();
    addLog('Battle begins at the Iron Ford!');
}

function addLog(text, color = '#eee') {
    const log = document.getElementById('combat-log');
    const div = document.createElement('div');
    div.style.color = color;
    div.innerText = text;
    log.insertBefore(div, log.firstChild);
    if (log.childNodes.length > 8) log.removeChild(log.lastChild);
}

// --- RENDERING ---
function gameLoop() {
    state.frame++;
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

function update() {
    state.particles.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.life -= 0.02;
    });
    state.particles = state.particles.filter(p => p.life > 0);
    state.damageNumbers.forEach(n => { n.y -= 0.5; n.life -= 0.02; });
    state.damageNumbers = state.damageNumbers.filter(n => n.life > 0);
    if (state.cameraShake > 0) state.cameraShake -= 0.1;
    
    state.units.forEach(u => {
        u.animX += (u.x - u.animX) * 0.2;
        u.animY += (u.y - u.animY) * 0.2;
    });
}

function draw() {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    ctx.save();
    if (state.cameraShake > 0) ctx.translate((Math.random()-0.5)*state.cameraShake*10, (Math.random()-0.5)*state.cameraShake*10);

    // Board Frame
    ctx.fillStyle = '#211';
    ctx.fillRect(OFFSET_X - 20, OFFSET_Y - 20, GRID_W * TILE_SIZE + 40, GRID_H * TILE_SIZE + 40);
    ctx.strokeStyle = PALETTE.GOLD;
    ctx.lineWidth = 4;
    ctx.strokeRect(OFFSET_X - 10, OFFSET_Y - 10, GRID_W * TILE_SIZE + 20, GRID_H * TILE_SIZE + 20);

    // Grid
    for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
            drawTile(ctx, x, y);
        }
    }

    // Danger Zone
    if (state.showDanger) {
        ctx.fillStyle = 'rgba(255, 0, 0, 0.15)';
        const danger = getTotalEnemyThreat();
        danger.forEach(pos => {
            ctx.fillRect(OFFSET_X + pos.x * TILE_SIZE, OFFSET_Y + pos.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        });
    }

    // Highlights
    if (state.selected && !state.animating) {
        ctx.globalAlpha = 0.4;
        state.validMoves.forEach(m => {
            ctx.fillStyle = PALETTE.TEAM_P;
            ctx.fillRect(OFFSET_X + m.x * TILE_SIZE, OFFSET_Y + m.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
            ctx.strokeStyle = PALETTE.TEAM_P; ctx.lineWidth = 2; ctx.globalAlpha = 1;
            ctx.strokeRect(OFFSET_X + m.x * TILE_SIZE + 2, OFFSET_Y + m.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.globalAlpha = 0.4;
        });
        state.validAttacks.forEach(a => {
            ctx.fillStyle = PALETTE.TEAM_E;
            ctx.fillRect(OFFSET_X + a.x * TILE_SIZE, OFFSET_Y + a.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
            ctx.strokeStyle = PALETTE.TEAM_E; ctx.lineWidth = 2; ctx.globalAlpha = 1;
            ctx.strokeRect(OFFSET_X + a.x * TILE_SIZE + 2, OFFSET_Y + a.y * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.globalAlpha = 0.4;
        });
        ctx.globalAlpha = 1;
        
        // Path Arrow
        if (state.hovered.x !== -1) {
            const move = state.validMoves.find(m => m.x === state.hovered.x && m.y === state.hovered.y);
            if (move) drawPath(ctx, state.selected, move);
        }
    }

    // Units
    const sortedUnits = [...state.units].sort((a,b) => a.y - b.y);
    sortedUnits.forEach(u => drawUnit(ctx, u));

    // Cursor
    if (state.hovered.x !== -1) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        const s = TILE_SIZE;
        const x = OFFSET_X + state.hovered.x * s;
        const y = OFFSET_Y + state.hovered.y * s;
        const t = (state.frame % 30) / 30;
        ctx.strokeRect(x - 2 - t*2, y - 2 - t*2, s + 4 + t*4, s + 4 + t*4);
    }

    // FX
    state.particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.life;
        ctx.fillRect(p.x, p.y, 4, 4);
    });
    state.damageNumbers.forEach(n => {
        ctx.fillStyle = n.color;
        ctx.globalAlpha = n.life;
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(n.text, n.x, n.y);
    });
    ctx.globalAlpha = 1;

    // Post-Process
    const dusk = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    dusk.addColorStop(0, 'rgba(50, 20, 100, 0.15)');
    dusk.addColorStop(0.5, 'rgba(255, 100, 0, 0.05)');
    dusk.addColorStop(1, 'rgba(20, 10, 0, 0.2)');
    ctx.fillStyle = dusk;
    ctx.fillRect(0,0,WIDTH,HEIGHT);
    
    const vig = ctx.createRadialGradient(WIDTH/2, HEIGHT/2, WIDTH/4, WIDTH/2, HEIGHT/2, WIDTH/1.2);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, PALETTE.VIGNETTE);
    ctx.fillStyle = vig;
    ctx.fillRect(0,0,WIDTH,HEIGHT);

    ctx.restore();
    updateUI();
}

function drawTile(ctx, x, y) {
    const t = state.grid[y][x];
    const tx = OFFSET_X + x * TILE_SIZE;
    const ty = OFFSET_Y + y * TILE_SIZE;
    const s = TILE_SIZE;
    const tseed = getTileSeed(x, y);
    const r = mulberry32(tseed);

    ctx.fillStyle = t.color;
    ctx.fillRect(tx, ty, s, s);
    
    // Subgrid / Bevel
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx, ty, s, s);

    if (t === TERRAIN.PLAINS) {
        for (let i = 0; i < 6; i++) {
            ctx.fillStyle = r() > 0.5 ? PALETTE.GRASS_DARK : '#5b2';
            ctx.fillRect(tx + r()*s, ty + r()*s, 2, 4);
        }
        if (r() > 0.9) {
            ctx.fillStyle = '#fff'; ctx.fillRect(tx+r()*s, ty+r()*s, 3, 3);
        }
    } else if (t === TERRAIN.FOREST) {
        for (let i = 0; i < 3; i++) {
            const px = tx + 15 + r() * 30;
            const py = ty + 15 + r() * 30;
            ctx.fillStyle = 'rgba(0,0,0,0.3)';
            ctx.beginPath(); ctx.ellipse(px+5, py+15, 10, 5, 0, 0, Math.PI*2); ctx.fill();
            ctx.fillStyle = PALETTE.WOOD_DARK;
            ctx.fillRect(px - 3, py, 6, 15);
            ctx.fillStyle = PALETTE.FOREST_LEAF;
            ctx.beginPath(); ctx.moveTo(px, py - 20); ctx.lineTo(px - 15, py); ctx.lineTo(px + 15, py); ctx.fill();
            ctx.beginPath(); ctx.moveTo(px, py - 30); ctx.lineTo(px - 12, py - 10); ctx.lineTo(px + 12, py - 10); ctx.fill();
        }
    } else if (t === TERRAIN.HILL) {
        ctx.fillStyle = PALETTE.HILL_DARK;
        ctx.beginPath(); ctx.moveTo(tx+10, ty+s-10); ctx.quadraticCurveTo(tx+s/2, ty+10, tx+s-10, ty+s-10); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath(); ctx.moveTo(tx+20, ty+s-15); ctx.quadraticCurveTo(tx+s/2, ty+25, tx+s-20, ty+s-15); ctx.stroke();
    } else if (t === TERRAIN.RIVER) {
        const flow = (state.frame * 0.5) % s;
        ctx.fillStyle = PALETTE.WATER_FOAM;
        for (let i = 0; i < 3; i++) {
            ctx.globalAlpha = 0.3;
            ctx.fillRect(tx + r()*s, ty + (r()*s + flow)%s, 10, 2);
            ctx.globalAlpha = 1;
        }
    } else if (t === TERRAIN.ROAD) {
        ctx.fillStyle = PALETTE.ROAD_DARK;
        ctx.fillRect(tx+5, ty, s-10, s);
        for(let i=0; i<4; i++) {
            ctx.fillStyle = 'rgba(0,0,0,0.1)';
            ctx.fillRect(tx+10+r()*40, ty+r()*s, 4, 4);
        }
    } else if (t === TERRAIN.BRIDGE) {
        ctx.fillStyle = PALETTE.WOOD; ctx.fillRect(tx, ty, s, s);
        ctx.fillStyle = PALETTE.WOOD_DARK; ctx.fillRect(tx, ty, s, 4); ctx.fillRect(tx, ty+s-4, s, 4);
        for(let i=1; i<4; i++) ctx.fillRect(tx+i*s/4, ty, 2, s);
    } else if (t === TERRAIN.FORT) {
        ctx.fillStyle = PALETTE.STONE; ctx.fillRect(tx+5, ty+5, s-10, s-10);
        ctx.fillStyle = PALETTE.STONE_LIGHT;
        for(let i=0; i<3; i++) ctx.fillRect(tx+8+i*15, ty+2, 8, 8);
        ctx.fillStyle = PALETTE.WOOD_DARK; ctx.fillRect(tx+25, ty+35, 14, 20);
        ctx.fillStyle = PALETTE.TEAM_E; ctx.fillRect(tx+10, ty+15, 15, 10);
    } else if (t === TERRAIN.VILLAGE) {
        ctx.fillStyle = '#864'; ctx.fillRect(tx+15, ty+30, 34, 25);
        ctx.fillStyle = '#a42'; ctx.beginPath(); ctx.moveTo(tx+10, ty+30); ctx.lineTo(tx+32, ty+10); ctx.lineTo(tx+54, ty+30); ctx.fill();
        ctx.fillStyle = '#ffb'; ctx.fillRect(tx+20, ty+40, 6, 6);
    }
}

function drawUnit(ctx, u) {
    const tx = OFFSET_X + u.animX * TILE_SIZE + TILE_SIZE / 2;
    const ty = OFFSET_Y + u.animY * TILE_SIZE + TILE_SIZE / 2;
    const s = TILE_SIZE;
    
    ctx.save();
    ctx.translate(tx, ty);
    if (u.side === 'enemy') ctx.scale(-1, 1);
    if (u.acted) ctx.filter = 'grayscale(0.8) brightness(0.6)';
    
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 20, 20, 8, 0, 0, Math.PI*2); ctx.fill();
    
    // Team Ring
    ctx.strokeStyle = u.side === 'player' ? PALETTE.TEAM_P : PALETTE.TEAM_E;
    ctx.lineWidth = 3;
    if (state.selected === u) {
        ctx.beginPath(); ctx.arc(0, 20, 25 + Math.sin(state.frame*0.1)*3, 0, Math.PI*2); ctx.stroke();
    }

    // Body (Cloak)
    ctx.fillStyle = u.side === 'player' ? PALETTE.TEAM_P : PALETTE.TEAM_E;
    ctx.beginPath(); ctx.moveTo(-15, 20); ctx.lineTo(0, -15); ctx.lineTo(15, 20); ctx.fill();
    
    // Head
    ctx.fillStyle = '#e8c'; // Skin
    ctx.beginPath(); ctx.arc(0, -18, 8, 0, Math.PI*2); ctx.fill();

    // Class Gear
    ctx.fillStyle = '#eee';
    if (u.type.class === 'Knight') {
        ctx.fillStyle = PALETTE.STONE_LIGHT; ctx.fillRect(-12, -28, 6, 12); // Helm
        ctx.fillStyle = '#f22'; ctx.fillRect(-10, -32, 8, 4); // Plume
        ctx.fillStyle = PALETTE.STONE_LIGHT; ctx.fillRect(10, -5, 10, 15); // Shield
    } else if (u.type.class === 'Archer') {
        ctx.strokeStyle = PALETTE.WOOD; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(15, 0, 15, -1, 1); ctx.stroke();
        ctx.fillStyle = u.side === 'player' ? PALETTE.GRASS_DARK : '#522';
        ctx.beginPath(); ctx.arc(0, -18, 10, 0, Math.PI*2); ctx.fill(); // Hood
    } else if (u.type.class === 'Mage') {
        ctx.fillStyle = '#428'; ctx.beginPath(); ctx.moveTo(-12, -22); ctx.lineTo(0, -45); ctx.lineTo(12, -22); ctx.fill();
        ctx.strokeStyle = PALETTE.WOOD; ctx.beginPath(); ctx.moveTo(12, 20); ctx.lineTo(15, -20); ctx.stroke();
        ctx.fillStyle = '#4af'; ctx.beginPath(); ctx.arc(15, -20, 5, 0, Math.PI*2); ctx.fill();
    } else if (u.type.class === 'Warlord') {
        ctx.scale(1.25, 1.25);
        ctx.fillStyle = PALETTE.GOLD; ctx.fillRect(-8, -32, 16, 6); // Crown
        ctx.fillStyle = '#222'; ctx.fillRect(-12, -5, 4, 30); // Greatsword
        ctx.strokeStyle = PALETTE.GOLD; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI*2); ctx.stroke();
    }

    ctx.restore();

    // HUD above unit
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.strokeText(u.name, tx, ty + 45); ctx.fillText(u.name, tx, ty + 45);

    // HP Bar
    const bw = 40, bh = 6;
    ctx.fillStyle = '#222'; ctx.fillRect(tx - bw/2, ty + 28, bw, bh);
    ctx.fillStyle = u.side === 'player' ? '#4f4' : '#f44';
    ctx.fillRect(tx - bw/2, ty + 28, bw * (u.hp / u.maxHp), bh);
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(tx - bw/2, ty + 28, bw, bh);
    
    if (u.acted) {
        ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif';
        ctx.fillText('ZZ', tx + 20, ty - 20);
    }
}

function drawPath(ctx, unit, target) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(OFFSET_X + unit.x * TILE_SIZE + 32, OFFSET_Y + unit.y * TILE_SIZE + 32);
    ctx.lineTo(OFFSET_X + target.x * TILE_SIZE + 32, OFFSET_Y + target.y * TILE_SIZE + 32);
    ctx.stroke(); ctx.setLineDash([]);
}

function updateUI() {
    // Turn Order
    const turnOrder = document.getElementById('turn-order');
    turnOrder.innerHTML = '';
    const sorted = [...state.units].sort((a,b) => (a.side === state.phase ? 0 : 1));
    sorted.forEach(u => {
        const div = document.createElement('div');
        div.className = `turn-icon ${u.side} ${state.selected === u ? 'active' : ''}`;
        div.innerHTML = `<div style="font-size:10px; font-weight:bold;">${u.type.class[0]}</div>
                         <div style="position:absolute; bottom:0; left:0; height:4px; background:${u.side==='player'?'#4f4':'#f44'}; width:${(u.hp/u.maxHp)*100}%"></div>`;
        turnOrder.appendChild(div);
    });

    const phaseBanner = document.getElementById('phase-banner');
    phaseBanner.innerText = `${state.turn} - ${state.phase.toUpperCase()} PHASE`;
    phaseBanner.style.display = 'block';

    const objText = document.getElementById('obj-text');
    const enemies = state.units.filter(u => u.side === 'enemy').length;
    objText.innerText = `Rout enemies: ${enemies} remaining`;

    if (state.selected) {
        document.getElementById('ui-name').innerText = state.selected.name;
        document.getElementById('ui-class').innerText = state.selected.type.class;
        document.getElementById('ui-hp-bar').style.width = (state.selected.hp / state.selected.maxHp * 100) + '%';
        document.getElementById('ui-hp-text').innerText = `${state.selected.hp} / ${state.selected.maxHp}`;
        document.getElementById('ui-atk').innerText = state.selected.atk;
        document.getElementById('ui-def').innerText = state.selected.def;
        document.getElementById('ui-mov').innerText = state.selected.mov;
        document.getElementById('ui-rng').innerText = state.selected.rng.join('-');
    }

    // Forecast
    const fc = document.getElementById('forecast');
    if (state.selected && state.hovered.x !== -1) {
        const target = state.units.find(u => u.x === state.hovered.x && u.y === state.hovered.y && u.side !== state.selected.side);
        if (target && state.validAttacks.some(a => a.x === target.x && a.y === target.y)) {
            fc.style.display = 'block';
            const dmg = Math.max(1, state.selected.atk - target.def);
            const edmg = Math.max(1, target.atk - state.selected.def);
            document.getElementById('fc-p-name').innerText = state.selected.type.class;
            document.getElementById('fc-p-dmg').innerText = dmg;
            document.getElementById('fc-p-hit').innerText = '95% Hit';
            document.getElementById('fc-e-name').innerText = target.type.class;
            document.getElementById('fc-e-dmg').innerText = edmg;
            document.getElementById('fc-e-hit').innerText = '80% Hit';
        } else { fc.style.display = 'none'; }
    } else { fc.style.display = 'none'; }
}

// --- LOGIC ---
function dist(x1, y1, x2, y2) { return Math.abs(x1 - x2) + Math.abs(y1 - y2); }
function getUnitAt(x, y) { return state.units.find(u => u.x === x && u.y === y); }

function getValidMoves(u) {
    let moves = [{x: u.x, y: u.y, d: 0}];
    let visited = new Set();
    let result = [];
    while (moves.length > 0) {
        let curr = moves.shift();
        let key = `${curr.x},${curr.y}`;
        if (visited.has(key) || curr.d > u.mov) continue;
        visited.add(key);
        result.push(curr);
        [[0,1],[0,-1],[1,0],[-1,0]].forEach(([dx, dy]) => {
            let nx = curr.x + dx, ny = curr.y + dy;
            if (nx>=0 && nx<GRID_W && ny>=0 && ny<GRID_H) {
                let t = state.grid[ny][nx];
                let cost = t.mov;
                let unit = getUnitAt(nx, ny);
                if (unit && unit.side !== u.side) cost = 99;
                moves.push({x: nx, y: ny, d: curr.d + cost});
            }
        });
    }
    return result;
}

function getValidAttacks(u, x, y) {
    let result = [];
    for (let ny = 0; ny < GRID_H; ny++) {
        for (let nx = 0; nx < GRID_W; nx++) {
            let d = dist(x, y, nx, ny);
            if (d >= u.rng[0] && d <= u.rng[1]) result.push({x: nx, y: ny});
        }
    }
    return result;
}

function getTotalEnemyThreat() {
    let threat = [];
    state.units.filter(u => u.side === 'enemy').forEach(u => {
        getValidMoves(u).forEach(m => {
            getValidAttacks(u, m.x, m.y).forEach(a => threat.push(a));
        });
    });
    return threat;
}

// --- INPUT ---
function setupInput() {
    const canvas = document.getElementById('game-canvas');
    canvas.onmousemove = (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.left - OFFSET_X) / TILE_SIZE);
        const y = Math.floor((e.clientY - rect.top - OFFSET_Y) / TILE_SIZE);
        if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) {
            state.hovered = {x, y};
        } else {
            state.hovered = {x: -1, y: -1};
        }
    };
    canvas.onclick = () => {
        if (state.animating || state.gameOver) return;
        const {x, y} = state.hovered;
        if (x === -1) return;
        
        const unit = getUnitAt(x, y);
        if (unit && unit.side === 'player' && !unit.acted) {
            state.selected = unit;
            state.validMoves = getValidMoves(unit);
            state.validAttacks = getValidAttacks(unit, unit.x, unit.y);
        } else if (state.selected) {
            const move = state.validMoves.find(m => m.x === x && m.y === y);
            if (move && (!unit || unit === state.selected)) {
                state.selected.x = x; state.selected.y = y;
                state.validAttacks = getValidAttacks(state.selected, x, y);
                if (!state.validAttacks.some(a => { let u = getUnitAt(a.x, a.y); return u && u.side === 'enemy'; })) {
                   actionWait();
                }
            } else if (unit && unit.side === 'enemy') {
                const atk = state.validAttacks.find(a => a.x === x && a.y === y);
                if (atk) performAttack(state.selected, unit);
            } else {
                state.selected = null;
            }
        }
    };
    window.onkeydown = (e) => {
        if (e.key === 'e' || e.key === 'E') endPlayerPhase();
        if (e.key === 'Enter') actionWait();
        if (e.key === 'd' || e.key === 'D') state.showDanger = !state.showDanger;
    };
}

async function performAttack(a, d) {
    state.animating = true;
    state.selected = null;
    const dmg = Math.max(1, a.atk - d.def);
    d.hp -= dmg;
    spawnDamageNumber(d.x, d.y, `-${dmg}`, PALETTE.TEAM_E);
    spawnParticles(d.x, d.y, PALETTE.TEAM_E);
    state.cameraShake = 0.5;
    addLog(`${a.name} attacks ${d.name} for ${dmg} damage!`);
    
    await sleep(500);
    if (d.hp <= 0) {
        addLog(`${d.name} has fallen!`, PALETTE.GOLD);
        state.units = state.units.filter(u => u !== d);
    } else {
        // Counter
        if (dist(a.x, a.y, d.x, d.y) <= d.rng[1]) {
            const cdmg = Math.max(1, d.atk - a.def);
            a.hp -= cdmg;
            spawnDamageNumber(a.x, a.y, `-${cdmg}`, PALETTE.TEAM_P);
            addLog(`${d.name} counters for ${cdmg} damage!`);
            if (a.hp <= 0) {
                addLog(`${a.name} has fallen!`, PALETTE.GOLD);
                state.units = state.units.filter(u => u !== a);
            }
        }
    }
    a.acted = true;
    state.animating = false;
    checkWinCondition();
}

function actionWait() {
    if (state.selected) {
        state.selected.acted = true;
        state.selected = null;
        checkWinCondition();
    }
}

function checkWinCondition() {
    if (state.units.filter(u => u.side === 'enemy').length === 0) {
        state.gameOver = true; state.victory = true; showEndScreen('VICTORY');
    }
}

function endPlayerPhase() {
    state.phase = 'enemy';
    state.selected = null;
    state.units.filter(u => u.side === 'enemy').forEach(u => u.acted = false);
    enemyTurn();
}

async function enemyTurn() {
    for (let u of state.units.filter(u => u.side === 'enemy')) {
        state.selected = u;
        await sleep(400);
        const players = state.units.filter(p => p.side === 'player');
        if (players.length === 0) break;
        let target = players[0];
        players.forEach(p => { if (dist(u.x, u.y, p.x, p.y) < dist(u.x, u.y, target.x, target.y)) target = p; });
        
        // Simple AI: move towards target
        const moves = getValidMoves(u);
        let bestMove = moves[0];
        moves.forEach(m => { if(dist(m.x, m.y, target.x, target.y) < dist(bestMove.x, bestMove.y, target.x, target.y)) bestMove = m; });
        u.x = bestMove.x; u.y = bestMove.y;
        
        const atks = getValidAttacks(u, u.x, u.y);
        const canAtk = atks.find(a => a.x === target.x && a.y === target.y);
        if (canAtk) await performAttack(u, target);
        u.acted = true;
    }
    state.phase = 'player';
    state.turn++;
    state.units.forEach(u => u.acted = false);
    addLog(`Turn ${state.turn}: Player Phase`, PALETTE.TEAM_P);
}

function showEndScreen(title) {
    const overlay = document.getElementById('screen-overlay');
    overlay.style.display = 'flex';
    document.getElementById('overlay-title').innerText = title;
}

function spawnParticles(tx, ty, color) {
    for (let i = 0; i < 15; i++) {
        state.particles.push({
            x: OFFSET_X + tx * TILE_SIZE + 32, y: OFFSET_Y + ty * TILE_SIZE + 32,
            vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10,
            life: 1.0, color
        });
    }
}

function spawnDamageNumber(tx, ty, text, color) {
    state.damageNumbers.push({ x: OFFSET_X + tx * TILE_SIZE + 32, y: OFFSET_Y + ty * TILE_SIZE + 10, text, color, life: 1.0 });
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

// --- SHOTS ---
function setupShot(mode) {
    if (mode === 'cover') {
        state.selected = null;
        const overlay = document.getElementById('screen-overlay');
        overlay.style.display = 'flex';
        overlay.style.background = 'rgba(0,0,0,0.3)';
        document.getElementById('overlay-title').innerText = 'EMBERFALL BANNER';
        document.getElementById('overlay-stats').innerText = 'A Tactical Saga of Ash and Steel';
        document.getElementById('btn-restart').innerText = 'PRESS ANY KEY TO START';
    } else if (mode === 'play') {
        state.turn = 3;
        const knight = state.units.find(u => u.type === UNIT_TYPES.KNIGHT);
        state.selected = knight;
        state.validMoves = getValidMoves(knight);
        state.validAttacks = getValidAttacks(knight, knight.x, knight.y);
        state.hovered = { x: 8, y: 4 }; // Hovering enemy
        addLog('Sir Alaric orders the advance!');
        addLog('Knight deals 12 damage to Brute.');
        state.units.find(u => u.side === 'enemy').hp -= 15;
    } else if (mode === 'deep') {
        state.turn = 6; state.phase = 'enemy';
        state.units.forEach(u => { if (rand() > 0.5) u.hp -= 10; });
        state.units.find(u => u.type === UNIT_TYPES.WARLORD).hp = 45;
        addLog('The Warlord Malphas stands firm!');
        addLog('Enemy phase intensifies...', PALETTE.TEAM_E);
        spawnParticles(12, 1, PALETTE.GOLD);
        spawnDamageNumber(12, 1, 'CRIT!', PALETTE.GOLD);
    } else if (mode === 'win') {
        state.turn = 9; state.gameOver = true; state.victory = true;
        showEndScreen('VICTORY - RANK S');
    }
}

init();
