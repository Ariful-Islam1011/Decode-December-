import Phaser from 'phaser';
import { dust } from '@/core/effects';
import { DEPTH } from '@/config/game';
import { resolveEnvironment } from '@/config/theme';
import type { EnvironmentType } from '@/types';
import { TUNING } from '@/config/physics';
import { audio } from '@/systems/AudioManager';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * The reference character controller.
 *
 * The feel comes from four things working together:
 *   1. acceleration toward a target speed (not instant velocity)
 *   2. a variable-height jump (release early to cut the jump)
 *   3. coyote time (jump shortly after leaving a ledge)
 *   4. a jump buffer (press slightly before landing)
 *
 * All numbers live in src/config/physics.ts and are live-editable with `~`.
 *
 * Want your own hero? Subclass this in src/content/player.ts and override
 * `update()` — see docs/EXTENDING.md.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;
  glossy = false;
  sliding = false;
  private landingUntil = 0;
  private stompUntil = 0;
  private hurtUntil = 0;
  private movement = resolveEnvironment().movement;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private invulnUntil = 0;
  private facing = 1;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
  }

  setEnvironment(environment?: EnvironmentType): void {
    this.movement = resolveEnvironment(environment).movement;
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(TUNING.maxRun * 2.2, TUNING.maxFall);

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- horizontal movement -------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * TUNING.maxRun;
    const reversing = dir * this.body.velocity.x < -18;
    const traction = this.glossy && onGround ? (dir === 0 ? 0.15 : reversing ? 0.16 : 1) : 1;
    const accel = onGround
      ? dir !== 0
        ? TUNING.runAccel * this.movement.acceleration
        : TUNING.runDecel * this.movement.braking
      : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * traction * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    // --- jump ------------------------------------------------------------
    // A grounded jump wins. If there is no coyote time left, the subclass gets
    // a chance to spend the press on an air jump instead.
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        audio.playSfx('jump');
        dust(this.scene, this.x, this.body.bottom, 0xffffff);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
      } else if (this.tryAirJump()) {
        audio.playSfx('jump');
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop. Only cut once per jump.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation -------------------------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    const movingAgainstMomentum = reversing && vx > 36;
    const sliding = onGround && this.glossy && vx > 70 && (dir === 0 || movingAgainstMomentum);
    if (sliding && !this.sliding) audio.playSfx('iceSlide');
    this.sliding = sliding;

    if (time < this.hurtUntil) this.play(PLAYER_ANIM.hurt, true);
    else if (time < this.stompUntil && this.spec.poses?.stomp !== undefined)
      this.play('player-stomp', true);
    else if (!onGround || this.body.velocity.y < -30) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (time < this.landingUntil && this.spec.poses?.land !== undefined)
      this.play('player-land', true);
    else if (sliding && this.spec.poses?.slide !== undefined) this.play('player-slide', true);
    else if (movingAgainstMomentum && this.spec.poses?.skid !== undefined)
      this.play('player-skid', true);
    else this.play(vx > 18 ? PLAYER_ANIM.run : PLAYER_ANIM.idle, true);

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);
  }

  land(time: number): void {
    this.landingUntil = time + 105;
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.stompUntil = this.scene.time.now + 120;
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
  }

  /**
   * Extension hook for extra air jumps.
   *
   * The default does nothing. Override it in a `Player` subclass, apply your
   * own upward velocity, and return `true` when you have handled the press.
   * See docs/CHALLENGES.md, challenge 8.
   */
  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
  }

  /**
   * Take a hit. Returns false when still invulnerable (nothing happened).
   */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    this.invulnUntil = time + TUNING.invulnMs;
    this.hurtUntil = time + 180;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => this.clearTint());
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }
}
