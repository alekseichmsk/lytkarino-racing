"""Render isolated game sounds, four seconds per scene, with the shipped audio graph."""
import argparse
import base64
import threading
import wave
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright
from vehicle_smoke import LocalFiles


def render(browser, origin, output):
    page = browser.new_page()
    page.goto(origin + "README.md")
    for script in ("motor-audio.js", "tyres.js", "workshop.js"):
        page.add_script_tag(path=script)
    clips = page.evaluate("""async save=>{
      const rate=24000,clips=[];
      const samples=await Promise.all(['idle','low','mid','high','start'].map(async key=>{
        const r=await fetch('snd/eng_'+key+'.wav');
        if(!r.ok)throw Error(key);
        return [key,await r.arrayBuffer()];
      }));
      const buffers=new Map(samples);
      for(const name of ['V8','sedan','diesel','sport','EV','transmission','powder','slush','storm','mute','worn','steam','rim','pothole','bump-stop','disc','pads','caliper','bearing']){
        const ac=new OfflineAudioContext(2,rate*4,rate);
        const a=MotorAudio.create(ac,{load:key=>buffers.get(key).slice(0)});
        await a.ready;
        if(!a.LP.every(l=>l.src))throw Error('sample decode');
        const index=clips.length,engine=index<5||name==='worn',box=name==='transmission';
        const snow=name==='powder'||name==='slush',storm=name==='storm';
        const brake=['disc','pads','caliper'].includes(name);
        for(const key of Object.keys(a.mix))a.mix[key]=0;
        Object.assign(a.mix,{engine:+(engine||name==='steam'),transmission:+box,tyres:+(brake||name==='bearing'||snow||name==='rim'||name==='pothole'||name==='bump-stop'),weather:+storm});
        const st={v:0,vl:0,r:0,h:0,x:0,z:0,thr:0,mode:0,brk:0,sel:'D',g:1,rpm:800,
          on:engine||box,vehicle:index>0&&index<5?Workshop.cars[index]:null,
          studs:true,snowDepth:.103,snowWater:name==='slush'?.91:0,slush:name==='slush'?.48:0};
        const w=Tyres.create(),wx={w:snow?3:storm?2:0,wm:0};
        for(let i=0;i<240;i++){
          const t=i/60,x=Math.max(0,Math.min(1,(t-.38)/2.56,(4-t)/1.06));
          st.v=snow?6+x*13:box?(t<2?6*x:-6*x):storm?0:3+16*x;
          st.sel=box&&t>=2?'R':'D';
          st.thr=t<2.94?.1+.72*x:0;
          st.rpm=st.vehicle?.ev?st.v*210:800+x*(st.vehicle?.diesel?2450:3650);
          if(box){st.manual=true;st.clutch=t<1?.46:1;st.slipRPM=t<1?1550:0;}
          if(snow&&i>=54&&i<108&&i%6===0)a.splash(.036,15,true,t,-1);
          if(storm&&i===36)a.thunder(0,59,st,true,t);
          w.update(st,wx.w,1/60,()=>0,()=>0);
          if(name==='worn')Object.assign(st,{bearingKnock:.82,beltDrive:.43});
          if(name==='steam'||name==='mute')Object.assign(st,{steam:.22,oilSmoke:.68,fluidCoolantRate:.22});
          if(name==='rim'||name==='mute'){w.wheels[0].metalRub=.83;w.wheels[0].missing=true;}
          if(name==='pothole'||name==='bump-stop'||name==='mute'){
            w.contacts.fill(0);w.scrub.fill(0);st.studs=false;
            if(i===45||i===132){
              st.roadHits=[null,null,null,null];
              st.roadHits[i===45?0:3]={kind:name==='pothole'?'pit':'stop',level:.85};
            }
          }
          if(name==='bearing'){
            st.casings=[{bearingNoise:.6+.3*Math.sin(3*t)}];
            w.contacts.fill(0);w.scrub.fill(0);st.studs=false;
          }
          if(brake){
            w.contacts.fill(0);w.scrub.fill(0);st.studs=false;
            st.brakes=[{pressure:name==='caliper'?0:.42,wear:name==='pads'?.93:0,
              damage:0,temperature:160,bind:name==='caliper'?.6:0,
              judder:name==='disc'?.66*Math.sin(2*Math.PI*7*t):0}];
          }
          a.update(st,w,!engine,1/60,t,wx);
        }
        const audio=await ac.startRendering(),bytes=new Uint8Array(audio.length*4);
        const data=new DataView(bytes.buffer);
        let peak=0,energy=0,delta=0;
        for(let k=0;k<2;k++){
          const d=audio.getChannelData(k);
          for(let i=0;i<d.length;i++){
            const v=d[i],fade=Math.min(1,i/1200,(d.length-1-i)/1200);
            peak=Math.max(peak,Math.abs(v));energy+=v*v;
            if(i)delta+=(v-d[i-1])**2;
            if(save)data.setInt16(i*4+2*k,Math.round(v*fade*32767),true);
          }
        }
        let raw='';
        if(save&&index<9)for(let i=0;i<bytes.length;i+=16384)
          raw+=String.fromCharCode(...bytes.subarray(i,i+16384));
        clips.push({name,peak,rms:Math.sqrt(energy/(2*audio.length)),roughness:delta/(energy||1),pcm:btoa(raw)});
      }
      return clips;
    }""", bool(output))
    page.close()
    for clip in clips:
        print("{name:13s} peak {peak:.5f} RMS {rms:.5f} delta/energy {roughness:.5f}".format(**clip))
        if clip["name"] == "mute":
            assert clip["peak"] == 0
        else:
            assert 0 < clip["rms"] < clip["peak"] < 1
    assert abs(clips[10]["rms"] - clips[0]["rms"]) > .0001
    assert clips[6]["roughness"] < .12
    assert clips[6]["roughness"] < clips[7]["roughness"]
    if output:
        pcm = b"".join(base64.b64decode(c["pcm"]) for c in clips)
        assert len(pcm) == 24000 * 36 * 4
        with wave.open(str(output), "wb") as wav:
            wav.setparams((2, 2, 24000, 0, "NONE", "NONE"))
            wav.writeframes(pcm)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    parser.add_argument("--wav", type=Path)
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), LocalFiles) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=args.chromium)
                render(browser, f"http://127.0.0.1:{server.server_port}/", args.wav)
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
