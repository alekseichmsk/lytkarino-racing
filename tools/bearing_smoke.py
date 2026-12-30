"""Check cornering load and independent hub and tie rod repairs in touch Chromium."""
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
    page.set_default_timeout(65_000)
    def tap(*actions):
        print('Touch',actions,flush=True)
        for action in actions:
            page.locator(f'#workshop button[data-a="{action}"]').tap()

    print(run('''()=>{
      window.__PHYHOLD=true;
      const s=__ST,w=s.casings[0],t=__PHY.tyres.wheels;
      Object.assign(s,{v:16,vl:0,vx:0,vz:16,r:0,thr:0,alat:0,on:false,brk:0,held:false,epb:false});
      Object.assign(w,{bearingWear:.84,rodWear:.76});
      for(const a of t){a.rim=16;a.omega=16/.377}
      const turn=lat=>{
        s.alat=lat;
        for(let j=0;j<90;j++)__tour.physics(1/60,16);
        return w.bearingNoise;
      };
      const left=turn(6),right=turn(-6);
      if(!left||right<1.5*left||!w.rodSlack)throw Error('Unexpected bearing load');
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0,alat:0,crank:0});
      for(const a of t)a.omega=a.rim=0;
      __tour.physics(1/60,0);
      if(w.bearingNoise)throw Error('Parked hum');
      return {left,right,play:w.bearingPlayMm,slack:w.rodSlack};
    }'''),flush=True)
    page.locator('#telemetry').tap()
    wait("!gaugePanel.hidden && gaugePanel.innerText.includes('Люфт обода')")
    assert run("gaugePanel.scrollWidth<=gaugePanel.clientWidth+1")
    page.locator('#closeGauges').tap()
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t6','zone-fl')
    page.set_viewport_size(dict(width=390,height=844))
    wait("innerWidth===390 && serviceList.scrollWidth<=serviceList.clientWidth+1")
    assert run("serviceList.innerText.includes('Износ ступичного подшипника') && serviceList.innerText.includes('Люфт рулевого наконечника')")
    page.screenshot(path=output/'bearing.png')
    page.locator('#serviceList article').filter(has_text='Износ ступичного подшипника').locator('button').tap()
    wait("document.querySelector('[data-a=buy-bearing]')?.classList.contains('located')")
    assert run("document.querySelector('[data-a=buy-bearing]').disabled")
    cash=run("__shop.shop.cash")
    tap('l1','wheel','buy-bearing','buy-bearing','wheel','l0','t5','save','load')
    assert run("__shop.shop.cash")==cash-3800
    assert run("!__ST.casings[0].bearingWear && __ST.casings[0].rodWear>.75")
    page.set_viewport_size(dict(width=844,height=390))
    tap('t1','w0','l1','wheel','buy-rod','buy-rod','wheel','l0')
    assert run("!__ST.casings[0].rodWear && !__ST.casings[0].rodSlack")
    assert run("__shop.shop.cash")==cash-5900
    assert run("serviceList.scrollWidth<=serviceList.clientWidth+1")
    assert not errors,errors[:3]
    print('Load, gauges, diagnosis, bearing, save and tie rod replacement OK',flush=True)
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
