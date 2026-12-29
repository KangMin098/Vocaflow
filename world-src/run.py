# world-src/run.py
# Blender 안에서 도는 입구. 직접 부르지 말고 node world-src/blender.mjs <명령> 으로 부른다.
#   env                      판·엔진·exporter 확인(RESULT 한 줄)
#   thing <낱말…|all>        낱말 물건 조립·렌더·glb·장부
#   pip                      핍 조립·리그·동작·glb·렌더
#   scene <id>               장면 자료 → 기계 검사 → 네 산출(glb 묶음 · 고정 렌더 · 2.5D 조각 · 카드)
#   selftest                 심은 결함에서 검사가 먼저 떨어지는지(스킬 §2)
#   (견본 시트는 node world-src/review/sheet.mjs — 그림 합치기만이라 Blender 밖)
import os
import sys
import traceback

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from lib import env  # noqa: E402


def main(argv):
    env.check_pinned()
    if not argv:
        print("명령이 없다", file=sys.stderr)
        return env.EXIT_ERR
    cmd, args = argv[0], argv[1:]
    import json
    if cmd == "env":
        import bpy
        print("RESULT " + json.dumps({"blender": bpy.app.version_string, "build_hash": env.build_hash(), "python": sys.version.split()[0]}))
        return env.EXIT_OK
    if cmd == "thing":
        from lib import things
        quick = "--quick" in args
        args = [a for a in args if a != "--quick"]
        words = things.all_words() if args == ["all"] else args
        results, failed = [], []
        for w in words:
            try:
                r = things.make_thing(w, renders="quick" if quick else True)
                results.append({"word": w, "verdict": r["verdict"], "tris": r["tris"], "glb": r["glb_bytes"], "secs": r["secs"]})
            except env.CheckFailed as e:
                failed.append(str(e))
                results.append({"word": w, "verdict": "FAIL"})
            print("RESULT " + json.dumps(results[-1], ensure_ascii=False), flush=True)
        if failed:
            print("불통과: " + " | ".join(failed), file=sys.stderr)
            return env.EXIT_CHECK
        return env.EXIT_OK
    if cmd == "ledger":
        from lib import ledger
        print("RESULT " + json.dumps({"rows": ledger.compile()}))
        return env.EXIT_OK
    if cmd == "pip":
        from lib import pip
        r = pip.make_pip(args)
        print("RESULT " + json.dumps(r, ensure_ascii=False))
        return env.EXIT_OK if r["verdict"] == "PASS" else env.EXIT_CHECK
    if cmd == "scene":
        from lib import scene
        r = scene.make_scene(args[0] if args else "island1.my-room", args[1:])
        print("RESULT " + json.dumps(r, ensure_ascii=False))
        return env.EXIT_OK if r["verdict"] == "PASS" else env.EXIT_CHECK
    if cmd == "selftest":
        from lib import selftest
        r = selftest.run()
        print("RESULT " + json.dumps(r, ensure_ascii=False))
        return env.EXIT_OK if r["verdict"] == "PASS" else env.EXIT_CHECK
    print(f"모르는 명령: {cmd}", file=sys.stderr)
    return env.EXIT_ERR


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    try:
        code = main(argv)
    except env.CheckFailed as e:
        print(f"검사 불통과: {e}", file=sys.stderr)
        code = env.EXIT_CHECK
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else env.EXIT_ERR
    except Exception:
        traceback.print_exc()
        code = env.EXIT_ERR
    sys.stdout.flush()
    sys.stderr.flush()
    os._exit(code)
