"""Cabin audio, saved touch controls and a repeatable stereo comparison."""
import argparse
import base64
import threading
import wave
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def smoke(browser, origin):
    page=browser.new_page(viewport={"width":940,"height":440},has_touch=True,is_mobile=True)
    page.set_default_timeout(240000)
    errors=[]
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    page.add_init_script("""localStorage.setItem("x5gfxset",JSON.stringify({
        preset:'low',dres:0,gv:5,grade:0,cap:1,mir:0
    }));
    addEventListener("DOMContentLoaded",()=>{
      const create=MotorAudio.create;
      MotorAudio.create=(...args)=>window.cabinAudio=create(...args);
    })""")
    page.goto(origin+"?on&streets",wait_until="domcontentloaded")
    run,wait=page.evaluate,page.wait_for_function
    wait("""window.__G?.XM?.cabOk&&__G.XM.ready&&window.__WX?.ws&&__ST.brakes
        &&__WX.t>.3&&!document.getElementById('ldr')""")
    print(run("[__G.R.getContext().getParameter(7938),__ST.on,__G.chase,__ST.engineShake]"))
    page.locator("#bRing").tap()
    for name,key,value in [("Трансмиссия","transmission",35),("Поток","traffic",40),("Ветер","wind",55)]:
        control=page.locator(f'#driveMix input[aria-label="{name}"]')
        control.scroll_into_view_if_needed()
        assert control.is_visible()
        control.evaluate("(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}",value)
        assert run(f"JSON.parse(localStorage.x5sound).{key}===cabinAudio.mix.{key}&&cabinAudio.mix.{key}==={value/100}")
    wait("cabinAudio.ac.state==='running'&&cabinAudio.channels.mount.g.value>0")
    assert run("""Array.from(document.querySelectorAll('#driveMix label')).every(
      el=>el.scrollWidth<=el.clientWidth+1)""")
    print("mixer OK")
    buttons=page.locator("#ring button")
    buttons.filter(has_text="Окно водителя").tap()
    wait("__ST.windowGap>.95&&cabinAudio.channels.sideAir.pan.value<-.45")
    print("window",run("[__ST.windowGap,cabinAudio.channels.sideAir.pan.value]"))
    buttons.filter(has_text="Закрыть").tap()
    page.locator("#bCam").tap()
    wait("__G.chase&&cabinAudio.channels.mount.g.value<.0001&&Math.abs(cabinAudio.channels.sideAir.pan.value)<.01")
    assert not errors,errors[:2]
    print("touch, WebGL and camera OK")
    page.close()


def render(browser, origin, wav):
    page=browser.new_page()
    page.goto(origin+"README.md")
    for script in ["motor-audio.js","tyres.js","windshield.js","touring.js"]:
        page.add_script_tag(path=script)
    result=page.evaluate("""async save=>{
      const rate=24000,steps=240,pcm=[],metrics=[];
      for(const isolated of [true,false])for(const mode of [0,1,2]){
        const ac=new OfflineAudioContext(2,rate*4,rate);
        const a=MotorAudio.create(ac);
        await a.ready;
        if(!a.LP.every(l=>l.src))throw Error('missing engine samples');
        if(isolated)Object.assign(a.mix,{engine:0,transmission:0,tyres:0,wind:0,turbo:0,city:0,weather:0,wipers:0});
        const st={v:15,vl:0,r:0,h:0,x:0,z:0,thr:.12,mode:1,on:true,brk:0,sel:'D',
          g:3,rpm:1530,windowGap:mode===1?1:0,engineNm:62};
        const w=Tyres.create(),wx={wm:0,a:0,cyc:0,drops:0,intT:0,w:0};
        const mounts=Touring.vehicle(st,{...Touring.presets});
        const life={ear:st,heading:0,grove:{cover:0},night:false};
        const cars=[{x:3.3,h:Math.PI,v:20,kind:2},{x:-3.3,h:Math.PI,v:20,kind:2}];
        for(let i=0;i<steps;i++){
          cars[0].z=(1.25-i/60)*35;cars[1].z=(2.75-i/60)*35;
          w.update(st,0,1/60,()=>0,()=>0);
          Windshield.motor(wx,1/60,0,false,0);
          mounts.step(1/60,15,0,w.wheels);
          a.update(st,w,mode!==2,1/60,i/60,wx,cars,life);
        }
        const out=await ac.startRendering(),left=out.getChannelData(0),right=out.getChannelData(1);
        const rms=(d,t)=>Math.sqrt(d.slice((t-.14)*rate,(t+.14)*rate).reduce((s,x)=>s+x*x,0)/(.28*rate));
        let peak=0;
        for(let i=0;i<left.length;i++){
          const fade=Math.min(1,i/720,(left.length-1-i)/720);
          peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
          if(save&&!isolated)pcm.push(left[i]*fade,right[i]*fade);
        }
        metrics.push([peak,rms(left,1.25),rms(right,1.25),rms(left,2.75),rms(right,2.75)]);
      }
      const bytes=new Uint8Array(pcm.length*2),data=new DataView(bytes.buffer);
      pcm.forEach((v,i)=>data.setInt16(i*2,Math.round(v*32767),true));
      let raw='';
      for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return {metrics,pcm:btoa(raw)};
    }""",bool(wav))
    page.close()
    levels=result["metrics"]
    print("Peak, first pass L/R and second pass L/R",levels)
    assert all(0<row[0]<1 for row in levels)
    for _,left,right,left2,right2 in levels[:3]:
        assert left>right and right2>left2
    assert levels[0][1]<levels[1][1]<=levels[2][1]*1.05
    assert levels[1][1]>levels[1][4]
    if wav:
        samples=base64.b64decode(result["pcm"])
        assert len(samples)==24000*12*4
        with wave.open(str(wav),"wb") as f:
            f.setparams((2,2,24000,0,"NONE","NONE"))
            f.writeframes(samples)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--audio-only",action="store_true")
    parser.add_argument("--wav",type=Path)
    args=parser.parse_args()
    ThreadingHTTPServer.request_queue_size=128
    with ThreadingHTTPServer(("127.0.0.1",0),LocalFiles) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser=pw.chromium.launch(executable_path=args.chromium,
                    args=["--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"])
                origin=f"http://127.0.0.1:{server.server_port}/"
                print(browser.version)
                if not args.audio_only:
                    smoke(browser,origin)
                render(browser,origin,args.wav)
                browser.close()
        finally:
            server.shutdown()


if __name__=="__main__":
    main()
