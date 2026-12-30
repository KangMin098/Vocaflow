#!/bin/bash
# art-src/game/friend-books-b/run2.sh <섬> <이름> — 둘째 책 한 권을 그리고 바로 webp 로 낸다
cd "$(dirname "$0")"; python gen2.py $1 $2 && python deliver2.py $1 $2
