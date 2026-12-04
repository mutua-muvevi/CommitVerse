import {
  Color,
  DoubleSide,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Material,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { MaterialKey } from '../architecture/geometry-builder';
import type { QualityPreset } from '../core/types';
import {
  FACADE_RESOLUTION,
  createGlassFacade,
  createOfficeFacade,
  createResidentialFacade,
  type FacadeTextureSet,
} from './textures';

/**
 * Building materials with a small shader extension.
 *
 * All materials share one set of uniforms, so highlighting a building,
 * dimming a district or switching to night updates every chunk at once
 * without touching geometry:
 *
 * - aMeta.x  building index → hover / selection highlight
 * - aMeta.y  activity 0..1  → how many windows glow at night
 * - aMeta.z  district index → ghosting of filtered-out districts
 */

export interface CityUniforms {
  uSelected: { value: number };
  uHovered: { value: number };
  /** Bit i set = district i is filtered out. */
  uHiddenMask: { value: number };
  /** Overall window glow for the time of day. */
  uWindowGlow: { value: number };
  /** Brightness of crown lights and other accents. */
  uAccentGlow: { value: number };
  uHighlight: { value: Color };
  uTime: { value: number };
}

export const createCityUniforms = (): CityUniforms => ({
  uSelected: { value: -1 },
  uHovered: { value: -1 },
  uHiddenMask: { value: 0 },
  uWindowGlow: { value: 0.2 },
  uAccentGlow: { value: 1 },
  uHighlight: { value: new Color('#ffb347') },
  uTime: { value: 0 },
});

const VERTEX_HEAD = /* glsl */ `
attribute vec3 aMeta;
varying vec3 vMeta;
`;

const FRAGMENT_HEAD = /* glsl */ `
uniform float uSelected;
uniform float uHovered;
uniform int uHiddenMask;
uniform float uWindowGlow;
uniform float uAccentGlow;
uniform vec3 uHighlight;
uniform float uTime;
varying vec3 vMeta;
`;

const WINDOW_GLOW = /* glsl */ `
#include <emissivemap_fragment>
// Recently active buildings keep many lights on; dormant ones are mostly dark.
totalEmissiveRadiance *= uWindowGlow * mix(0.06, 1.0, vMeta.y);
`;

const ACCENT_GLOW = /* glsl */ `
#include <color_fragment>
diffuseColor.rgb *= uAccentGlow;
`;

const HIGHLIGHT = /* glsl */ `
#include <opaque_fragment>
{
  int districtIndex = int(vMeta.z + 0.5);
  if (((uHiddenMask >> districtIndex) & 1) == 1) {
    float l = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    gl_FragColor.rgb = vec3(l) * 0.35 + vec3(0.02, 0.025, 0.035);
  } else if (abs(vMeta.x - uSelected) < 0.5) {
    float pulse = 0.5 + 0.5 * sin(uTime * 3.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uHighlight, 0.32 + 0.12 * pulse);
  } else if (abs(vMeta.x - uHovered) < 0.5) {
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uHighlight, 0.22);
  }
}
`;

const extend = (material: Material, uniforms: CityUniforms, kind: 'facade' | 'accent' | 'plain'): void => {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      VERTEX_HEAD +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeta = aMeta;');
    let fragment = FRAGMENT_HEAD + shader.fragmentShader;
    if (kind === 'facade') fragment = fragment.replace('#include <emissivemap_fragment>', WINDOW_GLOW);
    if (kind === 'accent') fragment = fragment.replace('#include <color_fragment>', ACCENT_GLOW);
    fragment = fragment.replace('#include <opaque_fragment>', HIGHLIGHT);
    shader.fragmentShader = fragment;
  };
  material.customProgramCacheKey = () => `commitverse-${kind}`;
};

export interface BuildingMaterialSet {
  materials: Record<MaterialKey, Material>;
  uniforms: CityUniforms;
  dispose: () => void;
}

export const createBuildingMaterials = (quality: QualityPreset): BuildingMaterialSet => {
  const uniforms = createCityUniforms();
  const anisotropy = quality === 'high' ? 16 : quality === 'medium' ? 8 : 2;
  const px = FACADE_RESOLUTION[quality];
  const facades: FacadeTextureSet[] = [];

  interface FacadeOptions {
    envMapIntensity: number;
    /** High preset only: a clear-coat layer gives glass a crisp second reflection. */
    clearcoat?: number;
  }

  const facade = (set: FacadeTextureSet, { envMapIntensity, clearcoat = 0 }: FacadeOptions) => {
    facades.push(set);
    const common = {
      map: set.map,
      emissiveMap: set.emissiveMap,
      roughnessMap: set.ormMap,
      metalnessMap: set.ormMap,
      // The ORM map holds the real values; these scalars only multiply them.
      roughness: 1,
      metalness: 1,
      emissive: new Color('#ffffff'),
      emissiveIntensity: 1,
      vertexColors: true,
      envMapIntensity,
    };
    const material =
      quality === 'high' && clearcoat > 0
        ? new MeshPhysicalMaterial({ ...common, clearcoat, clearcoatRoughness: 0.04 })
        : new MeshStandardMaterial(common);
    extend(material, uniforms, 'facade');
    return material;
  };

  const plain = (options: ConstructorParameters<typeof MeshStandardMaterial>[0]) => {
    const material = new MeshStandardMaterial({ vertexColors: true, ...options });
    extend(material, uniforms, 'plain');
    return material;
  };

  const accent = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: DoubleSide });
  extend(accent, uniforms, 'accent');

  const materials: Record<MaterialKey, Material> = {
    glass: facade(createGlassFacade(px, anisotropy), { envMapIntensity: 1.7, clearcoat: 0.8 }),
    office: facade(createOfficeFacade(px, anisotropy), { envMapIntensity: 1.4, clearcoat: 0.5 }),
    residential: facade(createResidentialFacade(px, anisotropy), { envMapIntensity: 1.1 }),
    concrete: plain({ roughness: 0.7, metalness: 0.05 }),
    metal: plain({ roughness: 0.28, metalness: 0.85, envMapIntensity: 1.3 }),
    accent,
    garden: plain({ roughness: 0.9, metalness: 0 }),
    roof: plain({ roughness: 0.85, metalness: 0.1 }),
  };

  return {
    materials,
    uniforms,
    dispose: () => {
      for (const m of Object.values(materials)) m.dispose();
      for (const set of facades) {
        set.map.dispose();
        set.emissiveMap.dispose();
        set.ormMap.dispose();
      }
    },
  };
};
