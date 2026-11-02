# T-0419 evidence metadata correction

- PC 1280/1440 captures and measurements (pc-*.png, run-result.json, harness.log) were produced by harness/run.mjs on the **file://** origin (pathToFileURL of harness/dist/index.html). They were not served over http. Any record that says `http://127.0.0.1/index.html` is wrong; the actual origin is file://. The captures were not retaken; the bytes and measurements are unchanged.
- The E01 proof (setup-proof.json, setup-proof.log, setup-proof.exit=0) is also on file://, at PC 1280.
- Unit evidence: tests.log / tests.exit=0 (226 passed, 3 skipped) at 72331046. This is the passing log, and the suite was not rerun. The failing log base-counterexample.log (exit 1) is the base-commit counterexample only.
- Source unchanged from 72331046, so no new tsc.exit or eslint.exit was written.
