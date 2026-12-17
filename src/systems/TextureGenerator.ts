import * as THREE from 'three';

/**
 * Procedural PBR Texture Generator for St. Jude Asylum.
 * Generates high-atmosphere peeling walls, blood-stained hospital tiles,
 * rusted basement steel, wet concrete, damaged ceiling tiles, and doors.
 * All textures are cached and disposed cleanly on demand.
 */
class TextureGeneratorImpl {
  private cache = new Map<string, THREE.CanvasTexture>();
  private isMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  private createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
    const scale = this.isMobile ? 0.5 : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(128, Math.round(w * scale));
    canvas.height = Math.max(128, Math.round(h * scale));
    const ctx = canvas.getContext('2d')!;
    if (scale !== 1) {
      ctx.scale(scale, scale);
    }
    return [canvas, ctx];
  }

  private register(key: string, canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.cache.set(key, tex);
    return tex;
  }

  public getHospitalWall(repeatX = 4, repeatY = 1): THREE.CanvasTexture {
    const key = `hospital_wall_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    // Base sickly damp institutional green-grey
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#1d221f');
    grad.addColorStop(0.55, '#2b302b');
    grad.addColorStop(0.58, '#171917');
    grad.addColorStop(1, '#121312');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Wainscoting trim rail
    ctx.fillStyle = '#0e0f0e';
    ctx.fillRect(0, 285, 512, 16);
    ctx.fillStyle = '#383d38';
    ctx.fillRect(0, 285, 512, 3);

    // Grime & water stains
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 6 + Math.random() * 32;
      ctx.fillStyle = `rgba(8, 10, 8, ${0.05 + Math.random() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Peeling paint patches
    for (let i = 0; i < 28; i++) {
      const x = Math.random() * 480;
      const y = Math.random() * 480;
      const w = 15 + Math.random() * 55;
      const h = 20 + Math.random() * 70;
      ctx.fillStyle = 'rgba(18, 16, 14, 0.65)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(70, 74, 68, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, h);
    }

    // Vertical water/rust drips from ceiling
    for (let i = 0; i < 36; i++) {
      const x = Math.random() * 512;
      const h = 40 + Math.random() * 240;
      ctx.strokeStyle = `rgba(12, 14, 10, ${0.15 + Math.random() * 0.25})`;
      ctx.lineWidth = 1 + Math.random() * 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + (Math.random() - 0.5) * 8, h);
      ctx.stroke();
    }

    // Dried blood smears
    for (let i = 0; i < 6; i++) {
      const x = Math.random() * 460 + 20;
      const y = 160 + Math.random() * 220;
      ctx.fillStyle = `rgba(92, 6, 6, ${0.22 + Math.random() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 10 + Math.random() * 22, 18 + Math.random() * 36, Math.random(), 0, Math.PI * 2);
      ctx.fill();
      // Drip
      ctx.fillRect(x - 2, y, 4, 40 + Math.random() * 80);
    }

    return this.register(key, canvas, repeatX, repeatY);
  }

  public getHospitalFloor(repeatX = 4, repeatY = 8): THREE.CanvasTexture {
    const key = `hospital_floor_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#181b1a';
    ctx.fillRect(0, 0, 512, 512);

    const tileSize = 64;
    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 8; gy++) {
        const shade = (gx + gy) % 2 === 0 ? 28 : 22;
        const jitter = Math.floor(Math.random() * 8 - 4);
        ctx.fillStyle = `rgb(${shade + jitter}, ${shade + 3 + jitter}, ${shade + 2 + jitter})`;
        ctx.fillRect(gx * tileSize + 1, gy * tileSize + 1, tileSize - 2, tileSize - 2);
      }
    }

    // Cracks & filth
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = `rgba(6, 7, 6, ${0.08 + Math.random() * 0.22})`;
      ctx.beginPath();
      ctx.arc(Math.random() * 512, Math.random() * 512, 4 + Math.random() * 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark blood puddles
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(75, 4, 4, ${0.25 + Math.random() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * 512,
        Math.random() * 512,
        14 + Math.random() * 30,
        10 + Math.random() * 24,
        Math.random() * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    return this.register(key, canvas, repeatX, repeatY);
  }

  public getCeilingTiles(repeatX = 3, repeatY = 6): THREE.CanvasTexture {
    const key = `ceiling_tiles_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#141615';
    ctx.fillRect(0, 0, 512, 512);

    const step = 128;
    for (let x = 0; x < 512; x += step) {
      for (let y = 0; y < 512; y += step) {
        const damaged = Math.random() < 0.18;
        ctx.fillStyle = damaged ? '#080909' : '#202321';
        ctx.fillRect(x + 3, y + 3, step - 6, step - 6);
        if (!damaged) {
          ctx.fillStyle = `rgba(10, 11, 9, ${Math.random() * 0.35})`;
          ctx.beginPath();
          ctx.arc(x + step / 2, y + step / 2, 20 + Math.random() * 35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    return this.register(key, canvas, repeatX, repeatY);
  }

  public getBasementRust(repeatX = 4, repeatY = 2): THREE.CanvasTexture {
    const key = `basement_rust_${repeatX}_${repeatY}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 512);
    ctx.fillStyle = '#14181b';
    ctx.fillRect(0, 0, 512, 512);

    // Industrial metal plates
    ctx.strokeStyle = '#090b0c';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 0; x < 512; x += 256) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    // Rust patches
    for (let i = 0; i < 320; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 4 + Math.random() * 24;
      ctx.fillStyle =
        Math.random() > 0.5
          ? `rgba(68, 30, 14, ${0.12 + Math.random() * 0.25})`
          : `rgba(12, 18, 22, ${0.15 + Math.random() * 0.28})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rivets
    ctx.fillStyle = '#252b2e';
    for (let y = 12; y < 512; y += 128) {
      for (let x = 16; x < 512; x += 48) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return this.register(key, canvas, repeatX, repeatY);
  }

  public getDoorTexture(variant: 'wood' | 'steel' | 'exit' = 'wood'): THREE.CanvasTexture {
    const key = `door_${variant}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(256, 512);
    if (variant === 'steel') {
      ctx.fillStyle = '#1e2426';
      ctx.fillRect(0, 0, 256, 512);
      ctx.strokeStyle = '#0c0f10';
      ctx.lineWidth = 8;
      ctx.strokeRect(14, 14, 228, 484);
      // Small barred window
      ctx.fillStyle = '#060708';
      ctx.fillRect(68, 70, 120, 90);
      ctx.fillStyle = '#333b3d';
      for (let x = 88; x < 180; x += 24) {
        ctx.fillRect(x, 70, 5, 90);
      }
    } else if (variant === 'exit') {
      ctx.fillStyle = '#1b241d';
      ctx.fillRect(0, 0, 256, 512);
      ctx.strokeStyle = '#0c120d';
      ctx.lineWidth = 10;
      ctx.strokeRect(12, 12, 232, 488);
      ctx.fillStyle = '#0c3318';
      ctx.fillRect(58, 70, 140, 44);
      ctx.fillStyle = '#55ff88';
      ctx.font = 'bold 28px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('EXIT', 128, 102);
    } else {
      ctx.fillStyle = '#241a14';
      ctx.fillRect(0, 0, 256, 512);
      // Wood panels
      ctx.strokeStyle = '#120c09';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, 30, 208, 190);
      ctx.strokeRect(24, 250, 208, 220);
      // Scratch marks
      ctx.strokeStyle = 'rgba(130, 100, 80, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(60 + i * 14, 180);
        ctx.lineTo(72 + i * 14, 280 + Math.random() * 40);
        ctx.stroke();
      }
    }

    // Grime & blood handprint smear
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = `rgba(5, 5, 5, ${0.1 + Math.random() * 0.2})`;
      ctx.beginPath();
      ctx.arc(Math.random() * 256, Math.random() * 512, 6 + Math.random() * 20, 0, Math.PI * 2);
      ctx.fill();
    }

    return this.register(key, canvas, 1, 1);
  }

  public getBloodDecal(): THREE.CanvasTexture {
    const key = 'blood_decal';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);

    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 110);
    grad.addColorStop(0, 'rgba(95, 2, 2, 0.92)');
    grad.addColorStop(0.55, 'rgba(70, 0, 0, 0.65)');
    grad.addColorStop(1, 'rgba(40, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.fill();

    // Splatters
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 40 + Math.random() * 78;
      ctx.fillStyle = `rgba(85, 0, 0, ${0.4 + Math.random() * 0.5})`;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * dist, 128 + Math.sin(a) * dist, 2 + Math.random() * 8, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public getWallWriting(text: string): THREE.CanvasTexture {
    const key = `writing_${text}`;
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(512, 256);
    ctx.clearRect(0, 0, 512, 256);
    ctx.fillStyle = 'rgba(135, 6, 6, 0.88)';
    ctx.font = 'bold 54px Creepster, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 118);

    // Blood drips down from letters
    for (let i = 0; i < 24; i++) {
      const x = 60 + Math.random() * 392;
      const h = 15 + Math.random() * 85;
      ctx.fillStyle = `rgba(110, 4, 4, ${0.4 + Math.random() * 0.45})`;
      ctx.fillRect(x, 125, 2 + Math.random() * 3, h);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  /**
   * Hand-painted, irregular, dripping dark-red blood lettering for Room 10 ("MISS ME").
   * Uses organic multi-pass brush strokes (NOT a computer font), finger smears, splatters,
   * and gravity-pulled blood drips so it looks physically smeared onto the asylum wall.
   */
  public getBloodMissMeTexture(): THREE.CanvasTexture {
    const key = 'blood_miss_me_handpainted';
    if (this.cache.has(key)) return this.cache.get(key)!;

    const [canvas, ctx] = this.createCanvas(1024, 512);
    ctx.clearRect(0, 0, 1024, 512);

    // Subtle dark wall grime & smeared blood halo behind lettering
    const smearGrad = ctx.createRadialGradient(512, 230, 40, 512, 230, 440);
    smearGrad.addColorStop(0, 'rgba(65, 4, 4, 0.22)');
    smearGrad.addColorStop(0.65, 'rgba(42, 3, 3, 0.08)');
    smearGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = smearGrad;
    ctx.fillRect(0, 0, 1024, 512);

    // Helper: draw an irregular, hand-scrawled blood stroke with jitter & organic bristle width
    const drawBloodStroke = (pts: [number, number][], baseWidth = 17) => {
      for (let pass = 0; pass < 3; pass++) {
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle =
          pass === 0
            ? 'rgba(52, 2, 2, 0.72)'
            : pass === 1
              ? 'rgba(118, 5, 5, 0.88)'
              : 'rgba(150, 9, 9, 0.52)';
        ctx.lineWidth = pass === 0 ? baseWidth + 6 : pass === 1 ? baseWidth : Math.max(4, baseWidth - 6);

        pts.forEach(([x, y], idx) => {
          const jx = (Math.random() - 0.5) * (pass === 0 ? 7 : 4);
          const jy = (Math.random() - 0.5) * (pass === 0 ? 7 : 4);
          if (idx === 0) ctx.moveTo(x + jx, y + jy);
          else ctx.lineTo(x + jx, y + jy);
        });
        ctx.stroke();
      }

      // Add organic blood drips hanging from lower points of the stroke
      pts.forEach(([x, y]) => {
        if (Math.random() < 0.62) {
          const dripLen = 24 + Math.random() * 145;
          const dripW = 2.2 + Math.random() * 4.5;
          const grad = ctx.createLinearGradient(x, y, x, y + dripLen);
          grad.addColorStop(0, 'rgba(112, 4, 4, 0.88)');
          grad.addColorStop(0.75, 'rgba(72, 2, 2, 0.72)');
          grad.addColorStop(1, 'rgba(48, 1, 1, 0.15)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x - dripW * 0.5, y);
          ctx.lineTo(x + dripW * 0.5, y);
          ctx.lineTo(x + (Math.random() - 0.5) * 4 + dripW * 0.35, y + dripLen);
          ctx.lineTo(x + (Math.random() - 0.5) * 4 - dripW * 0.35, y + dripLen);
          ctx.closePath();
          ctx.fill();
          // Gravity teardrop bead at end of drip
          ctx.fillStyle = 'rgba(128, 6, 6, 0.85)';
          ctx.beginPath();
          ctx.arc(x, y + dripLen, dripW * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      });
    };

    // ---- Hand-scrawled "MISS" ----
    // M
    drawBloodStroke([[72, 315], [82, 130], [134, 240], [182, 122], [198, 308]], 18);
    // I
    drawBloodStroke([[255, 138], [250, 298]], 16);
    drawBloodStroke([[232, 138], [278, 132]], 11);
    drawBloodStroke([[228, 302], [276, 294]], 11);
    // S
    drawBloodStroke([[378, 148], [336, 132], [308, 165], [326, 206], [372, 232], [380, 276], [338, 306], [298, 290]], 16);
    // S
    drawBloodStroke([[486, 152], [442, 134], [414, 170], [434, 212], [478, 238], [486, 282], [442, 310], [404, 294]], 16);

    // ---- Hand-scrawled "ME" ----
    // M
    drawBloodStroke([[596, 312], [608, 126], [662, 236], [714, 120], [728, 306]], 18);
    // E
    drawBloodStroke([[792, 134], [786, 304]], 17);
    drawBloodStroke([[788, 138], [892, 128]], 15);
    drawBloodStroke([[788, 216], [872, 210]], 14);
    drawBloodStroke([[784, 302], [896, 294]], 15);

    // Fine blood splatters around strokes
    for (let i = 0; i < 90; i++) {
      const sx = 60 + Math.random() * 880;
      const sy = 90 + Math.random() * 340;
      const r = 1.5 + Math.random() * 5.2;
      ctx.fillStyle = `rgba(${90 + Math.floor(Math.random() * 45)}, 3, 3, ${0.35 + Math.random() * 0.48})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.cache.set(key, tex);
    return tex;
  }

  public disposeAll() {
    this.cache.forEach((tex) => tex.dispose());
    this.cache.clear();
  }
}

export const textureGenerator = new TextureGeneratorImpl();
