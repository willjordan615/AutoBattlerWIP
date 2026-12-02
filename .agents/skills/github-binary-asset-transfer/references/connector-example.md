# Connector orchestration

After every chunk has a matching verified Git blob SHA, use the current branch head/tree and manifest from the actual file. The example is schematic: replace parameters with verified tool results, not guessed hashes. Use the connector's exact current schema.

```js
// repo, head, baseTree, manifest and verifiedPartShas are obtained in prior steps.
const paths = manifest.parts.map(p => ".asset-transfer/asset.part" + String(p.index).padStart(3, "0"));
const tempTree = await tools.mcp__GitHub__create_tree({
  repository_full_name: repo, base_tree_sha: baseTree,
  tree_elements: paths.map((path, i) => ({
    path, mode: "100644", type: "blob", sha: verifiedPartShas[i]
  }))
});
const detached = await tools.mcp__GitHub__create_commit({
  repository_full_name: repo, parent_sha: head,
  tree_sha: tempTree.result.sha, message: "Detached verified binary transfer"
});
// Never update a ref to detached.result.sha.
const parts = [];
for (const p of manifest.parts) {
  const r = await tools.mcp__GitHub__fetch_file({
    repository_full_name: repo, path: paths[p.index],
    ref: detached.result.sha, encoding: "base64"
  });
  if (r.result.sha !== p.git_blob_sha || r.result.encoding !== "base64") {
    throw Error("Wrong chunk " + p.index);
  }
  const encoded = r.result.content.replace(/\s/g, "");
  if (encoded.length !== p.base64_length ||
      (p.index < manifest.parts.length - 1 && encoded.includes("="))) {
    throw Error("Truncated or incorrectly padded chunk " + p.index);
  }
  parts.push(encoded);
}
const content = parts.join("");
if (content.length !== manifest.base64_length) throw Error("Wrong total length");
const asset = await tools.mcp__GitHub__create_blob({
  repository_full_name: repo, content, encoding: "base64"
});
if (asset.result.sha !== manifest.git_blob_sha) throw Error("Full asset mismatch");
// Use asset.result.sha in a new tree based on the real branch, not tempTree.
text({ verifiedAssetSha: asset.result.sha, bytes: manifest.bytes });
```

Batch fetches as supported; preserve order, and avoid printing chunk payloads back into model context during recombination. The detached commit only makes the verified fragments addressable through the base64-capable file endpoint. It is not a release or a branch.
