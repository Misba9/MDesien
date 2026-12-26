import { ShaderChunk, Vector3, type MeshStandardMaterial } from 'three'

export type ProbeUniforms = {
  tourProbePos: { value: Vector3 }
  tourBoxMin: { value: Vector3 }
  tourBoxMax: { value: Vector3 }
}

const VERT = '#include <worldpos_vertex>'
const ENV = '#include <envmap_physical_pars_fragment>'
const MAPS = '#include <lights_fragment_maps>'

// Reflections are parallax-corrected against the room box, so a glossy floor
// mirrors the actual walls and windows instead of an infinitely distant image.
const boxProjected = ShaderChunk.envmap_physical_pars_fragment
  .replace(
    'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
    `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			{
				vec3 tourA = ( tourBoxMax - vTourWorld ) / reflectVec;
				vec3 tourB = ( tourBoxMin - vTourWorld ) / reflectVec;
				vec3 tourM = max( tourA, tourB );
				float tourT = min( min( tourM.x, tourM.y ), tourM.z );
				vec3 tourP = vTourWorld + reflectVec * max( tourT, 0.0 ) - tourProbePos;
				reflectVec = normalize( mix( tourP, reflectVec, roughness * roughness ) );
			}`,
  )
  // Diffuse light already comes from the lightmap.
  .replace(
    'return PI * envMapColor.rgb * envMapIntensity;',
    `#ifdef USE_LIGHTMAP
				return vec3( 0.0 );
			#else
				return PI * envMapColor.rgb * envMapIntensity;
			#endif`,
  )

/** Adds box-projected room reflections and lightmap-based specular occlusion. */
export function patchMaterial(material: MeshStandardMaterial, probe: ProbeUniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, probe)
    shader.vertexShader = `varying vec3 vTourWorld;\n${shader.vertexShader.replace(
      VERT,
      `${VERT}\n\tvTourWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;`,
    )}`
    shader.fragmentShader = `varying vec3 vTourWorld;\nuniform vec3 tourProbePos;\nuniform vec3 tourBoxMin;\nuniform vec3 tourBoxMax;\n${shader.fragmentShader
      .replace(ENV, boxProjected)
      .replace(
        MAPS,
        `${MAPS}
	#if defined( USE_LIGHTMAP ) && defined( RE_IndirectSpecular )
		// Dark corners should not glow with reflections of the bright room.
		float tourLum = dot( lightMapIrradiance, vec3( 0.3333 ) );
		radiance *= clamp( 0.3 + tourLum * 2.2, 0.0, 1.0 );
	#endif`,
      )}`
  }
  material.customProgramCacheKey = () => 'tour-v1'
}
