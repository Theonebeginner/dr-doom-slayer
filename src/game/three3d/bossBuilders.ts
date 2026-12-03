import * as THREE from 'three';
import type { VfxTextureMap } from './textures';
import {
  buildMiniatureBossRig,
  createArcaneMandalaGroup,
  SHARED_RING_GEO,
  SHARED_SPHERE_SMALL_GEO,
  SHARED_TORUS_MED_GEO,
  SHARED_TORUS_THIN_GEO,
  type ArticulatedBossRig,
} from './rigFactory';

// ---------------------------------------------------------------------------
// 1. TITAN (Round 1 - Brute Hulk & Seismic Slam)
// ---------------------------------------------------------------------------
export function buildHulk3D(
  metalBump: THREE.Texture,
  contactShadow: THREE.Texture,
  vfx?: VfxTextureMap
): ArticulatedBossRig {
  return buildMiniatureBossRig(
    {
      assetId: 'hulk',
      baseHeight: 3.65,
      shadowScale: 1.55,
      placeholderColor: 0x4ade80,
      auraColor: 0x4ade80,
      auraOpacity: 0.16,
      auraScale: 1.35,
      metalBump,
      attachSpecialFx: (fx) => {
        const shockOuter = new THREE.Mesh(
          vfx?.scorch ? new THREE.PlaneGeometry(2.6, 2.6) : SHARED_RING_GEO,
          new THREE.MeshBasicMaterial({
            color: 0x84cc16,
            map: vfx?.scorch ?? null,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        shockOuter.rotation.x = -Math.PI / 2;
        shockOuter.position.y = 0.07;
        shockOuter.scale.setScalar(1.6);
        shockOuter.userData.isShockwave = true;
        fx.add(shockOuter);
      },
    },
    contactShadow
  );
}

// ---------------------------------------------------------------------------
// 2. MIMIC & MIMIC ECHOES (Round 2 - Trickster Blast & Holographic Echoes)
// ---------------------------------------------------------------------------
export function buildLoki3D(
  isEcho: boolean,
  metalBump: THREE.Texture,
  contactShadow: THREE.Texture,
  vfx?: VfxTextureMap
): ArticulatedBossRig {
  return buildMiniatureBossRig(
    {
      assetId: 'loki',
      baseHeight: 3.7,
      shadowScale: 1.15,
      placeholderColor: isEcho ? 0x34d399 : 0x22c55e,
      auraColor: isEcho ? 0x34d399 : 0xfacc15,
      auraOpacity: isEcho ? 0.42 : 0.28,
      auraScale: isEcho ? 1.1 : 1.2,
      metalBump,
      hologram: isEcho
        ? { color: 0x34d399, emissive: 0x059669, opacity: 0.6 }
        : undefined,
      attachSpecialFx: (fx) => {
        if (isEcho) {
          for (const h of [1.1, 2.45]) {
            const scanRing = new THREE.Mesh(
              SHARED_TORUS_THIN_GEO,
              new THREE.MeshBasicMaterial({
                color: 0x34d399,
                transparent: true,
                opacity: 0.65,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
              })
            );
            scanRing.rotation.x = Math.PI / 2;
            scanRing.position.y = h;
            scanRing.scale.setScalar(0.75);
            scanRing.userData.isCloneRing = true;
            fx.add(scanRing);
          }
        } else {
          const portal = new THREE.Mesh(
            vfx?.magicRune ? new THREE.PlaneGeometry(2.6, 2.6) : SHARED_RING_GEO,
            new THREE.MeshBasicMaterial({
              color: 0x2dd4bf,
              map: vfx?.magicRune ?? null,
              transparent: true,
              opacity: 0.52,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          portal.rotation.x = -Math.PI / 2;
          portal.position.y = 0.08;
          portal.scale.setScalar(1.38);
          portal.userData.isLokiSeal = true;
          fx.add(portal);

          const scepterOrb = new THREE.Mesh(
            SHARED_SPHERE_SMALL_GEO,
            new THREE.MeshBasicMaterial({
              color: 0x67e8f9,
              transparent: true,
              opacity: 0.9,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          scepterOrb.position.set(0.72, 2.95, 0.35);
          scepterOrb.userData.isScepterOrb = true;
          fx.add(scepterOrb);
        }
      },
    },
    contactShadow
  );
}

// ---------------------------------------------------------------------------
// 3. ARCANIST (Round 3 - Arcane Mandala Seals)
// ---------------------------------------------------------------------------
export function buildStrange3D(
  metalBump: THREE.Texture,
  contactShadow: THREE.Texture,
  vfx?: VfxTextureMap
): ArticulatedBossRig {
  return buildMiniatureBossRig(
    {
      assetId: 'strange',
      baseHeight: 3.75,
      shadowScale: 1.2,
      placeholderColor: 0xf97316,
      auraColor: 0xf97316,
      auraOpacity: 0.36,
      auraScale: 1.25,
      metalBump,
      attachSpecialFx: (fx) => {
        const leftMandala = createArcaneMandalaGroup(0xf97316, vfx?.magicRune);
        leftMandala.position.set(-1.32, 2.25, 0.56);
        leftMandala.scale.setScalar(1.05);
        fx.add(leftMandala);

        const rightMandala = createArcaneMandalaGroup(0xf59e0b, vfx?.magicRune);
        rightMandala.position.set(1.32, 2.38, 0.56);
        rightMandala.scale.setScalar(1.05);
        fx.add(rightMandala);

        const sigilGlow = new THREE.Mesh(
          SHARED_SPHERE_SMALL_GEO,
          new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        sigilGlow.position.set(0, 2.6, 0.34);
        sigilGlow.scale.setScalar(0.95);
        sigilGlow.userData.isSigilGlow = true;
        fx.add(sigilGlow);
      },
    },
    contactShadow
  );
}

// ---------------------------------------------------------------------------
// 4. HEX (Round 4 - Void Hex Tendrils & Scarlet Vortex)
// ---------------------------------------------------------------------------
export function buildScarletWitch3D(
  metalBump: THREE.Texture,
  contactShadow: THREE.Texture,
  vfx?: VfxTextureMap
): ArticulatedBossRig {
  return buildMiniatureBossRig(
    {
      assetId: 'scarlet_witch',
      baseHeight: 3.7,
      shadowScale: 1.25,
      placeholderColor: 0xef4444,
      auraColor: 0xdc2626,
      auraOpacity: 0.44,
      auraScale: 1.32,
      metalBump,
      attachSpecialFx: (fx) => {
        const r1 = new THREE.Mesh(
          vfx?.twirl ? new THREE.PlaneGeometry(2.6, 2.6) : SHARED_TORUS_THIN_GEO,
          new THREE.MeshBasicMaterial({
            color: 0xef4444,
            map: vfx?.twirl ?? null,
            transparent: true,
            opacity: 0.8,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        r1.position.y = 2.05;
        r1.rotation.set(0.35, 0.25, 0.65);
        r1.userData.isChaosRibbon = true;
        fx.add(r1);

        const r2 = new THREE.Mesh(
          SHARED_TORUS_MED_GEO,
          new THREE.MeshBasicMaterial({
            color: 0xf87171,
            transparent: true,
            opacity: 0.62,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        r2.position.y = 2.05;
        r2.rotation.set(-0.9, -0.4, -0.65);
        r2.userData.isChaosRibbon = true;
        fx.add(r2);
      },
    },
    contactShadow
  );
}

// ---------------------------------------------------------------------------
// 5. SOVEREIGN (Round 5 Final Doctor Doom & Title Showcase)
// ---------------------------------------------------------------------------
export function buildDoctorDoom3D(
  metalBump: THREE.Texture,
  contactShadow: THREE.Texture,
  vfx?: VfxTextureMap
): ArticulatedBossRig {
  return buildMiniatureBossRig(
    {
      assetId: 'doctor_doom',
      baseHeight: 4.0,
      shadowScale: 1.4,
      placeholderColor: 0x22c55e,
      auraColor: 0x22c55e,
      auraOpacity: 0.48,
      auraScale: 1.45,
      metalBump,
      attachSpecialFx: (fx) => {
        const halo = new THREE.Mesh(
          vfx?.scorch ? new THREE.PlaneGeometry(3.4, 3.4) : SHARED_RING_GEO,
          new THREE.MeshBasicMaterial({
            color: 0x22c55e,
            map: vfx?.scorch ?? null,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.05;
        halo.scale.setScalar(2.2);
        halo.userData.isDoomHalo = true;
        fx.add(halo);

        for (let i = 0; i < 4; i++) {
          const orb = new THREE.Mesh(
            SHARED_SPHERE_SMALL_GEO,
            new THREE.MeshBasicMaterial({
              color: 0x22c55e,
              transparent: true,
              opacity: 0.8,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          const a = (i * Math.PI) / 2;
          orb.position.set(Math.cos(a) * 1.8, 2.2 + Math.sin(a) * 0.3, Math.sin(a) * 1.8);
          orb.scale.setScalar(0.5);
          orb.userData.isDoomOrbit = true;
          fx.add(orb);
        }
      },
    },
    contactShadow
  );
}
