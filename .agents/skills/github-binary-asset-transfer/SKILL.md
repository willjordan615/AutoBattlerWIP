---
name: github-binary-asset-transfer
description: Reliably transfer generated binary assets from an offline processing workspace to GitHub when repository connectors cannot read the workspace filesystem. Use for WebP, PNG, audio, or other small binary assets, especially when direct base64 upload is too large or tool output truncates. Verify bytes before committing; do not use for secrets or unrelated data.
compatibility: Requires Python 3 in the source workspace and authorized GitHub connector access with create_blob, create_tree, create_commit, fetch_file (base64), and update_ref operations.
---
# Verified Binary Asset Transfer

This is a development-only workflow. It creates the exact original binary in GitHub without requiring a manual transfer, public file host, runtime base64 wrapper or a temporary branch deployment.

## Default batch route (v1.3)
For prepared arena collections, use the Stage B byte-transfer.jsonl and delivery-manifest.json produced by scripts/art/arena-pack.py. Execute the checked-in scripts/art/transfer-batch.code-mode.js routine with Files.read and GitHub.create_blob in the same connector execution. This direct bridge avoids the model carrying base64, validates every record against the approved manifest, skips identical committed assets, and verifies returned blob hashes. It was tested with 34 readable Foundry records and exact uploads of two assets. Keep chunked transfer below as fallback, not the default. Do not recreate transfer software in Stage C. 

## 1. Establish the source of truth

Read the actual source file in its own workspace. Validate its format and relevant dimensions or decodability before transfer. Record byte length, SHA-256, and Git blob SHA-1 (SHA-1 of the bytes prefixed with `blob <length>\0`). Git object identity differs from the plain SHA-1 of the file.

Use [prepare_transfer.py](scripts/prepare_transfer.py) to print the manifest and retrieve individual chunks. Example:

```sh
python scripts/prepare_transfer.py /path/to/asset.webp
python scripts/prepare_transfer.py /path/to/asset.webp --part 0
```

If the complete base64 fits the connector and can be passed intact from a trusted byte-reading tool, use a single `create_blob` call and compare its returned SHA to the source manifest. Prefer this direct route. Do not reconstruct the binary from a thumbnail, image preview or incomplete base64.

## 2. Transfer in verified chunks when necessary

- The helper defaults to 3,000 raw bytes per chunk (4,000 base64 characters for every full chunk). Chunk size must be divisible by three so only the final chunk may have base64 padding. Use smaller chunks if a tool truncates output. Retrieve exact data from the helper, not a guessed or retyped encoding.
- For each zero-based part, submit its complete base64 via GitHub `create_blob` with `encoding: "base64"`. Compare the returned blob SHA with that part's locally computed Git blob SHA. On a mismatch, stop and retransmit only that part. Preserve order and record the verified SHAs.
- Never put unverified parts or a partial binary on the live branch. Do not expose private credentials, files beyond the authorized asset, or temporary data through public hosts.
- If the connector's generic Git blob fetch rejects binary as non-UTF-8, use the detached-commit route below. This was the successful path for the 13,346-byte Bruiser v2 WebP.

## 3. Recover the parts inside one connector execution

Fetch the current authorized branch head and its tree SHA. Create a temporary Git tree based on that tree, adding paths such as `.asset-transfer/asset.part000` using the verified segment blob SHAs. Create a detached commit with the current head as parent. Do NOT create or move a branch/tag ref to the detached commit: doing so can trigger CI or deployment. No temporary part files should ever appear in the final branch tree.

Within a single connector execution, read each ordered part via `fetch_file` with the detached commit SHA as `ref` and `encoding: "base64"`. Validate each returned SHA and expected encoded length after removing whitespace. Concatenate the complete strings in manifest order; only the final part may contain padding. Check total encoded length against the manifest, then call `create_blob` once with the complete string and `encoding: "base64"`.

Compare its returned SHA with the original full Git blob SHA. If it differs, stop. This comparison establishes byte identity for the intended asset. Do not pass individual chunks through a generic binary fetch endpoint that only supports UTF-8. Do not print base64 in user-facing messages or commit it as text.

See [connector example](references/connector-example.md) for the exact orchestration.

## 4. Integrate and release

Build the final tree from the latest real branch tree (not the detached transfer tree), inserting the verified complete blob SHA at the intended asset path and including only relevant code, tests and documentation. Check branch head again before committing; if it changed, reconcile rather than forcing an update. Create the release commit and advance the branch with an expected-SHA lease.

Read back the committed asset metadata and compare the blob SHA. Where practical, check SHA-256, format, dimensions and exact served bytes in automated tests. Synchronize client cache identifiers when the project requires it, and inspect the deployment for the exact commit. Report observed test, deployment and visual verification status separately.

If the final create_blob request itself is rejected for size, do not imply success: use a supported direct binary upload mechanism, or return the finished artifact and explain the remaining limitation. Splitting the transfer does not remove the final endpoint size limit.

## Definition of done

The real branch contains the intended complete binary with the exact source Git blob hash, no transfer fragments, and the associated integration. The live build and visual/audio result are separate verification steps.
