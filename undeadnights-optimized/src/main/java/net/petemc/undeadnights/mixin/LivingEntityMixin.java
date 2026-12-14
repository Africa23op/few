package net.petemc.undeadnights.mixin;

import net.minecraft.entity.Entity;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.SpawnReason;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.mob.SkeletonEntity;
import net.minecraft.entity.mob.ZombieEntity;
import net.minecraft.entity.mob.ZombieVillagerEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.tag.DamageTypeTags;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.minecraft.util.math.random.Random;
import net.minecraft.world.World;
import net.petemc.undeadnights.UndeadNights;
import net.petemc.undeadnights.ai.GearAndLadderHelper;
import net.petemc.undeadnights.ai.ZombieSensoryManager;
import net.petemc.undeadnights.casts.BlockBreakingZombie;
import net.petemc.undeadnights.effect.ModEffects;
import net.petemc.undeadnights.entity.EliteZombieEntity;
import net.petemc.undeadnights.entity.HordeZombieEntity;
import net.petemc.undeadnights.util.ModTags;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.List;

@Mixin(LivingEntity.class)
public class LivingEntityMixin {

    @Inject(method = "getBaseWaterMovementSpeedMultiplier", at = @At("HEAD"), cancellable = true)
    protected void getBaseWaterMovementSpeedMultiplier(CallbackInfoReturnable<Float> cir) {
        if (((Entity) (Object) this) instanceof ZombieEntity) {
            if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                    .getDifficultySettingsHordeMobs().isHordeZombiesAreFasterOnWater()) {
                cir.setReturnValue(0.94f);
            }
        }
    }

    @Inject(method = "damage", at = @At("HEAD"), cancellable = true)
    private void undeadnights_onLivingDamage(ServerWorld world, DamageSource source, float amount, CallbackInfoReturnable<Boolean> cir) {
        LivingEntity self = (LivingEntity) (Object) this;
        if (self instanceof PlayerEntity player && amount > 0.5F && !player.isCreative()) {
            ZombieSensoryManager.recordBloodScent(world, player.getBlockPos(), Math.round(amount * 18.0F));
            return;
        }
        if ((self instanceof ZombieEntity || self.getType().isIn(ModTags.EntityTypes.HORDE_MOBS))
                && GearAndLadderHelper.tryShieldParry(self, world, source)) {
            cir.setReturnValue(false);
        }
    }

    @Inject(method = "onDeath", at = @At(value = "INVOKE", target = "Lnet/minecraft/entity/damage/DamageSource;getAttacker()Lnet/minecraft/entity/Entity;", shift = At.Shift.AFTER))
    public void onDeath_lureEffect(DamageSource pDamageSource, CallbackInfo ci) {
        LivingEntity self = (LivingEntity) (Object) this;
        ZombieSensoryManager.clearMobState(self);
        GearAndLadderHelper.clearCooldown(self);

        if ((pDamageSource != null) && (UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                .getDifficultySettingsLureEffect().isEnableLureHordeEffect())) {
            if (pDamageSource.getAttacker() instanceof ServerPlayerEntity player) {
                boolean isZombie = (self instanceof ZombieEntity);
                boolean flag = (UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                        .getDifficultySettingsLureEffect().isNonHordeZombiesCanCauseLureHordeEffect() && isZombie);
                if ((UndeadNights.serverState != null && UndeadNights.serverState.spawnedHordeMobs.containsKey(self.getUuid())) || flag) {
                    Random randomSource = player.getEntityWorld().random;
                    double rand = randomSource.nextDouble();
                    if (rand < UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                            .getDifficultySettingsLureEffect().getChanceForLureHordeEffect()) {
                        if (!player.hasStatusEffect(ModEffects.LURE_HORDE)) {
                            player.addStatusEffect(new StatusEffectInstance(
                                    ModEffects.LURE_HORDE,
                                    UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                                            .getDifficultySettingsLureEffect().getDurationForLureHordeEffect() * 20,
                                    0
                            ));
                        }
                    }
                }
            }
        }

        // Block 2.2 rule: zombies killed by sunlight/fire under open daylight turn into unarmed skeletons
        if (pDamageSource != null
                && self instanceof ZombieEntity zombie
                && !(self instanceof ZombieVillagerEntity)
                && self.getEntityWorld() instanceof ServerWorld serverWorld
                && serverWorld.isDay()
                && serverWorld.isSkyVisible(zombie.getBlockPos())
                && (zombie.isOnFire() || pDamageSource.isIn(DamageTypeTags.IS_FIRE))) {
            SkeletonEntity skeleton = EntityType.SKELETON.create(serverWorld, SpawnReason.CONVERSION);
            if (skeleton != null) {
                skeleton.refreshPositionAndAngles(zombie.getX(), zombie.getY(), zombie.getZ(), zombie.getYaw(), zombie.getPitch());
                skeleton.equipStack(EquipmentSlot.MAINHAND, ItemStack.EMPTY);
                skeleton.equipStack(EquipmentSlot.OFFHAND, ItemStack.EMPTY);
                serverWorld.spawnEntity(skeleton);
            }
        }
    }

    /**
     * Optimized climbing check:
     * - Server-only (avoids client-side entity scan overhead)
     * - Early exit when climbing is disabled in config
     * - Staggered per entity ID every 3 ticks to prevent per-tick spikes
     * - Zero Stream/sorted/toList and zero Random.create() allocations
     */
    @Inject(method = "tick", at = @At("TAIL"))
    public void tick(CallbackInfo ci) {
        LivingEntity self = (LivingEntity) (Object) this;
        World world = self.getEntityWorld();
        if (world.isClient()) {
            return;
        }

        if (!self.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)) {
            return;
        }

        if (!UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                .getDifficultySettingsHordeMobs().isHordeMobsCanClimbEachOther()) {
            return;
        }

        if (self instanceof HordeZombieEntity hordeZombie && hordeZombie.isBreakingBlock()) {
            return;
        }
        if (self instanceof EliteZombieEntity eliteZombie && eliteZombie.isBreakingBlock()) {
            return;
        }
        if (self instanceof BlockBreakingZombie blockBreakingZombie && blockBreakingZombie.isBreakingBlock()) {
            return;
        }

        // Stagger execution by entity ID across ticks (runs once every 3 ticks per mob)
        if (((self.getId() + world.getTime()) % 3L) != 0L) {
            return;
        }

        final Vec3d entityPosition = self.getEntityPos();
        final Box entitySearchArea = new Box(
                entityPosition.x - 0.225D, entityPosition.y - 0.225D, entityPosition.z - 0.225D,
                entityPosition.x + 0.225D, entityPosition.y + 0.225D, entityPosition.z + 0.225D
        );

        List<Entity> nearbyHordeMobs = world.getOtherEntities(
                self,
                entitySearchArea,
                other -> other.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)
        );

        if (nearbyHordeMobs.isEmpty()) {
            return;
        }

        Random random = self.getRandom();
        double selfX = self.getX();

        for (int i = 0; i < nearbyHordeMobs.size(); i++) {
            Entity other = nearbyHordeMobs.get(i);
            if (selfX != other.getX()) {
                double lift = Math.min(0.16D, random.nextDouble());
                double jitterX = (lift / 20.0D) * (random.nextInt(3) - 1);
                double jitterZ = (lift / 20.0D) * (random.nextInt(3) - 1);
                Vec3d currentVel = self.getVelocity();
                double vy = self.isBaby() ? lift * 2.0D : lift;

                self.setVelocity(currentVel.x + jitterX, vy, currentVel.z + jitterZ);

                StatusEffectInstance existing = self.getStatusEffect(StatusEffects.SLOW_FALLING);
                if (existing == null || existing.getDuration() <= 2) {
                    self.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOW_FALLING, 8, 0, false, false));
                }
                self.fallDistance = 0.0F;
                break; // One neighbor push per check is sufficient to climb
            }
        }
    }
}
