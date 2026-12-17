"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/ThemeProvider";

export default function SeasonalAmbient() {
  const { season, isDark } = useTheme();
  const canvasRef = useRef(null);

  useEffect(() => {
    if (season !== "winter" && season !== "summer") return undefined;
    if (typeof window === "undefined") return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    function handleResize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", handleResize);

    const count = season === "winter" ? 48 : 34;
    const particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: season === "winter" ? 1.2 + Math.random() * 2.4 : 1.5 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * (season === "winter" ? 0.35 : 0.45),
      vy: season === "winter" ? 0.35 + Math.random() * 0.75 : -(0.25 + Math.random() * 0.55),
      alpha: 0.25 + Math.random() * 0.55,
      twinklePhase: Math.random() * Math.PI * 2,
      isStar: season === "winter" && idx % 5 === 0,
    }));

    function drawSnowflake(x, y, r, alpha) {
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = isDark ? `rgba(224, 242, 254, ${alpha})` : `rgba(56, 189, 248, ${alpha})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i += 1) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-r * 1.4, 0);
        ctx.lineTo(r * 1.4, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    function tick() {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.twinklePhase += 0.025;

        if (p.y > height + 10) {
          p.y = -10;
          p.x = Math.random() * width;
        } else if (p.y < -10) {
          p.y = height + 10;
          p.x = Math.random() * width;
        }
        if (p.x > width + 10) p.x = -10;
        if (p.x < -10) p.x = width + 10;

        const pulse = p.alpha * (0.7 + 0.3 * Math.sin(p.twinklePhase));

        if (season === "winter") {
          if (p.isStar) {
            drawSnowflake(p.x, p.y, p.r, pulse);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = isDark
              ? `rgba(226, 232, 240, ${pulse})`
              : `rgba(59, 130, 246, ${pulse * 0.65})`;
            ctx.fill();
          }
        } else {
          // Summer: warm sunlit motes / firefly sparkles
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.4);
          grad.addColorStop(
            0,
            isDark ? `rgba(253, 224, 71, ${pulse})` : `rgba(245, 158, 11, ${pulse * 0.85})`,
          );
          grad.addColorStop(1, "rgba(251, 191, 36, 0)");
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
    };
  }, [season, isDark]);

  if (season !== "winter" && season !== "summer") {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 40,
      }}
    />
  );
}
