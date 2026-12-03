import type { PlayerPowerId } from '../game/types';

export type SampleId =
  | 'shot_thor'
  | 'shot_repulsor'
  | 'shot_photon'
  | 'shot_infinity'
  | 'explosion_ko'
  | 'sub_boom'
  | 'hit_flesh'
  | 'hit_metal'
  | 'shield_up'
  | 'shield_clang'
  | 'reload_mech'
  | 'magic_cast'
  | 'boss_roar'
  | 'boss_throw'
  | 'player_hurt'
  | 'bell_heavy'
  | 'ui_click'
  | 'victory_fanfare'
  | 'gameover_sting'
  | 'glass_shatter'
  | 'beam_whoosh'
  | 'thunder_clap'
  | 'citadel_storm'
  | 'music_title'
  | 'music_battle';

export const SAMPLE_FILES: Record<SampleId, string> = {
  shot_thor: 'sfx_thor_fire.wav',
  shot_repulsor: 'sfx_ironman_fire.wav',
  shot_photon: 'sfx_marvel_fire.wav',
  shot_infinity: 'sfx_thanos_fire.wav',
  explosion_ko: 'explosion_ko.mp3',
  sub_boom: 'sub_boom.mp3',
  hit_flesh: 'sfx_impact_hit.wav',
  hit_metal: 'sfx_impact_crit.wav',
  shield_up: 'sfx_shield_up.wav',
  shield_clang: 'sfx_shield_deflect.wav',
  reload_mech: 'sfx_reload.wav',
  magic_cast: 'sfx_doom_laugh_cast.wav',
  boss_roar: 'sfx_boss_roar.wav',
  boss_throw: 'sfx_boss_throw.wav',
  player_hurt: 'sfx_player_hurt.wav',
  bell_heavy: 'sfx_showdown_bell.mp3',
  ui_click: 'sfx_ui_click.mp3',
  victory_fanfare: 'sfx_victory.mp3',
  gameover_sting: 'sfx_gameover.mp3',
  glass_shatter: 'glass_shatter.mp3',
  beam_whoosh: 'beam_whoosh.mp3',
  thunder_clap: 'thunder_clap.mp3',
  citadel_storm: 'ambience_citadel.wav',
  music_title: 'music_title.mp3',
  music_battle: 'music_battle.mp3',
};

export const SAMPLE_IDS: ReadonlyArray<SampleId> = Object.keys(SAMPLE_FILES) as SampleId[];

export const POWER_SHOT_SAMPLES: Record<PlayerPowerId, SampleId> = {
  thor_odin: 'shot_thor',
  tony_stark: 'shot_repulsor',
  captain_marvel: 'shot_photon',
  thanos: 'shot_infinity',
  sovereign_all: 'shot_infinity',
};

export const ROUND_BPMS: ReadonlyArray<number> = [108, 118, 126, 134, 144];
export const COMBAT_BASS_ROOTS: ReadonlyArray<number> = [73.42, 77.78, 87.31, 69.3, 65.41];
export const COMBAT_SCALE_NOTES: ReadonlyArray<number> = [
  146.83, 155.56, 174.61, 220.0, 233.08, 277.18, 293.66,
];

export function resolveSampleUrl(id: SampleId): string {
  const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
  return `${base.replace(/\/?$/, '/')}audio/${SAMPLE_FILES[id]}`;
}
