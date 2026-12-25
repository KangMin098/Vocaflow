# R16 재는 도구

말을 모르는 가상 아이로 앱의 듣기 활동을 잰다. 앱 코드를 읽기만 한다. Node 22.15 이상.

    SRC=<저장소>/apps/web/src OUT=/tmp/i1.json node --experimental-strip-types --no-warnings --import ./hook.mjs dump-island1.mjs
    SRC=<저장소>/apps/web/src OUT=/tmp/i2.json node --experimental-strip-types --no-warnings --import ./hook.mjs dump-island2.mjs
    python3 -I sim.py /tmp/i1.json /tmp/i2.json

화면이 보기를 섞게 되면 이 도구는 화면 대신 **섞는 함수를 거친 차례**를 받도록 고쳐야 한다.
