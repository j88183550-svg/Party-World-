import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  color: THREE.Color;
}

const MAX_PARTICLES = 280;

function createSoftGlowSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ParticleSystem {
  readonly points: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.PointsMaterial;
  private spriteTex: THREE.CanvasTexture;
  private positions = new Float32Array(MAX_PARTICLES * 3);
  private colors = new Float32Array(MAX_PARTICLES * 3);
  private slots: ParticleSlot[] = [];
  private cursor = 0;
  private ambientTimer = 0;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.slots.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        color: new THREE.Color('#FFFFFF'),
      });
      this.positions[i * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.spriteTex = createSoftGlowSprite();
    this.material = new THREE.PointsMaterial({
      size: 0.55,
      map: this.spriteTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: string,
    maxLife = 0.85,
    gravity = 4.5
  ): void {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;

    slot.active = true;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.gravity = gravity;
    slot.color.set(colorHex);
  }

  emitBurst(x: number, y: number, z: number, colorHex: string, count = 12, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const up = 1.6 + Math.random() * speed;
      const r = 0.8 + Math.random() * speed * 0.85;
      this.emit(x, y, z, Math.cos(a) * r, up, Math.sin(a) * r, colorHex, 0.7 + Math.random() * 0.35, 7.5);
    }
  }

  emitDust(x: number, y: number, z: number): void {
    this.emit(
      x + (Math.random() - 0.5) * 0.35,
      y + 0.08,
      z + (Math.random() - 0.5) * 0.35,
      (Math.random() - 0.5) * 0.8,
      0.7 + Math.random() * 0.5,
      (Math.random() - 0.5) * 0.8,
      '#F8FAFC',
      0.45,
      1.2
    );
  }

  update(dt: number, elapsed: number, inMenuOrbit: boolean): void {
    this.ambientTimer += dt;
    if (this.ambientTimer >= 0.09) {
      this.ambientTimer = 0;

      // Fountain gentle spray droplets
      this.emit(
        (Math.random() - 0.5) * 0.6,
        3.5,
        -1 + (Math.random() - 0.5) * 0.6,
        (Math.random() - 0.5) * 1.6,
        2.1 + Math.random() * 1.1,
        (Math.random() - 0.5) * 1.6,
        '#BAE6FD',
        0.95,
        7.0
      );

      // Waterfall rising mist at cliff edge (x=-16.5, z=32.5)
      if (!inMenuOrbit) {
        this.emit(
          -16.5 + (Math.random() - 0.5) * 5.2,
          -2.2 + Math.random() * 1.2,
          31.8 + (Math.random() - 0.5) * 1.8,
          (Math.random() - 0.5) * 1.4,
          1.4 + Math.random() * 1.5,
          0.6 + Math.random() * 1.2,
          '#E0F2FE',
          1.1,
          -0.4
        );
      }

      // Magical grotto & island fireflies / blossom motes
      const ang = elapsed * 0.7 + Math.random() * Math.PI * 2;
      const rad = 8 + Math.random() * 20;
      this.emit(
        Math.cos(ang) * rad,
        0.8 + Math.random() * 2.8,
        Math.sin(ang) * rad,
        (Math.random() - 0.5) * 0.5,
        0.35 + Math.random() * 0.4,
        (Math.random() - 0.5) * 0.5,
        Math.random() > 0.4 ? '#FDE047' : '#F9A8D4',
        1.7,
        -0.1
      );
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const s = this.slots[i];
      const i3 = i * 3;
      if (!s.active) {
        this.positions[i3 + 1] = -999;
        continue;
      }
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        this.positions[i3 + 1] = -999;
        continue;
      }

      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const fade = Math.min(1, s.life / s.maxLife);
      this.positions[i3] = s.x;
      this.positions[i3 + 1] = s.y;
      this.positions[i3 + 2] = s.z;
      this.colors[i3] = s.color.r * fade;
      this.colors[i3 + 1] = s.color.g * fade;
      this.colors[i3 + 2] = s.color.b * fade;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.spriteTex.dispose();
  }
}
