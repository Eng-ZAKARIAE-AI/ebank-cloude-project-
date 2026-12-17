import { Component, Suspense, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Line, RoundedBox } from '@react-three/drei'
import { useReducedMotion } from 'framer-motion'
import * as T from 'three'

const deep = '#253D2C',
  forest = '#2E6F40',
  sage = '#68BA7F',
  mint = '#CFFFDC'
type Point = [number, number, number]
const cloud = new T.Shape()
cloud.moveTo(-1.61, -1.16)
cloud.bezierCurveTo(-3.11, -1.16, -3.18, 0.94, -1.81, 1.07)
cloud.bezierCurveTo(-1.45, 2.86, 1.09, 2.85, 1.48, 0.99)
cloud.bezierCurveTo(3.15, 1.12, 3.31, -1.16, 1.72, -1.16)
cloud.closePath()

function rectangle(size: number, radius: number) {
  const s = new T.Shape()
  const a = size / 2,
    b = a - radius
  s.moveTo(-b, -a)
  s.lineTo(b, -a)
  s.quadraticCurveTo(a, -a, a, -b)
  s.lineTo(a, b)
  s.quadraticCurveTo(a, a, b, a)
  s.lineTo(-b, a)
  s.quadraticCurveTo(-a, a, -a, b)
  s.lineTo(-a, -b)
  s.quadraticCurveTo(-a, -a, -b, -a)
  return s
}

// A single gradient pass shades the polished faces and bevels without a reflection map.
const vertexShader = `
  varying vec3 pos;
  varying vec3 norm;
  void main() {
    pos = position;
    norm = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`
const fragmentShader = `
  uniform vec3 base, green, edge, ice;
  uniform float size, intensity, curved;
  varying vec3 pos;
  varying vec3 norm;
  void main() {
    vec3 n = normalize(norm);
    vec2 uv = pos.xy / size;
    float gradient = clamp(.47 + uv.y - .48*uv.x,0.,1.);
    float border = smoothstep(.26,.51,max(abs(uv.x),abs(uv.y)));
    float gloss = pow(max(dot(n,normalize(vec3(-.25,.8,.49))),0.), 10.);
    float rim = pow(1. - abs(n.z), 1.7);
    vec3 color = mix(base,green,gradient);
    color = mix(color,edge,.05 + .35*gradient*gradient + .24*border*(1.-curved));
    color = mix(color,ice,clamp(gloss*.55 + rim*.51 + curved*.17*gradient,0.,1.));
    color *= intensity;
    gl_FragColor = vec4(color,1.);
    #include <colorspace_fragment>
  }`

function Glass({
  shape,
  size,
  depth,
  bevel,
  intensity = 1,
}: {
  shape: T.Shape
  size: number
  depth: number
  bevel: number
  intensity?: number
}) {
  const opts = useMemo(
    () => ({ depth, curveSegments: 20, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5 }),
    [depth, bevel],
  )
  const uniforms = useMemo(
    () => ({
      base: { value: new T.Color(deep) },
      green: { value: new T.Color(forest) },
      edge: { value: new T.Color(sage) },
      ice: { value: new T.Color(mint) },
      size: { value: size },
      intensity: { value: intensity },
      curved: { value: Number(shape === cloud) },
    }),
    [size, intensity, shape],
  )
  const contour = useMemo(
    () => shape.getPoints(32).map((p) => new T.Vector3(p.x, p.y, depth + bevel + 0.006)),
    [shape, depth, bevel],
  )
  return (
    <>
      <mesh>
        <extrudeGeometry args={[shape, opts]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
      </mesh>
      <Line
        points={contour}
        color={mint}
        transparent
        opacity={Math.min(1, intensity)}
        lineWidth={shape === cloud ? 2.3 : 1.15}
      />
    </>
  )
}

function haloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, mint)
  g.addColorStop(0.34, sage + '80')
  g.addColorStop(1, sage + '00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}
const glow = haloTexture()
function Glow({ at, w, h = w, strength = 0.6 }: { at: Point; w: number; h?: number; strength?: number }) {
  return (
    <sprite position={at} scale={[w, h, 1]}>
      <spriteMaterial
        map={glow}
        opacity={strength}
        blending={T.AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </sprite>
  )
}

function Path({ points, width = 0.038, color = mint }: { points: Point[]; width?: number; color?: string }) {
  const curve = useMemo(() => pathThrough(points), [points])
  return (
    <mesh>
      <tubeGeometry args={[curve, Math.max(12, points.length * 3), width, 8, false]} />
      <meshBasicMaterial color={color} />
    </mesh>
  )
}

function Bank() {
  return (
    <group position={[0, 0.22, 0.59]}>
      <Path
        points={[
          [-1, 0.42, 0],
          [0, 0.96, 0],
          [1, 0.42, 0],
          [-1, 0.42, 0],
        ]}
        width={0.071}
      />
      {[-0.72, -0.24, 0.24, 0.72].map((x) => (
        <RoundedBox key={x} args={[0.147, 0.78, 0.105]} radius={0.046} position={[x, -0.13, 0]}>
          <meshBasicMaterial color={mint} />
        </RoundedBox>
      ))}
      {[-0.67, -0.91].map((y, i) => (
        <RoundedBox key={y} args={[1.94 + i * 0.32, 0.139, 0.105]} radius={0.05} position={[0, y, 0]}>
          <meshBasicMaterial color={mint} />
        </RoundedBox>
      ))}
    </group>
  )
}

const plates = [rectangle(3.92, 0.3), rectangle(4.05, 0.3), rectangle(4.18, 0.3)]
const small = rectangle(1.19, 0.15)
function Platform() {
  return (
    <group rotation={[0, 0.695, 0]} position={[0, -0.14, 0]}>
      {plates.map((shape, i) => (
        <group key={i} position={[0, -1.12 - i * 0.49, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <Glass shape={shape} size={4} depth={0.14} bevel={0.07} intensity={[0.72, 0.41, 0.29][i]} />
          <Line points={shape.getPoints(14)} color={sage} transparent opacity={0.8} lineWidth={1.3} />
          {i === 0 &&
            [1.24, 1.51, 1.75].map((r, j) => (
              <mesh key={r} position={[0, 0, 0.222]}>
                <ringGeometry args={[r - 0.014, r, 96]} />
                <meshBasicMaterial color={mint} transparent opacity={0.86 - j * 0.23} />
              </mesh>
            ))}
          {i !== 0 &&
            [-1, 1].map((side) => (
              <group key={side} position={[-1.5 * side, -2.111, 0.07]}>
                {[-0.15, 0, 0.15].map((x) => (
                  <mesh key={x} position={[x, 0, 0]}>
                    <sphereGeometry args={[0.033, 8, 6]} />
                    <meshBasicMaterial color={mint} />
                  </mesh>
                ))}
              </group>
            ))}
        </group>
      ))}
    </group>
  )
}

function Symbol3D({ kind }: { kind: number }) {
  const circle = (y: number) =>
    Array.from(
      { length: 33 },
      (_, i): Point => [0.31 * Math.cos((i * Math.PI) / 16), y + 0.115 * Math.sin((i * Math.PI) / 16), 0],
    )
  switch (kind) {
    case 0:
      return (
        <>
          {[-0.23, 0, 0.23].map((y) => (
            <Path
              key={y}
              points={circle(y)
                .slice(0, y === 0.23 ? 33 : 17)
                .map(([x, b]) => [x, 2 * y - b, 0])}
            />
          ))}
          {[-0.31, 0.31].map((x) => (
            <Path
              key={x}
              points={[
                [x, -0.23, 0],
                [x, 0.23, 0],
              ]}
            />
          ))}
        </>
      )
    case 1:
      return (
        <>
          <Path
            points={[
              [0, 0.39, 0],
              [0.31, 0.25, 0],
              [0.29, -0.1, 0],
              [0.19, -0.26, 0],
              [0, -0.38, 0],
              [-0.19, -0.26, 0],
              [-0.29, -0.1, 0],
              [-0.31, 0.25, 0],
              [0, 0.39, 0],
            ]}
          />
          <Path
            points={[
              [-0.14, 0.02, 0],
              [-0.035, -0.085, 0],
              [0.145, 0.11, 0],
            ]}
            width={0.032}
          />
        </>
      )
    case 2:
      return (
        <>
          {[-1, 1].map((k) => (
            <Path
              key={k}
              points={[
                [0.205 * k, 0.195, 0],
                [0.4 * k, 0, 0],
                [0.205 * k, -0.195, 0],
              ]}
            />
          ))}
          <Path
            points={[
              [-0.087, -0.31, 0],
              [0.087, 0.31, 0],
            ]}
          />
        </>
      )
    default:
      return (
        <>
          {[-0.18, 0.18].map((y) => (
            <group key={y} position={[0, y, 0]}>
              <Path
                points={[
                  [-0.36, 0.118, 0],
                  [0.36, 0.118, 0],
                  [0.36, -0.118, 0],
                  [-0.36, -0.118, 0],
                  [-0.36, 0.118, 0],
                ]}
                width={0.032}
              />
              <mesh position={[-0.22, 0, 0]}>
                <sphereGeometry args={[0.046, 10, 8]} />
                <meshBasicMaterial color={mint} />
              </mesh>
            </group>
          ))}
        </>
      )
  }
}

function pathThrough(points: Point[]) {
  const line = new T.CurvePath<T.Vector3>()
  points
    .slice(1)
    .forEach((p, i) => line.add(new T.LineCurve3(new T.Vector3(...points[i]), new T.Vector3(...p))))
  return line
}

function Stream({ points, offset = 0 }: { points: Point[]; offset?: number }) {
  const pulse = useRef<T.Group>(null!)
  const route = useMemo(() => pathThrough(points), [points])
  useFrame(({ clock }) => route.getPoint((clock.elapsedTime * 0.35 + offset) % 1, pulse.current.position))
  return (
    <>
      <Line points={points} color={sage} lineWidth={1.6} />
      <group ref={pulse}>
        <mesh>
          <sphereGeometry args={[0.059, 10, 7]} />
          <meshBasicMaterial color={mint} />
        </mesh>
        <Glow at={[0, 0, 0]} w={0.55} />
      </group>
    </>
  )
}

const satellites: Point[] = [
  [-4.03, 1.02, -2],
  [4.05, 1.18, -1.82],
  [-3.96, -0.88, 3],
  [3.94, -1, 3.12],
]
function Satellite({ point, kind }: { point: Point; kind: number }) {
  const [x, y, z] = point
  const side = Math.sign(x)
  const ref = useRef<T.Group>(null!)
  useFrame(({ clock }) => {
    ref.current.position.y = y + 0.09 * Math.sin(clock.elapsedTime * 1.25 + kind)
  })
  return (
    <>
      <Stream
        offset={kind * 0.23}
        points={[
          [x, y, z],
          [x, -1.63, z],
          [x, -1.63, z * 0.44],
          [side * 1.25, -1.63, z * 0.44],
        ]}
      />
      <group ref={ref} position={point} rotation={[-0.08, -side * 0.49, 0]}>
        <group position={[0, 0, -0.51]}>
          <Glass shape={small} size={1.3} depth={1.02} bevel={0.069} intensity={0.63} />
        </group>
        <group position={[0, 0, 0.6]}>
          <Symbol3D kind={kind} />
        </group>
        <Glow at={[0, -0.78, 0]} w={1.6} h={0.38} strength={0.42} />
      </group>
    </>
  )
}

function Ecosystem({ closing }: { closing: boolean }) {
  const scene = useRef<T.Group>(null!),
    floating = useRef<T.Group>(null!)
  const reduce = useReducedMotion()
  const width = useThree((s) => s.viewport.width)
  const scale = width / 12
  useFrame(({ clock, pointer, camera }, dt) => {
    if (reduce) return
    const t = clock.elapsedTime
    scene.current.rotation.y = T.MathUtils.damp(
      scene.current.rotation.y,
      0.115 * Math.sin(t * 0.47) + pointer.x * 0.165,
      3,
      dt,
    )
    scene.current.rotation.x = T.MathUtils.damp(scene.current.rotation.x, 0.397 - pointer.y * 0.075, 3, dt)
    floating.current.position.y = 1.23 + Math.sin(t * 1.38) * 0.092
    floating.current.rotation.y = -0.34 + Math.sin(t * 0.61) * 0.17
    const zoom = 1 + (closing ? 0.62 : -0.1) * Math.exp(-t * 2.5)
    if (Math.abs(zoom - camera.zoom) > 0.0001) {
      camera.zoom = zoom
      camera.updateProjectionMatrix()
    }
  })
  return (
    <group scale={scale} ref={scene} rotation={[0.397, 0, 0]}>
      <Platform />
      <Glow at={[0, -0.15, 1.85]} w={5.4} h={1.55} strength={0.87} />
      <group ref={floating} position={[0, 1.23, 0]} rotation={[-0.235, -0.34, 0]}>
        <group position={[0, 0, -0.42]}>
          <Glass shape={cloud} size={5.3} depth={0.84} bevel={0.125} intensity={1.12} />
          <Line points={cloud.getPoints(32)} color={mint} lineWidth={1.5} />
        </group>
        <Bank />
      </group>
      {satellites.map((point, i) => (
        <Satellite key={i} point={point} kind={i} />
      ))}
      {Array.from({ length: 15 }, (_, i) => {
        const a = i * 2.4,
          x = 1.16 * Math.cos(a),
          z = 1.16 * Math.sin(a)
        return (
          <Line
            key={i}
            points={[
              [x, -1.04, z],
              [x, 0.11, z],
            ]}
            color={mint}
            transparent
            opacity={0.23}
          />
        )
      })}
      {[3.55, 5.04, 5.37].map((r, i) => (
        <Line
          key={r}
          points={Array.from(
            { length: 129 },
            (_, j): Point => [r * Math.cos((j * Math.PI) / 64), -2.33, r * Math.sin((j * Math.PI) / 64)],
          )}
          dashed={i === 1}
          dashSize={0.074}
          gapSize={0.115}
          color={sage}
          transparent
          opacity={i === 1 ? 0.65 : 0.27}
        />
      ))}
    </group>
  )
}

export type NodePosition = [number, number]
export type Graph = { nodes: NodePosition[]; edges: [number, number][] }
function Network({ graph, selected }: { graph: Graph; selected: number }) {
  const { width, height } = useThree((s) => s.viewport)
  const scale = width / 12
  const points = graph.nodes.map(
    ([x, y]): Point => [(x - 50) * 0.12, (((50 - y) * height) / width) * 0.12, 0],
  )
  return (
    <group scale={scale}>
      {graph.edges.map(([a, b], i) => (
        <Stream key={i} points={[points[a], points[b]]} offset={i * 0.236} />
      ))}
      {points.map((p, i) => (
        <group position={p} key={i}>
          <group rotation={[-0.24, -0.38, 0]} position={[0, 0, -0.26]}>
            <Glass
              size={1.3}
              shape={small}
              depth={0.52}
              bevel={0.072}
              intensity={selected === i ? 1.6 : 0.61}
            />
          </group>
          {selected === i && <Glow at={[0, 0, -0.7]} w={3} />}
        </group>
      ))}
    </group>
  )
}

class Guard extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

const supportsGL = !!document.createElement('canvas').getContext('webgl2')
export default function Scene({
  graph,
  selected = 0,
  closing = false,
  fallback,
}: {
  graph?: Graph
  selected?: number
  closing?: boolean
  fallback: ReactNode
}) {
  const reduce = useReducedMotion()
  if (!supportsGL) return fallback
  return (
    <Guard fallback={fallback}>
      <Suspense fallback={fallback}>
        <Canvas
          orthographic
          camera={{ position: [0, 0, 500], near: 0.1, far: 1500 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          flat
          dpr={[1, 1.6]}
          frameloop={reduce ? 'demand' : 'always'}
        >
          {graph ? <Network graph={graph} selected={selected} /> : <Ecosystem closing={closing} />}
        </Canvas>
      </Suspense>
    </Guard>
  )
}
