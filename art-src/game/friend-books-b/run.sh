#!/bin/bash
# art-src/game/friend-books-b/run.sh <섬> <이름> — 한 권을 그리고 바로 webp 로 낸다(C:/vf-raw 가 지워져도 잃지 않게)
cd "$(dirname "$0")"; python gen.py $1 $2 && python deliver.py $1 $2
