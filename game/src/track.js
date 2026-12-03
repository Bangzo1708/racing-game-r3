// The island loop: turns the track plan into road segments, plants the
// roadside (palms, lava rock, torches, banners) and answers where anything
// is on the loop — the piece every other file asks, never builds itself.

import { ROAD, TRACK_PLAN } from './config.js';
import { mulberry32, rangeRandom } from './random.js';

const SEG = ROAD.segmentLength;

// Roadside props, each drawn by the renderer from its kind and offset.
export const SPRITE = {
  palm: 'palm',
  lavaRock: 'lavaRock',
  torch: 'torch',
  banner: 'banner',
  boulder: 'boulder',
};

function lastYOf(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSection(segments, rand, length, curve, hill, label) {
  // hill is the section's total rise in world units (camera height is 1150,
  // so a climb of 1400 over a long section reads as a real hill, not a wall).
  const startY = lastYOf(segments);
  const totalY = startY + hill;
  const startCurve = segments.length === 0 ? 0 : segments[segments.length - 1].curve;
  for (let n = 0; n < length; n += 1) {
    const p1y = segments.length === 0 ? 0 : lastYOf(segments);
    const t = (n + 1) / length;
    const smooth = t * t * (3 - 2 * t);
    const p2y = startY + (totalY - startY) * smooth;
    segments.push({
      index: segments.length,
      label,
      curve: startCurve + (curve - startCurve) * smooth,
      p1: { world: { x: 0, y: p1y, z: segments.length * SEG }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: p2y, z: (segments.length + 1) * SEG }, camera: {}, screen: {} },
      sprites: [],
      cars: [],
      fog: 0,
      clip: 0,
    });
  }
}

function plantRoadside(segments, rand) {
  const kinds = [SPRITE.palm, SPRITE.palm, SPRITE.lavaRock, SPRITE.boulder, SPRITE.torch];
  for (const seg of segments) {
    // A torch every few segments on the volcano climb so the road glows.
    if (seg.label === 'volcano climb' && seg.index % 4 === 0) {
      seg.sprites.push({ kind: SPRITE.torch, offset: -1.6, seed: rand() });
      seg.sprites.push({ kind: SPRITE.torch, offset: 1.6, seed: rand() });
      continue;
    }
    if (rand() < 0.42) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: kinds[Math.floor(rand() * kinds.length)],
        offset: side * rangeRandom(rand, 1.5, 3.4),
        seed: rand(),
      });
    }
    if (rand() < 0.1) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: SPRITE.palm,
        offset: side * rangeRandom(rand, 2.2, 4.2),
        seed: rand(),
      });
    }
  }
  // Checkered gantry banners frame the start/finish straight.
  for (const at of [2, 8, 14]) {
    segments[at].sprites.push({ kind: SPRITE.banner, offset: -1.9, seed: 0.1 });
    segments[at].sprites.push({ kind: SPRITE.banner, offset: 1.9, seed: 0.9 });
  }
}

export function buildTrack() {
  const rand = mulberry32(20261202);
  const segments = [];
  for (const section of TRACK_PLAN) {
    addSection(segments, rand, section.length, section.curve, section.hill, section.label);
  }
  plantRoadside(segments, rand);
  // The road's sideways shape is NOT baked into world x: the renderer
  // accumulates the bends from the camera outward, so the loop never jumps
  // sideways when it wraps past the finish line. world.x stays 0 here.
  const trackLength = segments.length * SEG;
  return { segments, trackLength };
}

export function findSegment(track, z) {
  const index = Math.floor(z / SEG) % track.segments.length;
  return track.segments[(index + track.segments.length) % track.segments.length];
}

// The loop's centreline, one point per segment, for the minimap: the same
// bend accumulation the renderer uses, walked from the start line, with a
// gentle correction spread over the loop so the outline closes on itself.
export function trackOutline(track) {
  const points = [];
  let x = 0;
  let dx = 0;
  for (const seg of track.segments) {
    points.push({ x, z: seg.p1.world.z });
    dx += seg.curve;
    x += dx;
  }
  const closeBy = x;
  return points.map((p, i) => {
    const t = i / points.length;
    const smooth = t * t * (3 - 2 * t);
    return { x: p.x - closeBy * smooth, z: p.z };
  });
}

// Where the start/finish line sits, and whether a z crossed it this step.
export function crossedFinish(before, after, trackLength) {
  return Math.floor(after / trackLength) > Math.floor(before / trackLength);
}
