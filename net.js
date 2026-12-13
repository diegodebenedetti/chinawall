/* Transporte multijugador: presencia de la sala del artefacto (o BroadcastChannel para pruebas locales). */
'use strict';
const Net = {
  ok: false, kind: 'none', state: 'connecting', room: null, _mine: {}, _mock: null, _mp: new Map(), _id: null,
  async init() {
    for (let i = 0; i < 30 && !(window.claude && window.claude.use); i++) await new Promise(r => setTimeout(r, 100));
    if (window.claude && window.claude.use) {
      try {
        const r = await window.claude.use('room');
        if (r) {
          this.room = r; this.kind = 'room'; this.ok = true; this.state = 'ready';
          r.onPeers(() => {}, e => { this.ok = false; this.state = 'off'; });
          return;
        }
      } catch (e) {}
      this.state = 'off'; return;
    }
    const local = (location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) && !/peer/.test(location.search);
    if (local && window.BroadcastChannel) {
      this._id = Math.random().toString(36).slice(2, 10);
      const ch = this._mock = new BroadcastChannel('dw-mock');
      ch.onmessage = ev => { const m = ev.data; if (m.bye) this._mp.delete(m.id); else this._mp.set(m.id, { p: m.p, at: performance.now() }); };
      setInterval(() => ch.postMessage({ id: this._id, p: this._mine }), 400);
      addEventListener('pagehide', () => ch.postMessage({ id: this._id, bye: 1 }));
      this.kind = 'mock'; this.ok = true; this.state = 'ready'; return;
    }
    // Fuera de Claude: conexión directa entre los dos dispositivos (PeerJS / WebRTC).
    try {
      await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'peerjs.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
      if (!window.Peer) throw 0;
      this.kind = 'peer'; this.ok = true; this.state = 'ready';
      setInterval(() => this._flush(), 100);
    } catch (e) { this.state = 'off'; }
  },
  err: '', peer: null, conn: null, _rp: null, _rAt: 0, _dirty: false, _hb: 0, _role: null,
  _flush() {
    const c = this.conn; if (!c || !c.open) return;
    const now = performance.now(); if (!this._dirty && now - this._hb < 1000) return;
    this._dirty = false; this._hb = now; try { c.send(this._mine); } catch (e) {}
  },
  _wire(c) {
    c.on('data', d => { if (d && typeof d === 'object') { this._rp = d; this._rAt = performance.now(); } });
    c.on('open', () => { this._dirty = true; });
    c.on('close', () => { if (this.conn === c) { this.conn = null; this._rAt = 0; } });
    c.on('error', () => {});
  },
  _peerSync() {
    const m = this._mine, role = m.r === 'h' || m.r === 'g' ? m.r : null;
    if (!role || !m.g) { if (this.peer) { try { this.peer.destroy(); } catch (e) {} } this.peer = this.conn = this._rp = this._role = null; this._rAt = 0; return; }
    if (this.peer) return;
    this.err = ''; this._role = role;
    const id = 'murdragon-' + String(m.g).toLowerCase();
    const p = this.peer = role === 'h' ? new Peer(id) : new Peer();
    p.on('error', e => {
      if (this.peer !== p) return;
      if (e.type === 'peer-unavailable') this.err = 'No encontramos esa partida. Revisá el código.';
      else if (e.type === 'unavailable-id') this.err = 'Ese código ya está en uso. Creá la partida de nuevo.';
      else if (!this.conn) this.err = 'No se pudo conectar. Revisá la conexión e intentá de nuevo.';
    });
    p.on('disconnected', () => { if (this.peer === p && !p.destroyed) { try { p.reconnect(); } catch (e) {} } });
    if (role === 'h') p.on('connection', c => {
      if (this.conn && this.conn.open && performance.now() - this._rAt < 4000) { c.on('open', () => c.close()); return; }
      this.conn = c; this._wire(c);
    });
    else p.on('open', () => { if (this.peer !== p) return; const c = this.conn = p.connect(id, { serialization: 'json', reliable: false }); this._wire(c); });
  },
  set(patch) {
    if (!this.ok) return;
    if (this.room) { try { this.room.presence(patch).catch(() => {}); } catch (e) {} return; }
    for (const k in patch) { if (patch[k] === null) delete this._mine[k]; else this._mine[k] = patch[k]; }
    if (this.kind === 'peer') { this._dirty = true; this._peerSync(); return; }
    this._mock.postMessage({ id: this._id, p: JSON.parse(JSON.stringify(this._mine)) });
  },
  peers() {
    if (!this.ok) return [];
    if (this.kind === 'peer') {
      const out = [{ id: this._role || 'x', me: true, p: this._mine }];
      if (this._rp && performance.now() - this._rAt < 4000) out.push({ id: this._role === 'h' ? 'g' : 'h', me: false, p: this._rp });
      return out;
    }
    if (this.room) {
      let ps; try { ps = this.room.peers(); } catch (e) { return []; }
      return ps.filter(p => p.kind !== 'agent').map(p => ({ id: p.peer, me: p.isMe && p.sameTab, p: p.presence || {} }));
    }
    const now = performance.now(), out = [{ id: this._id, me: true, p: this._mine }];
    for (const [id, v] of this._mp) { if (now - v.at > 3000) this._mp.delete(id); else out.push({ id, me: false, p: v.p }); }
    return out;
  },
  myId() { const m = this.peers().find(p => p.me); return m ? m.id : null; },
};
