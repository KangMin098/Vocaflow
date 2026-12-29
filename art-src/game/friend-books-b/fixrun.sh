(ONLY="jot/1,jot/4,jot/5,jot/6,jot/7,jot/8,jot/9,jot/10,jot/11,jot/12" python gen.py 5 jot && python deliver.py 5 jot) > fxr-jot.log 2>&1 &
(ONLY="wem/13,wem/9,wem/10,wem/11" python gen.py 5 wem && python deliver.py 5 wem) > fxr-wem.log 2>&1 &
(ONLY="kol/10,kol/13" python gen.py 5 kol && python deliver.py 5 kol) > fxr-kol.log 2>&1 &
(ONLY="zun/7,zun/11,zun/14" python gen.py 5 zun && python deliver.py 5 zun) > fxr-zun.log 2>&1 &
(ONLY="tob/6,tob/10,tob/13" python gen.py 5 tob && python deliver.py 5 tob) > fxr-tob.log 2>&1 &
(ONLY="vox/11,vox/12,vox/13,vox/14" python gen.py 6 vox && python deliver.py 6 vox) > fxr-vox.log 2>&1 &
(ONLY="wim/11,wim/14" python gen.py 6 wim && python deliver.py 6 wim) > fxr-wim.log 2>&1 &
(ONLY="gav/15" python gen.py 6 gav && python deliver.py 6 gav) > fxr-gav.log 2>&1 &
(ONLY="ren/11" python gen.py 6 ren && python deliver.py 6 ren) > fxr-ren.log 2>&1 &
(ONLY="lum/10,lum/11,lum/14" python gen.py 6 lum && python deliver.py 6 lum) > fxr-lum.log 2>&1 &
wait
