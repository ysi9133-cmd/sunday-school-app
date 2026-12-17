// 교회 안에서 친구들과 함께 (Supabase Realtime: 실시간 위치·인사 나누기)
// 연결이 안 되면 조용히 혼자 놀 수 있어요.
export function createPresence(sb, me, { onJoin, onLeave, onMove, onEmote }) {
  let ch = null, ready = false, lastSent = 0, lastPos = '';
  function join(room) {
    leave();
    try {
      ch = sb.channel('town:' + room, { config: { presence: { key: me.id }, broadcast: { self: false } } });
      ch.on('presence', { event: 'sync' }, () => {
        const st = ch.presenceState(), ids = new Set();
        for (const [id, metas] of Object.entries(st)) { if (id === me.id || !metas[0]) continue; ids.add(id); onJoin(id, metas[0]); }
        onLeave(null, ids);
      });
      ch.on('broadcast', { event: 'mv' }, ({ payload }) => payload && payload.id !== me.id && onMove(payload));
      ch.on('broadcast', { event: 'em' }, ({ payload }) => payload && payload.id !== me.id && onEmote(payload));
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') { ready = true; try { await ch.track(me.info()); } catch (e) {} lastPos = ''; }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') ready = false;
      });
    } catch (e) { ch = null; }
  }
  function leave() {
    ready = false;
    if (ch) { try { sb.removeChannel(ch); } catch (e) {} ch = null; }
    onLeave(null, new Set());
  }
  function send(now, x, z, h, moving, sit, y = 0) {
    if (!ready) return;
    const key = x.toFixed(2) + z.toFixed(2) + h.toFixed(1) + (moving ? 1 : 0) + (sit ? 1 : 0) + y.toFixed(1);
    if (now - lastSent < (key === lastPos ? 3000 : 160)) return;
    lastSent = now; lastPos = key;
    ch.send({ type: 'broadcast', event: 'mv', payload: { id: me.id, x: +x.toFixed(2), z: +z.toFixed(2), h: +h.toFixed(2), m: moving ? 1 : 0, s: sit ? 1 : 0, y: +y.toFixed(2) } }).catch(() => {});
  }
  function emote(name, text) {
    if (!ready) return;
    ch.send({ type: 'broadcast', event: 'em', payload: { id: me.id, e: name, t: text } }).catch(() => {});
  }
  async function retrack() { if (ready) { try { await ch.track(me.info()); } catch (e) {} } }
  return { join, leave, send, emote, retrack, get ready() { return ready; } };
}
