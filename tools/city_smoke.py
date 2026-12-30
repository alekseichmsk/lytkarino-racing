"""Crosswalk and street ambience with real streamed models and touch controls."""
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
    page.goto(origin+"?streets",wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    wait("window.__PED?.ready && __cityLife.walker && __traffic.cars.length")
    print(run("""()=>{
      const w=__cityLife.walker;
      return [__G.R.getContext().getParameter(7938),__ST.x,__ST.z,w.site.x,w.site.z,
          w.phase,w.actor.kind,__traffic.cars.length,!!w.site.light];
    }"""))
    assert run("Math.abs(__ST.x-173)<1&&__cityLife.walker.site.x===192.2")
    page.locator("#bRing").tap()
    slider=page.locator("#driveMix label").filter(has_text="Город").locator("input")
    slider.scroll_into_view_if_needed()
    slider.tap()
    assert run("Number.isFinite(JSON.parse(localStorage.getItem('x5sound')).city)")
    page.screenshot(path=output/"mix.jpg",quality=90)
    page.locator("#ring button").filter(has_text="Закрыть").tap()
    print(run("""()=>{
      const w=__cityLife.walker;
      let t=__traffic.clock,waiting=false,braking=false;
      for(let i=0;i<2100&&w.phase!=='leave';i++){
        t+=1/60;
        __cityLife.tick(__ST,__traffic.cars,__PED.list,1/60,t,true,false);
        __traffic.crossing=__cityLife.walker;
        __traffic.tick(__ST,1/60,t,0,190,1,1);
        waiting||=w.phase==='wait';
        braking||=__traffic.cars.some(a=>a.yielding&&a.braking);
        if(w.phase==='cross'&&Math.abs(w.across)<.45)break;
      }
      return [w.phase,w.across,waiting,braking,w.x,w.z,__cityLife.grove?.cover];
    }"""))
    wait("__cityLife.walker?.phase==='cross'&&__cityLife.walker.actor.g.visible&&Math.abs(__cityLife.walker.actor.g.position.x-__cityLife.walker.x)<.01")
    page.screenshot(path=output/"crossing.jpg",quality=92)
    page.locator("#bCam").tap()
    wait("__G.chase")
    page.screenshot(path=output/"outside.jpg",quality=92)
    assert not errors,errors[:2]
    print(width,height,"OK")
    page.close()


def sound(browser):
    p=browser.new_page()
    for f in ['motor-audio.js','tyres.js','windshield.js']:p.add_script_tag(path=f)
    results=p.evaluate("""async ()=>{
      const results=[];
      for(const [inside,night,city] of [[false,false,.8],[true,false,.8],[false,true,.8],[false,false,0]]){
       const ac=new OfflineAudioContext(2,24000*4,24000);
       const a=MotorAudio.create(ac,{load(){throw Error('skip')}});await a.ready;
       Object.assign(a.mix,{engine:0,turbo:0,tyres:0,weather:0,wipers:0,city});
       const st={v:0,vl:0,r:0,h:0,x:0,z:0,thr:0,mode:1,brk:0,sel:'D',g:0,rpm:0};
       const w=Tyres.create(),wx={wm:0,a:0,cyc:0,drops:0,intT:0,w:0};
       const life={ear:st,heading:0,grove:{cover:.9,closest:{x:4,z:1}},night};
       const cars=[{x:50,z:0,h:0,v:9},{x:65,z:0,h:0,v:13}];
       for(let i=0;i<240;i++){
         w.update(st,0,1/60,()=>0,()=>0);Windshield.motor(wx,1/60,0,false,0);
         a.update(st,w,inside,1/60,i/60,wx,cars,life);
       }
       const out=await ac.startRendering(),d=out.getChannelData(0);
       const rms=Math.sqrt(d.reduce((m,x)=>m+x*x,0)/d.length),peak=d.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
       results.push([inside,night,city,rms,peak]);
      }
      return results;
    }""")

    print("Street mix",results)
    day,inside,night,muted=[r[3] for r in results]
    assert 0<inside<day and 0<night<day and muted==0
    assert all(0<=r[4]<1 for r in results)
    p.close()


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
                sound(browser)
                smoke(browser, f"http://127.0.0.1:{server.server_port}/", args.output, args.portrait)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
