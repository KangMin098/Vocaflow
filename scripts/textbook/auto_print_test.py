"""Technical print fixtures only. Run python -B scripts/textbook/auto_print_test.py."""
import hashlib
import tempfile
import unittest
from pathlib import Path

from auto_print import render


def fixture(n=1):
    spec = {"topic": "학교와 지역의 환경 활동", "level": "표준", "grade": "중2", "count": n}

    def task(name, size):
        start = f"During our {name} project, we compared two plans for the library."
        rest = " ".join(["more"] * (size - len(start.split()) - 3))
        return {
            "text": (f"{start} They need {rest} time.\nA. Plans for the library"
                     "\nB. A musician’s guide to a school concert\nC. The seasons of the South Pacific"),
            "prompt": "글 전체에 가장 알맞은 제목의 기호를 쓰고, 선택을 뒷받침하는 본문 한 문장을 그대로 인용하세요.",
            "answer": "A · Plans for the library\n근거 예시 · " + start,
            "why": f"교사용기록{ name } · 두 계획을 비교한다. B의 음악회와 C의 계절은 언급하지 않는다."
        }

    units = [
        dict(id=22, title=f"계획과 비교 {i}", goal="목표기록 · 문단의 중심 생각을 파악한다.",
             teach="학생안내 · 두 계획이 공유하는 내용을 생각한다.",
             follow="후속기록 · 근거 문장을 살핀다.",
             steps=[task(f"practice{i}", 45), task(f"other{i}", 115)],
             a=task(f"first{i}", 115), b=task(f"second{i}", 70))
        for i in range(n)
    ]
    return spec, units


class PrintTests(unittest.TestCase):
    def test_forms_and_digests(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            result = render(*fixture(3), folder)
            self.assertEqual(set(result), {k + ext for k in ("student", "teacher", "a", "b")
                                           for ext in (".html", ".pdf")})
            self.assertEqual(result, {p.name: hashlib.sha256(p.read_bytes()).hexdigest()
                                      for p in folder.iterdir()})
            for k, size in {"student": 6, "teacher": 12, "a": 3, "b": 3}.items():
                page = (folder / (k+".html")).read_text(encoding="utf8")
                self.assertTrue((folder / (k+".pdf")).read_bytes().startswith(b"%PDF-"))
                self.assertEqual(page.count("<section>"), size)
                for token in ("A · Plans", "정답", "해설", "근거 예시", "후속기록", "교사용기록"):
                    self.assertEqual(token in page, k == "teacher")
                for token in ("학생안내", "목표기록", "practice2", "other1"):
                    self.assertEqual(token in page, k in ("student", "teacher"))
                for token, role in (("first1", "a"), ("second2", "b")):
                    self.assertEqual(token in page, k in (role, "teacher"))
            with self.assertRaises(ValueError):
                render(*fixture(), folder)

    def test_bad_inputs(self):
        with tempfile.TemporaryDirectory() as tmp:
            spec, units = fixture()
            with self.assertRaises(ValueError):
                render({**spec, "count": 2}, units, tmp)
            units[0]["steps"][0]["text"] = "No choices"
            with self.assertRaises(ValueError):
                render(spec, units, tmp)
            self.assertEqual(list(Path(tmp).iterdir()), [])

    def test_no_partial_output_on_disclosure_or_overflow(self):
        with tempfile.TemporaryDirectory() as tmp:
            spec, units = fixture()
            units[0]["a"]["prompt"] += "\n" + units[0]["b"]["why"]
            with self.assertRaisesRegex(RuntimeError, "answer material"):
                render(spec, units, tmp)
            self.assertEqual(list(Path(tmp).iterdir()), [])
            spec, units = fixture()
            units[0]["teach"] = "이 문장은 지면 초과 시험을 위한 긴 문구입니다. " * 70
            with self.assertRaisesRegex(RuntimeError, "layout overflow"):
                render(spec, units, tmp)
            self.assertEqual(list(Path(tmp).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
