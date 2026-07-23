"use client";

import { useEffect, useRef, useState } from "react";
import { useGLTF, OrbitControls } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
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

// "remove" aur "move" dono ab isi ek drag-mechanism ko share karte hain
type Mode = "view" | "remove" | "move" | "rotate";

function LiverModel({
  onPartClick,
  mode,
}: {
  onPartClick: (name: string) => void;
  mode: Mode;
}) {
  const { scene } = useGLTF("/models/liver.glb");
  const { camera, gl, raycaster } = useThree();
  const [hoveredMesh, setHoveredMesh] = useState<THREE.Mesh | null>(null);

  const dragState = useRef<{
    mesh: THREE.Mesh | null;
    kind: "drag" | "rotate" | null; // "drag" = move/remove dono isi se hote hain
    plane: THREE.Plane;
    lastX: number;
  }>({ mesh: null, kind: null, plane: new THREE.Plane(), lastX: 0 });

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

  useEffect(() => {
    function getNDC(e: PointerEvent) {
      const rect = gl.domElement.getBoundingClientRect();
      return new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
    }

    function onPointerMove(e: PointerEvent) {
      const drag = dragState.current;
      if (!drag.mesh) return;

      if (drag.kind === "drag") {
        // mouse ki 2D position ko 3D world point mein convert karte hain,
        // us invisible plane ke through jo part ki depth par set hui thi
        const ndc = getNDC(e);
        raycaster.setFromCamera(ndc, camera);
        const point = new THREE.Vector3();
        const hit = raycaster.ray.intersectPlane(drag.plane, point);
        if (hit && drag.mesh.parent) {
          const localPoint = drag.mesh.parent.worldToLocal(point.clone());
          drag.mesh.position.copy(localPoint);
        }
      } else if (drag.kind === "rotate") {
        const deltaX = e.clientX - drag.lastX;
        drag.mesh.rotation.y += deltaX * 0.01;
        drag.lastX = e.clientX;
      }
    }

    function onPointerUp() {
      dragState.current.mesh = null;
      dragState.current.kind = null;
    }

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [camera, gl, raycaster]);

  // ek reusable function - kisi bhi mesh par "drag" shuru karna
  // (Remove aur Move dono isay use karte hain)
  function startDrag(targetMesh: THREE.Mesh, clientX: number) {
    dragState.current.mesh = targetMesh;
    dragState.current.kind = "drag";
    dragState.current.lastX = clientX;

    const worldPos = new THREE.Vector3();
    targetMesh.getWorldPosition(worldPos);
    const cameraDirection = new THREE.Vector3();
    camera.getWorldDirection(cameraDirection);
    dragState.current.plane.setFromNormalAndCoplanarPoint(cameraDirection, worldPos);
  }

  return (
    <primitive
      object={scene}
      onPointerDown={(e: ThreeEvent<PointerEvent>) => {
        if (mode !== "move" && mode !== "rotate" && mode !== "remove") return;
        e.stopPropagation();

        const targetMesh = e.object as THREE.Mesh;
        const anatomicalName = targetMesh.userData.anatomicalName;
        if (!anatomicalName) return;

        onPartClick(anatomicalName);

        if (mode === "rotate") {
          dragState.current.mesh = targetMesh;
          dragState.current.kind = "rotate";
          dragState.current.lastX = (e.nativeEvent as PointerEvent).clientX;
        } else {
          // "remove" aur "move" dono ke liye same drag - Remove mein farq
          // sirf itna hai ke ye part ab "detached" hai (chahein to yahan
          // future mein removed-state track kar sakte hain)
          startDrag(targetMesh, (e.nativeEvent as PointerEvent).clientX);
          if (mode === "remove") {
            targetMesh.userData.removed = true;
          }
        }
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        if (e.object.userData.anatomicalName) {
          setHoveredMesh(e.object as THREE.Mesh);
          document.body.style.cursor =
            mode === "move" || mode === "rotate" || mode === "remove" ? "grab" : "default";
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
  const [mode, setMode] = useState<Mode>("view");
  const orbitControlsRef = useRef<any>(null);

  // sirf "view" mode mein camera free ghoomta hai; baaki teeno modes mein
  // (remove/move/rotate) camera lock, taake sirf part khud move/rotate ho
  useEffect(() => {
    if (!orbitControlsRef.current) return;
    orbitControlsRef.current.enabled = mode === "view";
  }, [mode]);

  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      <Canvas camera={{ position: [0, 0, 5], fov: 50 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[5, 5, 5]} intensity={1} />
        <LiverModel onPartClick={setSelected} mode={mode} />
        <OrbitControls ref={orbitControlsRef} makeDefault />
      </Canvas>

      <div
        style={{
          position: "absolute",
          top: 20,
          left: 20,
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        <div
          style={{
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

        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => setMode((m) => (m === "remove" ? "view" : "remove"))}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "none",
              fontWeight: "bold",
              cursor: "pointer",
              background: mode === "remove" ? "#EF5350" : "#ccc",
              color: mode === "remove" ? "white" : "black",
            }}
          >
            Remove Part: {mode === "remove" ? "ON" : "OFF"}
          </button>

          <button
            onClick={() => setMode((m) => (m === "move" ? "view" : "move"))}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "none",
              fontWeight: "bold",
              cursor: "pointer",
              background: mode === "move" ? "#42A5F5" : "#ccc",
              color: mode === "move" ? "white" : "black",
            }}
          >
            Move Part: {mode === "move" ? "ON" : "OFF"}
          </button>

          <button
            onClick={() => setMode((m) => (m === "rotate" ? "view" : "rotate"))}
            style={{
              padding: "8px 12px",
              borderRadius: 6,
              border: "none",
              fontWeight: "bold",
              cursor: "pointer",
              background: mode === "rotate" ? "#AB47BC" : "#ccc",
              color: mode === "rotate" ? "white" : "black",
            }}
          >
            Rotate Part: {mode === "rotate" ? "ON" : "OFF"}
          </button>
        </div>
      </div>
    </div>
  );
}

useGLTF.preload("/models/liver.glb");