# Third-party credits

Docket's own code is not covered here. This lists third-party software that Docket ships to students' browsers outside the normal JavaScript bundle, or that needs a credit. Ordinary npm dependencies and their licences are recorded in `package-lock.json`.

## Homework scanner

Docket's scanner (camera, review, filters, PDF) is Docket's own code in `src/components/scan` and `src/lib/scan`. It uses:

- **scanic** 1.8.0 (npm `scanic`), MIT, © 2025 marquaye, https://github.com/marquaye/scanic. Its WASM edge detector draws the live page outline.
- **scanic-ml** (DocCornerNet corner model, `doccornernet_lean.ort`, and its detector script), MIT, © 2025 marquaye. Served from `public/vendor/scanic-ml`. It finds the page corners in the photo that was taken.
- **ONNX Runtime Web** (`ort-wasm-simd-threaded.*`, bundled by scanic-ml), MIT, © Microsoft Corporation, https://github.com/microsoft/onnxruntime. It runs the corner model on the phone.

Nothing is uploaded: detection, flattening, filters and the PDF all run on the student's device.
