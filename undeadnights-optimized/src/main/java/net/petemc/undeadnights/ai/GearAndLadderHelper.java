package net.petemc.undeadnights.ai;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.entity.Entity;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.attribute.EntityAttributeInstance;
import net.minecraft.entity.attribute.EntityAttributeModifier;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.registry.tag.ItemTags;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.petemc.undeadnights.UndeadNights;
import net.petemc.undeadnights.entity.DemolitionZombieEntity;
import net.petemc.undeadnights.entity.EliteZombieEntity;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Handles Block 2.1 & Block 1 tactical capabilities (20-TPS safe):
 * - Ladder climbing & zombie pile elevation toward high targets
 * - Picking up dropped vanilla or custom-mod (e.g. Gei Craft 1.21.11) pickaxes, swords/axes,
 *   and shields via both ItemTags and 1.21.11 DataComponentTypes.TOOL / WEAPON
 */
public final class GearAndLadderHelper {

    private static final Identifier GEAR_DAMAGE_MOD_ID = Identifier.of(UndeadNights.MOD_ID, "looted_weapon_bonus");
    private static final Map<UUID, Long> SHIELD_PARRY_COOLDOWN = new ConcurrentHashMap<>();

    private GearAndLadderHelper() {}

    public static void tickLadderAndPile(MobEntity mob, ServerWorld world) {
        if (world.isClient()) return;

        LivingEntity target = mob.getTarget();
        if (target == null) return;

        // 1. Ladder ascent: steady climb when colliding with ladder blocks and target is above
        if (mob.isClimbing() && target.getY() > mob.getY() + 0.5) {
            Vec3d vel = mob.getVelocity();
            if (vel.y < 0.19D) {
                mob.setVelocity(vel.x * 0.7D, 0.19D, vel.z * 0.7D);
            }
            mob.fallDistance = 0.0F;
        }
    }

    /**
     * Staggered pickup scan once every 20 ticks per mob: picks up nearby dropped pickaxes,
     * swords, axes, custom mod weapons/tools, and shields without scanning every tick.
     */
    public static void tryPickUpGearAndCombat(MobEntity mob, ServerWorld world) {
        if (world.isClient() || ((mob.getId() + world.getTime()) % 20L) != 0L) {
            return;
        }

        Box pickupBox = mob.getBoundingBox().expand(1.6, 0.8, 1.6);
        List<ItemEntity> items = world.getEntitiesByClass(
                ItemEntity.class,
                pickupBox,
                item -> !item.cannotPickup() && !item.getStack().isEmpty()
        );
        if (items.isEmpty()) {
            return;
        }

        for (int i = 0; i < items.size(); i++) {
            ItemEntity itemEntity = items.get(i);
            ItemStack stack = itemEntity.getStack();

            if (stack.isOf(Items.SHIELD) && mob.getOffHandStack().isEmpty()) {
                mob.equipStack(EquipmentSlot.OFFHAND, stack.copyWithCount(1));
                mob.setEquipmentDropChance(EquipmentSlot.OFFHAND, 0.25F);
                consumeOne(itemEntity, stack);
                continue;
            }

            if (mob.getMainHandStack().isEmpty() && isSupportedToolOrWeapon(stack)) {
                ItemStack equipped = stack.copyWithCount(1);
                mob.equipStack(EquipmentSlot.MAINHAND, equipped);
                mob.setEquipmentDropChance(EquipmentSlot.MAINHAND, 0.25F);
                applyWeaponBonus(mob, equipped);
                consumeOne(itemEntity, stack);
                break;
            }
        }
    }

    private static boolean isSupportedToolOrWeapon(ItemStack stack) {
        return stack.isIn(ItemTags.PICKAXES)
                || stack.isIn(ItemTags.SWORDS)
                || stack.isIn(ItemTags.AXES)
                || stack.contains(DataComponentTypes.TOOL)
                || stack.contains(DataComponentTypes.WEAPON);
    }

    private static void consumeOne(ItemEntity entity, ItemStack stack) {
        if (stack.getCount() <= 1) {
            entity.discard();
        } else {
            stack.decrement(1);
        }
    }

    private static void applyWeaponBonus(MobEntity mob, ItemStack weapon) {
        EntityAttributeInstance damageAttr = mob.getAttributeInstance(EntityAttributes.ATTACK_DAMAGE);
        if (damageAttr == null || damageAttr.hasModifier(GEAR_DAMAGE_MOD_ID)) {
            return;
        }
        double bonus = (weapon.isIn(ItemTags.SWORDS) || weapon.contains(DataComponentTypes.WEAPON))
                ? 3.5D
                : (weapon.isIn(ItemTags.AXES) ? 4.0D : 1.5D);
        damageAttr.addTemporaryModifier(new EntityAttributeModifier(
                GEAR_DAMAGE_MOD_ID,
                bonus,
                EntityAttributeModifier.Operation.ADD_VALUE
        ));
    }

    /**
     * Zombies holding pickaxes (or custom DataComponentTypes.TOOL items) break blocks much faster.
     */
    public static float getPickaxeMiningMultiplier(MobEntity mob) {
        ItemStack mainHand = mob.getMainHandStack();
        if (mainHand.isEmpty()) return 1.0F;
        if (mainHand.isIn(ItemTags.PICKAXES)) return 2.25F;
        if (mainHand.isIn(ItemTags.AXES)) return 1.45F;
        if (mainHand.contains(DataComponentTypes.TOOL)) return 1.65F;
        return 1.0F;
    }

    /**
     * Shielded zombies parry up to 35% of frontal melee/projectile hits with a 2.5s cooldown.
     */
    public static boolean tryShieldParry(LivingEntity defender, ServerWorld world, DamageSource source) {
        if (!defender.getOffHandStack().isOf(Items.SHIELD) || source.getAttacker() == null) {
            return false;
        }
        long now = world.getTime();
        long readyAt = SHIELD_PARRY_COOLDOWN.getOrDefault(defender.getUuid(), 0L);
        if (now < readyAt) {
            return false;
        }
        if (defender.getRandom().nextFloat() < 0.35F) {
            SHIELD_PARRY_COOLDOWN.put(defender.getUuid(), now + 50L);
            world.playSound(null, defender.getX(), defender.getY(), defender.getZ(),
                    SoundEvents.ITEM_SHIELD_BLOCK, defender.getSoundCategory(), 1.0F, 1.0F);
            return true;
        }
        return false;
    }

    public static boolean isBruteOrElite(Entity entity) {
        return entity instanceof EliteZombieEntity || entity instanceof DemolitionZombieEntity;
    }

    public static void clearCooldown(Entity entity) {
        SHIELD_PARRY_COOLDOWN.remove(entity.getUuid());
    }
}
