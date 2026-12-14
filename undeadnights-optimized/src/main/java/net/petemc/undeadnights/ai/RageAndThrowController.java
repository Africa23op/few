package net.petemc.undeadnights.ai;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.SpawnReason;
import net.minecraft.entity.mob.CreeperEntity;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Vec3d;
import net.petemc.undeadnights.sound.UndeadNightsSounds;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Implements two endgame horde escalation mechanics (Block 2.1 & Block 3):
 * 1. Horde Rage ("Ярость орды"): builds when zombies cannot reach the player for >12 seconds;
 *    when full (with random chance so some nights are calmer), triggers staggered screams
 *    spaced across multiple zombies and calls a reinforcement wave.
 * 2. Ballistic Creeper Throw: Brutes/Mutants launch a creeper on a true ballistic arc toward
 *    walls or roofs; thrown creepers ignite immediately upon touching a wall or floor.
 */
public final class RageAndThrowController {

    private static final int RAGE_MAX = 240; // ~12 seconds of blocked pursuit
    private static final double GRAVITY = 0.08D;

    private static final Map<UUID, Integer> PLAYER_RAGE_METER = new ConcurrentHashMap<>();
    private static final Map<UUID, Boolean> THROWN_CREEPERS = new ConcurrentHashMap<>();
    private static final List<PendingScream> PENDING_SCREAMS = new java.util.concurrent.CopyOnWriteArrayList<>();

    private record PendingScream(UUID entityUuid, long triggerTick) {}

    private RageAndThrowController() {}

    /**
     * Updates Horde Rage for a player when active horde zombies are stalled.
     * @return true if Horde Rage triggered a scream + reinforcement call.
     */
    public static boolean tickHordeRage(
            ServerWorld world,
            ServerPlayerEntity player,
            List<? extends MobEntity> nearbyHordeMobs,
            int dayNumber
    ) {
        if (world.isClient()) {
            return false;
        }

        // Drain any scheduled staggered screams
        long now = world.getTime();
        if (!PENDING_SCREAMS.isEmpty()) {
            for (PendingScream pending : PENDING_SCREAMS) {
                if (now >= pending.triggerTick()) {
                    PENDING_SCREAMS.remove(pending);
                    var ent = world.getEntity(pending.entityUuid());
                    if (ent instanceof LivingEntity living && living.isAlive()) {
                        playRageScream(world, living);
                    }
                }
            }
        }

        if (world.isDay() || nearbyHordeMobs.isEmpty()) {
            PLAYER_RAGE_METER.put(player.getUuid(), 0);
            return false;
        }

        boolean stalled = nearbyHordeMobs.stream().anyMatch(m -> m.getNavigation().isIdle() && m.squaredDistanceTo(player) > 36.0);
        int rage = PLAYER_RAGE_METER.getOrDefault(player.getUuid(), 0);
        // Server ticks this every 20 ticks -> +20 progress per stalled second (triggers around ~12s)
        rage = stalled ? Math.min(RAGE_MAX, rage + 20) : Math.max(0, rage - 30);
        PLAYER_RAGE_METER.put(player.getUuid(), rage);

        if (rage < RAGE_MAX) {
            return false;
        }

        PLAYER_RAGE_METER.put(player.getUuid(), 0);
        // Block 3 rule: chance that Horde Rage won't trigger every single wave
        if (world.getRandom().nextFloat() > 0.70F) {
            return false;
        }

        // Staggered zombie screams across up to 4 zombies spaced by ~1 second
        int screamers = Math.min(4, nearbyHordeMobs.size());
        for (int i = 0; i < screamers; i++) {
            MobEntity screamer = nearbyHordeMobs.get(i);
            if (i == 0) {
                playRageScream(world, screamer);
            } else {
                PENDING_SCREAMS.add(new PendingScream(screamer.getUuid(), now + (i * 20L)));
            }
        }
        return true;
    }

    private static void playRageScream(ServerWorld world, LivingEntity source) {
        world.playSound(
                null,
                source.getX(),
                source.getY(),
                source.getZ(),
                UndeadNightsSounds.HORDE_SCREAM,
                SoundCategory.HOSTILE,
                2.5F,
                0.85F + world.getRandom().nextFloat() * 0.25F
        );
    }

    /**
     * Spawns and throws a Creeper along a ballistic arc toward a target wall/rooftop.
     */
    public static void launchCreeperBallistic(ServerWorld world, MobEntity thrower, BlockPos targetTopPos) {
        if (world.isClient()) return;
        CreeperEntity creeper = EntityType.CREEPER.create(world, SpawnReason.MOB_SUMMONED);
        if (creeper == null) return;

        Vec3d start = thrower.getEntityPos().add(0.0, 1.8, 0.0);
        Vec3d target = Vec3d.ofCenter(targetTopPos);
        double flightTicks = 28.0D;

        double vx = (target.x - start.x) / flightTicks;
        double vz = (target.z - start.z) / flightTicks;
        double vy = ((target.y - start.y) + 0.5D * GRAVITY * flightTicks * flightTicks) / flightTicks;

        creeper.refreshPositionAndAngles(start.x, start.y, start.z, thrower.getYaw(), 0.0F);
        creeper.setVelocity(vx, Math.min(1.45D, vy), vz);
        THROWN_CREEPERS.put(creeper.getUuid(), Boolean.TRUE);
        world.spawnEntity(creeper);
    }

    public static void tickThrownCreeperImpact(CreeperEntity creeper) {
        if (!THROWN_CREEPERS.containsKey(creeper.getUuid())) {
            return;
        }
        if (creeper.isOnGround() || creeper.horizontalCollision) {
            THROWN_CREEPERS.remove(creeper.getUuid());
            creeper.ignite();
        }
    }
}
