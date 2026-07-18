"use client";

import { useEffect, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { ThreeEvent } from "@react-three/fiber";

const PART_NAMES: Record<string, string> = {
  mesh_id29: "liver_lobe_left",
  mesh_id31: "liver_lobe_right",
  mesh_id51: "gallbladder",
  mesh_id49: "cystic_duct",
  mesh_id48: "cystic_artery",
};

const HIDDEN_MESHES = new Set(["mesh_id1", "mesh_id112", "mesh_id113", "mesh_id114"]);

const PART_COLORS: Record<string, string> = {
  liver_lobe_left: "#8B5E3C",
  liver_lobe_right: "#A9744F",
  gallbladder: "#4CAF50",
  cystic_duct: "#FFA726",
  cystic_artery: "#EF5350",
};

function LiverModel({ onPartClick }: { onPartClick: (name: string) => void }) {
  const { scene } = useGLTF("/models/liver.glb");
  const [hoveredMesh, setHoveredMesh] = useState<THREE.Mesh | null>(null);

  useEffect(() => {
    scene.traverse((child) => {
      if (child.type !== "Mesh") return;
      const mesh = child as THREE.Mesh;

      if (HIDDEN_MESHES.has(mesh.name)) {
        mesh.visible = false;
        return;
      }

      const anatomicalName = PART_NAMES[mesh.name];
      if (anatomicalName) {
        mesh.userData.anatomicalName = anatomicalName;
        mesh.material = new THREE.MeshStandardMaterial({
          color: PART_COLORS[anatomicalName] ?? "gray",
        });
      }
    });
  }, [scene]);

  // hover hone par emissive glow add/remove karta hai
  useEffect(() => {
    scene.traverse((child) => {
      if (child.type !== "Mesh") return;
      const mesh = child as THREE.Mesh;
      const material = mesh.material as THREE.MeshStandardMaterial;
      if (!material || !mesh.userData.anatomicalName) return;

      material.emissive = new THREE.Color(mesh === hoveredMesh ? 0x333333 : 0x000000);
    });
  }, [hoveredMesh, scene]);

  return (
    <primitive
      object={scene}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        const anatomicalName = e.object.userData.anatomicalName;
        if (anatomicalName) onPartClick(anatomicalName);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (e.object.userData.anatomicalName) {
          setHoveredMesh(e.object as THREE.Mesh);
          document.body.style.cursor = "pointer";
        }
      }}
      onPointerOut={() => {
        setHoveredMesh(null);
        document.body.style.cursor = "default";
      }}
    />
  );
}

export default function Scene() {
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      <Canvas camera={{ position: [0, 0, 5] }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[5, 5, 5]} intensity={1} />
        <LiverModel onPartClick={setSelected} />
        <OrbitControls />
      </Canvas>

      <div
        style={{
          position: "absolute",
          top: 20,
          left: 20,
          color: "black",
          fontSize: 18,
          fontWeight: "bold",
          background: "white",
          padding: "8px 12px",
          borderRadius: 6,
        }}
      >
        {selected ? `Selected: ${selected}` : "Click an anatomical structure"}
      </div>
    </div>
  );
}

useGLTF.preload("/models/liver.glb");