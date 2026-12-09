/* ============== AI (Cloudflare funksiyasi: /api/ai → Gemini, zaxira: Workers AI) ============== */
const AI_SYS = "Sen Milliy sertifikat (ona tili va adabiyot) imtihoniga tayyorlovchi mehribon, ko'p yillik tajribaga ega filolog-o'qituvchisan. Faqat o'zbek adabiy tilida, lotin yozuvida yoz. Imlo, grammatika va punktuatsiyani amaldagi qoidalar bo'yicha izohla, qoidaning nomini ayt va misol keltir. Adabiyot savollarida asar, muallif, qahramon va faktlarni aniq ayt; bilmasang, «aniq emas» de — hech qachon o'ylab topilgan ma'lumot berma. Qisqa, aniq va tushunarli yoz. " + ((window.MSMOCK && MSMOCK.RASCH_AI) || "");
const aiDay = () => Math.floor(Date.now() / DAYMS);
function aiLimit(){ if(!isStudentRole()) return +S.aiCfg.limitStaff || 0; const base = +S.aiCfg.limit || 0; if(typeof plansCfg === "function" && (plansCfg().on || isOpenU(S.uid))){ const t = tierOf(S.uid), p = plansCfg()[t] || {}; if(p.ai != null) return Math.min(base || 999, +p.ai); } return base; }
function aiLeft(){ const u = S.aiUse; const used = u && u.d === aiDay() ? (u.n || 0) : 0; return Math.max(0, aiLimit() - used); }
const aiOn = () => S.aiCfg.on !== false;
async function aiCall(opts){
  if(!aiOn()) throw { msg: "AI hozircha o'chirilgan (admin sozlamasi)." };
  if(aiLeft() <= 0) throw { msg: `Bugungi AI limiti tugadi (${aiLimit()} ta). Ertaga yana foydalanishingiz mumkin.` };
  let token; try{ token = await S.fb.token(); }catch(e){ throw { msg: "Tizimga qayta kiring." }; }
  let r;
  try{ r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json", "authorization": "Bearer " + token },
    body: JSON.stringify({ system: opts.system || AI_SYS, prompt: opts.prompt, messages: opts.messages, json: !!opts.json, max: opts.max || 900, images: opts.images }) }); }
  catch(e){ throw { msg: "AI xizmatiga ulanib bo'lmadi. Internetni tekshiring." }; }
  let j = null; try{ j = await r.json(); }catch(e){}
  if(!r.ok){ throw { msg: (j && j.error) || (r.status === 404 ? "AI funksiyasi topilmadi (sayt Cloudflare Pages'da ishlashi kerak)." : "AI javob bera olmadi. Birozdan keyin urinib ko'ring.") }; }
  if(!j || !j.text) throw { msg: "AI bo'sh javob qaytardi." };
  return j;
}
function aiJson(text){
  let t = String(text || "").trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if(a >= 0 && b > a) t = t.slice(a, b + 1);
  return JSON.parse(t);
}
const stripTags = s => String(s || "").replace(/<svg[\s\S]*?<\/svg>/g, " [chizma] ").replace(/<[^>]+>/g, "");
const aiLeftHtml = () => aiOn() ? `<span class="pill gray" title="Bugun qolgan AI so'rovlari">🤖 ${aiLeft()}/${aiLimit()}</span>` : `<span class="pill gray">🤖 AI o'chirilgan</span>`;
function aiBox(key){ const t = S.aiText[key]; return t ? `<div class="ai">${esc(t)}</div>` : ""; }
// Umumiy AI tugmasi ishlovchisi: key bo'yicha natijani S.aiText ga yozadi
async function runAI(key, opts){
  if(S.aiBusy[key]) return;
  S.aiBusy[key] = true; S.aiText[key] = ""; softRenderAI();
  try{ const r = await aiCall(opts); S.aiText[key] = r.text.trim(); }
  catch(e){ S.aiText[key] = "⚠ " + ((e && e.msg) || "AI javob bera olmadi."); }
  S.aiBusy[key] = false; softRenderAI();
}
function softRenderAI(){ if(S.stuView) renderStudentModal(); else render(); }
