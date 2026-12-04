import { Environment, Lightformer } from "@react-three/drei";

// Soft studio lighting for the avatar: warm key for skin, cool fill,
// purple/cyan rim lights to match the site's palette. The Environment is
// built locally from Lightformers (no HDR download) and gives the eyes,
// glasses and skin their soft reflections.
const AvatarLights = () => (
  <>
    <hemisphereLight args={["#d8deff", "#20142e", 0.6]} />
    <directionalLight position={[-3, 5, 7]} intensity={2.4} color="#fff0e2" />
    <directionalLight position={[5, 1, 5]} intensity={0.7} color="#cfe0ff" />
    <directionalLight position={[-6, 4, -6]} intensity={3.2} color="#9d4edd" />
    <pointLight position={[5, 3, -4]} intensity={45} distance={16} color="#4cc9f0" />

    <Environment resolution={256}>
      <Lightformer form="rect" intensity={2.5} position={[-3, 3, 5]} scale={[6, 4, 1]} color="#fff2e6" />
      <Lightformer form="rect" intensity={1.2} position={[4, 0, 4]} scale={[4, 6, 1]} color="#bcd4ff" />
      <Lightformer form="ring" intensity={3} position={[-5, 2, -5]} scale={4} color="#9d4edd" />
      <Lightformer form="ring" intensity={2.5} position={[5, 3, -5]} scale={4} color="#4cc9f0" />
    </Environment>
  </>
);

export default AvatarLights;
