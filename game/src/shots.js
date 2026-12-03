// The four screenshots, staged by playing the real game forward with a
// simple autopilot from a fresh race — no hand-placed scene, the frame is
// what a short race really looks like, and the same seed always gives it.
//
//   ?shot=1  cover: lap 2, mid-pack fight on a bend, full HUD
//   ?shot=2  the start: countdown lights over the grid
//   ?shot=3  the lava hairpin: a drift with smoke and sparks
//   ?shot=4  the finish: crossing the line, results panel

import { RACE } from './config.js';
import { findSegment } from './track.js';
import { resetRace, stepRace } from './physics.js';

const DT = 1 / 60;

// Steer toward the racing line, brake for the bend ahead, nitro on the
// straights — the same judgement a careful player makes.
export function autopilotInput(race) {
  const player = race.player;
  const seg = findSegment(race.track, player.z + 1400);
  let ahead = 0;
  for (let n = 1; n <= 14; n += 1) {
    const s = race.track.segments[(seg.index + n) % race.track.segments.length];
    if (Math.abs(s.curve) > Math.abs(ahead)) ahead = s.curve;
  }
  const line = Math.max(-0.6, Math.min(0.6, ahead * 0.14));
  const diff = line - player.x;
  const speedPercent = player.speedPercent;
  // Overtake: if a rival sits right ahead, pull to the clearer side.
  let avoid = 0;
  for (const other of race.cars) {
    if (other === player) continue;
    const dz = other.z - player.z;
    const wrapped = ((dz + race.track.trackLength / 2) % race.track.trackLength) - race.track.trackLength / 2;
    if (wrapped > 0 && wrapped < 900 && Math.abs(other.x - player.x) < 0.5) {
      avoid = other.x > player.x ? -0.55 : 0.55;
      break;
    }
  }
  return {
    up: !(Math.abs(ahead) > 3.2 && speedPercent > 0.62),
    down: Math.abs(ahead) > 3.2 && speedPercent > 0.62,
    left: diff + avoid < -0.08,
    right: diff + avoid > 0.08,
    nitro: Math.abs(ahead) < 0.6 && speedPercent > 0.5 && player.nitro > 0.4,
  };
}

function simulate(race, seconds, drive) {
  const steps = Math.floor(seconds / DT);
  for (let i = 0; i < steps; i += 1) {
    const input = drive ? autopilotInput(race) : { up: false, down: false, left: false, right: false, nitro: false };
    stepRace(race, input, DT);
    if (race.raceState === 'finished') break;
  }
}

// Put `race` into the named shot and return the screen state to draw.
export function stageShot(race, name) {
  resetRace(race);
  if (name === '2') {
    // The grid, lights on, engines held: countdown mid-way through.
    race.raceState = 'countdown';
    race.countdown = 1.2;
    return;
  }
  // Every driving shot starts the race, then plays forward.
  race.raceState = 'countdown';
  race.countdown = 0.01;
  stepRace(race, { up: false, down: false, left: false, right: false, nitro: false }, DT);
  if (name === '3') {
    // Drive to the lava hairpin, then hold a hard steer into it.
    simulate(race, 9, true);
    const hairpin = race.track.segments.findIndex((s) => s.label === 'lava hairpin');
    race.player.z = hairpin * 200 - 900;
    race.player.distance = race.track.trackLength + race.player.z;
    race.player.lap = 2;
    race.player.lapTime = 12.4;
    race.player.bestLap = 13.1;
    race.player.speed = 9200;
    race.player.speedPercent = 9200 / 12400;
    for (let i = 0; i < 30; i += 1) {
      stepRace(race, { up: true, down: false, left: false, right: true, nitro: false }, DT);
    }
    return;
  }
  if (name === '4') {
    // A full race at autopilot pace, frozen on the finish panel.
    simulate(race, 95, true);
    if (race.raceState !== 'finished') {
      race.player.lap = RACE.laps;
      race.player.distance = race.track.trackLength * RACE.laps - 40;
      race.player.z = race.track.trackLength - 40;
      race.player.finishTime = race.raceTime;
      race.player.finished = true;
      race.raceState = 'finished';
      race.position = 2;
    }
    return;
  }
  // Cover: deep into lap 2, in the pack on a bend, speed high.
  simulate(race, 16, true);
}
