"""Check local brake judder, guide service and independent brake repairs in touch Chromium."""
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

    # Start with worn hardware. Let the normal solver pass the hot
    # left disc through water and calculate judder at partial pressure.
    print(run('''()=>{
      window.__PHYHOLD=true;
      const s=__ST,b=s.brakes[0];
      Object.assign(s,{v:20,vl:0,vx:0,vz:20,r:0,thr:0,on:true,brk:.25,epb:false,held:false});
      Object.assign(b,{temperature:625,guide:.68,wear:.64,padGap:.17});
      s.wheelWater[0]=1;
      let peak=0;
      for(let j=0;j<42;j++){
        Handling.integrate(s,1/60,20,0,0,false,[1,1,0,0,0],2420);
        peak=Math.max(peak,Math.abs(s.brakePulse));
      }
      if(b.warp<.1||!peak||s.brakes[1].warp)throw Error('Unexpected judder');
      s.wheelWater[0]=0;
      Object.assign(s,{v:0,vl:0,vx:0,vz:0,r:0,on:false,crank:0,brk:0});
      Handling.integrate(s,1/60,0,0,0,false,[1,1,0,0,0],2420);
      if(s.brakePulse)throw Error('Parked vibration');
      return {peak,warp:b.warp,inner:b.wear,outer:b.wear-b.padGap};
    }'''),flush=True)
    page.locator('#telemetry').tap()
    wait("!gaugePanel.hidden && gaugePanel.innerText.includes('Биение диска')")
    assert run("gaugePanel.scrollWidth<=gaugePanel.clientWidth+1")
    page.locator('#closeGauges').tap()
    page.keyboard.press('9')
    wait("__shop.active")
    tap('t6','zone-fl')
    page.set_viewport_size(dict(width=390,height=844))
    wait("innerWidth===390 && serviceList.scrollWidth<=serviceList.clientWidth+1")
    assert run("serviceList.innerText.includes('Биение тормозного диска') && serviceList.innerText.includes('Неравномерный износ колодок')")
    page.screenshot(path=output/'brakes.png')
    page.locator('#serviceList article').filter(has_text='Заедают направляющие').locator('button').tap()
    wait("document.querySelector('[data-a=buy-guides]')?.classList.contains('located')")
    assert run("document.querySelector('[data-a=buy-guides]').disabled")
    cash=run("__shop.shop.cash")
    tap('l1','wheel','buy-guides','buy-guides')
    assert run("__shop.shop.cash")==cash-950
    assert run("!__ST.brakes[0].guide && __ST.brakes[0].warp && __ST.brakes[0].padGap>0")
    tap('buy-pad','buy-pad','wheel','l0','t5','save','load')
    assert run("!__ST.brakes[0].wear && !__ST.brakes[0].padGap && __ST.brakes[0].warp>0")
    page.set_viewport_size(dict(width=844,height=390))
    tap('t1','w0','l1','wheel','buy-disc','buy-disc','wheel','l0')
    assert run("!__ST.brakes[0].warp && !__ST.brakes[0].discWear")
    assert run("serviceList.scrollWidth<=serviceList.clientWidth+1")
    assert not errors,errors[:3]
    print('Judder, gauges, diagnosis, guide service, pads, save and disc replacement OK',flush=True)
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
