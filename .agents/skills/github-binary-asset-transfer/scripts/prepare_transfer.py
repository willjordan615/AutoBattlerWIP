#!/usr/bin/env python3
"""Prepare verified, independently transferable base64 chunks of one binary asset."""
import argparse
import base64
import hashlib
import json
from pathlib import Path


def git_blob_sha(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode("ascii") + data).hexdigest()


def describe(data):
    return {
        "bytes": len(data),
        "base64_length": 4 * ((len(data) + 2) // 3),
        "git_blob_sha": git_blob_sha(data),
        "sha256": hashlib.sha256(data).hexdigest(),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path)
    parser.add_argument("--chunk-bytes", type=int, default=3000)
    parser.add_argument("--part", type=int, help="print only the complete base64 of this zero-based part")
    args = parser.parse_args()
    if args.chunk_bytes <= 0 or args.chunk_bytes % 3:
        parser.error("--chunk-bytes must be positive and divisible by three")
    data = args.file.read_bytes()
    parts = [data[i:i + args.chunk_bytes] for i in range(0, len(data), args.chunk_bytes)] or [b""]
    if args.part is not None:
        if not 0 <= args.part < len(parts):
            parser.error("--part is outside the manifest")
        print(base64.b64encode(parts[args.part]).decode("ascii"))
        return
    manifest = {"filename": args.file.name, **describe(data), "chunk_bytes": args.chunk_bytes,
                "parts": [{"index": i, **describe(part)} for i, part in enumerate(parts)]}
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()
