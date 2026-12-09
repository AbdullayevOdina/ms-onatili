import json
from playwright.sync_api import sync_playwright
MOCK = open('/home/claude/mstest/mock.js').read()
errs=[]
seed='''(()=>{const D=window.__MOCK.st.docs; D['users/u4'].role='admin';
 const N=['Abdulxoshimov Sardorbek','Abdurahimova Dilnura','Alisherov Muhammadyusuf','Habibullayeva Maftuna','Habibullayeva Nihola','Hasanboyeva Fotima','Hasanboyeva Zuhra','Ibroximov Ilhomjon','Ikromjonov Muhammadrizo','Junaydullayeva Malika'];
 const G={gA:'TEZKOR MATH EDMONDS',gB:'PMT EDMONDS',gC:'Matematika MS UYCHI BM'}; Object.keys(G).forEach((g,i)=>D['groups/'+g]={name:G[g],teacherId:'u1',members:{},open:{'01':true},createdAt:'2026-01-0'+(i+1)});
 const now=Date.now(), DAY=864e5, nov=new Date(2026,10,12).getTime(), oct=new Date(2026,9,20).getTime();
 N.forEach((n,i)=>{const id='x'+i; D['users/'+id]={name:n,role:'student',login:'s'+i,createdAt:new Date(2026,9+(i%3),3).toISOString()}; D['creds/'+id]={login:'s'+i,pass:'p'+i}; D['groups/'+['gA','gB','gC'][i%3]].members[id]=true;
   const ev=[]; const at=[]; for(let k=0;k<6;k++){ const t=[nov,oct,now-2*DAY,now-9*DAY][k%4]+k*3600e3; const sc=10+((i*7+k*3)%20); ev.push({k:String(k+1).padStart(2,'0')+'-test',p:sc,t:30,at:t,c:'idc1'}); at.push({test:String(k+1).padStart(2,'0')+'-test',score:sc,total:30,at:new Date(t).toISOString()}); }
   D['board/'+id]={name:n,ev}; D['results/'+id]={name:n,attempts:at};
   D['arena/'+id]={name:n,xp:500+i*40,sxp:(i*37)%200,season:'2026-12',last:{season:'2026-11',sxp:100+i*25,league:'Bronza'},hist:{'2026-11':{sxp:100+i*25,league:'Bronza'}},games:5,wins:2,en:10,enDay:0,sDay:0,open:false,grp:['gA','gB','gC'][i%3],av:''};});
 for(let j=0;j<4;j++){ const id='o'+j; D['users/'+id]={name:'Mehmon '+j,role:'student',open:true,login:'m'+j,createdAt:new Date(now-j*10*DAY).toISOString()}; D['board/'+id]={name:'Mehmon '+j,ev:[{k:'01-test',p:12+j,t:30,at:now-j*DAY,c:'idc1'}]}; D['results/'+id]={name:'Mehmon '+j,attempts:[{test:'01-test',score:12+j,total:30,at:new Date(now-j*DAY).toISOString()}]}; }
 localStorage.setItem('__mockfb', JSON.stringify(window.__MOCK.st));})()'''
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for W,H,mob in [(1300,900,False),(360,800,True)]:
        ctx = b.new_context(viewport={"width": W, "height": H}, storage_state="/home/claude/mstest/storage2.json", is_mobile=mob)
        ctx.add_init_script(MOCK); ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
        p = ctx.new_page(); p.on("pageerror", lambda e: errs.append(str(e)))
        p.goto("http://localhost:8765/"); p.wait_for_timeout(1500); p.evaluate(seed); p.goto("http://localhost:8765/"); p.wait_for_timeout(2000)
        def shot(name, js):
            p.evaluate(js); p.wait_for_timeout(700); p.evaluate("scrollTo(0,0)"); p.screenshot(path=f"/tmp/au/v26_{name}_{W}.png", full_page=False)
            print(name, W, "overflow:", p.evaluate("document.documentElement.scrollWidth>innerWidth"))
        shot("months", "S.mode='admin';S.tab='a-rank';S.hub='months';S.view='home';render()")
        shot("monthsNov", "S.hMon='2026-11';render()")
        shot("guests", "S.hub='guests';render()")
        shot("rank", "S.hub='rank';S.rankP='pm';render()")
        p.evaluate("scrollTo(0,0)")
        print("cert rows", p.locator("[data-cert]").count())
        if p.locator("[data-cert]").count():
            p.locator("[data-cert]").first.click(); p.wait_for_timeout(800); p.screenshot(path=f"/tmp/au/v26_cert_{W}.png")
            if W>1000:
                src=p.locator(".certimg").get_attribute("src"); import base64; open('/tmp/au/cert_full.png','wb').write(base64.b64decode(src.split(',')[1]))
            p.evaluate("closeModal()")
        shot("arena", "S.mode='admin';S.tab='a-arena';S.arsTab='board';S.arBoard='groups';S.view='home';arLoadAll(true);render()")
        p.wait_for_timeout(800); p.evaluate("render()"); p.wait_for_timeout(300); p.screenshot(path=f"/tmp/au/v26_arena_{W}.png")
        p.evaluate("S.arMon='2026-11';render()"); p.wait_for_timeout(600); p.screenshot(path=f"/tmp/au/v26_arenaNov_{W}.png")
        ctx.close()
    b.close()
print("ERRS", errs)
