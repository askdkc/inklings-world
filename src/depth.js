import * as T from 'three'
import { mesh, texture } from './shapes.js'

// A moving shaft of light and fine backscatter separate the animal from the
// water. Keep the playable floor and all attack indicators in front of it.
export function deepWater(scene, sky, perimeter, floor, motes) {
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    uniforms: { strength: { value: 0 }, clock: { value: 0 } },
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float strength;
      uniform float clock;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 v){
        vec2 p=floor(v),u=fract(v);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(p),hash(p+vec2(1,0)),u.x),
                   mix(hash(p+vec2(0,1)),hash(p+vec2(1,1)),u.x),u.y);
      }
      void main(){
        vec3 d=normalize(ray);
        float elevation=smoothstep(-.35,1.,d.y);
        vec3 source=normalize(vec3(-.46,.68,-.77));
        float light=max(dot(d,source),0.);
        // Rays diverge downward from a patch of rippled surface above the frame.
        vec2 q=(d.xz-source.xz*.77)/(1.42-d.y);
        q+=.006*vec2(noise(d.xy*7.+clock*.08),noise(d.zy*10.-clock*.07));
        float beam=.5*noise(q*13.+clock*.037)+.26*noise(q*45.-clock*.062)
                  +.12*noise(q*160.+clock*.14)+.12*noise(q*295.+clock*.27);
        float haze=noise(d.xy*6.+.031*clock)+.35*noise(d.xy*18.-.01*clock);
        vec3 color=mix(vec3(.0005,.002,.008),vec3(.004,.061,.096),elevation);
        color+=vec3(.005,.12,.158)*elevation*(.75+haze)*pow(light,3.);
        color+=vec3(.036,.29,.36)*pow(beam,3.2)*pow(light,4.);
        color+=vec3(.15,.49,.56)*pow(light,18.)*(.32+beam);
        gl_FragColor=vec4(color,strength);
        #include <colorspace_fragment>
      }`,
  })
  const water = mesh(scene, new T.SphereGeometry(88, 56, 28), material)
  water.renderOrder = -2
  const disc = mesh(
    scene,
    new T.CircleGeometry(26, 96),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0x011420,
      opacity: 0,
      depthWrite: false,
    }),
    0,
    0.014,
    0,
  )
  disc.rotation.x = -Math.PI / 2
  disc.renderOrder = -1
  const color = new T.Color(0x123c52),
    fog = scene.fog.color.clone()
  const speck = texture(32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.21, '#ffffff80')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 32, 32)
  })
  const dust = new T.BufferGeometry()
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 1950 }, () => [
        Math.random() * 54 - 27,
        Math.random() * 23,
        Math.random() * 54 - 27,
      ]).flat(),
      3,
    ),
  )
  const snow = new T.Points(
    dust,
    new T.PointsMaterial({
      map: speck,
      color: 0xaadaec,
      size: 0.134,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(snow)
  const blue = new T.Color(0x42879d)
  return (game) => {
    const level = game.movie
      ? T.MathUtils.smoothstep(game.movie.elapsed, 0.05, 3.7)
      : Number(game.enemy.id === 'squid')
    water.visible = snow.visible = disc.visible = level > 0
    sky.visible = level < 1
    perimeter.position.y = -26 * level
    perimeter.visible = level < 1
    motes.visible = level < 0.53
    material.uniforms.strength.value = level
    material.uniforms.clock.value = game.clock
    scene.fog.color.copy(fog).lerp(color, level)
    scene.fog.density = 0.012 + 0.009 * level
    floor.color.setScalar(1).lerp(blue, level)
    disc.material.opacity =
      level * (0.67 + 0.29 * (game.movie ? 1 - T.MathUtils.smoothstep(game.movie.elapsed, 6.05, 7.4) : 0))
    snow.material.opacity = 0.82 * level
    snow.rotation.y = 0.018 * game.clock
    snow.position.y = 1.1 * Math.sin(game.clock * 0.34)
  }
}
