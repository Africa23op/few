package net.petemc.undeadnights.mixin;

import net.minecraft.entity.Entity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.petemc.undeadnights.ai.ZombieSensoryManager;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Block 1 & Block 2.2 player rules:
 * - Emits blood scent trail when wounded/low HP (< 60% max health) so zombies follow scent after Light
 * - Emits sound scent on melee swings/sprint footsteps
 * - Disables Sweeping Edge / sweep attack AoE cleave, particles and sound (1.21.11 canUseSweepAttack)
 */
@Mixin(PlayerEntity.class)
public class PlayerSweepAndBloodMixin {

    @Inject(method = "canUseSweepAttack", at = @At("HEAD"), cancellable = true)
    private void undeadnights_disableSweepAttack(boolean bl, boolean bl2, boolean bl3, CallbackInfoReturnable<Boolean> cir) {
        // Block 2.2 rule: Sweeping Edge / cleave is removed for harder crowd control
        cir.setReturnValue(false);
    }

    @Inject(method = "attack", at = @At("HEAD"))
    private void undeadnights_emitCombatNoise(Entity target, CallbackInfo ci) {
        PlayerEntity player = (PlayerEntity) (Object) this;
        if (!player.getEntityWorld().isClient() && player.getEntityWorld() instanceof ServerWorld serverWorld) {
            ZombieSensoryManager.recordSoundNoise(serverWorld, player.getBlockPos(), 55);
        }
    }

    @Inject(method = "tick", at = @At("TAIL"))
    private void undeadnights_bleedWhenWounded(CallbackInfo ci) {
        PlayerEntity player = (PlayerEntity) (Object) this;
        if (player.getEntityWorld().isClient() || !(player.getEntityWorld() instanceof ServerWorld serverWorld)) {
            return;
        }
        // Periodic blood drip every 2.5 seconds (or faster & stronger when sprinting injured - Cataclysm10 BLEED_ON_SPRINT)
        if (player.isAlive() && !player.isCreative() && !player.isSpectator()) {
            boolean injured = player.getHealth() < (player.getMaxHealth() * 0.65F);
            if (injured && player.isSprinting() && ((player.getId() + serverWorld.getTime()) % 25L) == 0L) {
                ZombieSensoryManager.recordBloodScent(serverWorld, player.getBlockPos(), 85);
            } else if (injured && ((player.getId() + serverWorld.getTime()) % 50L) == 0L) {
                ZombieSensoryManager.recordBloodScent(serverWorld, player.getBlockPos(), 65);
            } else if (player.isSprinting() && ((player.getId() + serverWorld.getTime()) % 30L) == 0L) {
                // Sprinting emits subtle footstep noise scent every ~1.5 seconds
                ZombieSensoryManager.recordSoundNoise(serverWorld, player.getBlockPos(), 40);
            }
        }
    }
}
