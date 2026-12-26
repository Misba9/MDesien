import { ShaderChunk, Vector3, type MeshStandardMaterial } from 'three'

export type ProbeUniforms = {
  tourProbePos: { value: Vector3 }
  tourBoxMin: { value: Vector3 }
  tourBoxMax: { value: Vector3 }
}

/** Shared by every material: lamp colour, and the range of light stored per vertex. */
export const lightUniforms = { tourTint: { value: new Vector3(1, 1, 1) }, tourRange: { value: 4 * Math.PI } }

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
    `#if defined( USE_LIGHTMAP ) || defined( TOUR_VERTEX_LIGHT )
				return vec3( 0.0 );
			#else
				return PI * envMapColor.rgb * envMapIntensity;
			#endif`,
  )

/** Adds box-projected room reflections and lightmap-based specular occlusion. */
export function patchMaterial(material: MeshStandardMaterial, probe: ProbeUniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, probe, lightUniforms)
    shader.vertexShader = `varying vec3 vTourWorld;
#ifdef TOUR_VERTEX_LIGHT
	attribute vec3 tourLight;
	varying vec3 vTourLight;
#endif
${shader.vertexShader.replace(
      VERT,
      `${VERT}
	vTourWorld = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
	#ifdef TOUR_VERTEX_LIGHT
		vTourLight = tourLight * tourLight;
	#endif`,
    )}`
    shader.fragmentShader = `varying vec3 vTourWorld;\nuniform vec3 tourProbePos;\nuniform vec3 tourBoxMin;\nuniform vec3 tourBoxMax;\nuniform vec3 tourTint;\nuniform float tourRange;
#ifdef TOUR_VERTEX_LIGHT
	varying vec3 vTourLight;
#endif
${shader.fragmentShader
      .replace(ENV, boxProjected)
      .replace(
        MAPS,
        `${MAPS}
	#ifdef TOUR_VERTEX_LIGHT
		vec3 lightMapIrradiance = vTourLight * tourRange;
		irradiance += lightMapIrradiance;
	#endif
	irradiance *= tourTint;
	#ifdef RE_IndirectSpecular
		radiance *= tourTint;
	#endif
	#if ( defined( USE_LIGHTMAP ) || defined( TOUR_VERTEX_LIGHT ) ) && defined( RE_IndirectSpecular )
		// Dark corners should not glow with reflections of the bright room.
		float tourLum = dot( lightMapIrradiance, vec3( 0.3333 ) );
		radiance *= clamp( 0.3 + tourLum * 2.2, 0.0, 1.0 );
	#endif`,
      )
      // Overview: the building is cut open, and the inside of solid objects reads as a clean section.
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
	#if NUM_CLIPPING_PLANES > 0 && defined( TOUR_SOLID ) && defined( DOUBLE_SIDED )
		if ( ! gl_FrontFacing ) gl_FragColor = vec4( 0.055, 0.04, 0.03, 1.0 );
	#endif`,
      )}`
  }
  material.customProgramCacheKey = () => 'tour-v2'
}
