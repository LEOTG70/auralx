"use client";

import { MusicIcon } from "./icons";
import clsx from "clsx";
import { seedToGradient } from "@/lib/api";

interface ArtworkProps {
  src?: string;
  gradientSeed?: number;
  size?: number;
  rounded?: "sm" | "md" | "lg" | "xl" | "full";
  className?: string;
  showIcon?: boolean;
}

export function Artwork({ src, gradientSeed, size = 64, rounded = "md", className, showIcon = true }: ArtworkProps) {
  const roundedCls = {
    sm: "rounded",
    md: "rounded-md",
    lg: "rounded-lg",
    xl: "rounded-xl",
    full: "rounded-full",
  }[rounded];

  const isUrl = !!(src && (src.startsWith("http") || src.startsWith("/")));
  const isGradient = !!(src && (src.startsWith("linear-gradient") || src.startsWith("radial-gradient")));
  const fallbackBg = gradientSeed !== undefined ? seedToGradient(gradientSeed) : "linear-gradient(135deg, #333 0%, #1c1c22 100%)";

  let style: React.CSSProperties = {};
  if (size > 0 && !className?.includes("w-") && !className?.includes("h-")) {
    style.width = size;
    style.height = size;
  }
  if (isUrl) {
    style.backgroundImage = `url(${src})`;
    style.backgroundSize = "cover";
    style.backgroundPosition = "center";
  } else if (isGradient) {
    style.background = src;
  } else {
    style.background = fallbackBg;
  }

  return (
    <div
      className={clsx(
        "relative flex shrink-0 items-center justify-center overflow-hidden bg-neutral-800 shadow-md",
        roundedCls,
        className,
      )}
      style={style}
    >
      {!src && showIcon && (
        <MusicIcon size={Math.max(16, size * 0.35)} className="text-white/30" />
      )}
    </div>
  );
}
