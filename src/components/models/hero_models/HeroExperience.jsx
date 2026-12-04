import { OrbitControls, Preload } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useMediaQuery } from "react-responsive";
import { Suspense, useRef } from "react";

import { Avatar } from "./Avatar";
import AvatarLights from "./AvatarLights";
import CodePanel from "./CodePanel";
import CodeGlyphs from "./CodeGlyphs";
import Particles from "./Particles";

// The previous room scene is still available: import { Room } from "./Room" and HeroLights.

const HeroExperience = () => {
  const isMobile = useMediaQuery({ query: "(max-width: 768px)" });
  const isTablet = useMediaQuery({ query: "(max-width: 1024px)" });

  // shared between the code panel (writes the phase) and the avatar (reacts to it)
  const moodRef = useRef({ phase: "typing", since: 0 });

  return (
    <Canvas
      camera={{ position: [0, 0, 15], fov: 45 }}
      dpr={[1, 1.5]}
      // continuous rendering so the avatar can type, think, react and follow the cursor
      frameloop="always"
      gl={{ powerPreference: "high-performance", antialias: true }}
    >
      <ambientLight intensity={0.2} color="#1a1a40" />

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 2.6}
        maxPolarAngle={Math.PI / 1.9}
        minAzimuthAngle={-Math.PI / 5}
        maxAzimuthAngle={Math.PI / 5}
      />

      <Suspense fallback={null}>
        <AvatarLights />
        <Particles count={isMobile ? 40 : isTablet ? 70 : 100} />

        <group
          scale={isMobile ? 1.1 : 1.45}
          position={isMobile ? [0, 0.8, 0] : [1.4, 0.6, 0]}
        >
          <Avatar moodRef={moodRef} />
          <CodeGlyphs moodRef={moodRef} position={[0, 0.6, -0.4]} />
          <CodePanel
            moodRef={moodRef}
            position={[-2.7, -1.3, 1.3]}
            rotation={[-0.1, 0.5, 0]}
            scale={0.85}
          />
        </group>

        <Preload all />
      </Suspense>
    </Canvas>
  );
};

export default HeroExperience;
