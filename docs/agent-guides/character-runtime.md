# Shared character runtime

Scoped instructions. Read the [root guide](../../AGENTS.md) and only the sections relevant to your task. Paths in prose are repository-relative.

## Current production presentation
- One illustrated character rig: `src/character-motion.js` is the stable public interface; `src/character-motion/` owns authored clips, pose primitives, shared transforms, interpolation, registry and playback. Edit individual clips under `src/character-motion/clips/`, and register through the existing catalog/sampler; `src/armory-renderer.js` assembles and caches those poses using the live catalog and body/facial customization. `src/standee-renderer.js` projects the same frames onto the arena, including portraits, defeat, ghosts and effects. `src/browser/animation-motion.js` supplies distance-driven gait, easing, bob and recoil only.
- The old chassis-specific renderers, pose indices, vector animation definitions and precomposed-pose playback are retired. Do not restore them. Git history retains them for archaeology. `miniature-frames.webp` and its fabric mask remain solely as source artwork for clipped held props and an art-quality comparison; never render those cells as complete fighters.
- Every human and bot uses the shared rig in Solo and Quick Play. Keep the shared character scale (90% of the previous illustrated size) and chassis ratios, collision geometry, timing, particles and seed-independent cosmetic rendering. Loading failure uses a simple team coin and class label; Classic token presentation remains independently selectable.

## Atlas loading and animation

- The shared Armory uses distance-driven gait, chassis-specific easing, semantic anticipation/recovery, and authored shape changes. Preserve shared pose/socket transforms, simulation timing, replay, full character animation in every graphics preset, regardless of reduced-motion preference, and bounded cache/prewarm behavior.

- Preload the shared base, apparel atlases, masks and prop source using exact loader URLs. Assemble live idle frames for portraits; static SVG menu art is the loading fallback. Optional faces and body families are loaded separately.

- Character presence: keep displacement-driven gait, small cosmetic recoil, weight shifts and settling. Use measured silhouettes and all appropriate hand/arm/leg drawings. Never create another renderer to add a clip.

- Reduced motion applies to camera travel, UI transitions and optional decorative effects only. Never route it into character clip playback, attack/cast poses, mobility, entrances, defeats or celebrations. Explicitly paused menus and static draft/result tableaux may still use static poses.
