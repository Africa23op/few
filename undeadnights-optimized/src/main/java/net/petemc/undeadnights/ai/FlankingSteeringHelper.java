package net.petemc.undeadnights.ai;

import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.World;
import net.petemc.undeadnights.util.ModTags;

import java.util.List;

/**
 * Lightweight tactical steering that prevents conga-line zombie clumping:
 *   1. Crowd separation penalty: repels zombies walking directly behind/inside another zombie.
 *   2. Player gaze flanking penalty: computes dot(playerLook, playerToMob); if zombie is inside
 *      the player's center view cone, applies a lateral flanking impulse so hordes encircle bases.
 * Runs staggered every 3 ticks per entity (O(1) math, zero A* recalculation overhead).
 */
public final class FlankingSteeringHelper {

    private FlankingSteeringHelper() {}

    public static void applyTacticalSteering(MobEntity mob, World world) {
        if (world.isClient() || ((mob.getId() + world.getTime()) % 3L) != 0L) {
            return;
        }
        LivingEntity target = mob.getTarget();
        if (!(target instanceof PlayerEntity player)) {
            return;
        }

        double distSq = mob.squaredDistanceTo(player);
        // Only apply close/mid-range flanking between 3 and 28 blocks
        if (distSq < 9.0 || distSq > 784.0) {
            return;
        }

        Vec3d mobPos = mob.getEntityPos();
        Vec3d steer = Vec3d.ZERO;

        // 1. Anti-conga crowd separation penalty (radius 1.7 blocks)
        Box crowdBox = mob.getBoundingBox().expand(1.7, 0.8, 1.7);
        List<Entity> neighbors = world.getOtherEntities(
                mob,
                crowdBox,
                other -> other.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)
        );

        int count = Math.min(neighbors.size(), 5);
        for (int i = 0; i < count; i++) {
            Vec3d diff = mobPos.subtract(neighbors.get(i).getEntityPos());
            double lenSq = diff.x * diff.x + diff.z * diff.z;
            if (lenSq > 0.001 && lenSq < 3.0) {
                double weight = 0.045 / Math.max(0.25, lenSq);
                steer = steer.add(diff.x * weight, 0.0, diff.z * weight);
            }
        }

        // 2. Player line-of-sight gaze penalty -> lateral flank steering
        Vec3d playerToMob = mobPos.subtract(player.getEntityPos());
        Vec3d flatToMob = new Vec3d(playerToMob.x, 0.0, playerToMob.z);
        double flatLenSq = flatToMob.lengthSquared();
        if (flatLenSq > 1.0) {
            Vec3d dirToMob = flatToMob.normalize();
            Vec3d playerLook = player.getRotationVector();
            Vec3d flatLook = new Vec3d(playerLook.x, 0.0, playerLook.z);
            if (flatLook.lengthSquared() > 0.01) {
                double dot = flatLook.normalize().dotProduct(dirToMob);
                // If zombie is directly in front of player's gaze (dot > 0.65), strafe around!
                if (dot > 0.65) {
                    // Deterministic left/right flank side based on entity ID parity
                    double sideSign = (mob.getId() & 1) == 0 ? 1.0 : -1.0;
                    Vec3d perpendicular = new Vec3d(-dirToMob.z * sideSign, 0.0, dirToMob.x * sideSign);
                    steer = steer.add(perpendicular.multiply(0.085));
                }
            }
        }

        if (steer.lengthSquared() > 0.0004) {
            Vec3d vel = mob.getVelocity();
            mob.setVelocity(vel.x + steer.x, vel.y, vel.z + steer.z);
        }
    }
}
