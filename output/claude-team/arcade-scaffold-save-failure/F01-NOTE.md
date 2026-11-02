# T-0430 F01 correction

- The failure copy is now neutral: "N개는 저장 결과를 확인하지 못했어요 · 복습 일정에 반영됐는지 알 수 없어요". It no longer claims the result was saved, and no longer claims that nothing was saved or applied. The recorder, server, retry and counting are unchanged.
- f01-base-counterexample.* is the same test run against the reviewed source (2d89ea475, via SCAFFOLD_SRC): 4 failed, exit 1. tests.log / tests.exit=0 is the passing log at the fix, 10/10, including the PC run.
- The PC captures pc-1280/1440-save-failed-notice.png were retaken because the text changed. The layout is unchanged: pc-*-measure.json is byte-identical (box 460 x 47.3, no clipping, no overflow).
- Metadata correction: the PC captures use a 1280x720 and 1440x720 viewport, not 900. That applies to both the original and the retaken captures.
