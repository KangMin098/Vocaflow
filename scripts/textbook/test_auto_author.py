"""Offline adapter tests. The subprocess is simulated, including native JSONL framing."""
from __future__ import annotations

from copy import deepcopy
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))
import auto_author as authoring
import auto_pipeline as pipeline


SPEC = dict(topic="교내 정원", grade="중1", level="기초", count=1)
HEADER = dict(title="가", goal="나", teach="다", follow="라")
SLOTS = ("1-1", "1-2", "1-A", "1-B")


def row(identifier, length=54):
    return dict(
        sentences=["First " + identifier + ".", "Next " + " ".join(["word"] * (length - 3)) + "."],
        best="Best " + identifier, narrow="Part " + identifier, unsupported="Another " + identifier,
        best_reason="근거 설명", narrow_reason="부분 설명", unsupported_reason="비해당 설명",
        evidence=1,
    )


def fixture(count=1):
    return {"headers": {str(i + 1): HEADER.copy() for i in range(count)},
            "tasks": {f"{i+1}-{slot}": row(f"item{chr(97+4*i+j)}")
                      for i in range(count) for j, slot in enumerate(("1", "2", "A", "B"))}}


def events(data):
    return [
        dict(type="thread.started", thread_id="session-1"),
        dict(type="turn.started"),
        dict(type="item.completed", item=dict(type="agent_message", text=json.dumps(data))),
        dict(type="turn.completed"),
    ]


def wire(lines):
    return b"".join(json.dumps(x).encode() + b"\n" for x in lines)


class TestAutoAuthor(unittest.TestCase):
    def setUp(self):
        native = patch.object(authoring, "_native", return_value="codex")
        proc = patch.object(authoring.subprocess, "run")
        self.run_cli = proc.start()
        native.start()
        self.addCleanup(native.stop)
        self.addCleanup(proc.stop)
        self.respond(fixture())

    def respond(self, data):
        self.run_cli.return_value = subprocess.CompletedProcess([], 0, stdout=wire(events(data)))

    def test_native_transport_and_hash_contract(self):
        evidence = []
        captured = {}

        def fake(cmd, **args):
            self.assertFalse(args["shell"])
            self.assertEqual(cmd[:2], ["codex", "exec"])
            self.assertEqual(cmd[-1], "-")
            self.assertEqual(cmd[cmd.index("--sandbox") + 1], "read-only")
            for opt in ("--skip-git-repo-check", "--ephemeral", "--json", "--ignore-user-config"):
                self.assertIn(opt, cmd)
            self.assertIn("shell_tool", cmd)
            self.assertNotIn("OPENAI_API_KEY", args["env"])
            self.assertNotIn("TEST_CREDENTIAL", args["env"])
            self.assertNotIn("TEST_CREDENTIAL", args["input"].decode())
            self.assertIn(SPEC["topic"], args["input"].decode())
            self.assertNotIn(SPEC["topic"], str(cmd))
            self.assertEqual(args["stderr"], subprocess.DEVNULL)
            self.assertEqual(list(args["cwd"].iterdir()), [])
            schema = Path(cmd[cmd.index("--output-schema") + 1])
            fields = json.loads(schema.read_bytes())["properties"]
            self.assertEqual(set(fields["tasks"]["required"]), set(SLOTS))
            self.assertFalse(fields["tasks"]["additionalProperties"])
            self.assertEqual(fields["headers"]["required"], ["1"])
            captured.update(cwd=args["cwd"], schema=schema, prompt=args["input"])
            return self.run_cli.return_value

        self.run_cli.side_effect = fake
        with patch.dict(os.environ, {"OPENAI_API_KEY": "TEST_CREDENTIAL", "TEST_CREDENTIAL": "test"}):
            result = authoring.author(SPEC, on_proof=evidence.append)
        self.assertFalse(captured["cwd"].exists())
        self.assertFalse(captured["schema"].exists())
        self.assertEqual(len(evidence), 1)
        proof = evidence[0]
        pipeline.verify_generation(result, proof)
        self.assertEqual(proof["targets"], list(SLOTS))
        self.assertEqual(proof["session"], "session-1")
        self.assertEqual(proof["stdout_sha256"], hashlib.sha256(self.run_cli.return_value.stdout).hexdigest())
        self.assertEqual(proof["prompt_sha256"], hashlib.sha256(captured["prompt"]).hexdigest())
        self.assertEqual(pipeline.inspect(SPEC, result), {})
        for key, task in pipeline.tasks(result):
            self.assertEqual(set(task), {"text", "prompt", "answer", "why"})
            passage, *options = task["text"].splitlines()
            match, quote = task["answer"].split("\n근거 예시 · ")
            self.assertEqual(match, options["ABC".index(match[0])].replace(". ", " · ", 1))
            self.assertTrue(passage.startswith(quote))
            self.assertEqual(task["why"].count("오답"), 2)
            self.assertEqual(task["prompt"], pipeline.PROMPT)

    def test_partial_repair_cannot_touch_other_items_or_headers(self):
        previous = authoring.author(SPEC)
        locked = deepcopy(previous)
        self.respond({"tasks": {"1-A": row("replacement")}})
        current = authoring.author(SPEC, previous, {"1-A": "오답 수정"})
        self.assertEqual(locked, previous)
        self.assertNotEqual(current[0]["a"], locked[0]["a"])
        self.assertEqual(current, [{**locked[0], "a": current[0]["a"]}])
        self.assertEqual(pipeline.inspect(SPEC, current), {})
        self.respond({"tasks": {"1-A": row("next"), "1-1": row("extra")}})
        with self.assertRaisesRegex(ValueError, "invalid_author_fields"):
            authoring.author(SPEC, previous, {"1-A": "오답 수정"})

    def test_multi_unit_repair_and_full_unit_header(self):
        spec = {**SPEC, "count": 3}
        self.respond(fixture(3))
        previous = authoring.author(spec)
        change = fixture()
        change["headers"]["1"]["title"] = "수정"
        change["tasks"]["2-B"] = row("revise")
        self.respond(change)
        current = authoring.author(spec, previous, {k: "수정 이유" for k in change["tasks"]})
        self.assertEqual(current[0]["title"], "수정")
        self.assertNotEqual(current[1]["b"], previous[1]["b"])
        self.assertEqual(current[1]["steps"], previous[1]["steps"])
        self.assertEqual(current[2], previous[2])
        self.assertEqual(current[1]["b"]["answer"][0], previous[1]["b"]["answer"][0])

    def test_all_levels_and_balanced_keys(self):
        for level, target in (("기초", 55), ("표준", 77), ("심화", 102)):
            spec = {**SPEC, "count": 3, "level": level}
            data = fixture(3)
            for i, key in enumerate(data["tasks"]):
                data["tasks"][key] = row("item" + chr(97 + i), target)
            self.respond(data)
            result = authoring.author(spec)
            self.assertEqual(pipeline.inspect(spec, result), {})
            keys = [q["answer"][0] for _, q in pipeline.tasks(result)]
            self.assertEqual([keys.count(k) for k in "ABC"], [4, 4, 4])
            for start in range(0, 12, 4):
                self.assertEqual(set(keys[start:start+4]), set("ABC"))
            self.assertIn(f"목표 {target}단어", self.run_cli.call_args.kwargs["input"].decode())

    def test_inspect_owns_repairs(self):
        obj = fixture()
        obj["tasks"]["1-A"] = row("short", 25)
        obj["tasks"]["1-B"] = obj["tasks"]["1-1"].copy()
        self.respond(obj)
        issues = pipeline.inspect(SPEC, authoring.author(SPEC))
        self.assertEqual(set(issues), {"1-A", "1-B"})
        self.run_cli.assert_called_once()

    def test_no_launch_on_invalid_request(self):
        for spec in [{**SPEC, "count": n} for n in (0, True, 13, 1.0)] + [
            {**SPEC, "grade": "초1"}, {**SPEC, "level": "특급"},
            {**SPEC, "secret": "token"}, {**SPEC, "topic": "정원\n중단"},
        ]:
            with self.assertRaises(ValueError):
                authoring.author(spec)
        with self.assertRaises(ValueError):
            authoring.author(SPEC, issues={"1-A": "수정"})
        self.run_cli.assert_not_called()

    def test_unknown_keys_rejected_before_launch(self):
        units = authoring.author(SPEC)
        for issues in (None, {}, {"2-1": "수정"}, {"1-a": "수정"}, {"1-A": ""}):
            with self.assertRaises(ValueError):
                authoring.author(SPEC, units, issues)
        self.run_cli.assert_called_once()

    def test_bad_structure_no_proof(self):
        for field, bad in [("evidence", 0), ("evidence", True), ("evidence", 4),
                           ("sentences", ["First. Next.", "End."]), ("best", "A. title"),
                           ("audio", "injected"), ("best_reason", "no Korean")]:
            obj = fixture()
            obj["tasks"]["1-1"][field] = bad
            self.respond(obj)
            with self.assertRaises(ValueError):
                authoring.author(SPEC, on_proof=lambda _: self.fail("Unexpected proof"))

    def test_tool_events_partial_turn_and_raw_content_rejected(self):
        lines = events(fixture())
        tool = dict(type="item.started", item={"type": "command_execution"})
        for raw in (wire(lines[:-1]), wire(lines[:2] + [tool] + lines[2:]),
                    wire(lines + lines), wire(lines[:2] + [lines[2]] + lines[2:]),
                    b'{"type":"thread.started","type":"error"}', b"not-json"):
            self.run_cli.return_value = subprocess.CompletedProcess([], 0, stdout=raw)
            with self.assertRaises((ValueError, RuntimeError)):
                authoring.author(SPEC, on_proof=lambda _: self.fail("Unexpected proof"))
        self.run_cli.return_value = subprocess.CompletedProcess([], 7, stdout=b"sensitive")
        with self.assertRaisesRegex(RuntimeError, "^codex_exit_7$"):
            authoring.author(SPEC)


if __name__ == "__main__":
    unittest.main()
