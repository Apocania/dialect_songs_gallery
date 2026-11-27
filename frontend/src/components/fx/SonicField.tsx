import { useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
const vertex =
  'varying vec2 positionUV; void main(){positionUV=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fragment = `
  varying vec2 positionUV;
  uniform float uTime, uFrequency;
  void main(){
    vec2 p=positionUV;
    float t=uTime*.14;
    float sea=exp(-4.*length((p-vec2(.66+.09*sin(t),.53+.09*cos(t)))*vec2(1.,.7)));
    float lamp=exp(-8.*length((p-vec2(.9,.48+.10*sin(t)))*vec2(.8,1.)));
    vec3 glow=sea*vec3(.012,.29,.25)+lamp*vec3(.55,.19,.035);
    gl_FragColor=vec4(glow*(1.+uFrequency*.75),1.);
  }`;
function Gradient({ sample }: { sample: () => Uint8Array | null }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uFrequency: { value: 0 } }), []);
  useFrame((_, dt) => {
    uniforms.uTime.value += Math.min(0.1, dt);
    const bins = sample();
    let bass = 0;
    if (bins) {
      for (let i = 1; i <= 8; i++) bass += bins[i] / (8 * 255);
    }
    uniforms.uFrequency.value += (bass - uniforms.uFrequency.value) * 0.18;
  });
  return (
    <mesh frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

export default function SonicField({
  visible,
  sample,
}: {
  visible: boolean;
  sample: () => Uint8Array | null;
}) {
  return (
    <Canvas
      dpr={[0.65, 1]}
      frameloop={visible ? 'always' : 'never'}
      gl={{ antialias: false, powerPreference: 'low-power', alpha: false }}
    >
      <Gradient sample={sample} />
    </Canvas>
  );
}
