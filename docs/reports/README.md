# Verifying the printing workflow

Use disposable accounts and sample models on a local installation. The public prototype demonstrates UI transitions with simulated data.

| Check | What to verify |
| --- | --- |
| Authentication | A second account cannot access the first account's models, jobs or pause history. Check both HTTP and WebSocket access. |
| Model generation | Use a supported procedural model such as a chess knight. Confirm that the mesh opens in the preview and persists in model history. |
| Slicing | Slice the mesh with PrusaSlicer, inspect the layer preview and download the G-code. Confirm that missing slicer configuration produces a useful error. |
| Monitoring | Test a known sample frame and record the model version and confidence threshold. A simulated confidence value cannot measure detector accuracy. |
| Pause handling | Exercise concurrent detections and timeouts with a simulated OctoPrint endpoint. Check that one attempt is recorded per cycle and that unresolved attempts stay unconfirmed. |

Run the [component tests](../../README.md#tests-and-documentation) first. For a full software check, run `python tests/e2e_test.py` from the root with `requests` and `websockets` 14+ installed on a disposable local stack. The test creates accounts and a model.

## Deployment evidence

The [RLS predeployment review](RLS_FINAL_PREDEPLOYMENT_CHECK.md), [RLS verification](RLS_LIVE_VERIFICATION_REPORT.md) and [storage checks](SUPABASE_STORAGE_VERIFICATION_REPORT.md) describe earlier database and storage tests. Repeat these checks against a new environment before relying on the results.
