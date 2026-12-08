import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { sparkle } from '@/core/effects';
import { audio } from '@/systems/AudioManager';
import { bus } from '@/core/EventBus';
import type { Circuit } from '@/types';
import type { RelayBridgeSpec } from '@/levels/relayBridge';
import type { GameScene } from '@/scenes/GameScene';

const POWERED = 0x55efd1;

export class RelayPad extends Phaser.GameObjects.Rectangle {
  readonly circuit?: Circuit;
  private readonly poweredColor: number;
  private readonly marker: Phaser.GameObjects.Text;
  private readonly deckLights: Phaser.GameObjects.Graphics;
  private readonly bridge: Phaser.GameObjects.Rectangle;
  private readonly bridgeBody: Phaser.Physics.Arcade.StaticBody;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    { bridgeX, bridgeY, bridgeLength, circuit }: RelayBridgeSpec,
  ) {
    const { tileSize } = scene.level;
    const padHeight = tileSize / 4;
    super(scene, x, y + (tileSize - padHeight) / 2, tileSize * 0.875, padHeight, 0x233d4c);
    this.circuit = circuit;
    this.poweredColor = circuit === 'B' ? 0xffce85 : POWERED;
    this.marker = scene.add
      .text(this.x, this.y - 14, circuit ?? 'ϟ', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#ddf9ff',
        backgroundColor: '#17233a',
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.items);
    this.setName('relay.pad').setDepth(DEPTH.items).setStrokeStyle(2, 0x83a8b8);
    scene.add.existing(this);
    scene.groups.relays.add(this);

    const width = bridgeLength * tileSize;
    const height = tileSize / 4;
    this.bridge = scene.add
      .rectangle(
        bridgeX * tileSize + width / 2,
        bridgeY * tileSize + height / 2,
        width,
        height,
        0x83b9cb,
        0.18,
      )
      .setName('relay.bridge')
      .setDepth(DEPTH.oneway)
      .setStrokeStyle(2, 0xb1dfef, 0.7);
    this.bridgeBody = scene.level.addOneWay(this.bridge);
    this.bridgeBody.enable = false;

    this.deckLights = scene.add.graphics().setDepth(DEPTH.oneway + 1);
    this.deckLights.fillStyle(0x162439, 0.65);
    for (let col = 0; col < bridgeLength; col++) {
      this.deckLights.fillRect(
        this.bridge.getLeftCenter().x + col * tileSize + 6,
        this.bridge.y,
        12,
        2,
      );
    }
    this.deckLights.setVisible(false);

    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.bridge.destroy();
      this.marker.destroy();
      this.deckLights.destroy();
    });
  }

  setPowered(powered: boolean): void {
    this.setFillStyle(powered ? this.poweredColor : 0x233d4c);
    this.setStrokeStyle(2, powered ? 0xf0fff9 : 0x83a8b8);
    this.marker.setColor(powered ? '#111d30' : '#ddf9ff');
    this.marker.setBackgroundColor(powered ? '#f0fff9' : '#17233a');
    this.bridge.setFillStyle(powered ? this.poweredColor : 0x83b9cb, powered ? 1 : 0.18);
    this.bridge.setStrokeStyle(2, powered ? 0xe2fff9 : 0xb1dfef, powered ? 1 : 0.7);
    this.deckLights.setVisible(powered);
    this.bridgeBody.enable = powered;
  }

  activate(): void {
    if (this.circuit) {
      if (!(this.scene as GameScene).routeCircuit(this.circuit)) return;
    } else {
      if (this.bridgeBody.enable) return;
      this.setPowered(true);
      bus.emit('toast', { text: 'Bridge powered' });
    }

    audio.playSfx(this.circuit ? 'circuit' : 'relay');
    audio.playSfx('bridge');
    sparkle(this.scene, this.x, this.y - 6, this.poweredColor, 16);
    sparkle(this.scene, this.bridge.x, this.bridge.y, this.poweredColor, 24);

    const pulse = this.scene.add
      .circle(this.x, this.y, 14)
      .setName('relay.pulse')
      .setDepth(DEPTH.effects)
      .setStrokeStyle(2, this.poweredColor);
    this.scene.tweens.add({
      targets: pulse,
      scale: 2.5,
      alpha: 0,
      duration: 320,
      onComplete: () => pulse.destroy(),
    });
  }
}
