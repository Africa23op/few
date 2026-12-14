package net.petemc.undeadnights.effect;

import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.effect.StatusEffect;
import net.minecraft.entity.effect.StatusEffectCategory;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.petemc.undeadnights.UndeadNights;
import net.petemc.undeadnights.casts.UndeadNightsExtendedPlayer;
import org.jetbrains.annotations.NotNull;

import java.util.List;

public class StrongLureHordeMobsEffect extends StatusEffect {

    public StrongLureHordeMobsEffect(StatusEffectCategory statusEffectCategory, int color) {
        super(statusEffectCategory, color);
    }

    private static void setPlayerAsTargetForNearbyHordeMobs(ServerWorld level, ServerPlayerEntity player) {
        if (UndeadNights.serverState == null || UndeadNights.serverState.spawnedHordeMobs.isEmpty()) {
            return;
        }
        final Vec3d pos = player.getEntityPos();
        final Box searchArea = new Box(
                pos.x - 15.0D, pos.y - 15.0D, pos.z - 15.0D,
                pos.x + 15.0D, pos.y + 15.0D, pos.z + 15.0D
        );

        List<Entity> nearby = level.getOtherEntities(
                player,
                searchArea,
                entity -> UndeadNights.serverState.spawnedHordeMobs.containsKey(entity.getUuid())
        );

        for (int i = 0; i < nearby.size(); i++) {
            if (nearby.get(i) instanceof MobEntity mob) {
                mob.setTarget(player);
            }
        }
    }

    @Override
    public boolean applyUpdateEffect(ServerWorld pWorld, @NotNull LivingEntity pLivingEntity, int pAmplifier) {
        if (!pWorld.isClient() && pLivingEntity instanceof ServerPlayerEntity player) {
            boolean removedStandard = false;
            if (player.hasStatusEffect(ModEffects.LURE_HORDE)) {
                player.removeStatusEffect(ModEffects.LURE_HORDE);
                removedStandard = true;
            }

            boolean firstApplication = false;
            if (pLivingEntity instanceof UndeadNightsExtendedPlayer hordeLurePlayer) {
                if (removedStandard) {
                    hordeLurePlayer.undeadnights_setHordeLureEffect(false);
                }
                firstApplication = !hordeLurePlayer.undeadnights_hasHordeLureEffect();
                hordeLurePlayer.undeadnights_setHordeLureEffect(true);
            }

            if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                    .getDifficultySettingsLureEffect().isStrongLureHordeEffectSpawnsHorde()) {
                if (!UndeadNights.serverState.entitiesWithReceivedHorde.containsKey(player.getUuid())) {
                    UndeadNights.serverState.entitiesWithPendingHorde.put(player.getUuid(), player.getUuid().toString());
                }
            }

            if (firstApplication || (player.age % 10 == 0)) {
                setPlayerAsTargetForNearbyHordeMobs(pWorld, player);
            }
        }
        return super.applyUpdateEffect(pWorld, pLivingEntity, pAmplifier);
    }

    @Override
    public boolean canApplyUpdateEffect(int duration, int amplifier) {
        return true;
    }
}
