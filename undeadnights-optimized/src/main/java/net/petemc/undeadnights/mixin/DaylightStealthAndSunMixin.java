package net.petemc.undeadnights.mixin;

import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.mob.ZombieEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.World;
import net.petemc.undeadnights.ai.FlankingSteeringHelper;
import net.petemc.undeadnights.ai.GearAndLadderHelper;
import net.petemc.undeadnights.ai.RageAndThrowController;
import net.petemc.undeadnights.ai.ZombieSensoryManager;
import net.petemc.undeadnights.util.ModTags;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Integrates:
 * - Daytime stealth & silence (Block 1: silent and hidden during day unless player gets within ambush range)
 * - Light > Blood > Sound > Player sensory AI (ZombieSensoryManager)
 * - Anti-conga separation & gaze flanking (FlankingSteeringHelper)
 * - Ladder climbing, equipment pickup & Brute ballistic creeper throws (Block 2.1)
 */
@Mixin(MobEntity.class)
public class DaylightStealthAndSunMixin {

    @Inject(method = "playAmbientSound", at = @At("HEAD"), cancellable = true)
    private void undeadnights_silenceDuringDay(CallbackInfo ci) {
        MobEntity self = (MobEntity) (Object) this;
        World world = self.getEntityWorld();
        if (world.isClient() || !(self instanceof ZombieEntity)) {
            return;
        }
        if (world.isDay()) {
            PlayerEntity closest = world.getClosestPlayer(self, ZombieSensoryManager.DAY_AMBUSH_RANGE + 1.5D);
            if (closest == null) {
                // Silent while hiding during the day
                ci.cancel();
            }
        }
    }

    @Inject(method = "tick", at = @At("TAIL"))
    private void undeadnights_tickTacticalAI(CallbackInfo ci) {
        MobEntity self = (MobEntity) (Object) this;
        World world = self.getEntityWorld();
        if (world.isClient() || !(world instanceof ServerWorld serverWorld)) {
            return;
        }
        if (!(self instanceof ZombieEntity) && !self.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)) {
            return;
        }

        ZombieSensoryManager.tickZombieSenses(self, serverWorld);
        FlankingSteeringHelper.applyTacticalSteering(self, serverWorld);
        GearAndLadderHelper.tickLadderAndPile(self, serverWorld);
        GearAndLadderHelper.tryPickUpGearAndCombat(self, serverWorld);

        // Occasional ballistic Creeper throw by Brutes/Elites when target is elevated/walled off (every ~7s check)
        if (GearAndLadderHelper.isBruteOrElite(self)
                && ((self.getId() + serverWorld.getTime()) % 140L) == 0L
                && self.getTarget() != null
                && self.getTarget().getY() > self.getY() + 2.5D
                && self.squaredDistanceTo(self.getTarget()) <= 400.0D
                && serverWorld.getRandom().nextFloat() < 0.35F) {
            BlockPos roofPos = self.getTarget().getBlockPos();
            RageAndThrowController.launchCreeperBallistic(serverWorld, self, roofPos);
        }
    }
}
