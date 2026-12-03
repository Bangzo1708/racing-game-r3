// The race itself: how the player car and the seven rivals move, brake,
// drift, draft and overtake — plus laps, positions and the finish. No
// drawing here; this file only moves numbers, the renderer reads them.

import { GRID, PLAYER_CAR, RACE, ROAD } from './config.js';
import { crossedFinish, findSegment } from './track.js';

const SEG = ROAD.segmentLength;

export function newCar(spec, slot) {
  return {
    spec,
    slot,
    // z along the loop, x across the road in half-widths (-1..1 is asphalt).
    // Cars queue just before the line so the first crossing is a real lap.
    z: 0,
    x: (slot % 2 === 0 ? -0.42 : 0.42) + (slot % 3) * 0.08,
    // Unwrapped distance, so lap crossings survive the z wrap.
    distance: 0,
    speed: 0,
    speedPercent: 0,
    nitro: 1,
    boosting: false,
    drifting: false,
    offRoad: false,
    lap: 1,
    lapStart: 0,
    lapTime: 0,
    lastLap: 0,
    bestLap: 0,
    totalTime: 0,
    finished: false,
    finishTime: 0,
    // Racing-line wander so rivals do not drive in a single file.
    wander: 0,
    wanderTarget: 0,
    steerHint: 0,
  };
}

export function newRace(track) {
  const cars = GRID.map((spec, slot) => newCar(spec, slot));
  for (const car of cars) {
    car.z = track.trackLength - car.slot * 460 - 300;
    // The odometer starts at 0 on the grid: the first lap only counts
    // after a full loop, not 300 units after the lights go out.
    car.distance = 0;
  }
  return {
    track,
    cars,
    player: cars[0],
    position: 8,
    raceTime: 0,
    raceState: 'countdown',
    countdown: 3.6,
    goFlash: 0,
    message: '',
    messageTime: 0,
    sparks: [],
    smoke: [],
    overtakeFlash: 0,
  };
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function increase(start, inc, max) {
  let result = start + inc;
  while (result >= max) result -= max;
  while (result < 0) result += max;
  return result;
}

// How sharp the road ahead is over the next few seconds at this speed.
function curveAhead(race, car, seconds) {
  const look = Math.max(2, Math.ceil((car.speed * seconds) / SEG));
  const base = findSegment(race.track, car.z);
  let sharpest = 0;
  for (let n = 1; n <= look; n += 1) {
    const seg = race.track.segments[(base.index + n) % race.track.segments.length];
    if (Math.abs(seg.curve) > Math.abs(sharpest)) sharpest = seg.curve;
  }
  return sharpest;
}

function stepPlayer(race, input, dt) {
  const car = race.player;
  const segment = findSegment(race.track, car.z + ROAD.playerZ);
  const speedPercent = car.speed / PLAYER_CAR.maxSpeed;
  const max = PLAYER_CAR.maxSpeed;

  // Steering: quicker when slow, lazier at full tilt, and it bites less
  // off the asphalt.
  const steerPower = PLAYER_CAR.steer * (0.55 + 0.45 * (1 - speedPercent));
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  car.x += steer * steerPower * speedPercent * dt * (car.offRoad ? 0.7 : 1);

  // The road throws the car outward on a bend; braking early is the only
  // way to hold the line through the hairpin.
  car.x -= dt * PLAYER_CAR.centrifugal * speedPercent * speedPercent * segment.curve * 0.32;

  // Throttle, brake, coast.
  if (input.up) car.speed += max * PLAYER_CAR.accel * dt;
  else if (input.down) car.speed += max * -PLAYER_CAR.brake * dt;
  else car.speed += max * -PLAYER_CAR.decel * dt;

  // Nitro: a limited tank that refills slowly, spent on the straights.
  car.boosting = false;
  if (input.nitro && car.nitro > 0.02 && car.speed > max * 0.25) {
    car.speed += max * PLAYER_CAR.accel * (PLAYER_CAR.nitroBoost - 1) * dt;
    car.nitro = Math.max(0, car.nitro - PLAYER_CAR.nitroDrain * dt);
    car.boosting = true;
  } else {
    car.nitro = Math.min(1, car.nitro + PLAYER_CAR.nitroRegen * dt);
  }

  // Off the asphalt the car scrubs speed hard and can barely keep pace.
  car.offRoad = Math.abs(car.x) > 1.05;
  if (car.offRoad) {
    if (car.speed > max * PLAYER_CAR.offRoadLimit) {
      car.speed += max * -PLAYER_CAR.offRoadDecel * dt;
    }
    if (Math.abs(car.x) > 1.9) car.x = Math.sign(car.x) * 1.9;
  }
  car.speed = clamp(car.speed, 0, max * (car.boosting ? PLAYER_CAR.nitroBoost : 1));
  car.speedPercent = car.speed / max;

  // Drifting: steering hard at speed throws up smoke and sparks, and costs
  // a little speed — the trade for holding a tight line.
  car.drifting = Math.abs(steer) > 0 && speedPercent > 0.55 && Math.abs(segment.curve) > 1.5;
  if (car.drifting) {
    car.speed -= max * 0.04 * dt;
    spawnDrift(race, car);
  }

  car.distance += car.speed * dt;
  car.z = increase(car.z, car.speed * dt, race.track.trackLength);
}

function spawnDrift(race, car) {
  if (race.smoke.length > 90) return;
  race.smoke.push({
    x: car.x + (Math.random() - 0.5) * 0.5,
    z: car.z - 120,
    life: 0.7,
    size: 0.5 + Math.random() * 0.6,
  });
  if (Math.random() < 0.4 && race.sparks.length < 60) {
    race.sparks.push({
      x: car.x + (Math.random() - 0.5) * 0.7,
      z: car.z - 100,
      life: 0.35,
      vx: (Math.random() - 0.5) * 1.4,
    });
  }
}

function stepRival(race, car, dt) {
  const max = PLAYER_CAR.maxSpeed * car.spec.top;
  const segment = findSegment(race.track, car.z + ROAD.playerZ);
  const ahead = curveAhead(race, car, 1.6);
  const speedPercent = car.speed / max;

  // The racing line: hug the inside of the bend ahead, wander a little so
  // no two rivals trace the same groove. A right bend (positive curve)
  // has its inside on the right, so the line follows the curve's sign.
  car.wander += (car.wanderTarget - car.wander) * dt * 0.8;
  if (Math.random() < dt * 0.25) car.wanderTarget = (Math.random() - 0.5) * 0.5;
  const line = clamp(ahead * 0.16 + car.wander, -0.6, 0.6);
  const steer = clamp((line - car.x) * 2.4, -1, 1);
  car.x += steer * 2.1 * speedPercent * dt;
  car.x -= dt * PLAYER_CAR.centrifugal * speedPercent * speedPercent * segment.curve * 0.22;

  // Brake for the bend ahead — the nervous ones brake late and scrub wide.
  const cornerSpeed = max * (1 - Math.min(0.42, Math.abs(ahead) * 0.07 * car.spec.nerve));
  if (car.speed > cornerSpeed) car.speed += max * -0.85 * dt;
  else car.speed += max * PLAYER_CAR.accel * car.spec.accel * dt;

  // Rubber-banding: a rival far behind finds a little extra pace, one far
  // ahead eases off, so the field stays close for the whole race.
  const gap = race.player.z - car.z;
  const wrappedGap = ((gap + race.track.trackLength / 2) % race.track.trackLength) - race.track.trackLength / 2;
  if (wrappedGap > 4000) car.speed += max * 0.09 * dt;
  if (wrappedGap < -9000) car.speed -= max * 0.06 * dt;

  // Rivals save their own nitro for the straights when they are chasing.
  if (Math.abs(ahead) < 0.6 && speedPercent > 0.5 && wrappedGap > 1500) {
    car.speed += max * PLAYER_CAR.accel * 0.35 * dt;
  }

  // Slipstream: sitting right behind another car is worth a touch of pace.
  for (const other of race.cars) {
    if (other === car) continue;
    const dz = other.z - car.z;
    if (dz > 0 && dz < 900 && Math.abs(other.x - car.x) < 0.45) {
      car.speed += max * 0.03 * dt;
    }
  }

  car.speed = clamp(car.speed, 0, max * 1.03);
  car.speedPercent = car.speed / PLAYER_CAR.maxSpeed;
  car.distance += car.speed * dt;
  car.z = increase(car.z, car.speed * dt, race.track.trackLength);
}

function resolveBumps(race) {
  const player = race.player;
  for (const other of race.cars) {
    if (other === player) continue;
    const dz = Math.abs(other.z - player.z);
    if (dz < 260 && Math.abs(other.x - player.x) < 0.34) {
      // A nudge, not a crash: both cars scrub speed, the player a touch more.
      player.speed *= 0.94;
      other.speed *= 0.97;
      player.x += player.x < other.x ? -0.06 : 0.06;
      other.x += other.x < player.x ? -0.04 : 0.04;
    }
  }
}

function updateLaps(race, car, beforeDistance, dt) {
  car.lapTime += dt;
  if (crossedFinish(beforeDistance, car.distance, race.track.trackLength)) {
    car.lastLap = car.lapTime;
    if (car.bestLap === 0 || car.lapTime < car.bestLap) car.bestLap = car.lapTime;
    car.lapTime = 0;
    car.lap += 1;
    if (car === race.player) {
      if (car.lap > RACE.laps) {
        car.finished = true;
        car.finishTime = race.raceTime;
        race.raceState = 'finished';
        race.message = 'FINISH';
        race.messageTime = 3;
      } else {
        race.message = car.lap === RACE.laps ? 'FINAL LAP' : `LAP ${car.lap}`;
        race.messageTime = 2.2;
      }
    }
    if (car.lap > RACE.laps) {
      car.finished = true;
      car.finishTime = race.raceTime;
    }
  }
}

function updatePosition(race) {
  const scored = race.cars
    .map((car) => ({
      car,
      distance: (car.lap - 1) * race.track.trackLength + car.z + (car.finished ? 1e9 : 0),
    }))
    .sort((a, b) => b.distance - a.distance);
  const before = race.position;
  race.position = scored.findIndex((entry) => entry.car === race.player) + 1;
  if (race.position < before && race.raceState === 'racing') {
    race.overtakeFlash = 1.2;
    race.message = `P${race.position}`;
    race.messageTime = 1.1;
  }
}

// One fixed step of the race. During the countdown the cars hold still and
// the lights run; after the finish only the clock stops.
export function stepRace(race, input, dt) {
  if (race.raceState === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.raceState = 'racing';
      race.goFlash = 1.4;
      race.message = 'GO!';
      race.messageTime = 1.2;
    }
    return;
  }
  if (race.raceState === 'title' || race.raceState === 'finished') return;

  race.raceTime += dt;
  const beforeDistance = race.player.distance;
  stepPlayer(race, input, dt);
  for (const car of race.cars) {
    if (car === race.player) continue;
    const rivalBefore = car.distance;
    stepRival(race, car, dt);
    updateLaps(race, car, rivalBefore, dt);
  }
  resolveBumps(race);
  updateLaps(race, race.player, beforeDistance, dt);
  updatePosition(race);

  race.player.totalTime = race.raceTime;
  if (race.messageTime > 0) race.messageTime -= dt;
  if (race.goFlash > 0) race.goFlash -= dt;
  if (race.overtakeFlash > 0) race.overtakeFlash -= dt;
  for (const puff of race.smoke) puff.life -= dt;
  race.smoke = race.smoke.filter((puff) => puff.life > 0);
  for (const spark of race.sparks) {
    spark.life -= dt;
    spark.x += spark.vx * dt;
  }
  race.sparks = race.sparks.filter((spark) => spark.life > 0);
}

export function resetRace(race) {
  const fresh = newRace(race.track);
  Object.assign(race, fresh);
  race.raceState = 'countdown';
  race.countdown = 3.6;
}
