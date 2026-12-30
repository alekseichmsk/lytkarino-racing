"""Check mileage, service, cash and per-car persistence in touch Chromium."""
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

    # Compare real physics steps with world motion. Then accelerate only
    # the service schedule to avoid driving 60 km during the browser test.
    print(run('''()=>{
      window.__PHYHOLD=true;
      const s=__ST;
      const old=s.maintenance.metres;
      const x=s.x,z=s.z;
      __G.setGear('D');
      Object.assign(s,{vx:Math.sin(s.h)*6,vz:Math.cos(s.h)*6,v:6,epb:false,held:false});
      window.__PHYIN=true;
      try{for(let i=0;i<12;i++)__PHY.step(1/120)}finally{window.__PHYIN=false}
      const moved=Math.hypot(s.x-x,s.z-z),logged=s.maintenance.metres-old;
      if(moved<.25||Math.abs(moved-logged)>.01)throw Error('Odometer mismatch '+moved+' / '+logged);
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0,on:true,thr:0,crank:0,oilC:90,gearC:72});
      s.modules.motor.wear=.32;s.brakes[0].wear=.37;
      __shop.shop.advance(3050,61000);
      return {moved,logged,report:s.serviceReport()};
    }'''),flush=True)
    page.locator('#telemetry').tap()
    wait("!gaugePanel.hidden && gaugePanel.innerText.includes('Пора менять') && gaugePanel.innerText.includes('61,0 км')")
    assert run("gaugePanel.scrollWidth<=gaugePanel.clientWidth+1 && !!gaugePanel.querySelector('.wheelReadings')")
    page.locator('#closeGauges').tap()
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t6','zone-front')
    page.locator('#serviceList article').filter(has_text='Срок ТО наступил').locator('button').tap()
    wait("document.querySelector('[data-a=buy-oilChange]')?.classList.contains('located')")
    page.set_viewport_size(dict(width=390,height=844))
    wait("innerWidth===390 && serviceList.scrollWidth<=serviceList.clientWidth+1")
    run("serviceList.scrollTop=0")
    assert run("serviceList.querySelectorAll('.serviceItem').length===3 && serviceList.innerText.includes('61,0 км')")
    page.screenshot(path=output/'maintenance.png')
    assert run("Array.from(serviceList.querySelectorAll('.serviceItem button')).every(b=>b.scrollWidth<=b.clientWidth+1)")
    run("serviceList.scrollTop=serviceList.scrollHeight")
    page.screenshot(path=output/'resources.png')
    cash=run("__shop.shop.cash")
    tap('buy-oilChange')
    assert run("__shop.shop.cash")==cash
    tap('buy-oilChange')
    assert run("__shop.shop.cash")==cash-2400
    assert run('''__ST.maintenance.oilChange.age===0 && __ST.maintenance.gearChange.age>.5 &&
      __ST.modules.motor.wear===.32 && __ST.brakes[0].wear===.37 &&
      document.querySelector('[data-a=buy-oilChange]').disabled''')
    tap('t5','save','t4','car-4','car-4')
    wait("__ST.vehicle?.ev")
    tap('t0','t7')
    assert run('''__ST.maintenance.metres===0 && serviceList.querySelectorAll('.serviceItem').length===2 &&
       !serviceList.innerText.includes('Моторное масло') && serviceList.innerText.includes('Масло редуктора')''')
    page.set_viewport_size(dict(width=844,height=390))
    tap('t4','car-0','t0','t7')
    assert run("__ST.maintenance.metres>=61000 && __ST.maintenance.oilChange.last===__ST.maintenance.metres")
    assert run("serviceList.scrollWidth<=serviceList.clientWidth+1")
    tap('t5','load')
    assert run("!__ST.vehicle && __ST.maintenance.metres>=61000 && __ST.maintenance.oilChange.age===0")
    assert not errors,errors[:3]
    print('Physics, gauges, estimate, service, EV, car switch and manual save OK',flush=True)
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
