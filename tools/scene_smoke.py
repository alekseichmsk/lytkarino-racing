"""Check mobile rendering, traffic and telemetry during a night drive in the rain."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin):
    page = browser.new_page(viewport=dict(width=812, height=390), has_touch=True, is_mobile=True)
    page.set_default_timeout(240_000)
    errors = []
    page.on("pageerror", lambda error: (errors.append(str(error)), print(error, flush=True)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto(origin + "?nightdrive&telemetry&gq=low", wait_until="domcontentloaded")
    run, wait = page.evaluate, page.wait_for_function
    wait("window.__boot?.ready && window.__WX?.ws && __ST.brakes && __traffic.cars.length && !document.getElementById('ldr')")
    print(browser.version, run("[__boot.version,__G.mobile,__WX.w,__traffic.cars.length]"), flush=True)
    assert run("__boot.version && __G.mobile && __WX.w===1 && __ST.nightDrive")
    # Check the live loop, including slow frames with several simulation steps.
    run("""() => {
        window.tickPairs=[];
        for(const [target,name,index] of [[__trial,'car',0],[__traffic,'traffic',1]]){
            const original=target.tick;
            target.tick=function(...args){
                tickPairs.push([name,args[index]]);
                if(tickPairs.length>=11)target.tick=original;
                return original.apply(this,args);
            };
        }
    }""")
    wait("tickPairs.length>=12")
    assert run("tickPairs") == [["car", 1/60], ["traffic", 1/60]]*6
    wait("document.querySelector('#vehicleTelemetry').textContent.includes('DRS ')")
    result = run("""() => {
        const hud=document.querySelector('#vehicleTelemetry');
        const rain=__WX.L.geometry.drawRange.count;
        const strength=__ST.rainfall??1;
        const stats=__vehicleLog.data().at(-1).frameStats;
        return {stats,level:__DRS.level,rain,strength,capacity:__WX.N,
            lines:hud.innerText.split('\\n').slice(0,2),
            fits:hud.scrollWidth<=hud.clientWidth+1 && hud.getBoundingClientRect().bottom<=innerHeight};
    }""")
    print(result, flush=True)
    assert result["fits"] and result["stats"]["width"] > 0 and result["stats"]["textures"] > 0
    scale = [1, .92, .8, .68, .56, .46][result["level"]]
    assert abs(result["rain"] - result["capacity"] * result["strength"] * .5 * scale) <= 1.01
    page.locator("#bRing").tap()
    page.locator("#ring button").filter(has_text="Телеметрия").tap()
    wait("document.querySelector('#vehicleTelemetry').hidden")
    assert not errors, errors[:4]
    print("WebGL night traffic, rain budget, telemetry and mobile controls OK", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    args = parser.parse_args()
    ThreadingHTTPServer.request_queue_size = 128
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                smoke(browser, f"http://127.0.0.1:{server.server_port}/")
                browser.close()
        finally:
            server.shutdown()
