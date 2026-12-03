// Boot and the frame loop: keyboard and mouse in, race steps out, canvas
// frames out. Also the `?shot=` mode, which stages one frozen frame for a
// screenshot instead of starting the loop.

import { KEYS, VIEW } from './config.js';
import { buildTrack } from './track.js';
import { newRace, resetRace, stepRace } from './physics.js';
import { renderRace } from './render.js';
import { countdownBeep, ensureAudio, finishFanfare, newAudio, updateAudio } from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;

function readKeys(event, down) {
  const input = { up: false, down: false, left: false, right: false, nitro: false };
  for (const [name, codes] of Object.entries(KEYS)) {
    if (name === 'restart' || name === 'confirm') continue;
    input[name] = codes.includes(event.code);
  }
  return input;
}

function main() {
  const canvas = document.getElementById('game');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  const track = buildTrack();
  const race = newRace(track);
  race.raceState = 'title';
  race.skyShift = 0;
  const audio = newAudio();

  const keys = { up: false, down: false, left: false, right: false, nitro: false };
  let lastCountdownStep = 4;

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    stageShot(race, shot);
    renderRace(ctx, race);
    document.title = `Ashfall GP — shot ${shot}`;
    return;
  }

  function startRace() {
    ensureAudio(audio);
    resetRace(race);
    lastCountdownStep = 4;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    ensureAudio(audio);
    const pressed = readKeys(event, true);
    for (const name of Object.keys(keys)) {
      if (pressed[name]) keys[name] = true;
    }
    if (KEYS.confirm.includes(event.code)) {
      if (race.raceState === 'title') startRace();
      else if (race.raceState === 'finished') startRace();
    }
    if (KEYS.restart.includes(event.code) && race.raceState !== 'title') startRace();
  });
  window.addEventListener('keyup', (event) => {
    const released = readKeys(event, false);
    for (const name of Object.keys(keys)) {
      if (released[name]) keys[name] = false;
    }
  });
  canvas.addEventListener('click', (event) => {
    ensureAudio(audio);
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    const y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    if (race.raceState === 'title') {
      if (x > VIEW.width / 2 - 130 && x < VIEW.width / 2 + 130 && y > 600 && y < 656) startRace();
    } else if (race.raceState === 'finished') {
      startRace();
    }
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
    const y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
    const overStart =
      race.raceState === 'title' && x > VIEW.width / 2 - 130 && x < VIEW.width / 2 + 130 && y > 600 && y < 656;
    canvas.style.cursor = overStart || race.raceState === 'finished' ? 'pointer' : 'default';
  });

  let last = performance.now();
  let accumulator = 0;
  let wasFinished = false;
  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > 0.25) elapsed = 0.25;
    accumulator += elapsed;

    race.inputSteer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    race.inputBrake = keys.down;

    if (race.raceState === 'countdown') {
      const step = Math.ceil(race.countdown);
      if (step !== lastCountdownStep && step >= 0) {
        countdownBeep(audio, step);
        lastCountdownStep = step;
      }
    }
    while (accumulator >= STEP) {
      stepRace(race, keys, STEP);
      accumulator -= STEP;
    }
    if (race.raceState === 'finished' && !wasFinished) {
      finishFanfare(audio);
      wasFinished = true;
    }
    if (race.raceState === 'title' || race.raceState === 'countdown') wasFinished = false;

    updateAudio(
      audio,
      race.player.speedPercent,
      race.player.drifting,
      race.player.boosting,
      race.raceState === 'racing',
    );
    renderRace(ctx, race);
  }
  requestAnimationFrame(frame);
}

main();
