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

function computeCoverTransform(
  vw: number,
  vh: number,
  sw: number,
  sh: number,
  bgPos: "right center" | "left center" | "center center"
) {
  const scale = Math.max(vw / sw, vh / sh);
  const drawW = sw * scale;
  const drawH = sh * scale;
  const offX =
    bgPos === "left center"
      ? 0
      : bgPos === "center center"
      ? (vw - drawW) * 0.5
      : vw - drawW;
  const offY = (vh - drawH) * 0.5;
  return { scale, offX, offY };
}

/**
 * Shared living background rendered once behind the app shell:
 * Layer 0: theme bg.jpg (clean plate when available)
 * Layer 1: optional screen-blended pulsing overlay (e.g. Bastion lava glow)
 * Layer 2: atmospheric sheen/shafts/corona/rain canvas
 * Layer 3: optional real cloth sprite canvas (01 coat flap, 03 scarf ribbons)
 * Layer 4: layered readability scrim (desktop & phone CSS variables)
 * Layer 5: calm per-theme particles (35% cap on phones, pauses on hidden tab)
 */
export default function LivingBackground() {
  const { themeConfig, motionEnabled } = useTheme();
  const atmoRef = useRef<HTMLCanvasElement | null>(null);
  const clothRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef<HTMLCanvasElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const atmoCanvas = atmoRef.current;
    const clothCanvas = clothRef.current;
    const fxCanvas = fxRef.current;
    if (!atmoCanvas || !clothCanvas || !fxCanvas) return;

    const atmoCtx = atmoCanvas.getContext("2d");
    const clothCtx = clothCanvas.getContext("2d");
    const fxCtx = fxCanvas.getContext("2d");
    if (!atmoCtx || !clothCtx || !fxCtx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let isPhone = width < 640;

    const syncSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      isPhone = width < 640;
      for (const c of [atmoCanvas, clothCanvas, fxCanvas]) {
        c.width = Math.round(width * dpr);
        c.height = Math.round(height * dpr);
        c.style.width = `${width}px`;
        c.style.height = `${height}px`;
      }
      atmoCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      clothCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      for (let i = 0; i < count; i++) {
        const scenicBias = rand() < 0.72 ? 0.42 + rand() * 0.58 : rand();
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

    // Load cloth sprite if configured for this theme (01 Abyssal, 03 Jade)
    let clothImg: HTMLImageElement | null = null;
    if (themeConfig.cloth) {
      const img = new Image();
      img.src = themeConfig.cloth.src;
      clothImg = img;
    }

    const drawCloth = (tSec: number) => {
      clothCtx.clearRect(0, 0, width, height);
      const cfg = themeConfig.cloth;
      if (!cfg || !clothImg || !clothImg.complete || !clothImg.naturalWidth) return;
      // Only show cloth sprite when viewport is landscape-ish so hero stays framed consistently
      const { scale, offX, offY } = computeCoverTransform(
        width,
        height,
        themeConfig.srcWidth,
        themeConfig.srcHeight,
        themeConfig.bgPos
      );
      const dx = offX + cfg.x * scale;
      const dy = offY + cfg.y * scale;
      const dh = cfg.h * scale;
      if (dx + cfg.w * scale < 0 || dx > width) return;

      for (let c = 0; c < cfg.w; c++) {
        const u = c / Math.max(1, cfg.w - 1);
        const env = Math.pow(u, 1.35);
        const gust = 0.78 + 0.28 * Math.sin(tSec * 0.75 + u * 0.8);
        const wy =
          Math.sin(tSec * cfg.freq - u * 4.4) * cfg.amp * env * gust +
          Math.sin(tSec * (cfg.freq * 1.9) - u * 7.2) * (cfg.amp * 0.28) * env;
        clothCtx.drawImage(
          clothImg,
          c,
          0,
          1,
          cfg.h,
          dx + c * scale,
          dy + wy,
          scale + 0.35,
          dh
        );
      }
    };

    const drawAtmosphere = (tSec: number) => {
      atmoCtx.clearRect(0, 0, width, height);
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 0.95);
      const { scale, offX, offY } = computeCoverTransform(
        width,
        height,
        themeConfig.srcWidth,
        themeConfig.srcHeight,
        themeConfig.bgPos
      );

      if (overlayRef.current) {
        const o =
          0.18 +
          0.66 *
            (0.5 +
              0.5 * Math.sin(tSec * 1.15) * 0.78 +
              0.22 * Math.sin(tSec * 2.4));
        overlayRef.current.style.opacity = o.toFixed(3);
      }

      switch (themeConfig.atmoKind) {
        case "rift": {
          const gx = offX + 942 * scale;
          const gy = offY + 340 * scale;
          const r = (210 + pulse * 35) * (width / 1280);
          const g = atmoCtx.createRadialGradient(gx, gy, 8, gx, gy, Math.max(40, r));
          g.addColorStop(0, `rgba(90,225,255,${0.1 + pulse * 0.08})`);
          g.addColorStop(0.5, `rgba(167,139,250,${0.05 + pulse * 0.04})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          atmoCtx.fillStyle = g;
          atmoCtx.fillRect(0, 0, width, height);
          break;
        }
        case "eclipse": {
          const gx = offX + 920 * scale;
          const gy = offY + 132 * scale;
          const r = (165 + pulse * 26) * (width / 1280);
          const g = atmoCtx.createRadialGradient(gx, gy, 18, gx, gy, Math.max(40, r));
          g.addColorStop(0, `rgba(255,110,90,${0.09 + pulse * 0.1})`);
          g.addColorStop(0.55, `rgba(220,58,66,${0.05 + pulse * 0.04})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          atmoCtx.fillStyle = g;
          atmoCtx.fillRect(0, 0, width, height);
          break;
        }
        case "jade_wind": {
          if (isPhone) break;
          atmoCtx.save();
          atmoCtx.lineWidth = 2;
          for (let i = 0; i < 2; i++) {
            const off = (tSec * 28 + i * 240) % 620;
            const g = atmoCtx.createLinearGradient(width * 0.44, 0, width, 0);
            g.addColorStop(0, "rgba(52,224,161,0)");
            g.addColorStop(0.5, `rgba(94,234,212,${0.09 + 0.05 * Math.sin(tSec * 0.8 + i)})`);
            g.addColorStop(1, "rgba(52,224,161,0)");
            atmoCtx.strokeStyle = g;
            atmoCtx.beginPath();
            for (let x = width * 0.44; x <= width; x += 24) {
              const y = height * (0.38 + i * 0.12) + Math.sin((x - off) * 0.008 + i) * 28;
              if (x === width * 0.44) atmoCtx.moveTo(x, y);
              else atmoCtx.lineTo(x, y);
            }
            atmoCtx.stroke();
          }
          atmoCtx.restore();
          break;
        }
        case "astral_shafts": {
          atmoCtx.save();
          const shafts = isPhone ? 2 : 3;
          for (let i = 0; i < shafts; i++) {
            const sway = Math.sin(tSec * 0.45 + i * 1.9) * 22;
            const a = 0.08 + 0.05 * Math.sin(tSec * 0.7 + i * 2.1);
            const bx = width * (0.62 + i * 0.09) + sway;
            const g = atmoCtx.createLinearGradient(bx - 100, 0, bx + 80, height * 0.72);
            g.addColorStop(0, `rgba(255,255,255,${a})`);
            g.addColorStop(0.55, `rgba(186,228,255,${a * 0.88})`);
            g.addColorStop(1, "rgba(186,228,255,0)");
            atmoCtx.fillStyle = g;
            atmoCtx.beginPath();
            atmoCtx.moveTo(bx - 50, 0);
            atmoCtx.lineTo(bx + 24, 0);
            atmoCtx.lineTo(bx + 150, height * 0.74);
            atmoCtx.lineTo(bx + 36, height * 0.74);
            atmoCtx.closePath();
            atmoCtx.fill();
          }
          atmoCtx.restore();
          break;
        }
        case "sky_sheen": {
          const sx = width * 0.56 + Math.sin(tSec * 0.35) * 70;
          const g = atmoCtx.createRadialGradient(sx, height * 0.16, 16, sx, height * 0.16, 360);
          g.addColorStop(0, `rgba(255,255,255,${0.09 + pulse * 0.05})`);
          g.addColorStop(1, "rgba(255,255,255,0)");
          atmoCtx.fillStyle = g;
          atmoCtx.fillRect(0, 0, width, height);
          break;
        }
        case "lava_breath": {
          atmoCtx.save();
          atmoCtx.strokeStyle = "rgba(180,198,216,0.11)";
          atmoCtx.lineWidth = 1;
          const drops = isPhone ? 10 : 24;
          const startX = isPhone ? 0 : width * 0.42;
          const spanX = width - startX;
          for (let i = 0; i < drops; i++) {
            const rx = ((i * 137 + tSec * 70) % Math.max(200, spanX)) + startX;
            const ry = ((i * 211 + tSec * 360) % (height + 60)) - 30;
            atmoCtx.beginPath();
            atmoCtx.moveTo(rx, ry);
            atmoCtx.lineTo(rx - 12, ry + 32);
            atmoCtx.stroke();
          }
          atmoCtx.restore();
          break;
        }
        case "sakura_sun": {
          const gx = width * 0.78 + Math.sin(tSec * 0.3) * 36;
          const g = atmoCtx.createRadialGradient(gx, height * 0.14, 10, gx, height * 0.14, 340);
          g.addColorStop(0, `rgba(255,244,230,${0.10 + pulse * 0.06})`);
          g.addColorStop(1, "rgba(255,244,230,0)");
          atmoCtx.fillStyle = g;
          atmoCtx.fillRect(0, 0, width, height);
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
      atmoCtx.clearRect(0, 0, width, height);
      fxCtx.clearRect(0, 0, width, height);
      if (overlayRef.current) overlayRef.current.style.opacity = "0.35";
      drawCloth(0);
    };

    let rafId = 0;
    const startMs = performance.now();

    const loop = (nowMs: number) => {
      if (!motionEnabled || document.hidden) return;
      const tSec = (nowMs - startMs) / 1000;
      drawAtmosphere(tSec);
      drawCloth(tSec);
      drawParticles(tSec);
      rafId = requestAnimationFrame(loop);
    };

    const onClothLoad = () => {
      if (!motionEnabled) drawCloth(0);
    };
    if (clothImg) clothImg.addEventListener("load", onClothLoad);

    const onVisibility = () => {
      cancelAnimationFrame(rafId);
      if (!document.hidden && motionEnabled) {
        rafId = requestAnimationFrame(loop);
      }
    };
    const onResize = () => {
      syncSize();
      particles = buildParticles();
      if (!motionEnabled) drawStatic();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", onResize);

    if (motionEnabled) {
      drawCloth(0);
      if (!document.hidden) rafId = requestAnimationFrame(loop);
    } else {
      drawStatic();
    }

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      if (clothImg) clothImg.removeEventListener("load", onClothLoad);
    };
  }, [themeConfig, motionEnabled]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
      data-living-bg={themeConfig.key}
      data-motion={motionEnabled ? "on" : "off"}
    >
      {/* Layer 0: Base painted artwork */}
      <div
        className="absolute inset-0 bg-cover bg-no-repeat"
        style={{
          backgroundImage: `url('${themeConfig.bgSrc}')`,
          backgroundPosition: themeConfig.bgPos,
        }}
      />
      {/* Layer 1: Optional screen-blended pulsing overlay (e.g. Bastion lava) */}
      {themeConfig.overlaySrc && (
        <div
          ref={overlayRef}
          className="absolute inset-0 bg-cover bg-no-repeat mix-blend-screen"
          style={{
            backgroundImage: `url('${themeConfig.overlaySrc}')`,
            backgroundPosition: themeConfig.bgPos,
            opacity: 0.35,
          }}
        />
      )}
      {/* Layer 2: Atmospheric sheen / light shafts / eclipse / rain */}
      <canvas ref={atmoRef} className="absolute inset-0" />
      {/* Layer 3: Real swaying cloth sprite (01 Abyssal, 03 Jade) */}
      <canvas ref={clothRef} className="absolute inset-0" />
      {/* Layer 4: Layered readability scrim */}
      <div className="ascend-scrim absolute inset-0" />
      {/* Layer 5: Per-theme particles */}
      <canvas ref={fxRef} className="absolute inset-0" />
    </div>
  );
}
