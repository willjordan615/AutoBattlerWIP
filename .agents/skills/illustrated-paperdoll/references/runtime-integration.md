# Runtime integration notes

The technique is based on the autobattler's illustrated Bruiser and Rogue implementations, rather than a conventional spritesheet. The original Bruiser used ten layers in a 96 × 160 WebP. The two rogues used nine parts per 96 × 120 atlas. Existing examples: `src/bruiser-paperdoll.js`, `src/rogue-paperdoll.js`, `src/standee-renderer.js`, `src/standee-art.js`, `src/browser/arena-renderer.js`, and `server/index.js`.

## Rig contract

See [binding art direction](../../../../docs/agent-guides/miniature-art-direction.md). Shared apparel is class-neutral; conspicuous ownership tint is independent of vanity colors.

A part has a source rectangle `[sx,sy,sw,sh]` in the atlas, destination rectangle `[x,y,w,h]` in local coordinates, and pivot `[px,py]` in local coordinates. Draw back-to-front. Apply a joint transform around the pivot and draw the source region at the destination. Keep a shared base/foot anchor, e.g. (48,96) in a 96 × 112 local canvas. Add transparent padding to the rendered frame when animated parts would extend outside it. Fit all rotated components; avoid cropping.

The included tool generates a neutral assembled preview and a JSON rig. Runtime animation is implemented by adapting that rig to the existing game; it is not automatically inferred from pixels.

Illustrative Canvas transform:

```js
function drawPart(ctx, atlas, part, angle = 0) {
  const [sx, sy, sw, sh] = part.source;
  const [x, y, w, h] = part.dest;
  const [px, py] = part.pivot;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.translate(-px, -py);
  ctx.drawImage(atlas, sx, sy, sw, sh, x, y, w, h);
  ctx.restore();
}
```

Group attached decorative equipment inside its limb transform. Whole-body bob/lean and facing flips are presentation only. Test idle/reduced motion, steps, and the existing timing of anticipation/release/recovery. Use a bounded per-team/per-appearance frame cache rather than full frame PNG sequences. The previous project used 25 pose indices including three cosmetic attack variations; adapt rather than requiring exactly 25 in other games.

## Second-generation articulated rigs

For the stylized redraw, use the simplest independently segmented rig supporting intended poses and modular cosmetics; the old twenty-part rig is an implementation example, not a required joint count. Follow [character animation](../../character-animation/SKILL.md) for authored key poses and playback. The retired `src/bruiser-v2-rig.js` in Git history is a concrete implementation: 20 regions, local 96 × 112 art space, separate held equipment, a hierarchical transform per component, and a shared weapon socket.

- Record actual source rectangles, neutral destinations, pivot coordinates and draw order after inspecting the extracted atlas. Never guess atlas coordinates from an unrelated design.
- Define parent relationships (torso → upper arm → forearm → equipment; hip → thigh → shin → boot). Overlap adjacent armor pieces enough to conceal joints throughout the intended motion. Draw nearer shoulder armor over the connection.
- Keep authored pose tables finite and interpolate joint parameters with per-transition timing and easing, not whole sprite images. Preserve existing animation timing and the common ground anchor; use separate secondary cloth motion and distinct silhouettes. Reuse reduced-motion, prewarming and cache contracts.
- Evaluate every frame for clipped limbs, disconnected joints and grip alignment; inspect both the enlarged assembled preview and actual mobile rendering. The v2 architecture alone does not establish that visual quality improved.
- Keep the previous skin available when comparing a redesign, with stable cosmetic-only weighting if appropriate. Use the resolved loaded appearance for both art and effect sockets, and preload the default portrait atlas.
- Test source rectangle bounds and overlap, independent equipment draw calls, finite transforms, socket alignment, stable cache identity and exact served bytes.

## Ownership and cosmetic identity

Use a presentation-only stable hash, for example:

```js
function chooseAppearance(actorId, matchSeed) {
  let n = (Number(matchSeed) ^ Math.imul(Number(actorId) + 1, 0x9e3779b1)) | 0;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return (n ^ (n >>> 16)) & 1;
}
```

This example is for two equal-probability variants with stable numeric IDs. Use a suitable stable ID for other engines. Pass the same appearance to every rendering path. When an afterimage has ambiguous identity, prefer an abstract trace over rendering the wrong cosmetic. Never draw from gameplay RNG.

## Delivery checklist

The prior integration initially fell back to vector artwork because the production HTTP allowlist omitted the two new WebP paths. Asset validity tests alone did not catch it. Ensure exact URLs return 200 with image/webp, compare bytes, check real browser decoding, and verify a newly rendered sprite is from the illustrated atlas. Do not loosen the server's general access policy. Keep the fallback for genuine load failure, and surface load problems in development diagnostics. If releasing, synchronize build/cache identifiers and inspect the deployed commit and live assets.
