package net.petemc.undeadnights.mixin;

import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.mob.AbstractSkeletonEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.util.math.random.Random;
import net.minecraft.world.LocalDifficulty;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Block 2.2 rule: disables bow-wielding skeletons globally (skeletons fight unarmed / melee).
 */
@Mixin(AbstractSkeletonEntity.class)
public class SkeletonNoBowMixin {

    @Inject(method = "initEquipment", at = @At("TAIL"))
    private void undeadnights_removeSkeletonBow(Random random, LocalDifficulty localDifficulty, CallbackInfo ci) {
        AbstractSkeletonEntity self = (AbstractSkeletonEntity) (Object) this;
        if (self.getMainHandStack().isOf(Items.BOW)) {
            self.equipStack(EquipmentSlot.MAINHAND, ItemStack.EMPTY);
        }
        if (self.getOffHandStack().isOf(Items.BOW)) {
            self.equipStack(EquipmentSlot.OFFHAND, ItemStack.EMPTY);
        }
    }
}
