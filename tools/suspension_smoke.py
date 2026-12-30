"""Check pothole physics, inspection and independent wheel repairs in touch Chromium."""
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
    def tap(*actions):
        for action in actions:
            page.locator(f'#workshop button[data-a="{action}"]').tap()

    # Inject only the road sample. Use the real vehicle, garage and save.
    print(run('''()=>{
      window.__PHYHOLD=true;
      const s=__ST,w=__PHY.tyres.wheels[0];
      Object.assign(s,{v:30,vl:0,vx:0,vz:30,r:0,thr:0});
      w.pitDepth=.052;w.roadY=-.052;
      __tour.physics(1/60,30);
      w.pitDepth=w.roadY=0;
      __tour.physics(1/60,30);
      if(!s.hubs[0]?.rim||!s.hubs[0].toe||s.hubs.slice(1).some(Boolean))throw Error('Wheel damage');
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0,on:false,crank:0});
      return {hit:s.roadHits[0],hub:s.hubs[0]};
    }'''),flush=True)
    page.locator('#telemetry').tap()
    wait("!gaugePanel.hidden && gaugePanel.innerText.includes('Схождение')")
    assert run("gaugePanel.scrollWidth<=gaugePanel.clientWidth+1")
    page.locator('#closeGauges').tap()
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t6','zone-fl')
    page.locator('#serviceList article').filter(has_text='Сбиты углы').locator('button').tap()
    wait("document.querySelector('[data-a=buy-align]')?.classList.contains('located')")
    page.set_viewport_size(dict(width=390,height=844))
    wait("innerWidth===390 && serviceList.scrollWidth<=serviceList.clientWidth+1")
    run("serviceList.scrollTop=0")
    page.screenshot(path=output/'alignment.png')
    cash=run("__shop.shop.cash")
    tap('l1')
    assert run("document.querySelector('[data-a=buy-align]').disabled")
    tap('l0','buy-align')
    assert run("__shop.shop.cash")==cash
    tap('buy-align')
    assert run("__shop.shop.cash")==cash-1200
    assert run("!__ST.hubs[0].toe && !__ST.hubs[0].camber && __ST.hubs[0].rim>0")
    tap('t5','save','load')
    assert run("!__ST.hubs[0].toe && __ST.hubs[0].rim>0")
    page.set_viewport_size(dict(width=844,height=390))
    tap('t1','w0','l1','wheel','buy-rim','buy-rim','wheel','l0')
    assert run("__ST.hubs[0].damper>0 && !__ST.hubs[0].rim")
    assert run("serviceList.scrollWidth<=serviceList.clientWidth+1")
    assert not errors,errors[:3]
    print('Physics, gauges, diagnosis, alignment, save and rim replacement OK',flush=True)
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
