// Stable public engine API. Implementation lives in engine/.
// Keep this facade free of rules; browser, headless scripts, and tests share it.
export {CHASSIS,METRICS,BASE_WEIGHTS,ARENAS,WIDTH,ATTACK_TIMING,UTILITY_MOVE_SCALE,PROJECTILE_SPEED,PROJECTILE_RADIUS,HEIGHT,STEP,DURATION,morphologyTier,radiusOf,attackTimeScale} from './engine/config.js?v=engine-360-r11';
export {ATTACK_STAGES} from './engine/module-registry.js?v=engine-360-r11';
export {claimAttackEffect,applyRicochetSlide,resolveAttackModules} from './engine/effects.js?v=engine-360-r11';
export {rng,makeChassis,squadStatMultiplier,resolveResistance,stats} from './engine/stats.js?v=engine-360-r11';
export {distance,bound,clearLine,attackLine} from './engine/geometry.js?v=engine-360-r11';
export {targetScoreDetails,chooseTarget} from './engine/targeting.js?v=engine-360-r11';
export {steerAroundAllies} from './engine/navigation.js?v=engine-360-r11';
export {recentMovement,collisionStability,resolveCollision} from './engine/collision.js?v=engine-360-r11';
export {teamPercent,spawnSlots,spawn,placementGroups,placementDamage,resolvePlayerHP} from './engine/round.js?v=engine-360-r11';
export {meleeAttackTargets,attackWindup,startAttack,advanceAttack,attackMovementMultiplier} from './engine/combat.js?v=engine-360-r11';
export {measure} from './engine/telemetry.js?v=engine-360-r11';
export {advanceProjectiles} from './engine/projectiles.js?v=engine-360-r11';
export {positionScore,holdingOpportunity,cooperativeEngagement,encirclementContext,encirclementRisk} from './engine/positioning.js?v=engine-360-r11';
export {chooseMovement} from './engine/movement.js?v=engine-360-r11';
export {tacticalAssessment,utilityCooldown,disengageDirection} from './engine/utilities.js?v=engine-360-r11';
export {applyFollowthrough,advanceFollowthrough,followthroughDepth,resolveFollowthroughImpacts,finishFollowthrough} from './engine/followthrough.js?v=engine-360-r11';
export {tick} from './engine/loop.js?v=engine-360-r11';
