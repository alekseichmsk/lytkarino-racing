"""Measure the actual WebGL scatter on a black background, independently of scene lighting."""
from pathlib import Path
import argparse
from playwright.sync_api import sync_playwright


def verify(browser, version):
    page = browser.new_page()
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    root = Path(__file__).resolve().parents[1]
    for script in ("lib/three.r149.min.js", "weather.js", "road-air.js"):
        page.add_script_tag(path=root / script)
    result = page.evaluate("""version=>{
      const T=THREE,canvas=document.createElement('canvas'),context=canvas.getContext(version);
      if(!context)throw Error(version+' unavailable');
      const R=new T.WebGLRenderer({canvas,context}),S=new T.Scene(),C=new T.PerspectiveCamera(57,2,.1,120);
      S.fog=new T.Fog(0x779abe,25,100); C.position.y=1.36; C.lookAt(0,.82,13);
      const width=320,height=160,frame=new T.WebGLRenderTarget(width,height);
      R.setSize(width,height);R.setRenderTarget(frame);
      const three=fn=>Array.from({length:3},fn);
      const U={roofPose:{value:three(()=>new T.Vector4(0,0,1,0))},
        roofSize:{value:three(()=>new T.Vector3(0,0,0))},beamPose:{value:new T.Vector4(0,0,0,1)},
        beamStrength:{value:1},highBeam:{value:0},lampHealth:{value:new T.Vector4(1,1,1,1)},
        cityFill:{value:.3},streetLamps:{value:0},streetMap:{value:null},streetOrigin:{value:new T.Vector2()}};
      const air=RoadAir.create(T,S,true,{},U);
      const s={x:0,z:0,v:0,h:0,flurry:1,blizzard:1};
      const pixels=new Uint8Array(width*height*4);
      function read(mask,hi=0){
        U.highBeam.value=hi;U.beamStrength.value=hi?1.48:1;
        U.lampHealth.value.set(mask&1,mask>>1,1,1);
        air.render(3,s,false,0);R.render(S,C);
        R.readRenderTargetPixels(frame,0,0,width,height,pixels);
        const total=[0,0];
        for(let i=0;i<width*height;i++)total[+(i%width>=width/2)]+=pixels[i*4+1];
        return total;
      }
      const dark=read(0),left=read(1),right=read(2),low=read(3),high=read(3,1),calls=R.info.render.calls;
      U.roofSize.value[0].set(200,200,10);
      const covered=read(3,1);
      U.roofSize.value[0].set(0,0,0);
      const car={x:0,z:5,v:13,h:0};
      for(let i=0;i<40;i++){car.z+=car.v/60;air.step(3,1/60,s,[car],{sample:()=>.07},0);}
      const powder=read(0),draws=R.info.render.calls;
      return {dark,left,right,low,high,covered,calls,powder,draws};
    }""", version)
    print(version, result, flush=True)
    assert not errors, errors[:2]
    black, left, right = (result[k] for k in ("dark", "left", "right"))
    assert left[0] - black[0] > left[1] - black[1] > 0
    assert right[1] - black[1] > right[0] - black[0] > 0
    assert sum(result["high"]) > sum(result["low"]) > max(sum(left), sum(right)) > sum(black) > 0
    assert sum(result["covered"]) == 0
    assert sum(result["powder"]) > sum(black)
    assert result["calls"] == 1 and result["draws"] == 2
    page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=parser.parse_args().chromium,
            args=["--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
        for version in ("webgl2", "webgl"):
            verify(browser, version)
        browser.close()
