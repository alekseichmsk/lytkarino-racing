"""Check bead leaks, rotating sidewall damage and tyre replacement in touch Chromium."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=812, height=390), has_touch=True, is_mobile=True)
    page.set_default_timeout(180_000)
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e, flush=True)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    page.goto(origin+'?on&chase&gq=low&notraffic&noped',wait_until='domcontentloaded')
    run,wait=page.evaluate,page.wait_for_function
    wait("window.__shop && __XM.ok && window.__fleetShapes?.length && __ST.brakes && !document.getElementById('ldr')")
    page.set_default_timeout(40_000)
    def tap(*actions):
        print('Touch',actions,flush=True)
        for action in actions:
            page.locator(f'#workshop button[data-a="{action}"]').tap()

    # Supply a kerb contact to the running suspension. Measure pressure
    # decay at rest, then let the workshop perform both repairs.
    print(run('''()=>{
      window.__PHYHOLD=true;
      const s=__ST,w=s.casings[0];
      Object.assign(s,{v:16,vl:0,vx:0,vz:16,r:0,thr:0,kerbHits:[12,0,0,0]});
      __tour.physics(1/60,16);
      const start=w.pressure;
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0,on:false,crank:0});
      for(let j=0;j<1800;j++)__tour.physics(1/60,0);
      if(!w.leak||w.puncture||w.bulge||w.pressure>=start||s.casings[1].flat)throw Error('Bead leak');
      return {start,after:w.pressure,leak:w.leak};
    }'''),flush=True)
    page.locator('#telemetry').tap()
    wait("!gaugePanel.hidden && gaugePanel.innerText.includes('Центр шины')")
    assert run("gaugePanel.scrollWidth<=gaugePanel.clientWidth+1")
    page.locator('#closeGauges').tap()
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t6','zone-fl')
    page.locator('#serviceList article').filter(has_text='Медленная утечка').locator('button').tap()
    wait("document.querySelector('[data-a=buy-bead]')?.classList.contains('located')")
    assert run("document.querySelector('[data-a=buy-bead]').disabled")
    page.set_viewport_size(dict(width=390,height=844))
    wait("innerWidth===390 && serviceList.scrollWidth<=serviceList.clientWidth+1")
    run("serviceList.scrollTop=0")
    page.screenshot(path=output/'pressure.png')
    cash=run("__shop.shop.cash")
    tap('l1','wheel','buy-bead','buy-bead','wheel','l0')
    assert run("__shop.shop.cash")==cash-900
    assert run("!__ST.casings[0].flat && !__ST.casings[0].leak && __ST.casings[0].sidewall>0")
    run('''()=>{
      const s=__ST;
      window.originalTyre=[];
      __XM.wheels[0].sp.traverse(o=>{if(o.isMesh)originalTyre.push([o,o.geometry])});
      s.kerbHits=[19,0,0,0];__tour.physics(1/60,19);
      if(!s.casings[0].bulge)throw Error('No bulge');
    }''')
    wait("originalTyre.some(([o,g])=>o.geometry!==g)",timeout=30000)
    assert run("originalTyre.filter(([o,g])=>o.geometry!==g).every(([o])=>o.geometry.attributes.position.array instanceof Float32Array)")
    print('Sidewall deformed',flush=True)
    tap('t5','save','load','t0','t6','zone-fl')
    page.locator('#serviceList article').filter(has_text='Грыжа боковины').locator('button').tap()
    assert run("!document.querySelector('[data-a=buy-bead]') && __ST.casings[0].bulge>0")
    page.set_viewport_size(dict(width=844,height=390))
    tap('l1','wheel','buy-tyre','buy-tyre','wheel','l0')
    wait("originalTyre.every(([o,g])=>o.geometry===g)",timeout=30000)
    assert run("!__ST.casings[0].bulge && !__ST.casings[0].leak && !__ST.casings[0].wear && __ST.hubs[0].rim>0")
    assert run("serviceList.scrollWidth<=serviceList.clientWidth+1")
    assert not errors,errors[:3]
    print('Tyre gauges, pressure loss, bead service, save, geometry and replacement OK',flush=True)
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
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
