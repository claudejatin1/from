// Boots the game: picks a quality level, builds the town, runs the loop.
import * as THREE from './vendor/three.module.min.js';
import { Renderer, QUALITY } from './render.js';
import { World } from './world.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { LORE_LOAD } from './script.js';
import { clamp, damp } from './util.js';

const $ = id => document.getElementById(id), params = new URLSearchParams(location.search); const profile = Game.loadProfile(), S = profile.settings;
const phone = matchMedia('(pointer: coarse)').matches; const guess = phone ? ((navigator.deviceMemory || 4) <= 3 || (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'medium') : 'high'; const quality = params.get('q') || S.quality || guess;
$('loadTip').textContent = LORE_LOAD[Math.floor(Math.random() * LORE_LOAD.length)]; const prog = (k, t) => { $('loadBar').style.transform = `scaleX(${clamp(k)})`; if (t) $('loadNote').textContent = t; };

async function boot() {
  const canvas = $('view'); let R; try { R = new Renderer(canvas, QUALITY[quality] ? quality : 'medium'); } catch (e) { $('loadNote').textContent = 'This browser could not start 3D graphics. Try Chrome or another up-to-date browser.'; console.error(e); return; }
  document.body.classList.toggle('flat', !R.q.post); const world = await new World(R.q).create((k, t) => prog(k * .4, t)); R.attachWorld(world); const audio = new Audio(), input = new Input(canvas), game = new Game(R, world, audio, input, profile); await game.createCast((k, t) => prog(.4 + k * .55, t));
  const apply = () => { R.userScale = S.scale; R.sun.castShadow = S.shadows; audio.set(S.vol); R.resize(); }; const fullscreen = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } } catch { /* refused here: the game still fills the page */ } };
  const ui = new UI(game, input, { quality, apply, fullscreen, start: fn => { audio.start(); if (input.touch && !document.fullscreenElement && !params.has('test')) fullscreen(); ui.fade(); game.stage = null; game.midgame = true; fn(); ui.close(); } }); apply(); addEventListener('resize', () => R.resize());
  document.addEventListener('visibilitychange', () => { if (document.hidden && game.running && game.midgame && !ui.open) { ui.pause(); } if (document.hidden) audio.c?.suspend?.(); else audio.c?.resume?.(); });
  // menus play out on the street itself
  const cam = R.camera, focus = new THREE.Vector3(); let st = 0, lastStage = null; const stageScene = dt => { st += dt; const t = game.stage, title = t === 'title'; if (lastStage !== t) { lastStage = t; for (const a of game.agents) { a.body.root.visible = false; } } const put = (a, x, z, yaw, f) => { a.body.root.visible = true; a.body.root.position.set(x, .05, z); a.body.root.rotation.y = yaw; a.anim.speed = 0; f?.(a.anim); a.anim.update(dt); }; const wide = innerWidth > innerHeight * 1.1;
    if (title) { put(game.byId.choir, -27.6, 1.5, -1.62, A => { A.smile = 1; A.lookYaw = Math.sin(st * .2) * .25; }); put(game.byId.tally, -24.8, -1.5, -1.5, A => { A.smile = .8; A.act = ''; }); put(game.byId.pleat, -19, 1.9, -1.55, A => { A.smile = .9; }); cam.position.set(-31.4 + Math.sin(st * .1) * .15, 1.52, wide ? 1.0 : 1.25); focus.set(-20, 1.62, wide ? -2.3 : 1.2); } else if (game.byId[t]) { const a = game.byId[t]; put(a, -28, 2.3, Math.PI * -.5 + Math.sin(st * .4) * .5, A => { A.smile = a.kind === 'caller' ? .9 : .15; A.light = false; }); const h = a.def.h; cam.position.set(-31.2, h * .68, 2.3); focus.set(-28, h * (wide ? .6 : .48), wide ? 1.35 : 2.3); }
    cam.up.set(0, 1, 0); cam.fov = R.baseFov * .78; cam.updateProjectionMatrix(); cam.lookAt(focus); cam.updateMatrixWorld(); world.follow(cam.position.x, cam.position.z, R.q.view); R.fogMul = 1; const n = R.light(title ? 20.4 : 19.1, { x: -26, z: 0 }, null, false, dt); for (const b of world.buildings) b.lit = b.id !== 'nine' && b.id !== 'store'; world.update(dt, n, cam.position); for (const s of world.streetlights) { s.on = 1; } const src = world.streetlights.map((s, i) => ({ key: 's' + i, x: s.x, y: s.y - .2, z: s.z, i: s.level * 30, c: 0xffb060, r: 19 })); src.push({ key: 'stage', x: -31.4, y: 2.3, z: 3.4, i: title ? 3 : 9, c: 0xffe0b8, r: 9, pri: 999 }); R.lamps(src, cam.position.x + 4, cam.position.z, dt); R.setTorch(false); Object.assign(R.fx, { fear: 0, hurt: 0, caller: 0, sense: 0 }); R.exposure = 1.5; };
  let last = performance.now(), saveT = 0; const tick = dt => { if (game.stage) stageScene(dt); else if (game.player && game.running && !game.paused) { let n = Math.ceil(dt / .05), h = dt / n; while (n-- && game.running && !game.paused) { game.update(h); input.hits.clear(); } ui.frame(dt, cam); if ((saveT += dt) > 20) { saveT = 0; const p = game.player; if (!p.held && p.alive && !game.callers.some(c => c.present && c.state === 'hunt' && c.prey === p)) game.saveRun(); } } };
  const loop = now => { const ms = now - last; last = now; const dt = Math.min(.15, ms / 1000); tick(dt); if (!document.hidden && !(ui.open && game.midgame && st++ % 20)) { R.render(now / 1000); if (!game.paused) R.adapt(ms); } requestAnimationFrame(loop); };
  window.__game = { game, R, ui, world, input, tick, THREE }; prog(.97, 'Lighting the lamps'); game.stage = 'title'; for (const a of game.agents) a.body.root.visible = true; stageScene(.016); R.render(0); ui.title(); prog(1); window.__ready = true; $('load').classList.add('off'); setTimeout(() => $('load').remove(), 900); if (!params.has('test')) requestAnimationFrame(loop);
}
boot().catch(e => { console.error(e); $('loadNote').textContent = 'The game could not start: ' + e.message; });
