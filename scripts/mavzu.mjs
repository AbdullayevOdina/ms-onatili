// manba/*.txt → mavzular/<id>.json (yangi alifboda). Ishga tushirish: node scripts/mavzu.mjs
// Format (har qator bitta element; ajratgich " || "):
//   @id 01            — mavzu ID (sarlavha va blok scripts/sections.mjs dan olinadi)
//   @goal ...         — mavzu maqsadi
//   ## Sarlavha       — nazariya bo'limi; keyingi har qator — bitta xatboshi (**qalin** → <b>)
//   E: savol || yechim || javob                       — namuna
//   M: savol || TO'G'RI || xato1 || xato2 || xato3 || izoh   — test (variantlar avtomatik aralashtiriladi)
//   O: savol || javob1; javob2 || izoh                — yozma savol
//   [[...]] — o'zgartirilmaydigan (eski yozuvdagi) parcha, masalan imlo misollari.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { BOOKS } from "./sections.mjs";
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const KEEP = /\b(?:Chrome|Chat\w*|Push|Flash\w*|English|Cash\w*|Microsoft|Windows|Google|Telegram|Rasch|PDF|ID|AI)\b/g;
export function toNew(s){
  s = String(s == null ? "" : s); const keep = [], k = m => (keep.push(m), "\u0001" + (keep.length - 1) + "\u0002");
  return s.replace(/<[^>]*>|https?:\/\/\S+/g, k).replace(KEEP, k)
    .replace(/([OoGg])[‘ʻ`’ʼ']/g, (m, c) => ({ O: "Ö", o: "ö", G: "Ğ", g: "ğ" }[c]))
    .replace(/S[Hh]/g, "Ş").replace(/sh/g, "ş").replace(/C[Hh]/g, "Ç").replace(/ch/g, "ç")
    .replace(/(\p{L})[’ʼ‘`'](?=\p{L})/gu, "$1ʼ")
    .replace(/\u0001(\d+)\u0002/g, (m, i) => keep[+i]);
}
// [[...]] himoyalangan qismlar + **qalin**
function tx(s){
  const parts = String(s).split(/(\[\[[\s\S]*?\]\])/);
  return parts.map(p => p.startsWith("[[") ? `<span data-nt>${p.slice(2, -2)}</span>` : toNew(p)).join("").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}
const plain = s => String(s).replace(/\[\[|\]\]/g, "");
const META = {}; BOOKS.forEach(b => { let n = 0; b.blocks.forEach(([bn, ts]) => ts.forEach(t => { n++; META[b.pre + String(n).padStart(2, "0")] = { n, block: bn, title: t }; })); });
const hash = s => { let h = 2166136261; for(const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function parse(txt, file){
  const d = { theory: [], examples: [], mcq: [], open: [] }; let sec = null, ln = 0;
  for(const raw of txt.split(/\r?\n/)){ ln++; const line = raw.trim(); if(!line || line.startsWith("//")) continue;
    const err = m => { throw new Error(`${file}:${ln}: ${m}`); };
    if(/[\u0400-\u04FF]/.test(line)) err("kirill harfi aralashib qolgan");
    if(line.startsWith("@id ")) d.id = line.slice(4).trim();
    else if(line.startsWith("@goal ")) d.goal = tx(line.slice(6));
    else if(line.startsWith("@fakt ")) d.fakt = tx(line.slice(6));
    else if(line.startsWith("## ")){ sec = { h: tx(line.slice(3)), p: [] }; d.theory.push(sec); }
    else if(/^[EMO]: /.test(line)){ const f = line.slice(3).split(" || ").map(x => x.trim());
      if(line[0] === "E"){ if(f.length !== 3) err("E: 3 qism kerak"); d.examples.push({ q: tx(f[0]), s: tx(f[1]), a: tx(f[2]) }); }
      else if(line[0] === "M"){ if(f.length !== 6) err("M: 6 qism kerak (" + f.length + ")"); const opts = f.slice(1, 5); if(new Set(opts).size !== 4) err("M: variantlar takrorlangan");
        if(new Set(opts.map(x => tx(x).replace(/<[^>]+>/g, ""))).size !== 4) err("M: yangi alifboga o'girilgach variantlar bir xil bo'lib qoldi — eski yozuvni [[...]] ichiga oling");
        const pos = hash(d.id + "#" + d.mcq.length) % 4, o = opts.slice(1); o.splice(pos, 0, opts[0]); d.mcq.push({ q: tx(f[0]), o: o.map(tx), a: pos, s: tx(f[5]) }); }
      else { if(f.length !== 3) err("O: 3 qism kerak"); const a = f[1].split(";").map(x => plain(x).trim()).filter(Boolean); if(!a.length) err("O: javob yo'q");
        d.open.push({ q: tx(f[0]), a: [...new Set(a.flatMap(x => [toNew(x), x]))], s: tx(f[2]) }); } }
    else if(sec) sec.p.push(tx(line)); else err("bo'limdan tashqarida matn");
  }
  const m = META[d.id]; if(!m) throw new Error(file + ": noma'lum @id " + d.id);
  return { id: d.id, n: m.n, block: toNew(m.block), title: toNew(m.title), goal: d.goal || "", ...(d.fakt ? { fakt: d.fakt } : {}), theory: d.theory, examples: d.examples, mcq: d.mcq, open: d.open };
}
if(process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])){
  const dir = path.join(R, "manba"), out = path.join(R, "mavzular"); fs.mkdirSync(out, { recursive: true }); let n = 0, warn = 0;
  for(const f of fs.readdirSync(dir).filter(f => f.endsWith(".txt")).sort()){
    const d = parse(fs.readFileSync(path.join(dir, f), "utf8"), f);
    if(d.mcq.length !== 30 || d.open.length !== 20){ console.warn(`⚠ ${f}: ${d.mcq.length} test, ${d.open.length} yozma (30/20 bo'lishi kerak)`); warn++; }
    const pos = [0, 0, 0, 0]; d.mcq.forEach(q => pos[q.a]++);
    fs.writeFileSync(path.join(out, d.id + ".json"), JSON.stringify(d)); n++;
  }
  console.log(`mavzular: ${n} ta fayl yozildi${warn ? `, ${warn} ta ogohlantirish` : ""}`);
}
