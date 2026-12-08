import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { registerAnimations } from '@/core/animations';
import { createEnvironmentBackground, createEnvironmentTextures } from '@/core/environmentArt';
import { createGameTextures, TEX } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { audio } from '@/systems/AudioManager';
import { save } from '@/systems/SaveManager';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    audio.attach(this.game);
    createGameTextures(this);
    createEnvironmentTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * The starter has none, so this scene is instant. It is still here because
 * every workshop participant eventually adds a sprite, and this is where it
 * goes. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    const { WIDTH, HEIGHT } = GAME;
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, 324, 18, 0x1b2c4a);
    const bar = this.add
      .rectangle(WIDTH / 2 - 160, HEIGHT / 2, 320, 12, 0x8ff2d7)
      .setOrigin(0, 0.5);
    bar.scaleX = 0;
    this.load.on('progress', (value: number) => (bar.scaleX = value));
    audio.preload(this);
    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    createEnvironmentBackground(this, 'sun');
    audio.playMusic('menu');

    const centerX = 287;
    this.resetArmed = false;
    const panel = this.add
      .rectangle(centerX, 270, 510, 424, 0x102039, 0.96)
      .setStrokeStyle(2, 0xa6ecdd, 0.65);
    this.add.rectangle(69, 94, 60, 4, 0x8ff2d7);
    this.add
      .text(65, 119, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '86px',
        fontStyle: 'bold',
        color: '#f7fffa',
      })
      .setShadow(0, 4, '#070e20', 1);
    this.add.text(72, 216, 'C I R C U I T   B R E A K E R', {
      fontFamily: GAME.MONO,
      fontSize: '23px',
      fontStyle: 'bold',
      color: '#8ff2d7',
    });
    this.add.text(72, 271, 'Power the bridges. Reach the next relay.', {
      fontFamily: GAME.FONT,
      fontSize: '18px',
      color: '#c4dbe6',
    });

    const button = this.add
      .rectangle(186, 350, 230, 52, 0x8ff2d7)
      .setStrokeStyle(2, 0xe4fff7)
      .setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setFillStyle(0xc1ffef));
    button.on('pointerout', () => button.setFillStyle(0x8ff2d7));
    this.add
      .text(186, 350, 'START GAME   ›', {
        fontFamily: GAME.MONO,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#13203a',
      })
      .setOrigin(0.5);
    this.add.text(72, 404, 'ENTER  Start  ·  A/D or ←→  Move  ·  SPACE  Jump', {
      fontFamily: GAME.MONO,
      fontSize: '13px',
      color: '#c4dbe6',
    });
    this.footer = this.add.text(72, 450, 'R twice to erase saved progress', {
      fontFamily: GAME.MONO,
      fontSize: '12px',
      color: '#a4bed2',
    });

    const circuit = this.add.graphics();
    circuit.lineStyle(2, 0xabf4dc, 0.65);
    circuit.strokeCircle(729, 281, 143);
    circuit.lineStyle(1, 0xddfff4, 0.38);
    circuit.strokeCircle(729, 281, 130);
    circuit.lineBetween(539, 282, 601, 282);
    circuit.lineBetween(856, 282, 915, 282);
    circuit.lineBetween(915, 282, 915, 339);
    circuit.fillStyle(0xb2ffdf);
    for (const [x, y] of [
      [729, 138],
      [729, 424],
      [915, 339],
      [562, 282],
    ]) {
      circuit.fillRect(x - 3, y - 3, 6, 6);
    }
    this.add.ellipse(730, 364, 156, 26, 0x14293c, 0.58);
    const hero = this.add.sprite(729, 288, PLAYER_SPEC.texture, 0).setScale(5);
    hero.play('player-run');
    this.tweens.add({
      targets: hero,
      y: 273,
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.tweens.add({
      targets: [hero, panel, circuit],
      alpha: { from: 0.65, to: 1 },
      duration: 440,
    });

    this.add.particles(0, 0, TEX.spark, {
      x: { min: 0, max: GAME.WIDTH },
      y: { min: 40, max: GAME.HEIGHT },
      speedY: { min: -34, max: -10 },
      lifespan: 3200,
      frequency: 120,
      scale: { start: 0.8, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: [0x8ff2d7, 0xffd166, 0xc39bff],
      blendMode: 'ADD',
    });

    const space = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !event.repeat) this.play();
    };
    window.addEventListener('keydown', space);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      window.removeEventListener('keydown', space),
    );
    this.input.keyboard?.on('keydown-ENTER', () => this.play());
    this.input.once('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
  }

  private play(): void {
    audio.begin();
    audio.playSfx('confirm');
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        this.footer.setText('R twice to erase saved progress').setColor('#c9d6e8');
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor('#b7f0c8');
  }
}
