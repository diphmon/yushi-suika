const { Engine, Render, Runner, World, Bodies, Body, Events } = Matter;
import { YUSHI } from "./yushi.js";

const BASE_WIDTH = 500;
const BASE_HEIGHT = 850;

const engine = Engine.create();
const render = Render.create({
  engine,
  element: document.getElementById("app"),
  options: { wireframes: false, background: "#E3F0FA", width: BASE_WIDTH, height: BASE_HEIGHT }
});

Render.setPixelRatio(render, 1);
render.canvas.id = "gameCanvas";
document.getElementById("app").appendChild(render.canvas);

const world = engine.world;

const leftWall = Bodies.rectangle(15, BASE_HEIGHT / 2, 30, BASE_HEIGHT, { isStatic: true, render: { fillStyle: "#B7D3F4" } });
const rightWall = Bodies.rectangle(BASE_WIDTH - 15, BASE_HEIGHT / 2, 30, BASE_HEIGHT, { isStatic: true, render: { fillStyle: "#B7D3F4" } });
const bottomFloor = Bodies.rectangle(BASE_WIDTH / 2, BASE_HEIGHT - 20, BASE_WIDTH, 40, { isStatic: true, render: { fillStyle: "#B7D3F4" } });
const topBorder = Bodies.rectangle(BASE_WIDTH / 2, 30, BASE_WIDTH, 100, { isStatic: true, render: { fillStyle: "#B7D3F4" } });
const topLine = Bodies.rectangle(BASE_WIDTH / 2, BASE_HEIGHT * 0.2 + 50, BASE_WIDTH, 2, { isStatic: true, isSensor: true, name: "topLine", render: { fillStyle: "#B7D3F4" } });

World.add(world, [leftWall, rightWall, bottomFloor, topBorder, topLine]);

Render.run(render);
const runner = Runner.create();
Runner.run(runner, engine);

let renderScale = 1;

function resizeGame() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const scaleX = vw / BASE_WIDTH;
  const scaleY = vh / BASE_HEIGHT;
  renderScale = Math.min(scaleX, scaleY);
  renderScale = Math.floor(renderScale * 1000) / 1000;
  const app = document.getElementById("app");
  app.style.position = "absolute";
  app.style.left = "50%";
  app.style.top = "50%";
  app.style.transform = `translate(-50%, -50%) scale(${renderScale})`;
  app.style.transformOrigin = "center center";
}

window.addEventListener("resize", resizeGame);
resizeGame();

const spawnWeights = [5, 5, 5, 3, 2];

function getWeightedIndex(weights) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    if (r < weights[i]) return i;
    r -= weights[i];
  }
  return weights.length - 1;
}

let currentBody = null, currentYushi = null, disableAction = true;
let intervalLeft = null, intervalRight = null;
let initialSpawnCount = 0, alwaysFirst = 2;
let isGameOver = false, gameOverTimeout = null;

function pickYushiIndex() {
  return initialSpawnCount < alwaysFirst ? initialSpawnCount++ && 0 : getWeightedIndex(spawnWeights);
}

function addYushi() {
  const index = pickYushiIndex();
  const yushi = YUSHI[index];
  const spawnY = Math.min(150, BASE_HEIGHT - (40 + yushi.radius));
  const body = Bodies.circle(BASE_WIDTH / 2, spawnY, yushi.radius, {
    index: index,
    isSleeping: true,
    render: { sprite: { texture: `${yushi.name}.png`, xScale: 1, yScale: 1 } },
    restitution: 0.2
  });
  currentBody = body;
  currentYushi = yushi;
  World.add(world, body);
}

const imagePaths = YUSHI.map(y => `${y.name}.png`).concat([
  "decor/dark_star.png","decor/light_star.png","decor/yushi_bubble.png",
  "decor/title.png","decor/mute.png","decor/unmute.png",
  "decor/game_over.png","decor/win.jpg","decor/retry.png","decor/play.png"
]);

const loadedImages = {};
function preloadImages(paths) {
  return Promise.all(paths.map(path => new Promise(resolve => {
    const img = new Image();
    img.src = path;
    img.onload = () => { loadedImages[path] = img; resolve(); };
    img.onerror = () => resolve();
  })));
}

const sounds = {
  bgMusic: new Audio("sound/BGM_Cute_Play_with_me.mp3"),
  merge: new Audio("sound/merge.mp3"),
  lose: new Audio("sound/lose.mp3"),
  win: new Audio("sound/win.mp3"),
  retry: new Audio("sound/retry.mp3"),
  play: new Audio("sound/play.mp3")
};

Object.values(sounds).forEach(s => s.preload = "auto");
sounds.bgMusic.loop = true;

let isMuted = false;

function playSound(s) {
  if (isMuted) return;
  s.cloneNode().play().catch(() => {});
}

function fadeInBGM(duration = 2000) {
  if (isMuted) return;
  const audio = sounds.bgMusic;
  const targetVolume = 0.2;
  audio.volume = 0;
  audio.play().catch(() => {});
  let step = 0.01;
  let interval = setInterval(() => {
    if (audio.volume < targetVolume) audio.volume = Math.min(audio.volume + step, targetVolume);
    else clearInterval(interval);
  }, duration * step / targetVolume);
}

function unlockAudio() {
  if (!isMuted) fadeInBGM();
  window.removeEventListener("keydown", unlockAudio);
  window.removeEventListener("touchstart", unlockAudio);
  window.removeEventListener("pointerdown", unlockAudio);
}

window.addEventListener("keydown", unlockAudio);
window.addEventListener("touchstart", unlockAudio);
window.addEventListener("pointerdown", unlockAudio);

const startPage = document.getElementById("startPage");
const playBtn = document.getElementById("playBtn");

playBtn.addEventListener("click", () => {
  sounds.play.play().catch(() => {});
  setTimeout(() => {
    startPage.style.display = "none";
    disableAction = false;
    fadeInBGM();
    addYushi();
  }, 700);
});

playBtn.addEventListener("touchstart", (e) => {
  e.preventDefault();
  sounds.play.play().catch(() => {});
  sounds.play.onended = () => {
    startPage.style.display = "none";
    disableAction = false;
    fadeInBGM();
    addYushi();
  };
}, { passive: false });

window.onkeydown = (e) => {
  if (disableAction || isGameOver) return;
  switch (e.code) {
    case "KeyA":
      if (intervalLeft) return;
      intervalLeft = setInterval(() => {
        if (currentBody.position.x - currentYushi.radius > 30)
          Body.setPosition(currentBody, { x: currentBody.position.x - 4, y: currentBody.position.y });
      }, 16);
      break;
    case "KeyD":
      if (intervalRight) return;
      intervalRight = setInterval(() => {
        if (currentBody.position.x + currentYushi.radius < BASE_WIDTH - 30)
          Body.setPosition(currentBody, { x: currentBody.position.x + 4, y: currentBody.position.y });
      }, 16);
      break;
    case "KeyS":
      currentBody.isSleeping = false;
      disableAction = true;
      setTimeout(() => { addYushi(); disableAction = false; }, 1000);
      break;
  }
};

window.onkeyup = (e) => {
  if (isGameOver) return;
  if (e.code === "KeyA") { clearInterval(intervalLeft); intervalLeft = null; }
  if (e.code === "KeyD") { clearInterval(intervalRight); intervalRight = null; }
};

Events.on(engine, "collisionStart", (event) => {
  event.pairs.forEach(pair => {
    const a = pair.bodyA, b = pair.bodyB;
    if (a.index !== undefined && a.index === b.index) {
      const index = a.index;
      if (index === YUSHI.length - 1) return;
      playSound(sounds.merge);
      World.remove(world, [a, b]);
      const newYushi = YUSHI[index + 1];
      const newBody = Bodies.circle(pair.collision.supports[0].x, pair.collision.supports[0].y, newYushi.radius, {
        index: index + 1,
        render: { sprite: { texture: `${newYushi.name}.png`, xScale: 1, yScale: 1 } }
      });
      World.add(world, newBody);
      if (index + 1 === YUSHI.length - 1 && !isGameOver) {
        setTimeout(() => {
          isGameOver = true;
          disableAction = true;
          clearInterval(intervalLeft);
          clearInterval(intervalRight);
          world.bodies.forEach(b => { if (!b.isStatic) Body.setStatic(b, true); });
          document.getElementById("youWinPopup").style.display = "flex";
          sounds.bgMusic.pause();
          sounds.bgMusic.currentTime = 0;
          playSound(sounds.win);
        }, 300);
      }
    }
  });
});

Events.on(engine, "beforeUpdate", () => {
  if (isGameOver) return;
  const limitY = topLine.position.y;
  const touchingTop = world.bodies.some(body => {
    if (body.isStatic || body.index === undefined || body.isSleeping || body === currentBody) return false;
    return body.position.y - body.circleRadius <= limitY;
  });
  if (touchingTop) {
    topLine.render.fillStyle = "#FF0000";
    if (!gameOverTimeout) {
      gameOverTimeout = setTimeout(() => {
        isGameOver = true;
        disableAction = true;
        clearInterval(intervalLeft);
        clearInterval(intervalRight);
        world.bodies.forEach(b => { if (!b.isStatic) Body.setStatic(b, true); });
        document.getElementById("gameOverPopup").style.display = "flex";
        sounds.bgMusic.pause();
        sounds.bgMusic.currentTime = 0;
        playSound(sounds.lose);
        topLine.render.fillStyle = "#B7D3F4";
      }, 2000);
    }
  } else {
    topLine.render.fillStyle = "#B7D3F4";
    if (gameOverTimeout) {
      clearTimeout(gameOverTimeout);
      gameOverTimeout = null;
    }
  }
});

const muteBtn = document.getElementById("muteBtn");
muteBtn.onclick = () => {
  isMuted = !isMuted;
  if (isMuted) {
    sounds.bgMusic.pause();
    muteBtn.src = "decor/mute.png";
  } else {
    fadeInBGM();
    muteBtn.src = "decor/unmute.png";
  }
};

document.addEventListener("visibilitychange", () => {
  if (document.hidden) sounds.bgMusic.pause();
  else fadeInBGM();
});

preloadImages(imagePaths).then(() => {});

document.getElementById("retryBtn").onclick = () => {
  playSound(sounds.retry);
  sounds.bgMusic.pause();
  sounds.bgMusic.currentTime = 0;
  location.reload();
};

document.getElementById("retryWinBtn").onclick = () => location.reload();

let touchActive = false;
const canvas = render.canvas;

canvas.addEventListener("touchstart", () => {
  if (!currentBody || disableAction || isGameOver) return;
  touchActive = true;
});

canvas.addEventListener("touchmove", (e) => {
  if (!touchActive || !currentBody || disableAction || isGameOver) return;
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  let newX = (e.touches[0].clientX - rect.left) / renderScale;
  newX = Math.max(newX, 30 + currentYushi.radius);
  newX = Math.min(newX, BASE_WIDTH - 30 - currentYushi.radius);
  Body.setPosition(currentBody, { x: newX, y: currentBody.position.y });
}, { passive: false });

canvas.addEventListener("touchend", () => {
  if (!touchActive || !currentBody || disableAction || isGameOver) return;
  currentBody.isSleeping = false;
  disableAction = true;
  setTimeout(() => { addYushi(); disableAction = false; }, 1000);
  touchActive = false;
});

canvas.addEventListener("touchcancel", () => { touchActive = false; });