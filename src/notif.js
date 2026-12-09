/* ============== BILDIRISHNOMALAR (🔔) ==============
   Shaxsiy: notif/{uid}/items/{id} — duel taklifi va h.k. (egasi o'qiydi/o'chiradi)
   Umumiy:  notifAll/{id} — {to:"all"|guruhId, kind, text, by, name, at} — xodim yozadi
   O'qilganlik: localStorage ms-notif-<uid> (oxirgi ochilgan vaqt) */
S.notifMine = []; S.notifAll = [];
const NF_ICO = { duel: "⚔️", tour: "🏁", task: "🎟", msg: "📣", plan: "⭐", live: "📺", pay: "💳" };
const nfId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nfSeenKey = () => "ms-notif-" + S.uid;
const nfSeen = () => { try{ return localStorage.getItem(nfSeenKey()) || ""; }catch(e){ return ""; } };
function nfVisibleAll(){
  const mine = new Set(myGroups().map(g => g.id)), tg = new Set(teacherGroups().map(g => g.id));
  return (S.notifAll || []).filter(n => n.to === "all" || (S.role === "student" ? mine.has(n.to) : (seesAll() || tg.has(n.to) || n.by === S.uid)));
}
function nfList(){
  const now = Date.now();
  return [...(S.notifMine || []).map(n => ({ ...n, own: true })), ...nfVisibleAll()]
    .filter(n => now - Date.parse(n.at || 0) < 30 * 864e5).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 60);
}
const nfUnread = () => { const s = nfSeen(); return nfList().filter(n => String(n.at) > s && n.by !== S.uid && n.from !== S.uid).length; };
// Shaxsiy bildirishnoma yuborish (masalan, duel taklifi)
async function nfSend(uid, type, text, extra){
  try{ await S.db.doc(`notif/${uid}/items/${nfId()}`).set({ from: S.uid, name: (S.profile && S.profile.name) || "", type, text: String(text).slice(0, 300), room: (extra && extra.room) || "", at: new Date().toISOString() }); return true; }catch(e){ return false; }
}
// Umumiy e'lon (xodim): hamma yoki bitta guruh uchun
async function nfBroadcast(to, kind, text){
  try{ await S.db.doc("notifAll/" + nfId()).set({ to, kind, text: String(text).slice(0, 500), by: S.uid, name: (S.profile && S.profile.name) || "", at: new Date().toISOString() }); return true; }catch(e){ return false; }
}
const nfTime = iso => { const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); return m < 1 ? "hozir" : m < 60 ? m + " daq oldin" : m < 1440 ? Math.round(m / 60) + " soat oldin" : fmtDate(iso); };
function openNotif(){
  const list = nfList(), seen = nfSeen(), dues = S.role === "student" && typeof dueTasks === "function" ? dueTasks() : [];
  const tgs = seesAll() ? S.groups : teacherGroups();
  const form = isStaffRole() ? `<details class="nfsend"><summary>📣 E'lon yuborish</summary><div class="grid" style="margin-top:8px">
      <select class="inp" id="nfTo">${isAdmin() ? `<option value="all">Hamma o'quvchilarga</option>` : ""}${tgs.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join("")}</select>
      <textarea class="inp" id="nfTx" rows="3" maxlength="500" placeholder="Xabar matni"></textarea><div class="row"><button class="btn sm" id="nfGo">Yuborish</button></div></div></details>` : "";
  openModal(`<div class="row" style="justify-content:space-between"><h2 style="margin:0">🔔 Bildirishnomalar</h2><button class="btn ghost sm" id="nfX">✕</button></div>${form}
    ${dues.length ? `<div class="nfi" data-nfgo="vazifa"><span class="nfic">⏰</span><div><b>${dues.length} ta vazifa muddati yaqin</b><div class="muted" style="font-size:.8rem">Vazifalar bo'limini oching</div></div></div>` : ""}
    <div class="nflist">${list.map(n => { const k = n.own ? n.type : n.kind, act = k === "duel" && n.room ? `data-nfroom="${esc(n.room)}"` : (k === "tour" || k === "task" || k === "live") && S.role === "student" ? `data-nfgo="arena"` : k === "pay" && isAdmin() ? `data-nfgo="a-pay"` : k === "plan" && S.role === "student" ? `data-nfgo="profil"` : "";
      return `<div class="nfi ${String(n.at) > seen && n.by !== S.uid && n.from !== S.uid ? "new" : ""}" ${act}><span class="nfic">${NF_ICO[k] || "🔔"}</span><div style="min-width:0;flex:1"><div style="overflow-wrap:anywhere">${esc(n.text || "")}</div>
        <div class="muted" style="font-size:.78rem">${esc(n.name || "")}${n.name ? " · " : ""}${nfTime(n.at)}${n.to && n.to !== "all" && S.role !== "student" ? " · " + esc((S.groups.find(g => g.id === n.to) || {}).name || "") : ""}</div></div>
        ${(n.own || (isStaffRole() && (isAdmin() || n.by === S.uid))) ? `<button class="btn ghost sm" data-nfdel="${esc(n.id)}" data-nfown="${n.own ? 1 : 0}" title="O'chirish">✕</button>` : ""}</div>`; }).join("") || (dues.length ? "" : `<p class="muted">Hozircha bildirishnoma yo'q.</p>`)}</div>`, null, "nfmodal");
  try{ localStorage.setItem(nfSeenKey(), new Date().toISOString()); }catch(e){}
  updateWho();
  $("#nfX").onclick = closeModal;
  const go2 = $("#nfGo"); if(go2) go2.onclick = async () => { const t = $("#nfTx").value.trim(); if(!t) return toast("Matn yozing");
    go2.disabled = true; if(await nfBroadcast($("#nfTo").value, "msg", t)){ toast("Yuborildi ✓"); closeModal(); } else { toast("Yuborilmadi"); go2.disabled = false; } };
  document.querySelectorAll("[data-nfroom]").forEach(b => b.onclick = e => { if(e.target.closest("[data-nfdel]")) return; closeModal(); S.tab = "arena"; arJoinRoom(b.dataset.nfroom); });
  document.querySelectorAll("[data-nfgo]").forEach(b => b.onclick = e => { if(e.target.closest("[data-nfdel]")) return; closeModal(); go(b.dataset.nfgo); });
  document.querySelectorAll("[data-nfdel]").forEach(b => b.onclick = async e => { e.stopPropagation(); const id = b.dataset.nfdel;
    try{ await S.db.doc(b.dataset.nfown === "1" ? `notif/${S.uid}/items/${id}` : "notifAll/" + id).delete(); b.closest(".nfi").remove(); }catch(x){ toast("O'chmadi"); } });
  // 30 kundan eski shaxsiy xabarlarni tozalash
  (S.notifMine || []).filter(n => Date.now() - Date.parse(n.at || 0) > 30 * 864e5).forEach(n => S.db.doc(`notif/${S.uid}/items/${n.id}`).delete().catch(() => {}));
}
const isStaffRole = () => S.role === "admin" || S.role === "subadmin" || S.role === "teacher";
