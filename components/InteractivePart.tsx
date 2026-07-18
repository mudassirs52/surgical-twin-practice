"use client";

import { useState } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { ReactNode } from "react";

type InteractivePartProps = {
  name: string;
  position?: [number, number, number];
  onSelect: (name: string) => void;
  children: ReactNode; // geometry + material yahan se aayenge
};

/**
 * Reusable interaction wrapper - koi bhi mesh (geometry + material)
 * isay children ke through pass kar sakta hai. Hover aur click
 * logic yahan centralized hai, taake har jagah dubara na likhna pare.
 */
export default function InteractivePart({
  name,
  position = [0, 0, 0],
  onSelect,
  children,
}: InteractivePartProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <mesh
      name={name}
      position={position}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "default";
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(name);
      }}
      scale={hovered ? 1.05 : 1}
    >
      {children}
    </mesh>
  );
}