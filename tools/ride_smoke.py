"""Reproducible acceleration and braking in both cameras with mobile controls."""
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
    page.goto(origin+"?on&notraffic",wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    print(run("""()=>{
      window.__PHYHOLD=true;
      window.driveSteps=(key,n)=>{
        __G.K[key]=window.__PHYIN=true;
        try{for(let i=0;i<n;i++) __PHY.step(1/60)}
        finally{__G.K[key]=window.__PHYIN=false}
        return [__ST.v,__ST.along,__rideMotion.pose.z,__rideMotion.pose.pitch,__ST.x,__ST.z];
      };
      return [__G.R.getContext().getParameter(7938),__ST.sel,__ST.on,__G.chase,__rideMotion.label];
    }"""))
    base=95 if portrait else 68
    assert run("!__G.chase&&__ST.on&&__rideMotion.label==='Обычная'")
    initial=run("__G.cam.position.z-__rideMotion.pose.z")
    for name,key,count,sign in [('launch','KeyW',165,1),('brake','KeyS',43,-1)]:
        v,a,z,pitch,x,position=run(f"driveSteps('{key}',{count})")
        print(name,v,a,z,pitch,x,position)
        assert v>1 and a*sign>1 and z*sign>.005 and pitch*sign>0
        wait(f"Math.abs(__G.cam.position.z-({initial}+__rideMotion.pose.z))<.0001")
        assert run(f"Math.abs(__G.cam.fov-({base}+__rideMotion.pose.lens*4.2+__rideMotion.pose.pull))<.021")
        page.screenshot(path=output/f"{name}-cabin.jpg",quality=90)
        page.locator("#bCam").tap()
        wait("__G.chase&&Math.abs(__G.chaseCam.fov-(60+7*__rideMotion.pose.lens))<.011")
        assert run("""()=>{
          const p=__G.chaseCam.position,m=__rideMotion.pose;
          return Math.abs(Math.hypot(p.x-__ST.x,p.z-__ST.z)-(6.2+.64*m.lens+.1*m.pull))<1e-5;
        }""")
        page.screenshot(path=output/f"{name}-chase.jpg",quality=90)
        page.locator("#bCam").tap()
        wait("!__G.chase")
        assert run("[__ST.x,__ST.z,__rideMotion.pose.z]")==[x,position,z]
    page.locator("#bRing").tap()
    button=page.locator("#ring button").filter(has_text="Инерция")
    for label,key in [('Спорт','2'),('Мягкая','3'),('Выкл','0'),('Обычная','1')]:
        button.tap()
        assert label in button.inner_text() and run("localStorage.getItem('x5gfx')")==key
        if key=='0':
            wait(f"__G.cam.fov==={base}&&Object.values(__rideMotion.pose).every(v=>v===0)")
            assert abs(run("__G.cam.position.z")-initial)<.0001
    page.locator("#ring button").filter(has_text="Закрыть").tap()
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
