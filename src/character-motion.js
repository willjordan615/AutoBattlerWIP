// Shared character motion public API. Clip modules own authored poses; consumers import here.
export {ARMORY_LIMB_SHAPES,ARMORY_LEG_STANCES,armoryLimbPose,normalizeArmoryPose} from './character-motion/pose-library.js?v=2026-12-19-round-preparation-6118';
export {ARMORY_ACTION_POSES,ARMORY_ATTACK_VARIANTS,armoryAttackVariant} from './character-motion/action-poses.js?v=2026-12-19-round-preparation-6118';
export {ARMORY_MOBILITY_LABELS,ARMORY_MOBILITY_DURATION,sampleArmoryMobility} from './character-motion/mobility.js?v=2026-12-19-round-preparation-6118';
export {ARMORY_MOVEMENT_ATTACKS} from './character-motion/movement-attacks.js?v=2026-12-19-round-preparation-6118';
export {sampleHighFive} from './character-motion/clips/high-five.js?v=2026-12-19-round-preparation-6118';
export {sampleArmoryDefeat} from './character-motion/clips/defeat.js?v=2026-12-19-round-preparation-6118';
export {sampleArmoryEmote} from './character-motion/emotes.js?v=2026-12-19-round-preparation-6118';
export {ARMORY_CLIPS,armoryWarmPoses,sampleArmoryClip} from './character-motion/registry.js?v=2026-12-19-round-preparation-6118';
export {armoryMotionPose} from './character-motion/playback.js?v=2026-12-19-round-preparation-6118';
export {armoryRollTransform,armoryRollPoint,armoryBodyPoint,armoryUpperPoint,armoryGrip} from './character-motion/transforms.js?v=2026-12-19-round-preparation-6118';
