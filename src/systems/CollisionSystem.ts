import { AABB } from '../types/horror';
import { ROOMS_METADATA } from '../data/roomsData';
import { elevatorController } from './ElevatorController';

const PLAYER_RADIUS = 0.38;

/**
 * CollisionSystem for all 10 Connected Rooms (z: +6 down to -138, x: -5.5 to +5.5).
 * Provides smooth 2D AABB wall sliding and dynamic door unlocking.
 */
class CollisionSystemImpl {
  private staticColliders: AABB[] = [];

  constructor() {
    this.buildWorldColliders();
  }

  private addBox(id: string, cx: number, cz: number, width: number, depth: number, doorId?: string) {
    this.staticColliders.push({
      id,
      minX: cx - width / 2,
      maxX: cx + width / 2,
      minZ: cz - depth / 2,
      maxZ: cz + depth / 2,
      doorId,
    });
  }

  private buildWorldColliders() {
    this.staticColliders = [];
    const T = 0.35;

    // Outer West & East Asylum Walls spanning all 13 rooms (z: +6 to -184)
    this.addBox('asylum_west', -5.5, -89, T, 191);
    this.addBox('asylum_east', 5.5, -89, T, 191);
    // South Entrance Wall (z = +6) & North Room 13 Exit Wall (z = -184)
    this.addBox('asylum_south', 0, 6, 11.4, T);
    this.addBox('asylum_north', 0, -184, 11.4, T);

    // Dividing Walls & Locked Doors between all 13 rooms
    const roomIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
    roomIds.forEach((id) => {
      const m = ROOMS_METADATA[id];
      const z = id === 12 ? -165.4 : id === 13 ? -183.4 : m.zEnd;
      this.addBox(`div_w_${id}`, -3.2, z, 4.8, T);
      this.addBox(`div_e_${id}`, 3.2, z, 4.8, T);
      this.addBox(m.doorId, 0, z, 1.65, 0.35, m.doorId);
    });
    // Elevator Shaft Side Walls between Room 12 (z=-165.4) and Room 13 (z=-168.3)
    this.addBox('elevator_shaft_w', -1.45, -166.9, 0.3, 2.9);
    this.addBox('elevator_shaft_e', 1.45, -166.9, 0.3, 2.9);
    this.addBox('elevator_r13_wall_w', -3.55, -168.3, 4.1, T);
    this.addBox('elevator_r13_wall_e', 3.55, -168.3, 4.1, T);

    // Key Furniture Obstacles across the 10 rooms (generous walkways preserved for mobile & desktop)
    // Room 01: Reception Desk
    this.addBox('r1_desk', -2.6, 0.5, 3.0, 0.9);
    // Room 02: Hospital Beds
    this.addBox('r2_bed1', -3.6, -11.5, 2.1, 1.0);
    this.addBox('r2_bed2', 3.6, -11.5, 2.1, 1.0);
    this.addBox('r2_bed3', -3.6, -17.5, 2.1, 1.0);
    this.addBox('r2_bed4', 3.6, -17.5, 2.1, 1.0);
    // Room 05: Central Operating Table
    this.addBox('r5_op_table', 0, -57, 1.15, 2.4);
    // Room 07: Morgue Examination Tables (Center + 2 West Tables)
    this.addBox('r7_table', 0, -85, 1.1, 2.3);
    this.addBox('r7_table_w1', -3.2, -85.5, 1.1, 2.3);
    this.addBox('r7_table_w2', -3.2, -81.2, 1.1, 2.3);
    // Room 08: The Ring — Prominent CRT TV Cabinet & Side Armchair
    this.addBox('r8_ring_tv_cabinet', 0, -100.8, 2.2, 0.95);
    this.addBox('r8_ring_vhs_cabinet', 4.35, -98.5, 0.9, 1.4);
    // Room 09: Chapel Altar (shifted -14 in Z)
    this.addBox('r8_altar', 0, -116.5, 2.6, 0.9);
    // Room 10: Archive Shelf Rows (shifted -14 in Z)
    this.addBox('r9_shelf_w1', -3.4, -124.5, 2.2, 0.7);
    this.addBox('r9_shelf_e1', 3.4, -124.5, 2.2, 0.7);
    this.addBox('r9_shelf_w2', -3.4, -129.5, 2.2, 0.7);
    this.addBox('r9_shelf_e2', 3.4, -129.5, 2.2, 0.7);
    // Room 11: The Conjuring — MISS ME abandoned furniture (shifted -14 in Z)
    this.addBox('r10_wardrobe', -4.65, -139.2, 0.95, 1.85);
    this.addBox('r10_table', -2.7, -143.6, 1.5, 0.95);
    // Room 13: THE CURSE — Central Subterranean Curse Altar
    this.addBox('r13_curse_altar', 0, -177.2, 2.0, 1.1);
  }

  public resolveMovement(
    currX: number,
    currZ: number,
    nextX: number,
    nextZ: number,
    openedDoors: Record<string, boolean>
  ): { x: number; z: number } {
    let x = nextX;
    let z = currZ;
    if (this.collides(x, z, openedDoors)) x = currX;

    z = nextZ;
    if (this.collides(x, z, openedDoors)) z = currZ;

    return { x, z };
  }

  private collides(x: number, z: number, openedDoors: Record<string, boolean>): boolean {
    // Permanent one-way elevator barrier: once Room 13 is reached, Room 12 is physically sealed forever
    const oneWayLocked = elevatorController.isOneWayLocked();
    if (oneWayLocked && z + PLAYER_RADIUS > -165.4) {
      return true;
    }
    // Once player exits the elevator into Room 13, seal the North elevator entrance at z = -168.3
    if (elevatorController.isRoom13EntrySealed() && z + PLAYER_RADIUS > -168.35) {
      return true;
    }

    for (let i = 0; i < this.staticColliders.length; i++) {
      const box = this.staticColliders[i];
      if (box.doorId === 'door_room_10' && oneWayLocked) {
        // Never allow returning through the Room 12 elevator doorway after one-way transition
      } else if (box.doorId && openedDoors[box.doorId]) {
        continue;
      }
      if (
        x + PLAYER_RADIUS > box.minX &&
        x - PLAYER_RADIUS < box.maxX &&
        z + PLAYER_RADIUS > box.minZ &&
        z - PLAYER_RADIUS < box.maxZ
      ) {
        return true;
      }
    }
    return false;
  }
}

export const collisionSystem = new CollisionSystemImpl();
