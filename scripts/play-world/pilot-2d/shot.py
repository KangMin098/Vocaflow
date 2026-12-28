import sys,base64,subprocess,os,time
from playwright.sync_api import sync_playwright
# python shot.py <film.html> mp4 <나올.mp4> | python shot.py <film.html> sheet <나올.jpg> 때 때 …
page,mode,out=sys.argv[1:4]; ts=[float(x) for x in sys.argv[4:]]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--allow-file-access-from-files'])
    g=b.new_page(viewport={'width':1280,'height':800}); g.on('console',lambda m:('readback' in m.text or 'Driver' in m.text) or print(m.text[:900])); g.on('pageerror',lambda e:print('ERR',str(e)[:600]))
    g.goto('file://'+os.path.abspath(page)); g.wait_for_function('window.ready||window.err',timeout=120000)
    e=g.evaluate('window.err'); 
    if e: print(e); sys.exit(1)
    grab=lambda n:base64.b64decode(g.evaluate("(n)=>{seek(n);return document.querySelector('canvas').toDataURL('image/jpeg',.94)}",n).split(',')[1])
    t0=time.time()
    if mode=='sheet':
        import cv2,numpy as np
        ims=[cv2.imdecode(np.frombuffer(grab(round(t*30)),np.uint8),1) for t in ts]
        if len(ims)==1: cv2.imwrite(out,ims[0],[1,92])
        else:
            c=int(os.environ.get('C','3')); w=int(os.environ.get('W','640')); ims=[cv2.resize(i,(w,w*5//8),interpolation=cv2.INTER_AREA) for i in ims]
            while len(ims)%c: ims.append(ims[-1]*0)
            cv2.imwrite(out,np.vstack([np.hstack(ims[i:i+c]) for i in range(0,len(ims),c)]),[1,90])
    else:
        n=int(ts[0]) if ts else 288
        f=subprocess.Popen(['ffmpeg','-v','error','-y','-f','image2pipe','-c:v','mjpeg','-r','30','-i','-','-c:v','libx264','-preset','medium','-crf','17','-pix_fmt','yuv420p','-color_range','tv','-vf','scale=out_range=tv:out_color_matrix=bt709,format=yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE)
        for i in range(n): f.stdin.write(grab(i))
        f.stdin.close(); f.wait()
    print('sec',round(time.time()-t0,1),g.evaluate('info()')); b.close()
