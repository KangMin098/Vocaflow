#!/bin/bash
cd "$(dirname "$0")"
P1=1 python -X utf8 gen-story.py l15-u4,l15-u5 2>&1 | grep -v -i deprec
echo P1BEND
