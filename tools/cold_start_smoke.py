"""Check a cold start, drivetrain warm-up and restart in mobile WebGL."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output):
    page = browser.new_page(viewport=dict(width=844, height=390), has_touch=True, is_mobile=True)
    page.set_default_timeout(240_000)
    errors = []
    page.on("pageerror", lambda e: (errors.append(str(e)), print(e, flush=True)))
    page.on("console", lambda m: (errors.append(m.text),print(m.text[:600],flush=True)) if m.type == "error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    page.goto(origin+"?coldstart&chase&gq=low&notraffic", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("window.__G?.XM?.ready")
    assert not run("!!__G.XM.fail"), "Detailed X5 unavailable"
    wait("""window.__G?.XM?.cabOk && __G.XM.ready && window.__WX?.ws
         && __ST.brakes && __WX.t>.3 && !document.getElementById('ldr')""")

    print(run("[__G.R.getContext().getParameter(7938),__WX.w,__ST.sel,__ST.oilC,__ST.on]"))
    assert run("!__ST.on && __ST.sel==='P' && __ST.oilC===-16 && __G.chase")
    power=page.locator("#bPow")
    power.tap()
    wait("__ST.on && __ST.startDuration>1.25")
    run("""()=>{
      window.probe=n=>{
        for(let i=0;i<n-6;i++)__PHY.step(1/60);
        __vehicleLog.toggle();
        for(let i=0;i<6;i++)__PHY.step(1/60);
        const f=__vehicleLog.data().at(-1);__vehicleLog.toggle();
        return [__ST.startDuration,__ST.rpm,f.oil,f.battery,f.fuelLPH,f.vapour,__ST.v];
      };
    }""")
    cold=run("probe(180)")
    print("cold",cold)
    assert cold[1]>1150 and cold[5]>.8 and cold[6]==0
    page.locator("#telemetry").tap()
    wait("document.querySelector('#gaugePanel').innerText.includes('Расход, л/ч')")
    page.screenshot(path=output / "start.jpg", quality=91)
    hot=run("probe(180*60)")
    print("hot",hot)
    assert hot[1]<900 and hot[2]>50 and hot[4]<cold[4] and hot[5]<cold[5] and hot[6]==0
    page.locator("#closeGauges").tap()
    power.tap()
    wait("!__ST.on")
    power.tap()
    wait("__ST.on")
    restart=run("probe(130)")
    print("restart",restart)
    assert restart[0]<cold[0] and restart[2]>50
    power.tap()
    wait("!__ST.on")
    assert not errors,errors[:4]
    print("cold start, instruments and warm restart OK")
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    ThreadingHTTPServer.request_queue_size=128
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
