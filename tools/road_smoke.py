"""Wet asphalt, traffic spray on the BMW glass and a braked pass over wet tracks."""
import argparse
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin, output, portrait=False):
    width,height=(390,844) if portrait else (940,440)
    page=browser.new_page(viewport={"width":width,"height":height},has_touch=True,is_mobile=True)
    page.set_default_timeout(120000)
    errors=[]

    def fail(message):
        errors.append(str(message))
        print(str(message)[:500],flush=True)

    page.on("pageerror",fail)
    page.on("console",lambda m:fail(m.text) if m.type=="error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }))""")
    page.goto(origin+"?streets&rain=2&wip=0&notraffic",wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    print(run("""()=>{
      window.__PHYHOLD=true;
      window.steps=(n,callback)=>{
        window.__PHYIN=true;
        try{for(let i=0;i<n;i++){callback?.(i);__PHY.step(1/60)}}
        finally{window.__PHYIN=false}
      };
      steps(240);
      return [__G.R.getContext().getParameter(7938),__ST.x,__ST.z,__WX.w,__WX.wm,__ST.moisture];
    }"""))
    wait("__WX.ws.geometry.drawRange.count>0")
    assert run("__WX.w===2&&__WX.wm===0&&!__G.chase")
    page.screenshot(path=output/"rain.jpg",quality=90)
    print(run("""()=>{
      // Isolate a single passing car on the depth tile at Lenina. Stop
      // incoming rain so any new liquid on the glass must be wheel spray.
      __WX.glass.clear();__WX.w=0;__WX.fall=0;
      __roadTraces.reset();
      const a={id:0,x:184,z:-133.7,h:-Math.PI/2,v:20,sin:-1,cos:0};
      __traffic.cars.push(a);
      const resolve=__traffic.resolve;
      __traffic.resolve=()=>{};
      try{steps(60,()=>{a.x-=a.v/60})}
      finally{__traffic.resolve=resolve;__traffic.cars.length=0}
      return [__roadTraces.count,__ST.moisture,__ST.v,__ST.z];
    }"""))
    wait("__WX.ws.geometry.drawRange.count>10",timeout=25000)
    print("spray",run("[__WX.ws.geometry.drawRange.count,__WX.wetGlass]"))
    page.screenshot(path=output/"spray.jpg",quality=93)
    run("__WX.single=true")
    wait("__WX.a>.14")
    page.screenshot(path=output/"wipe.jpg",quality=90)
    page.locator("#bCam").tap()
    wait("__G.chase")
    print(run("""()=>{
      __WX.w=2;
      __G.K.KeyW=true;steps(102);__G.K.KeyW=false;
      return [__ST.v,__roadTraces.count,__roadTraces.texture.version];
    }"""))
    wait("__roadTraces.count>100&&__roadTraces.texture.version>0")
    run("__G.K.KeyS=true;steps(23);__G.K.KeyS=false")
    wait("__G.S.getObjectByName('Tyre contact strips').geometry.drawRange.count>0")
    page.screenshot(path=output/"tracks.jpg",quality=93)
    assert not errors,errors[:2]
    print(width,height,"OK")
    page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--portrait", action="store_true")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                smoke(browser, f"http://127.0.0.1:{server.server_port}/", args.output, args.portrait)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
