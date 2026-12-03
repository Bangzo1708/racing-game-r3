// Ashfall GP — Volcano Island Circuit: every number that tunes the game.
// One place for track shape, car feel and race rules so the other files stay
// small and named for the one job each does.

export const VIEW = { width: 1280, height: 800 };

export const ROAD = {
  segmentLength: 200,
  roadWidth: 2200,
  lanes: 3,
  cameraHeight: 1150,
  cameraDepth: 0.84,
  drawDistance: 190,
  playerZ: 1150,
  rumbleLength: 3,
};

export const RACE = {
  laps: 3,
  rivals: 7,
  // km/h the speedometer shows at full tilt.
  topKmh: 312,
};

// Player car feel. maxSpeed is world units per second; the rest are fractions
// of it so the whole car retunes from one number.
export const PLAYER_CAR = {
  maxSpeed: 12400,
  accel: 0.24,
  brake: 0.92,
  decel: 0.28,
  offRoadDecel: 0.85,
  offRoadLimit: 0.32,
  steer: 2.6,
  centrifugal: 0.34,
  nitroBoost: 1.45,
  nitroDrain: 0.34,
  nitroRegen: 0.05,
  grip: 1.0,
};

// The eight cars on the grid. The player is always index 0; the rest are
// rivals with their own top speed, acceleration and nerve, so each one
// drives a visibly different race.
export const GRID = [
  { name: 'YOU',   tag: 'YOU',  body: '#f5f2ea', stripe: '#ff5a1f', top: 1.0,  accel: 1.0,  nerve: 1.0,  rear: 'ember' },
  { name: 'KAI',   tag: 'KAI',  body: '#e5322d', stripe: '#ffd23e', top: 1.005, accel: 1.02, nerve: 0.98, rear: 'wing' },
  { name: 'MIRA',  tag: 'MIRA', body: '#2d6fe8', stripe: '#ffffff', top: 1.025, accel: 0.97, nerve: 1.0,  rear: 'wing' },
  { name: 'DANTE', tag: 'DANTE', body: '#ff8a00', stripe: '#1c1c22', top: 0.985, accel: 1.04, nerve: 0.92, rear: 'plain' },
  { name: 'SABLE', tag: 'SABLE', body: '#7a3cff', stripe: '#37e0c8', top: 1.035, accel: 0.95, nerve: 1.03, rear: 'wing' },
  { name: 'NOVA',  tag: 'NOVA', body: '#ffd23e', stripe: '#e5322d', top: 0.995, accel: 1.0,  nerve: 0.95, rear: 'plain' },
  { name: 'ORIN',  tag: 'ORIN', body: '#12b5a5', stripe: '#0b2b26', top: 0.975, accel: 1.06, nerve: 0.9,  rear: 'plain' },
  { name: 'VEX',   tag: 'VEX',  body: '#ff4d8d', stripe: '#2b0a1e', top: 1.015,  accel: 0.98, nerve: 1.01, rear: 'wing' },
];

// The island loop, section by section. length is in segments, curve bends the
// road (positive = right), hill lifts it (positive = up). The hairpin and the
// volcano climb are the corners that pay for braking early.
export const TRACK_PLAN = [
  { length: 52, curve: 0,  hill: 0,     label: 'start straight' },
  { length: 60, curve: 2,  hill: 500,   label: 'ember rise' },
  { length: 56, curve: -3, hill: 0,     label: 'palm sweeper' },
  { length: 44, curve: 5,  hill: -300,  label: 'lava hairpin' },
  { length: 48, curve: 0,  hill: 0,     label: 'ash straight' },
  { length: 32, curve: -4, hill: 0,     label: 's-bend left' },
  { length: 32, curve: 4,  hill: 0,     label: 's-bend right' },
  { length: 68, curve: 2,  hill: 1400,  label: 'volcano climb' },
  { length: 52, curve: -4, hill: -1600, label: 'crater drop' },
  { length: 60, curve: 3,  hill: 0,     label: 'coast kink' },
  { length: 52, curve: 0,  hill: 0,     label: 'home straight' },
];

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  nitro: ['ShiftLeft', 'ShiftRight', 'Space'],
  restart: ['KeyR'],
  confirm: ['Enter'],
};
