"""Exercise two contacts, panel-only service and a save round trip in WebGL."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=940, height=440), has_touch=True, is_mobile=True)
    page.set_default_timeout(240000)
    errors = []
    page.on('pageerror', lambda e: (errors.append(str(e)), print(str(e)[:500])))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.add_init_script("""localStorage.setItem('x5gfxset',JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }));
    addEventListener('DOMContentLoaded',()=>{
      const create=MotorAudio.create;
      MotorAudio.create=(...args)=>{
        const audio=create(...args),hit=audio.collision;
        window.strikes=[];
        audio.collision=(e,...args)=>{strikes.push(e.speed);return hit(e,...args)};
        return audio;
      };
    })""")
    page.goto(origin+"?on&notraffic&noped&chase", wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    page.locator("#bCam").tap()
    wait("!__G.chase && !!window.strikes")
    print(run("[__G.R.getContext().getParameter(7938),__ST.x,__ST.z]"))
    # Synthetic barriers are scoped to this browser page and removed before rendering.
    print(run("""()=>{
      window.__PHYHOLD=true;
      const s=__ST,world=__COL;
      const k=Math.floor(s.x/world.C)+','+Math.floor(s.z/world.C),prev=world.S[k];
      function wall(a,b,vx,vz){
        Object.assign(s,{vx,vz,v:vz,vl:vx,h:0,r:0});
        world.S[k]=[{a:[s.x+a[0],s.z+a[1]],b:[s.x+b[0],s.z+b[1]],th:0}];
        try{world.resolve(1/60)}finally{world.S[k]=prev}
        return s.lastHit;
      }
      const nose=wall([-.15,2.44],[.15,2.44],0,25);
      const left=wall([.96,1.33],[.96,1.77],23,0);
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0});
      window.signature=()=>JSON.stringify([Array.from(s.crushMap||[]),s.hubs[0],s.jammed]);
      window.before=signature();
      return [nose,left,s.jammed,strikes,s.diagnose().map(q=>q.cause)];
    }"""))
    assert run("""strikes.length===2 && __ST.hubs[0]?.tie>0 && __ST.jammed===1 &&
        __ST.fluidCoolantRate>0 && !__G.damage.removed.size && !__G.damage.flying.length &&
        __ST.lastHit.leaks.includes('brakeA') && __ST.fluidBrakeA<1""")
    print('Two localized contacts, no torn parts')
    page.screenshot(path=output/'cabin.jpg',quality=92)
    page.keyboard.press('9')
    wait("__shop.active")
    def tap(*actions):
        for action in actions:
            page.locator(f'#workshop button[data-a="{action}"]').tap()
    assert run("""['Спереди','Слева','Ступица заклинила'].every(t=>serviceList.innerText.includes(t))""")
    page.locator('#serviceList article').filter(has_text='Спереди').scroll_into_view_if_needed()
    page.screenshot(path=output/'inspection.jpg',quality=94)
    tap("t6")
    assert run("""__ST.lastHit.newFaults.includes('fluid.brakeA') &&
        !__ST.lastHit.newFaults.includes('fluid.coolant') &&
        document.querySelectorAll('#damageBoard button').length===9 &&
        __ST.damageMap().fl.level===2 && __ST.damageMap().rr.level===2""")
    page.screenshot(path=output/'map.jpg',quality=94)
    tap("zone-fl")
    assert run("serviceList.innerText.includes('Ступица заклинила') && !serviceList.innerText.includes('Антифриз')")
    page.set_viewport_size(dict(width=390,height=844))
    wait("damageBoard.clientWidth===390")
    assert run("""[damageBoard,serviceList].every(e=>e.scrollWidth<=e.clientWidth+1) &&
        Array.from(damageBoard.querySelectorAll('button')).every(e=>{
            const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=36;
        })""")
    page.screenshot(path=output/'map-portrait.jpg',quality=94)
    wallet=run("__shop.shop.cash")
    page.locator('#serviceList article').filter(has_text='Ступица заклинила').locator('button').tap()
    assert run("""document.querySelector('[data-a=buy-arm]').classList.contains('located') &&
        document.querySelector('[data-a=w0]').classList.contains('chosen')""")
    page.set_viewport_size(dict(width=940,height=440))
    tap("t0","t6","zone-rr")
    assert run("serviceList.innerText.includes('Контур ПЛ / ЗП')")
    page.locator('#serviceList article').filter(has_text='Контур ПЛ / ЗП').locator('button').tap()
    assert run("document.querySelector('[data-a=buy-brakeA]').classList.contains('located')")
    assert run("__shop.shop.cash")==wallet
    tap("t5","save")
    assert run("JSON.parse(localStorage.getItem('lytkarino.x5.condition.v1')).hits.every(h=>h[7]===true)")
    tap("t2","buy-body","buy-body")
    assert run("!__ST.crushMap && __ST.jammed===1 && __ST.hubs[0].arm>0 && __ST.fluidBrakeA<1")
    tap("t5","load")
    assert run("signature()===before && strikes.length===2 && !__ST.lastHit && __ST.damageMap().fl.level===2")
    tap("close")
    page.locator('#restoreCar').tap()
    wait("!__ST.crushMap && !__ST.jammed && !__ST.hubs[0] && !__ST.lastHit")
    # Refuelling alone is not a tank repair. The fluid tab offers it
    # only after a rear breach. Use a fresh barrier at the rear.
    run("""()=>{
      const s=__ST,w=__COL,k=Math.floor(s.x/w.C)+','+Math.floor(s.z/w.C),prev=w.S[k];
      Object.assign(s,{vx:0,vz:-23,v:-23,vl:0,h:0,r:0});
      w.S[k]=[{a:[s.x-3,s.z-2.44],b:[s.x+3,s.z-2.44],th:0}];
      try{w.resolve(1/60)}finally{w.S[k]=prev}
      s.v=s.vz=s.vx=s.vl=s.r=0;
    }""")
    assert run("__ST.lastHit.leaks.includes('fuel')")
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t3','buy-fuel','buy-fuel')
    assert run("!serviceList.querySelector('[data-a=buy-fuel]') && !__ST.diagnose().some(f=>f.part==='Топливо')")
    run("__ST.modules.generator.wear=.4;__ST.modules.belt.wear=.9")
    tap('t0','t6','zone-front')
    page.locator('#serviceList article').filter(has_text='Генератор').locator('button').tap()
    wait("__bay.active && __bay.selected==='generator'")
    assert run("__ST.modules.generator.wear===.4 && __ST.modules.belt.wear===.9")
    assert not errors, errors[:3]
    print('Two impacts, audio, mobile diagnostics, body repair, save, restore and reset OK')
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    ThreadingHTTPServer.request_queue_size = 128
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                smoke(browser, f"http://127.0.0.1:{server.server_port}/", args.output)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
