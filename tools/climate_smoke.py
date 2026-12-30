"""Compare a fogged and demisted parked X5 in mobile WebGL."""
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
    page.goto(origin+"?climate&gq=low&notraffic", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("window.__G?.XM?.ready")
    assert not run("!!__G.XM.fail"), "Detailed X5 unavailable"
    wait("""window.__G?.XM?.cabOk && __G.XM.ready && window.__WX?.ws
         && __ST.brakes && __WX.t>.3 && !document.getElementById('ldr')""")

    print(run("[__G.R.getContext().getParameter(7938),__WX.w,__ST.sel,__ST.on]"))
    assert run("__ST.on && __ST.sel==='P' && __WX.w===2 && !__G.chase")
    run("""()=>{
      window.probe=n=>{
        for(let i=0;i<n-6;i++)__PHY.step(1/60);
        __vehicleLog.toggle();
        for(let i=0;i<6;i++)__PHY.step(1/60);
        const f=__vehicleLog.data().at(-1);__vehicleLog.toggle();
        return [f.fog,f.glass[3].fog,f.glass[4].fog,f.humidity,f.acRunning,f.blower,__ST.v];
      };
    }""")
    wet=run("probe(60)")
    print("before",wet)
    assert wet[0]>.55 and wet[3]>.85 and not wet[4]
    page.screenshot(path=output / "before.jpg", quality=91)
    page.locator("#bRing").tap()
    page.locator("#ring button").filter(has_text="Осушить стёкла").tap()
    wait("__ST.acRunning && __WX.blower===1")
    dry=run("probe(12*60)")
    print("after",dry)
    assert dry[0]<.1 and dry[1]<.18 and dry[3]<wet[3] and dry[6]==0
    page.screenshot(path=output / "after.jpg", quality=91)
    page.locator("#telemetry").tap()
    row=page.locator("#gaugePanel div").filter(has_text="Запотевание спереди")
    row.scroll_into_view_if_needed()
    assert page.locator("#gaugePanel h3").filter(has_text="Загрязнение").is_visible()
    page.screenshot(path=output / "readings.jpg", quality=91)
    page.locator("#closeGauges").tap()
    page.locator("#bCam").tap()
    wait("__G.chase")
    page.screenshot(path=output / "exterior.jpg", quality=91)
    assert not errors,errors[:4]
    print("defrost, gauges, rain, interior and exterior OK")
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
