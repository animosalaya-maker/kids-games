/* «حلويات بوبو» — the board rules, with no drawing (so the same code runs in the game, in the hint finder and in tests).
   An 8×8 board (some cells can be holes). Pieces:
     n  a sweet of one colour t (0..5)
     h  row blaster (made from 4 in a row, clears its row)      v  column blaster (4 in a column, clears its column)
     b  bomb (an L or T shape, clears 3×3)                        s  gold star (5 in a row, clears every sweet of one kind)
     i  acorn (an ingredient: it never breaks, bring it down to the bottom)
     c  cookie crate (a blocker: it does not fall; a match next to it or a blast on it cracks it, hp 1–2)
   Under a cell there can be ice (1–2 layers): it cracks when the sweet on top of it is cleared.
   Everything random comes from a seeded generator, so a level with the same seed always plays the same. */

export const NT = 6;
const SP = { h:1, v:1, b:1, s:1 };
const COLORED = { n:1, h:1, v:1, b:1 };

export function rng(seed){
  let a = seed >>> 0;
  return function(){ a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export class Board {
  /* lv: { rows:[8 strings of 8 chars], colors, moves, goals:[…], ing } ; chars: x hole, . cell, 1/2 ice, c/C crate (hp 1/2), a acorn */
  constructor(lv, seed, noFill){
    this.lv = lv; this.W = 8; this.H = 8; this.N = 64;
    this.seed = seed >>> 0; this.rand = rng(this.seed || 1);
    this.nid = 1; this.nc = Math.max(3, Math.min(NT, lv.colors || 5));
    this.valid = new Uint8Array(64); this.ice = new Uint8Array(64); this.cells = new Array(64).fill(null);
    this.moves = lv.moves | 0; this.score = 0; this.col = [0, 0, 0, 0, 0, 0];
    this.ingOut = 0; this.ingSpawned = 0; this.ingNeed = lv.ing | 0; this.iceTotal = 0; this.crateTotal = 0;
    this.cascade = 0; this.lastSwap = null; this.turns = 0;
    if(noFill) return;
    const rows = lv.rows || [];
    for(let r = 0; r < 8; r++) for(let c = 0; c < 8; c++){
      const ch = (rows[r] || '........')[c] || '.', i = r * 8 + c;
      if(ch === 'x') continue;
      this.valid[i] = 1;
      if(ch === '1' || ch === '2'){ this.ice[i] = +ch; this.iceTotal++; }
      else if(ch === 'c' || ch === 'C'){ this.cells[i] = this.mk('c', -1); this.cells[i].hp = ch === 'C' ? 2 : 1; this.crateTotal++; }
      else if(ch === 'a'){ this.cells[i] = this.mk('i', -1); this.ingSpawned++; }
    }
    /* the lowest cell of every column: an acorn that gets there leaves the board */
    this.exit = new Int16Array(8).fill(-1);
    for(let c = 0; c < 8; c++) for(let r = 7; r >= 0; r--) if(this.valid[r * 8 + c]){ this.exit[c] = r * 8 + c; break; }
    this.fill();
  }
  mk(k, t){ return { id:this.nid++, k, t }; }
  clone(seed){
    const b = new Board(this.lv, seed == null ? this.seed : seed, true);
    b.valid = this.valid; b.exit = this.exit; b.ice = this.ice.slice();
    b.cells = this.cells.map(p => p ? Object.assign({}, p) : null);
    b.nid = this.nid; b.moves = this.moves; b.score = this.score; b.col = this.col.slice();
    b.ingOut = this.ingOut; b.ingSpawned = this.ingSpawned; b.ingNeed = this.ingNeed; b.iceTotal = this.iceTotal; b.crateTotal = this.crateTotal; b.turns = this.turns;
    return b;
  }
  /* ---------- reading the board ---------- */
  colorAt(i){ const p = this.cells[i]; return p && COLORED[p.k] ? p.t : -1; }
  movable(i){ const p = this.cells[i]; return !!p && p.k !== 'c'; }
  isSpecial(p){ return !!p && SP[p.k] === 1; }
  count(k){ let n = 0; for(const p of this.cells) if(p && p.k === k) n++; return n; }
  iceLeft(){ let n = 0; for(let i = 0; i < 64; i++) if(this.ice[i]) n++; return n; }
  /* ---------- making the first board: no ready-made matches, at least one move ---------- */
  fill(){
    for(let tries = 0; tries < 60; tries++){
      for(let i = 0; i < 64; i++){
        if(!this.valid[i] || (this.cells[i] && (this.cells[i].k === 'c' || this.cells[i].k === 'i'))) continue;
        const r = i >> 3, c = i & 7; let t, guard = 0;
        do{
          t = Math.floor(this.rand() * this.nc); guard++;
        }while(guard < 30 && ((c >= 2 && this.colorAt(i - 1) === t && this.colorAt(i - 2) === t) || (r >= 2 && this.colorAt(i - 8) === t && this.colorAt(i - 16) === t)));
        this.cells[i] = this.mk('n', t);
      }
      if(!this.findGroups().length && this.findMoves(true).length) return;
      for(let i = 0; i < 64; i++) if(this.cells[i] && this.cells[i].k === 'n') this.cells[i] = null;
    }
  }
  /* ---------- matches ---------- */
  findGroups(){
    const runs = [];
    for(let r = 0; r < 8; r++){ let c = 0; while(c < 8){ const t = this.colorAt(r * 8 + c); if(t < 0){ c++; continue; } let e = c + 1; while(e < 8 && this.colorAt(r * 8 + e) === t) e++; if(e - c >= 3){ const cells = []; for(let k = c; k < e; k++) cells.push(r * 8 + k); runs.push({ d:'h', cells, t }); } c = e; } }
    for(let c = 0; c < 8; c++){ let r = 0; while(r < 8){ const t = this.colorAt(r * 8 + c); if(t < 0){ r++; continue; } let e = r + 1; while(e < 8 && this.colorAt(e * 8 + c) === t) e++; if(e - r >= 3){ const cells = []; for(let k = r; k < e; k++) cells.push(k * 8 + c); runs.push({ d:'v', cells, t }); } r = e; } }
    if(!runs.length) return [];
    /* runs that share a cell make one group (an L or a T) */
    const par = runs.map((_, i) => i), find = x => par[x] === x ? x : (par[x] = find(par[x]));
    const owner = new Map();
    runs.forEach((run, k) => run.cells.forEach(i => { if(owner.has(i)) par[find(k)] = find(owner.get(i)); else owner.set(i, k); }));
    const gm = new Map();
    runs.forEach((run, k) => { const g = find(k); if(!gm.has(g)) gm.set(g, []); gm.get(g).push(run); });
    const out = [];
    for(const rs of gm.values()){
      const set = new Set(); rs.forEach(r => r.cells.forEach(i => set.add(i)));
      const cells = [...set], t = rs[0].t;
      const hs = rs.filter(r => r.d === 'h'), vs = rs.filter(r => r.d === 'v');
      const longest = rs.reduce((a, b) => b.cells.length > a.cells.length ? b : a);
      let sp = null;
      if(longest.cells.length >= 5) sp = 's';
      else if(hs.length && vs.length) sp = 'b';
      else if(longest.cells.length === 4) sp = longest.d;
      let pos = -1;
      if(sp){
        if(this.lastSwap) for(const i of this.lastSwap) if(set.has(i)){ pos = i; break; }
        if(pos < 0 && sp === 'b'){ const hc = new Set(); hs.forEach(r => r.cells.forEach(i => hc.add(i))); for(const r of vs) for(const i of r.cells) if(hc.has(i)){ pos = i; break; } }
        if(pos < 0) pos = longest.cells[longest.cells.length >> 1];
      }
      out.push({ cells, t, sp, pos });
    }
    return out;
  }
  /* would cell i be part of a 3-line? */
  formsAt(i){
    const t = this.colorAt(i); if(t < 0) return 0;
    const r = i >> 3, c = i & 7; let h = 1, v = 1;
    for(let k = c - 1; k >= 0 && this.colorAt(r * 8 + k) === t; k--) h++;
    for(let k = c + 1; k < 8 && this.colorAt(r * 8 + k) === t; k++) h++;
    for(let k = r - 1; k >= 0 && this.colorAt(k * 8 + c) === t; k--) v++;
    for(let k = r + 1; k < 8 && this.colorAt(k * 8 + c) === t; k++) v++;
    return (h >= 3 ? h : 0) + (v >= 3 ? v : 0);
  }
  swapCells(a, b){ const p = this.cells[a]; this.cells[a] = this.cells[b]; this.cells[b] = p; }
  /* every swap that does something: [{ a, b, w }] (w = how good it looks) */
  findMoves(first){
    const out = [];
    for(let i = 0; i < 64; i++){
      if(!this.valid[i] || !this.movable(i)) continue;
      const r = i >> 3, c = i & 7;
      for(const j of [c < 7 ? i + 1 : -1, r < 7 ? i + 8 : -1]){
        if(j < 0 || !this.valid[j] || !this.movable(j)) continue;
        const pa = this.cells[i], pb = this.cells[j];
        if((pa.k === 's' && pb.k !== 'i') || (pb.k === 's' && pa.k !== 'i')){ out.push({ a:i, b:j, w:40 }); if(first) return out; continue; }
        if(this.isSpecial(pa) && this.isSpecial(pb)){ out.push({ a:i, b:j, w:30 }); if(first) return out; continue; }
        this.swapCells(i, j);
        const w = this.formsAt(i) + this.formsAt(j);
        this.swapCells(i, j);
        if(w){ out.push({ a:i, b:j, w }); if(first) return out; }
      }
    }
    return out;
  }
  hasMove(){ return this.findMoves(true).length > 0; }
  /* ---------- a turn ---------- */
  adj(a, b){ return a >= 0 && b >= 0 && a < 64 && b < 64 && ((Math.abs(a - b) === 1 && (a >> 3) === (b >> 3)) || Math.abs(a - b) === 8); }
  /* the kid swaps a with b. { ok:false } puts them back; { ok:true, ev } when two specials (or a star) go off together. */
  play(a, b){
    if(this.moves <= 0 || !this.adj(a, b) || !this.valid[a] || !this.valid[b] || !this.movable(a) || !this.movable(b)) return { ok:false };
    const pa = this.cells[a], pb = this.cells[b];
    this.cascade = 0;
    if((pa.k === 's' && pb.k !== 'i') || (pb.k === 's' && pa.k !== 'i') || (this.isSpecial(pa) && this.isSpecial(pb))){
      this.moves--; this.turns++;
      this.swapCells(a, b);
      return { ok:true, combo:true, ev:this.combo(b, a) };   /* pa now sits on b */
    }
    this.swapCells(a, b);
    if(!this.findGroups().length){ this.swapCells(a, b); return { ok:false }; }
    this.moves--; this.turns++; this.lastSwap = [b, a];
    return { ok:true };
  }
  newEv(){ return { cleared:[], created:[], fired:[], ice:[], crates:[], groups:[], converted:[], score:0, cascade:this.cascade }; }
  /* one round of matching: clears the matched sweets (and whatever their specials hit), makes new specials. null when nothing matches */
  step(){
    const groups = this.findGroups();
    if(!groups.length){ this.lastSwap = null; return null; }
    this.cascade++;
    const ev = this.newEv(), clear = new Set(), crateHit = new Set(), creates = [];
    const mult = 1 + (this.cascade - 1) * .5;
    for(const g of groups){
      g.cells.forEach(i => {
        clear.add(i);
        for(const j of this.nbrs(i)){ const p = this.cells[j]; if(p && p.k === 'c') crateHit.add(j); }
      });
      const pts = Math.round((g.cells.length * 20 + (g.sp === 's' ? 200 : g.sp === 'b' ? 120 : g.sp ? 60 : 0)) * mult);
      ev.score += pts; ev.groups.push({ cells:g.cells, t:g.t, sp:g.sp, pts });
      if(g.sp) creates.push({ i:g.pos, k:g.sp, t:g.sp === 's' ? -1 : g.t });
    }
    this.explode(clear, crateHit, ev, new Set(clear));
    for(const cr of creates){
      if(this.cells[cr.i]) continue;
      const p = this.mk(cr.k, cr.t); this.cells[cr.i] = p; ev.created.push({ i:cr.i, id:p.id, k:p.k, t:p.t });
    }
    this.lastSwap = null; this.score += ev.score;
    return ev;
  }
  nbrs(i){ const r = i >> 3, c = i & 7, o = []; if(c > 0) o.push(i - 1); if(c < 7) o.push(i + 1); if(r > 0) o.push(i - 8); if(r < 7) o.push(i + 8); return o; }
  /* the cells a special hits when it goes off */
  effect(i, p){
    const r = i >> 3, c = i & 7, o = [];
    if(p.k === 'h') for(let k = 0; k < 8; k++) o.push(r * 8 + k);
    else if(p.k === 'v') for(let k = 0; k < 8; k++) o.push(k * 8 + c);
    else if(p.k === 'b'){ for(let dr = -1; dr <= 1; dr++) for(let dc = -1; dc <= 1; dc++){ const rr = r + dr, cc = c + dc; if(rr >= 0 && rr < 8 && cc >= 0 && cc < 8) o.push(rr * 8 + cc); } }
    else if(p.k === 's'){ const t = this.commonColor(); for(let j = 0; j < 64; j++) if(this.colorAt(j) === t) o.push(j); p.t2 = t; }
    return o.filter(j => this.valid[j]);
  }
  commonColor(){ const n = [0, 0, 0, 0, 0, 0]; for(let j = 0; j < 64; j++){ const t = this.colorAt(j); if(t >= 0) n[t]++; } let b = 0; for(let t = 1; t < 6; t++) if(n[t] > n[b]) b = t; return b; }
  /* clear a set of cells; specials inside go off and add their own cells (a chain). matched: cells cleared by a match (not by a blast) */
  explode(clear, crateHit, ev, matched){
    const inSet = new Set(clear), queue = [...clear];
    const add = j => { if(!this.valid[j]) return; const p = this.cells[j]; if(p && p.k === 'c'){ crateHit.add(j); return; } if(!inSet.has(j)){ inSet.add(j); queue.push(j); } };
    while(queue.length){
      const i = queue.shift(), p = this.cells[i];
      if(!p || p.fired || !SP[p.k]) continue;
      p.fired = 1;
      const cells = this.effect(i, p);
      ev.fired.push({ i, id:p.id, k:p.k, t:p.k === 's' ? p.t2 : p.t, cells });
      cells.forEach(add);
    }
    for(const i of inSet){
      const p = this.cells[i];
      if(!p || p.k === 'c' || p.k === 'i') continue;
      ev.cleared.push({ i, id:p.id, k:p.k, t:p.t, blast:!(matched && matched.has(i)) });
      if(COLORED[p.k]) this.col[p.t]++;
      if(!(matched && matched.has(i))) ev.score += 30;
      this.cells[i] = null;
      if(this.ice[i]){ this.ice[i]--; ev.ice.push({ i, left:this.ice[i] }); ev.score += 50; }
    }
    for(const i of crateHit){
      const p = this.cells[i]; if(!p || p.k !== 'c') continue;
      p.hp--; ev.score += 40;
      if(p.hp <= 0){ this.cells[i] = null; ev.crates.push({ i, id:p.id, hp:0 }); }
      else ev.crates.push({ i, id:p.id, hp:p.hp });
    }
  }
  /* two specials swapped together (or a star with anything). center = where the moved piece landed */
  combo(center, other){
    this.cascade = 1;
    const ev = this.newEv(), pa = this.cells[center], pb = this.cells[other];
    const clear = new Set([center, other]), crateHit = new Set();
    const all = []; for(let j = 0; j < 64; j++) if(this.valid[j]) all.push(j);
    const r = center >> 3, c = center & 7;
    pa.fired = 1; pb.fired = 1;
    if(pa.k === 's' && pb.k === 's'){
      all.forEach(j => clear.add(j)); ev.fired.push({ i:center, id:pa.id, k:'ss', t:-1, cells:all }); ev.score += 1500;
    }else if(pa.k === 's' || pb.k === 's'){
      const star = pa.k === 's' ? pa : pb, o = star === pa ? pb : pa, si = star === pa ? center : other, oi = star === pa ? other : center;
      const t = o.t, targets = [];
      for(let j = 0; j < 64; j++) if(j !== oi && this.colorAt(j) === t) targets.push(j);
      if(o.k === 'n'){ targets.forEach(j => clear.add(j)); ev.score += 200; }
      else{
        /* every sweet of that kind turns into the same special and they all go off */
        targets.forEach(j => { const p = this.cells[j]; p.k = o.k === 'b' ? 'b' : (this.rand() < .5 ? 'h' : 'v'); p.fired = 0; ev.converted.push({ i:j, id:p.id, k:p.k, t:p.t }); clear.add(j); });
        o.fired = 0; ev.score += 600;
      }
      ev.fired.push({ i:si, id:star.id, k:'s', t, cells:targets.slice() });
    }else{
      const lines = (pa.k === 'h' || pa.k === 'v') + (pb.k === 'h' || pb.k === 'v');
      const cells = [];
      if(lines === 2){ for(let k = 0; k < 8; k++){ cells.push(r * 8 + k); cells.push(k * 8 + c); } ev.fired.push({ i:center, id:pa.id, k:'hv', t:pa.t, cells }); ev.score += 300; }
      else if(lines === 1){
        for(let d = -1; d <= 1; d++) for(let k = 0; k < 8; k++){ if(r + d >= 0 && r + d < 8) cells.push((r + d) * 8 + k); if(c + d >= 0 && c + d < 8) cells.push(k * 8 + c + d); }
        ev.fired.push({ i:center, id:pa.id, k:'big', t:pa.t, cells }); ev.score += 500;
      }else{
        for(let dr = -2; dr <= 2; dr++) for(let dc = -2; dc <= 2; dc++){ const rr = r + dr, cc = c + dc; if(rr >= 0 && rr < 8 && cc >= 0 && cc < 8) cells.push(rr * 8 + cc); }
        ev.fired.push({ i:center, id:pa.id, k:'bb', t:pa.t, cells }); ev.score += 400;
      }
      cells.forEach(j => { if(!this.valid[j]) return; const p = this.cells[j]; if(p && p.k === 'c') crateHit.add(j); else clear.add(j); });
    }
    this.explode(clear, crateHit, ev, null);
    this.score += ev.score;
    return ev;
  }
  /* boosters */
  hammer(i){
    if(!this.valid[i] || !this.cells[i] || this.cells[i].k === 'i') return null;
    this.cascade = 1; const ev = this.newEv(), crateHit = new Set();
    if(this.cells[i].k === 'c') crateHit.add(i);
    this.explode(crateHit.size ? new Set() : new Set([i]), crateHit, ev, null);
    this.score += ev.score; return ev;
  }
  clearRow(r){
    this.cascade = 1; const ev = this.newEv(), clear = new Set(), crateHit = new Set();
    for(let k = 0; k < 8; k++){ const j = r * 8 + k; if(!this.valid[j]) continue; const p = this.cells[j]; if(p && p.k === 'c') crateHit.add(j); else clear.add(j); }
    ev.fired.push({ i:r * 8, id:0, k:'row', t:-1, cells:[...clear] });
    this.explode(clear, crateHit, ev, null);
    this.score += ev.score; return ev;
  }
  /* end of a won level: the moves left turn into blasters */
  bonusConvert(n){
    const pool = []; for(let i = 0; i < 64; i++){ const p = this.cells[i]; if(p && p.k === 'n') pool.push(i); }
    const out = [];
    for(let k = 0; k < n && pool.length; k++){
      const j = pool.splice(Math.floor(this.rand() * pool.length), 1)[0], p = this.cells[j];
      p.k = this.rand() < .5 ? 'h' : 'v'; out.push({ i:j, id:p.id, k:p.k, t:p.t });
    }
    this.score += n * 60;
    return out;
  }
  fireAll(){
    const clear = new Set(); for(let i = 0; i < 64; i++) if(this.isSpecial(this.cells[i])) clear.add(i);
    if(!clear.size) return null;
    this.cascade = 1; const ev = this.newEv(); this.explode(clear, new Set(), ev, null); this.score += ev.score; return ev;
  }
  /* ---------- falling ---------- */
  ingOnBoard(){ return this.count('i'); }
  /* pieces fall down (through holes), new ones come from the top, cells under a crate fill from the side.
     returns { spawned:[{ id, i }], out:[{ id, i }] } — the game reads where every piece is now */
  gravity(){
    const res = { spawned:[], out:[] };
    for(let guard = 0; guard < 40; guard++){
      let changed = true, loops = 0;
      while(changed && loops++ < 80){
        changed = false;
        for(let c = 0; c < 8; c++){
          for(let r = 7; r >= 0; r--){
            const i = r * 8 + c; if(!this.valid[i] || this.cells[i]) continue;
            for(let rr = r - 1; rr >= 0; rr--){
              const j = rr * 8 + c; if(!this.valid[j]) continue;
              const p = this.cells[j]; if(!p) continue; if(p.k === 'c') break;
              this.cells[i] = p; this.cells[j] = null; changed = true; break;
            }
          }
          /* refill the top part of the column (down to the first crate) */
          for(let r = 0; r < 8; r++){
            const i = r * 8 + c; if(!this.valid[i]) continue;
            const p = this.cells[i]; if(p){ if(p.k === 'c') break; continue; }
            /* is there a crate above? then this cell is not in the top part */
            let blocked = false; for(let rr = r - 1; rr >= 0; rr--){ const q = this.cells[rr * 8 + c]; if(this.valid[rr * 8 + c] && q && q.k === 'c'){ blocked = true; break; } }
            if(blocked) break;
            this.cells[i] = this.spawnPiece(c); res.spawned.push({ id:this.cells[i].id, i }); changed = true;
          }
        }
        if(changed) continue;
        /* cells stuck under a crate take a piece from up-left or up-right */
        outer: for(let r = 7; r >= 1; r--) for(let c = 0; c < 8; c++){
          const i = r * 8 + c; if(!this.valid[i] || this.cells[i]) continue;
          for(const dc of [-1, 1]){
            const cc = c + dc; if(cc < 0 || cc > 7) continue;
            const j = (r - 1) * 8 + cc; if(!this.valid[j]) continue;
            const p = this.cells[j]; if(!p || p.k === 'c') continue;
            this.cells[i] = p; this.cells[j] = null; changed = true; break outer;
          }
        }
      }
      /* acorns that reached the bottom leave the board */
      let left = false;
      for(let c = 0; c < 8; c++){ const e = this.exit[c]; if(e < 0) continue; const p = this.cells[e]; if(p && p.k === 'i'){ res.out.push({ id:p.id, i:e }); this.cells[e] = null; this.ingOut++; this.score += 500; left = true; } }
      if(!left) break;
    }
    return res;
  }
  spawnPiece(c){
    if(this.ingNeed && this.ingSpawned < this.ingNeed && this.exit[c] >= 0){
      const on = this.ingOnBoard();
      if(on < (this.lv.ingMax || 2) && (on === 0 || this.rand() < .25)){ this.ingSpawned++; return this.mk('i', -1); }
    }
    return this.mk('n', Math.floor(this.rand() * this.nc));
  }
  /* no move left: mix the pieces (crates and acorns stay) until there is a move and no ready match */
  shuffle(){
    const idx = []; for(let i = 0; i < 64; i++){ const p = this.cells[i]; if(this.valid[i] && p && p.k !== 'c' && p.k !== 'i') idx.push(i); }
    const ps = idx.map(i => this.cells[i]);
    for(let tries = 0; tries < 200; tries++){
      for(let k = ps.length - 1; k > 0; k--){ const j = Math.floor(this.rand() * (k + 1)); [ps[k], ps[j]] = [ps[j], ps[k]]; }
      idx.forEach((i, k) => { this.cells[i] = ps[k]; });
      if(tries > 120) idx.forEach(i => { if(this.cells[i].k === 'n') this.cells[i].t = Math.floor(this.rand() * this.nc); });
      if(!this.findGroups().length && this.hasMove()) return true;
    }
    return this.hasMove();
  }
  /* ---------- goals ---------- */
  goals(){
    return (this.lv.goals || []).map(g => {
      let have = 0, need = g.n | 0;
      if(g.k === 'score') have = this.score;
      else if(g.k === 'col') have = this.col[g.t];
      else if(g.k === 'ice'){ need = this.iceTotal; have = this.iceTotal - this.iceLeft(); }
      else if(g.k === 'ing'){ need = this.ingNeed; have = this.ingOut; }
      else if(g.k === 'crate'){ need = this.crateTotal; have = this.crateTotal - this.count('c'); }
      return { k:g.k, t:g.t, have:Math.min(have, need), need, done:have >= need };
    });
  }
  won(){ return this.goals().every(g => g.done); }
  /* ---------- the helper used by hints, the shuffle check and the tests: play a move to the end without drawing ---------- */
  settle(){
    for(let k = 0; k < 60; k++){ const ev = this.step(); if(!ev) break; this.gravity(); }
    if(!this.hasMove()) this.shuffle();
  }
  simulate(a, b){
    const r = this.play(a, b); if(!r.ok) return false;
    if(r.ev) this.gravity();
    this.settle(); return true;
  }
  /* how close we are to winning (for the helper bot) */
  value(){
    let v = 0;
    for(const g of this.goals()){
      if(g.k === 'score') v += Math.min(1, g.have / Math.max(1, g.need)) * 600;
      else v += (g.need ? g.have / g.need : 1) * 1000 + (g.done ? 300 : 0);
      if(g.k === 'ing'){ for(let i = 0; i < 64; i++){ const p = this.cells[i]; if(p && p.k === 'i') v += (i >> 3) * 25; } }
      if(g.k === 'ice'){ let layers = 0; for(let i = 0; i < 64; i++) layers += this.ice[i]; v -= layers * 8; }
      if(g.k === 'crate'){ for(const p of this.cells) if(p && p.k === 'c') v -= p.hp * 10; }
    }
    for(const p of this.cells) if(p && SP[p.k]) v += p.k === 's' ? 60 : p.k === 'b' ? 40 : 30;
    return v + this.score * .02;
  }
  /* the best move by trying each one (refills are guessed with another seed, so the helper cannot peek) */
  bestMove(salt){
    const ms = this.findMoves(); if(!ms.length) return null;
    let best = null, bv = -1e9;
    for(const m of ms){
      const b = this.clone((this.seed ^ (this.turns * 7919 + (salt | 0) * 104729 + m.a * 131 + m.b)) >>> 0);
      if(!b.simulate(m.a, m.b)) continue;
      const v = b.value() + (b.won() ? 5000 : 0);
      if(v > bv){ bv = v; best = m; }
    }
    return best || ms[0];
  }
}
