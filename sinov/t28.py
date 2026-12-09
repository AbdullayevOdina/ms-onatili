from playwright.sync_api import sync_playwright
MOCK = open('/home/claude/mstest/mock.js').read(); errs=[]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    ctx = b.new_context(viewport={"width": 360, "height": 800}, storage_state="/home/claude/mstest/storage2.json", is_mobile=True)
    ctx.add_init_script(MOCK); ctx.route("**/*", lambda r: r.continue_() if "localhost" in r.request.url else r.abort())
    p = ctx.new_page(); p.on("pageerror", lambda e: errs.append(str(e)))
    p.goto("http://localhost:8765/"); p.wait_for_timeout(2000)
    print("group student secs:", p.evaluate("visSections().map(s=>s.id)"), "booktabs:", p.evaluate("S.tab='mavzu';S.view='home';render(); !!document.querySelector('.booktabs')"))
    # open a topic in 2nd book for group -> booktabs appear
    p.evaluate("const g=S.groups.find(g=>g.members&&g.members[S.uid]); g.open=Object.assign({},g.open,{[SECTIONS[1].topics[0].id]:true}); render()"); p.wait_for_timeout(400)
    print("after open 2nd:", p.evaluate("visSections().map(s=>s.id)"), p.evaluate("document.querySelectorAll('.booktabs .book').length"))
    # attempts from closed book hidden in results
    p.evaluate("S.me.attempts=[...(S.me.attempts||[]), {test: keyOf(SECTIONS[3].topics[0].id,'test'), topic: SECTIONS[3].topics[0].id, kind:'test', score:10,total:30,at:new Date().toISOString(),wrong:[1,2]}]; S.tab='natija'; render()"); p.wait_for_timeout(500)
    print("closed-book attempt in results:", p.evaluate("document.querySelector('main').innerText.includes(SECTIONS[3].topics[0].title)"), "mistakes:", p.evaluate("mistakeItems().some(m=>m.topic===SECTIONS[3].topics[0].id)"))
    # no groups at all -> renderNoBooks
    p.evaluate("S.groups.forEach(g=>{ if(g.members) delete g.members[S.uid]; }); S.tab='mavzu'; render()"); p.wait_for_timeout(400)
    print("no books:", p.evaluate("document.querySelector('main').innerText.slice(0,80).replace(/\\n/g,' | ')"))
    # guest with books config
    p.evaluate("S.profile.open=true; S.people[S.uid].open=true; S.openCfg={on:true,gid:'',books:[SECTIONS[2].id]}; render()"); p.wait_for_timeout(400)
    print("guest secs:", p.evaluate("visSections().map(s=>s.id)"), "ok topics in sec2 only:", p.evaluate("[...accessInfo().ok].every(id=>TOPICS.find(t=>t.id===id).sec.id===SECTIONS[2].id)"))
    # about modal
    p.evaluate("document.querySelector('.aboutLink').click()"); p.wait_for_timeout(300); print("about modal:", p.evaluate("document.querySelectorAll('.aboutmodal .aboutit, #modalRoot .aboutit').length"))
    p.screenshot(path="/tmp/au/about.png")
    b.close()
print("ERRS", errs[:6])
