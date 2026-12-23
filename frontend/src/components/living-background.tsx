"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/lib/theme-context";

interface Particle {
  x: number;
  y: number;
  size: number;
  speed: number;
  drift: number;
  phase: number;
  rot: number;
  rotSpd: number;
  alpha: number;
  kind: number;
}

function makeSeededRand(seedInit: number): () => number {
  let seed = seedInit >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const STRIP_MIN_WIDTH = 1360;

function hexToRgb(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `${r},${g},${b}`;
}

export function getArtStripWidth(vw: number): number {
  if (vw < STRIP_MIN_WIDTH) return 0;
  return Math.round(Math.min(440, Math.max(300, vw * 0.225)));
}

function computeCoverTransform(
  vw: number,
  vh: number,
  sw: number,
  sh: number,
  bgPos: "right center" | "left center" | "center center",
  figureAnchorX: number,
  useStripShift: boolean
) {
  const scale = Math.max(vw / sw, vh / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;
  const stripW = useStripShift ? getArtStripWidth(vw) : 0;
  let offX: number;
  if (stripW > 0) {
    // Position the theme's focal figure (and cloth + overlay) centered in the right art strip.
    // Clamp on the right so no gap ever opens past vw; left gaps blend smoothly into --bg.
    const stripCenterX = vw - stripW * 0.5;
    offX = Math.max(vw - drawW, stripCenterX - figureAnchorX * drawW);
  } else {
    offX =
      bgPos === "left center"
        ? 0
        : bgPos === "center center"
        ? (vw - drawW) * 0.5
        : vw - drawW;
  }
  const offY = (vh - drawH) * 0.5;
  return { scale, drawW, drawH, offX, offY, stripW };
}

interface LivingBackgroundProps {
  /**
   * "strip" (default, inside app shell): shifts figure cleanly into the right
   * unobstructed art strip at >= 1360px and hides the strip under a calm wash below.
   * "full" (login / register / onboarding): centers full scenic art behind modals.
   */
  layout?: "strip" | "full";
}

/**
 * Shared living background rendered once behind the app shell.
 *
 * CRITICAL ALIGNMENT GUARANTEE:
 * Layer 0 (bg.jpg), Layer 1 (overlay.png pulsing glow), and Layer 2 (cloth.png
 * swaying coat/scarf) are ALL drawn inside ONE single <canvas> using the exact
 * same container-measured `scale, offX, offY` transform (never window.innerWidth
 * vs CSS background-size: cover). This keeps figure and cloth locked to <0.1px
 * at every viewport width (390px -> 1920px+) and zoom level (80% -> 150%), even
 * when Layout B shifts the figure right per theme.
 */
export default function LivingBackground({ layout = "strip" }: LivingBackgroundProps) {
  const { themeConfig, motionEnabled } = useTheme();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const sceneCanvas = sceneRef.current;
    const fxCanvas = fxRef.current;
    if (!root || !sceneCanvas || !fxCanvas) return;

    const sceneCtx = sceneCanvas.getContext("2d");
    const fxCtx = fxCanvas.getContext("2d");
    if (!sceneCtx || !fxCtx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let isPhone = false;

    const syncSize = () => {
      const rect = root.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      // Cap DPR at 2 for mobile battery efficiency while staying razor-sharp at 125-150% zoom
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      isPhone = width < 640;

      const pw = Math.max(1, Math.round(width * dpr));
      const ph = Math.max(1, Math.round(height * dpr));
      for (const c of [sceneCanvas, fxCanvas]) {
        if (c.width !== pw) c.width = pw;
        if (c.height !== ph) c.height = ph;
      }
      sceneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sceneCtx.imageSmoothingEnabled = true;
      sceneCtx.imageSmoothingQuality = "high";
    };
    syncSize();

    const rand = makeSeededRand(
      Array.from(themeConfig.key).reduce((acc, ch) => acc + ch.charCodeAt(0) * 31, 17)
    );

    const buildParticles = (): Particle[] => {
      let baseCount = 34;
      switch (themeConfig.particle) {
        case "motes": baseCount = 36; break;
        case "crimson_embers": baseCount = 42; break;
        case "leaves": baseCount = 20; break;
        case "feathers": baseCount = 16; break;
        case "crystals": baseCount = 32; break;
        case "bastion_ash": baseCount = 46; break;
        case "petals": baseCount = 30; break;
      }
      const count = Math.max(8, Math.round(baseCount * (isPhone ? 0.35 : 1)));
      const list: Particle[] = [];
      const activeStripW = layout === "strip" ? getArtStripWidth(width) : 0;
      for (let i = 0; i < count; i++) {
        const scenicBias =
          activeStripW > 0
            ? rand() < 0.78
              ? (width - activeStripW + rand() * activeStripW) / Math.max(1, width)
              : rand()
            : rand() < 0.72
            ? 0.42 + rand() * 0.58
            : rand();
        list.push({
          x: scenicBias * width,
          y: rand() * height,
          size: 1.5 + rand() * 4.8,
          speed: 0.4 + rand() * 1.1,
          drift: (rand() - 0.5) * 2,
          phase: rand() * Math.PI * 2,
          rot: rand() * Math.PI * 2,
          rotSpd: (rand() - 0.5) * 1.5,
          alpha: 0.28 + rand() * 0.52,
          kind: i % 3,
        });
      }
      return list;
    };

    let particles = buildParticles();

    // Load all scene bitmaps into the same coordinate space
    const bgImg = new Image();
    bgImg.src = themeConfig.bgSrc;

    let overlayImg: HTMLImageElement | null = null;
    if (themeConfig.overlaySrc) {
      const oi = new Image();
      oi.src = themeConfig.overlaySrc;
      overlayImg = oi;
    }

    let clothImg: HTMLImageElement | null = null;
    if (themeConfig.cloth) {
      const ci = new Image();
      ci.src = themeConfig.cloth.src;
      clothImg = ci;
    }

    const bgRgb = hexToRgb(themeConfig.swatches.bg);

    const drawScene = (tSec: number, animated: boolean) => {
      sceneCtx.globalCompositeOperation = "source-over";
      sceneCtx.globalAlpha = 1;
      sceneCtx.fillStyle = themeConfig.swatches.bg;
      sceneCtx.fillRect(0, 0, width, height);
      if (!bgImg.complete || !bgImg.naturalWidth) return;

      const { scale, drawW, drawH, offX, offY } = computeCoverTransform(
        width,
        height,
        bgImg.naturalWidth,
        bgImg.naturalHeight,
        themeConfig.bgPos,
        themeConfig.figureAnchorX,
        layout === "strip"
      );

      // Layer 0: Base painted plate
      sceneCtx.drawImage(bgImg, offX, offY, drawW, drawH);

      // Layer 1: Optional screen-blended pulsing glow (e.g. Bastion lava)
      if (overlayImg && overlayImg.complete && overlayImg.naturalWidth) {
        const pulseAlpha = animated
          ? 0.18 +
            0.66 *
              (0.5 +
                0.5 * Math.sin(tSec * 1.15) * 0.78 +
                0.22 * Math.sin(tSec * 2.4))
          : 0.35;
        sceneCtx.save();
        sceneCtx.globalCompositeOperation = "screen";
        sceneCtx.globalAlpha = pulseAlpha;
        sceneCtx.drawImage(overlayImg, offX, offY, drawW, drawH);
        sceneCtx.restore();
      }

      // Layer 2: Real cloth sprite — IDENTICAL transform (offX, offY, scale) as bgImg!
      // Wave displacement scales with `scale` so motion matches pixel size at 390px..1920px+ & 80-150% zoom.
      const cfg = themeConfig.cloth;
      if (cfg && clothImg && clothImg.complete && clothImg.naturalWidth) {
        // Guard against sprite source size differing from reference coords
        const refScaleX = bgImg.naturalWidth / themeConfig.srcWidth;
        const refScaleY = bgImg.naturalHeight / themeConfig.srcHeight;
        const dx = offX + cfg.x * refScaleX * scale;
        const dy = offY + cfg.y * refScaleY * scale;
        const sliceW = scale * refScaleX;
        const dh = cfg.h * refScaleY * scale;
        const srcSliceH = clothImg.naturalHeight;

        if (dx + cfg.w * sliceW > 0 && dx < width) {
          for (let c = 0; c < cfg.w; c++) {
            const u = c / Math.max(1, cfg.w - 1); // 0 at anchor -> 1 at tip
            const env = Math.pow(u, 1.35);
            const gust = 0.78 + 0.28 * Math.sin(tSec * 0.75 + u * 0.8);
            const wy = animated
              ? (Math.sin(tSec * cfg.freq - u * 4.4) * cfg.amp * env * gust +
                  Math.sin(tSec * (cfg.freq * 1.9) - u * 7.2) *
                    (cfg.amp * 0.28) *
                    env) *
                scale
              : 0;
            const srcX = (c / cfg.w) * clothImg.naturalWidth;
            const srcW = clothImg.naturalWidth / cfg.w;
            sceneCtx.drawImage(
              clothImg,
              srcX,
              0,
              srcW,
              srcSliceH,
              dx + c * sliceW,
              dy + wy,
              // Small overlap prevents hairline seams at fractional zoom DPRs (125%, 150%, 80%)
              sliceW + 0.5,
              dh
            );
          }
        }
      }

      // Blend exposed left edge seamlessly into the theme background when artwork shifts right
      if (offX > 0.5) {
        const blendW = Math.min(280, drawW * 0.24);
        const fade = sceneCtx.createLinearGradient(offX - 2, 0, offX + blendW, 0);
        fade.addColorStop(0, `rgba(${bgRgb}, 1)`);
        fade.addColorStop(0.35, `rgba(${bgRgb}, 0.85)`);
        fade.addColorStop(1, `rgba(${bgRgb}, 0)`);
        sceneCtx.fillStyle = fade;
        sceneCtx.fillRect(0, 0, offX + blendW + 2, height);
      }

      // Layer 3: Subtle atmospheric effects anchored in the same scene coordinate space
      if (!animated) return;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 0.95);
      switch (themeConfig.atmoKind) {
        case "rift": {
          const gx = offX + 942 * (bgImg.naturalWidth / themeConfig.srcWidth) * scale;
          const gy = offY + 340 * (bgImg.naturalHeight / themeConfig.srcHeight) * scale;
          const r = (210 + pulse * 35) * scale;
          const g = sceneCtx.createRadialGradient(gx, gy, 8, gx, gy, Math.max(40, r));
          g.addColorStop(0, `rgba(90,225,255,${0.1 + pulse * 0.08})`);
          g.addColorStop(0.5, `rgba(167,139,250,${0.05 + pulse * 0.04})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          sceneCtx.fillStyle = g;
          sceneCtx.fillRect(0, 0, width, height);
          break;
        }
        case "eclipse": {
          const gx = offX + 920 * (bgImg.naturalWidth / themeConfig.srcWidth) * scale;
          const gy = offY + 132 * (bgImg.naturalHeight / themeConfig.srcHeight) * scale;
          const r = (165 + pulse * 26) * scale;
          const g = sceneCtx.createRadialGradient(gx, gy, 18, gx, gy, Math.max(40, r));
          g.addColorStop(0, `rgba(255,110,90,${0.09 + pulse * 0.1})`);
          g.addColorStop(0.55, `rgba(220,58,66,${0.05 + pulse * 0.04})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          sceneCtx.fillStyle = g;
          sceneCtx.fillRect(0, 0, width, height);
          break;
        }
        case "jade_wind": {
          if (isPhone) break;
          sceneCtx.save();
          sceneCtx.lineWidth = 2;
          for (let i = 0; i < 2; i++) {
            const off = (tSec * 28 + i * 240) % 620;
            const g = sceneCtx.createLinearGradient(width * 0.44, 0, width, 0);
            g.addColorStop(0, "rgba(52,224,161,0)");
            g.addColorStop(0.5, `rgba(94,234,212,${0.09 + 0.05 * Math.sin(tSec * 0.8 + i)})`);
            g.addColorStop(1, "rgba(52,224,161,0)");
            sceneCtx.strokeStyle = g;
            sceneCtx.beginPath();
            for (let x = width * 0.44; x <= width; x += 24) {
              const y = height * (0.38 + i * 0.12) + Math.sin((x - off) * 0.008 + i) * 28;
              if (x === width * 0.44) sceneCtx.moveTo(x, y);
              else sceneCtx.lineTo(x, y);
            }
            sceneCtx.stroke();
          }
          sceneCtx.restore();
          break;
        }
        case "astral_shafts": {
          sceneCtx.save();
          const shafts = isPhone ? 2 : 3;
          for (let i = 0; i < shafts; i++) {
            const sway = Math.sin(tSec * 0.45 + i * 1.9) * 22;
            const a = 0.08 + 0.05 * Math.sin(tSec * 0.7 + i * 2.1);
            const bx = width * (0.62 + i * 0.09) + sway;
            const g = sceneCtx.createLinearGradient(bx - 100, 0, bx + 80, height * 0.72);
            g.addColorStop(0, `rgba(255,255,255,${a})`);
            g.addColorStop(0.55, `rgba(186,228,255,${a * 0.88})`);
            g.addColorStop(1, "rgba(186,228,255,0)");
            sceneCtx.fillStyle = g;
            sceneCtx.beginPath();
            sceneCtx.moveTo(bx - 50, 0);
            sceneCtx.lineTo(bx + 24, 0);
            sceneCtx.lineTo(bx + 150, height * 0.74);
            sceneCtx.lineTo(bx + 36, height * 0.74);
            sceneCtx.closePath();
            sceneCtx.fill();
          }
          sceneCtx.restore();
          break;
        }
        case "sky_sheen": {
          const sx = width * 0.56 + Math.sin(tSec * 0.35) * 70;
          const g = sceneCtx.createRadialGradient(sx, height * 0.16, 16, sx, height * 0.16, 360);
          g.addColorStop(0, `rgba(255,255,255,${0.09 + pulse * 0.05})`);
          g.addColorStop(1, "rgba(255,255,255,0)");
          sceneCtx.fillStyle = g;
          sceneCtx.fillRect(0, 0, width, height);
          break;
        }
        case "lava_breath": {
          sceneCtx.save();
          sceneCtx.strokeStyle = "rgba(180,198,216,0.11)";
          sceneCtx.lineWidth = 1;
          const drops = isPhone ? 10 : 24;
          const startX = isPhone ? 0 : width * 0.42;
          const spanX = width - startX;
          for (let i = 0; i < drops; i++) {
            const rx = ((i * 137 + tSec * 70) % Math.max(200, spanX)) + startX;
            const ry = ((i * 211 + tSec * 360) % (height + 60)) - 30;
            sceneCtx.beginPath();
            sceneCtx.moveTo(rx, ry);
            sceneCtx.lineTo(rx - 12, ry + 32);
            sceneCtx.stroke();
          }
          sceneCtx.restore();
          break;
        }
        case "sakura_sun": {
          const gx = width * 0.78 + Math.sin(tSec * 0.3) * 36;
          const g = sceneCtx.createRadialGradient(gx, height * 0.14, 10, gx, height * 0.14, 340);
          g.addColorStop(0, `rgba(255,244,230,${0.1 + pulse * 0.06})`);
          g.addColorStop(1, "rgba(255,244,230,0)");
          sceneCtx.fillStyle = g;
          sceneCtx.fillRect(0, 0, width, height);
          break;
        }
      }
    };

    const drawParticles = (tSec: number) => {
      fxCtx.clearRect(0, 0, width, height);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        switch (themeConfig.particle) {
          case "motes": {
            const y = (((p.y - tSec * (14 + p.speed * 18)) % (height + 40)) + (height + 40)) % (height + 40) - 20;
            const x = p.x + Math.sin(tSec * 0.7 + p.phase) * 18;
            const r = 1.8 + p.size * 0.72;
            const tw = 0.52 + 0.48 * Math.sin(tSec * 1.9 + p.phase);
            const col = p.kind === 0 ? "167,139,250" : "56,217,245";
            const g = fxCtx.createRadialGradient(x, y, 0, x, y, r * 3.3);
            g.addColorStop(0, `rgba(${col},${(p.alpha * tw * 0.9).toFixed(3)})`);
            g.addColorStop(0.45, `rgba(${col},${(p.alpha * tw * 0.24).toFixed(3)})`);
            g.addColorStop(1, "rgba(0,0,0,0)");
            fxCtx.fillStyle = g;
            fxCtx.beginPath();
            fxCtx.arc(x, y, r * 3.3, 0, Math.PI * 2);
            fxCtx.fill();
            break;
          }
          case "crimson_embers": {
            const y = (((p.y - tSec * (26 + p.speed * 32)) % (height + 40)) + (height + 40)) % (height + 40) - 20;
            const x = (p.x + tSec * (6 + p.drift * 7) + Math.sin(tSec * 1.3 + p.phase) * 16 + width) % width;
            const tw = 0.55 + 0.45 * Math.sin(tSec * 3.2 + p.phase);
            const col = p.kind === 0 ? "245,185,66" : "255,90,95";
            const r = 1.4 + p.size * 0.55;
            const g = fxCtx.createRadialGradient(x, y, 0, x, y, r * 3.1);
            g.addColorStop(0, `rgba(255,232,190,${(p.alpha * tw).toFixed(3)})`);
            g.addColorStop(0.38, `rgba(${col},${(p.alpha * tw * 0.68).toFixed(3)})`);
            g.addColorStop(1, "rgba(0,0,0,0)");
            fxCtx.fillStyle = g;
            fxCtx.beginPath();
            fxCtx.arc(x, y, r * 3.1, 0, Math.PI * 2);
            fxCtx.fill();
            break;
          }
          case "leaves": {
            const x = (((p.x - tSec * (28 + p.speed * 24)) % (width + 80)) + (width + 80)) % (width + 80) - 40;
            const y = (((p.y + tSec * (10 + p.speed * 10) + Math.sin(tSec * 1.4 + p.phase) * 24) % (height + 60)) + (height + 60)) % (height + 60) - 30;
            const sc = 0.78 + p.size * 0.16;
            fxCtx.save();
            fxCtx.translate(x, y);
            fxCtx.rotate(p.rot + tSec * p.rotSpd);
            fxCtx.scale(sc, sc * (0.55 + 0.45 * Math.cos(tSec * 2.1 + p.phase)));
            fxCtx.fillStyle = p.kind === 0 ? `rgba(110,231,183,${(p.alpha * 0.85).toFixed(3)})` : `rgba(52,211,153,${(p.alpha * 0.80).toFixed(3)})`;
            fxCtx.beginPath();
            fxCtx.moveTo(-10, 0);
            fxCtx.quadraticCurveTo(-1, -5.5, 11, 0);
            fxCtx.quadraticCurveTo(-1, 5.5, -10, 0);
            fxCtx.fill();
            fxCtx.restore();
            break;
          }
          case "feathers": {
            const y = (((p.y + tSec * (12 + p.speed * 11)) % (height + 80)) + (height + 80)) % (height + 80) - 40;
            const x = (((p.x - tSec * (10 + p.speed * 11) + Math.sin(tSec * 0.95 + p.phase) * 28) % (width + 80)) + (width + 80)) % (width + 80) - 40;
            const sc = 0.75 + p.size * 0.17;
            fxCtx.save();
            fxCtx.translate(x, y);
            fxCtx.rotate(-0.4 + Math.sin(tSec * 1.2 + p.phase) * 0.42);
            fxCtx.scale(sc, sc);
            fxCtx.fillStyle = `rgba(255,255,255,${(0.6 + p.alpha * 0.34).toFixed(3)})`;
            fxCtx.strokeStyle = `rgba(148,175,212,${(0.35 + p.alpha * 0.25).toFixed(3)})`;
            fxCtx.lineWidth = 0.9;
            fxCtx.beginPath();
            fxCtx.moveTo(-14, 0);
            fxCtx.bezierCurveTo(-5, -6, 6, -4, 13, 0);
            fxCtx.bezierCurveTo(6, 4.5, -5, 4, -14, 0);
            fxCtx.fill();
            fxCtx.stroke();
            fxCtx.beginPath();
            fxCtx.moveTo(-15, 0.5);
            fxCtx.lineTo(12, 0);
            fxCtx.stroke();
            fxCtx.restore();
            break;
          }
          case "crystals": {
            const y = (((p.y - tSec * (9 + p.speed * 10)) % (height + 40)) + (height + 40)) % (height + 40) - 20;
            const x = p.x + Math.sin(tSec * 0.65 + p.phase) * 14;
            const tw = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 1.85 + p.phase), 2);
            const r = 4.2 + p.size * 1.0;
            const col = p.kind === 0 ? "14,100,155" : p.kind === 1 ? "79,79,159" : "255,255,255";
            fxCtx.save();
            fxCtx.translate(x, y);
            fxCtx.globalAlpha = Math.min(0.86, p.alpha * tw * 1.05);
            const g = fxCtx.createRadialGradient(0, 0, 0, 0, 0, r * 1.8);
            g.addColorStop(0, "rgba(255,255,255,0.92)");
            g.addColorStop(0.4, `rgba(${col},0.32)`);
            g.addColorStop(1, "rgba(255,255,255,0)");
            fxCtx.fillStyle = g;
            fxCtx.beginPath();
            fxCtx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
            fxCtx.fill();
            fxCtx.fillStyle = p.kind === 2 ? "#FFFFFF" : `rgba(${col},0.85)`;
            fxCtx.beginPath();
            fxCtx.moveTo(0, -r);
            fxCtx.quadraticCurveTo(0.8, -0.8, r, 0);
            fxCtx.quadraticCurveTo(0.8, 0.8, 0, r);
            fxCtx.quadraticCurveTo(-0.8, 0.8, -r, 0);
            fxCtx.quadraticCurveTo(-0.8, -0.8, 0, -r);
            fxCtx.fill();
            fxCtx.restore();
            break;
          }
          case "bastion_ash": {
            if (p.kind === 0) {
              const y = (((p.y + tSec * (14 + p.speed * 13)) % (height + 40)) + (height + 40)) % (height + 40) - 20;
              const x = (((p.x - tSec * (18 + p.speed * 10) + Math.sin(tSec * 1.1 + p.phase) * 18) % (width + 40)) + (width + 40)) % (width + 40) - 20;
              fxCtx.fillStyle = `rgba(195,205,218,${(p.alpha * 0.45).toFixed(3)})`;
              fxCtx.beginPath();
              fxCtx.ellipse(x, y, 2 + p.size * 0.35, 1 + p.size * 0.22, p.rot + tSec, 0, Math.PI * 2);
              fxCtx.fill();
            } else {
              const y = (((p.y - tSec * (28 + p.speed * 34)) % (height + 40)) + (height + 40)) % (height + 40) - 20;
              const x = (p.x + tSec * (8 + p.drift * 9) + Math.sin(tSec * 1.6 + p.phase) * 16 + width) % width;
              const tw = 0.55 + 0.45 * Math.sin(tSec * 3.5 + p.phase);
              const r = 1.5 + p.size * 0.52;
              const g = fxCtx.createRadialGradient(x, y, 0, x, y, r * 3.4);
              g.addColorStop(0, `rgba(255,220,165,${(p.alpha * tw).toFixed(3)})`);
              g.addColorStop(0.38, `rgba(255,122,47,${(p.alpha * tw * 0.78).toFixed(3)})`);
              g.addColorStop(1, "rgba(0,0,0,0)");
              fxCtx.fillStyle = g;
              fxCtx.beginPath();
              fxCtx.arc(x, y, r * 3.4, 0, Math.PI * 2);
              fxCtx.fill();
            }
            break;
          }
          case "petals": {
            const y = (((p.y + tSec * (18 + p.speed * 18)) % (height + 60)) + (height + 60)) % (height + 60) - 30;
            const x = (((p.x - tSec * (22 + p.speed * 16) + Math.sin(tSec * 1.2 + p.phase) * 26) % (width + 60)) + (width + 60)) % (width + 60) - 30;
            const sc = 0.72 + p.size * 0.2;
            fxCtx.save();
            fxCtx.translate(x, y);
            fxCtx.rotate(p.rot + tSec * p.rotSpd);
            fxCtx.scale(sc, sc * (0.52 + 0.48 * Math.sin(tSec * 2 + p.phase)));
            const col = p.kind === 0 ? "251,182,206" : p.kind === 1 ? "244,114,182" : "255,228,236";
            fxCtx.fillStyle = `rgba(${col},${(0.56 + p.alpha * 0.34).toFixed(3)})`;
            fxCtx.beginPath();
            fxCtx.moveTo(0, 7);
            fxCtx.bezierCurveTo(-8, 4, -9, -6, -3, -9);
            fxCtx.lineTo(0, -5);
            fxCtx.lineTo(3, -9);
            fxCtx.bezierCurveTo(9, -6, 8, 4, 0, 7);
            fxCtx.fill();
            fxCtx.restore();
            break;
          }
        }
      }
    };

    const drawStatic = () => {
      drawScene(0, false);
      fxCtx.clearRect(0, 0, width, height);
    };

    let rafId = 0;
    const startMs = performance.now();

    const loop = (nowMs: number) => {
      if (!motionEnabled || document.hidden) return;
      const tSec = (nowMs - startMs) / 1000;
      drawScene(tSec, true);
      drawParticles(tSec);
      rafId = requestAnimationFrame(loop);
    };

    const onAssetLoad = () => {
      if (!motionEnabled || document.hidden) drawStatic();
    };
    bgImg.addEventListener("load", onAssetLoad);
    if (overlayImg) overlayImg.addEventListener("load", onAssetLoad);
    if (clothImg) clothImg.addEventListener("load", onAssetLoad);

    const onVisibility = () => {
      cancelAnimationFrame(rafId);
      if (!document.hidden && motionEnabled) {
        rafId = requestAnimationFrame(loop);
      }
    };

    // ResizeObserver watches the exact fixed container box (handles scrollbars, 80-150% zoom, DPR changes!)
    const ro = new ResizeObserver(() => {
      syncSize();
      particles = buildParticles();
      if (!motionEnabled || document.hidden) {
        drawStatic();
      } else {
        drawScene((performance.now() - startMs) / 1000, true);
      }
    });
    ro.observe(root);

    // Also re-sync on DPR/zoom change via window resize
    const onResize = () => {
      syncSize();
      particles = buildParticles();
      if (!motionEnabled || document.hidden) drawStatic();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);

    if (motionEnabled) {
      drawScene(0, true);
      if (!document.hidden) rafId = requestAnimationFrame(loop);
    } else {
      drawStatic();
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      bgImg.removeEventListener("load", onAssetLoad);
      if (overlayImg) overlayImg.removeEventListener("load", onAssetLoad);
      if (clothImg) clothImg.removeEventListener("load", onAssetLoad);
    };
  }, [themeConfig, motionEnabled, layout]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none bg-[var(--bg)]"
      data-living-bg={themeConfig.key}
      data-bg-layout={layout}
      data-motion={motionEnabled ? "on" : "off"}
    >
      {/* Unified scene canvas: bg.jpg + pulsing overlay + cloth sprite + left-edge blend share ONE exact transform */}
      <canvas ref={sceneRef} className="absolute inset-0 w-full h-full" />
      {/* Layered readability scrim (opens clear right strip at >=1360px; washes softly below) */}
      <div
        className={`absolute inset-0 ${
          layout === "strip" ? "ascend-scrim-strip" : "ascend-scrim-full"
        }`}
      />
      {/* Per-theme ambient particles */}
      <canvas ref={fxRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
