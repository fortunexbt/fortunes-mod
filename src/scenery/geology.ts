import { MeshStandardMaterial, type Texture } from 'three'
import { groundDetail } from './noise'

export function rockMaterial(detail: Texture, time: { value: number }) {
  const surface=groundDetail()
  const material = new MeshStandardMaterial({ roughness: .91 })
  material.onBeforeCompile = shader => {
    shader.uniforms.fibres = { value: surface }
    shader.uniforms.detail = { value: detail }
    shader.uniforms.tide = time
    const varying = 'varying vec3 site; varying vec3 facet; varying vec3 climate;\n'
    shader.vertexShader = varying + 'attribute vec3 biome;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        site = position;
        facet = normal;
        climate = biome;
      `)
    shader.fragmentShader = varying + `
      uniform sampler2D detail;
      uniform sampler2D fibres;
      uniform float tide;
      vec4 projectDetail(vec3 q, vec3 w) {
        return texture2D(detail,q.zy)*w.x + texture2D(detail,q.xz)*w.y + texture2D(detail,q.xy)*w.z;
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>',`
      float bluff = 1. - step(0.,climate.g);
      vec3 flatFace = normalize(cross(dFdx(site),dFdy(site)));
      vec3 face = normalize(mix(facet,flatFace,.17 + bluff*.52));
      vec3 weights = pow(abs(face),vec3(3.));
      weights /= dot(weights,vec3(1.));
      vec2 swath = site.xz*.286;
      vec4 litter=texture2D(fibres,swath);
      vec4 grain = projectDetail(site*.417,weights);
      vec4 stone = projectDetail(site*vec3(.115,.155,.115)+grain.b*.008,weights);
      vec3 warp = vec3(stone.g+grain.b*.5,stone.b+grain.g*.12,stone.r+grain.b*.45);
      vec4 cleft = projectDetail(site*vec3(.033,.023,.033) + warp*vec3(.024,.012,.028),weights);
      vec4 lichen = texture2D(detail,site.xz*.011);
      float band = site.y*.36+site.z*.056+site.x*.085 + cleft.b*.88 + stone.b*.34;
      float layer = abs(fract(band)-.53);
      float strata = smoothstep(.032,.15,layer) * (1.-smoothstep(.1,.65,fwidth(band)));
      float fissure = smoothstep(.42,.77,cleft.a*.43+stone.a*.38+grain.b*.21);
      fissure *= smoothstep(.066,.62,lichen.b);
      float moss = smoothstep(.375,.759,face.y + (stone.b-.45)*.38 + (cleft.b-.5)*.51);
      moss *= smoothstep(-.4,4.,site.y + 1.8*stone.b) * abs(climate.g);
      float shore = (1.-bluff)*smoothstep(-.17,.77,face.y-.26+climate.b*.56)
        * (1.-smoothstep(-2.2,2.1,site.y+cleft.b*1.1+stone.b*.26));
      vec3 darkRock = vec3(.127,.096,.081);
      vec3 limestone = vec3(.574,.391,.216);
      vec3 rock = mix(darkRock,limestone,smoothstep(.15,.80,cleft.b*.49+stone.b*.26+climate.b*.24));
      rock *= .71 + grain.b*.31 + strata*.115 + .072*sin(band*3.14159) - fissure*.48;
      rock = mix(rock,rock*vec3(.72,.86,1.05),smoothstep(.24,.87,lichen.b+stone.b*.17));
      float fleck=texture2D(fibres,site.zy*.236).b*weights.x
        + litter.g*weights.y + texture2D(fibres,site.xy*.236).a*weights.z;
      rock *= .68+fleck*.66;
      rock *= .88 + .25*smoothstep(.16,.76,stone.b+cleft.b*.12);
      vec3 grass = mix(vec3(.041,.074,.019),vec3(.257,.246,.059),
        smoothstep(.19,.89,lichen.b*.59 + stone.b*.33 + grain.b*.14));
      grass *= .52 + grain.r*.29 + lichen.g*.254 + stone.b*.18;
      grass *= .50 + litter.r*.91 + (litter.b-.5)*.51;
      grass += vec3(.092,.056,.017)*smoothstep(.59,.82,litter.r)*smoothstep(.34,.66,stone.b);
      vec3 sand = mix(vec3(.475,.311,.175),vec3(.682,.534,.332),grain.b*.59+stone.b*.4);
      sand*=.74+litter.g*.52;
      vec3 albedo = mix(mix(rock,grass,moss),sand,shore);
      float wet = 1.-smoothstep(-4.05,-2.86,site.y+stone.b*.26);
      float submerged = 1.-smoothstep(-10.2,-3.81,site.y);
      albedo *= mix(vec3(1.),vec3(.33,.45,.48),wet);
      albedo = mix(albedo,albedo*vec3(.23,.841,.842)+vec3(.013,.079,.065),submerged);
      if (site.y < -3.76) {
        vec4 ca = texture2D(detail,site.xz*.068+site.y*.012+tide*.008);
        vec4 cb = texture2D(detail,site.xz*.049-ca.rg*.016-tide*.009);
        albedo += vec3(.21,.36,.25)*pow(ca.a+cb.a,2.)*smoothstep(-12.,-4.,site.y);
      }
      diffuseColor.rgb = albedo * climate.r;
    `).replace('#include <normal_fragment_maps>',`
      vec2 bump = ((grain.rg-.5)*.215+(stone.rg-.5)*.39)*(1.-moss*.52-shore*.7);
      vec3 perturb = weights.x*vec3(0.,bump.y,bump.x) + weights.y*vec3(bump.x,0.,bump.y)
                   + weights.z*vec3(bump.x,bump.y,0.);
      perturb.xz+=(litter.ba-.49)*(.27+.31*moss)*weights.y;
      normal = normalize(mat3(viewMatrix)*(face + perturb));
    `)
  }
  return material
}
