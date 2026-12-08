import Phaser from 'phaser';
import { GAME } from '@/config/game';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  onClick: () => void;
}

/**
 * A small labelled button used by the menus. Box + text in a container, with
 * hover/press feedback. Nothing fancy — easy to restyle.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 240;
    const height = options.height ?? 46;
    this.normal = options.primary ? 0x1fa97a : 0x2c3d63;
    this.hover = options.primary ? 0x2fd096 : 0x42588c;

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(2, options.primary ? 0xc8ffe9 : 0x8ea6dd, 0.8);
    const shadow = scene.add.rectangle(0, 5, width, height, 0x050a18, 0.6);
    const gloss = scene.add.rectangle(0, -height / 4, width - 8, height / 2 - 4, 0xffffff, 0.1);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        color: '#f4f8ff',
      })
      .setOrigin(0.5);

    this.add([shadow, this.bg, gloss, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.setScale(1.04).bg.setFillStyle(this.hover));
    this.on('pointerout', () => this.setScale(1).bg.setFillStyle(this.normal));
    this.on('pointerdown', () => {
      this.bg.setFillStyle(this.normal);
      options.onClick();
    });

    scene.add.existing(this);
  }

  setLabel(label: string): void {
    this.labelText.setText(label);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 3 : 2, 0xffffff, selected ? 0.55 : 0.18);
  }
}
