/**
 * File utama game Bird Shot.
 * Mengatur state machine, input (mouse/keyboard/ESP32), tembakan, HUD, dan game loop.
 */
import {
  initAudio,
  playGunshotSound,
  playHitSound,
  playReloadSound,
  playBGM,
} from "./audio.js";
import { createBird, drawBirds } from "./bird.js";
import { images, loadAssets } from "./assets.js";

let currentBgIndex = 0; // Index background acak yang dipakai sesi ini
let isHoveringBird = false; // True jika crosshair sedang menunjuk burung

// High score disimpan di localStorage agar tetap ada setelah refresh
let highScore = parseInt(localStorage.getItem("duckHuntHighScore")) || 0;

/**
 * Membuka dialog Web Serial dan menyambungkan ke ESP32 (MPU6050 + tombol tembak).
 * Hanya didukung di Chrome/Edge.
 */
async function connectESP32FromCanvas() {
  if (!("serial" in navigator)) {
    alert("Web Serial tidak didukung browser ini. Gunakan Chrome/Edge.");
    return;
  }
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    alert("ESP32 Berhasil Tersambung!");
    readSerialLoop(); // Mulai baca data sensor secara terus-menerus
  } catch (err) {
    alert("Gagal konek: " + err.message);
  }
}

/**
 * Logika tembakan pemain (dipakai mouse maupun tombol fisik ESP32).
 * Mengecek hitbox setiap burung yang sedang terbang, menambah skor, dan reload jika amunisi habis.
 */
function handlePlayerShoot(clickX, clickY) {
  if (currentAmmo > 0) {
    currentAmmo--;
    playGunshotSound();
    flashTimer = 4; // Flash putih singkat di layar sebagai efek muzzle

    let hitsThisShot = 0;
    let firstHitX = clickX;
    let firstHitY = clickY;

    // Cek setiap burung terbang: apakah titik tembak masuk radius hitbox
    for (let bird of birds) {
      if (bird.state === "flying") {
        let dist = Math.hypot(clickX - bird.x, clickY - bird.y);
        if (dist <= bird.radius + 15) {
          playHitSound();
          bird.state = "hit";
          bird.fallTimer = 0;
          hitsThisShot++;

          birdsShotThisRound++;
          // Skor naik per round; streak memberi bonus 25 poin per hit beruntun
          let points = round * 100 + hitStreak * 25;
          score += points;

          // Update high score jika rekor baru
          if (score > highScore) {
            highScore = score;
            localStorage.setItem("duckHuntHighScore", highScore.toString());
          }

          firstHitX = bird.x;
          firstHitY = bird.y;
        }
      }
    }

    if (hitsThisShot > 0) {
      hitStreak += hitsThisShot;
      // Teks "HIT!" mengambang di posisi burung yang kena
      floatingTexts.push({
        text: `${hitStreak} HIT!`,
        x: firstHitX,
        y: firstHitY - 20,
        life: 45, // Hilang setelah 45 frame
        color: hitStreak > 2 ? "#facc15" : "#34d399",
      });
    } else {
      hitStreak = 0; // Meleset = streak reset
    }

    // Otomatis reload jika magasin kosong
    if (currentAmmo === 0) {
      triggerReload();
    }
  } else {
    triggerReload();
  }
}

// --- Hardware ESP32 & MPU6050 (kontrol gerak + tombol tembak) ---
let port,
  reader,
  keepReading = false;
let motionSensitivity = 60; // Semakin besar, semakin cepat crosshair merespons kemiringan

/** Loop membaca data serial dari ESP32 (koordinat gerak + sinyal SHOOT) */
async function readSerialLoop() {
  keepReading = true;
  const textDecoder = new TextDecoderStream();
  const readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
  reader = textDecoder.readable.getReader();

  let buffer = "";
  while (keepReading) {
    try {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      // Data serial bisa datang terpotong; gabungkan sampai ada newline
      let lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        parseSerialLine(line.trim());
      }
    } catch (err) {
      break;
    }
  }
}

/** Mem-parse satu baris data ESP32: "SHOOT" atau "x,y" dari MPU6050 */
function parseSerialLine(line) {
  if (line === "SHOOT") {
    triggerHardwareShoot();
    return;
  }

  // Format yang diharapkan: "x,y" (nilai kemiringan sensor)
  const parts = line.split(",");
  if (parts.length !== 2) return;
  const x = parseFloat(parts[0]);
  const y = parseFloat(parts[1]);
  if (isNaN(x) || isNaN(y)) return;

  // Crosshair hanya bergerak saat game sedang dimainkan
  if (gameState === GAME_STATE.PLAYING) {
    mouseX += x * motionSensitivity * 0.05;
    mouseY += y * motionSensitivity * 0.05;
    // Klem posisi agar tidak keluar layar
    mouseX = Math.max(10, Math.min(canvas.width - 10, mouseX));
    mouseY = Math.max(10, Math.min(canvas.height - 10, mouseY));
  }
}

/** Tembakan dari tombol fisik ESP32: memakai posisi crosshair saat ini */
function triggerHardwareShoot() {
  if (gameState !== GAME_STATE.PLAYING) return;
  handlePlayerShoot(mouseX, mouseY);
}

const canvas = document.getElementById("duckHuntCanvas");
const ctx = canvas.getContext("2d");

/** Menyesuaikan ukuran canvas dengan jendela browser */
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// State machine game: menentukan layar mana yang ditampilkan dan input apa yang aktif
const GAME_STATE = {
  LOADING: 0, // Sedang memuat gambar
  START: 1, // Menu utama
  PLAYING: 2, // Sedang bermain
  ROUND_TRANSITION: 3, // Jeda singkat antar round
  RELOADING: 4, // Sedang mengisi ulang amunisi
  GAME_OVER: 5, // Waktu habis
  CREDITS: 6, // Layar kredit
};

let gameState = GAME_STATE.LOADING;
let score = 0;
let round = 1;
let birdsNeededToClear = 6; // Jumlah burung yang harus ditembak untuk naik round
let birdsShotThisRound = 0;

let hitStreak = 0; // Hit beruntun tanpa meleset
let floatingTexts = []; // Teks skor/hit yang mengambang di layar
let gameTimer = 60; // Durasi permainan dalam detik
let timerInterval = null;

let maxMagazineAmmo = 6;
let currentAmmo = 6;

let flashTimer = 0; // Sisa frame flash putih saat menembak
let messageTimer = 0; // Sisa frame untuk pesan di tengah layar (mis. "ROUND 2")
let messageText = "";
let reloadTimer = 0;
const reloadDurationFrames = 50; // Lama reload ≈ 50 frame

let birds = []; // Semua burung yang sedang ada di lapangan
let spawnCooldown = 0; // Penghitung frame sampai spawn berikutnya

let mouseX = 0;
let mouseY = 0;
window.addEventListener("mousemove", (e) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
});

// Setelah semua gambar siap, pindah ke menu START
loadAssets(() => {
  gameState = GAME_STATE.START;
});

/** Menyiapkan round baru: isi amunisi, tampilkan teks ROUND, lalu lanjut bermain */
function startNewRound() {
  birdsShotThisRound = 0;
  currentAmmo = maxMagazineAmmo;
  spawnCooldown = 0;

  messageText = `ROUND ${round}`;
  messageTimer = 90;
  gameState = GAME_STATE.ROUND_TRANSITION;
}

/** Memulai sesi game dari awal: reset skor, timer, dan pilih background acak */
function startGame() {
  initAudio();
  playBGM();
  score = 0;
  round = 1;
  birdsNeededToClear = 6;
  hitStreak = 0;
  floatingTexts = [];
  gameTimer = 60;

  // Pilih salah satu dari 3 background secara acak
  if (images.backgrounds && images.backgrounds.length > 0) {
    currentBgIndex = Math.floor(Math.random() * images.backgrounds.length);
  }

  if (timerInterval) clearInterval(timerInterval);
  // Timer mundur setiap 1 detik selama game aktif
  timerInterval = setInterval(() => {
    if (
      gameState === GAME_STATE.PLAYING ||
      gameState === GAME_STATE.RELOADING ||
      gameState === GAME_STATE.ROUND_TRANSITION
    ) {
      gameTimer--;
      if (gameTimer <= 0) {
        gameTimer = 0;
        gameState = GAME_STATE.GAME_OVER;
        clearInterval(timerInterval);
      }
    }
  }, 1000);

  startNewRound();
  gameState = GAME_STATE.PLAYING;
}

/** Memulai proses reload jika magasin belum penuh dan belum sedang reload */
function triggerReload() {
  if (gameState === GAME_STATE.RELOADING || currentAmmo >= maxMagazineAmmo)
    return;

  gameState = GAME_STATE.RELOADING;
  reloadTimer = reloadDurationFrames;
  playReloadSound();
}

let selectedMenuIndex = 0; // 0 = PLAY, 1 = CREDITS, 2 = ESP32

// Navigasi menu dengan keyboard: panah atas/bawah + Enter
window.addEventListener("keydown", (e) => {
  if (gameState === GAME_STATE.START) {
    if (e.key === "ArrowUp") {
      selectedMenuIndex = (selectedMenuIndex - 1 + 3) % 3;
    } else if (e.key === "ArrowDown") {
      selectedMenuIndex = (selectedMenuIndex + 1) % 3;
    } else if (e.key === "Enter") {
      if (selectedMenuIndex === 0) {
        startGame();
      } else if (selectedMenuIndex === 1) {
        gameState = GAME_STATE.CREDITS;
      } else if (selectedMenuIndex === 2) {
        connectESP32FromCanvas();
      }
    }
  } else if (gameState === GAME_STATE.CREDITS) {
    if (e.key === "Escape" || e.key === "Enter") {
      gameState = GAME_STATE.START;
    }
  }
});

// Klik mouse: menu, credits, restart, atau tembak
window.addEventListener("click", (e) => {
  initAudio();
  const clickX = e.clientX;
  const clickY = e.clientY;

  if (gameState === GAME_STATE.START) {
    let playYCenter = canvas.height / 2 - 20;
    let creditsYCenter = canvas.height / 2 + 30;
    let espYCenter = canvas.height / 2 + 80;

    // Hitbox tombol PLAY
    if (
      clickX > canvas.width / 2 - 120 &&
      clickX < canvas.width / 2 + 120 &&
      clickY > playYCenter - 25 &&
      clickY < playYCenter + 10
    ) {
      startGame();
    } else if (
      clickX > canvas.width / 2 - 120 &&
      clickX < canvas.width / 2 + 120 &&
      clickY > creditsYCenter - 25 &&
      clickY < creditsYCenter + 10
    ) {
      gameState = GAME_STATE.CREDITS;
    } else if (
      clickX > canvas.width / 2 - 140 &&
      clickX < canvas.width / 2 + 140 &&
      clickY > espYCenter - 25 &&
      clickY < espYCenter + 10
    ) {
      connectESP32FromCanvas();
    }
    return;
  } else if (gameState === GAME_STATE.CREDITS) {
    gameState = GAME_STATE.START;
    return;
  }

  // Klik di layar Game Over = main lagi
  if (gameState === GAME_STATE.GAME_OVER) {
    startGame();
    return;
  }

  if (gameState === GAME_STATE.PLAYING) {
    // Abaikan klik di area HUD bawah agar tidak menembak tidak sengaja
    if (clickY > canvas.height - 70) return;

    // Jika ESP32 tersambung, tembakan hanya dari tombol fisik (bukan mouse)
    if (!port) {
      handlePlayerShoot(clickX, clickY);
    }
  }
});

/**
 * Update logika tiap frame: spawn burung, gerak, jatuh, round, teks mengambang.
 * Dipanggil dari loop() sebelum menggambar.
 */
function update() {
  if (flashTimer > 0) flashTimer--;
  if (messageTimer > 0) messageTimer--;

  // Selesai reload → isi amunisi dan kembali bermain
  if (gameState === GAME_STATE.RELOADING) {
    reloadTimer--;
    if (reloadTimer <= 0) {
      currentAmmo = maxMagazineAmmo;
      gameState = GAME_STATE.PLAYING;
    }
  }

  if (gameState === GAME_STATE.PLAYING) {
    spawnCooldown++;
    // Semakin tinggi round, semakin cepat spawn (minimal setiap 45 frame)
    let spawnRate = Math.max(45, 75 - round * 3);
    if (spawnCooldown > spawnRate) {
      let newBatch = createBird(canvas, round);
      birds.push(...newBatch);
      spawnCooldown = 0;
    }

    // Gerakkan burung; tandai escaped jika keluar layar
    for (let i = birds.length - 1; i >= 0; i--) {
      let bird = birds[i];
      if (bird.state === "flying") {
        bird.x += bird.vx;
        bird.y += bird.vy;
        if (bird.x > canvas.width + 120 || bird.x < -120 || bird.y < -120) {
          bird.state = "escaped";
        }
      } else if (bird.state === "hit" || bird.state === "falling") {
        bird.fallTimer++;
        bird.y += 14;
        if (bird.fallTimer > 12) bird.state = "dead";
      }
    }

    // Buang burung yang sudah mati atau kabur agar array tetap ringan
    birds = birds.filter((b) => b.state !== "dead" && b.state !== "escaped");

    // Target round tercapai → naik round dan tambah kuota burung
    if (birdsShotThisRound >= birdsNeededToClear) {
      round++;
      birdsNeededToClear = 6 + Math.floor(round * 1.5);
      startNewRound();
    }
  } else if (gameState === GAME_STATE.ROUND_TRANSITION) {
    // Saat transisi, burung yang masih terbang melambat
    for (let bird of birds) {
      if (bird.state === "flying") {
        bird.x += bird.vx * 0.5;
        bird.y += bird.vy * 0.5;
      }
    }

    messageTimer--;
    if (messageTimer <= 0) {
      gameState = GAME_STATE.PLAYING;
    }
  }

  // Teks "HIT!" naik perlahan lalu hilang
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    let ft = floatingTexts[i];
    ft.y -= 1.5;
    ft.life--;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }
}

/** Menggambar background sesuai index yang dipilih di awal sesi */
function drawScenery() {
  if (images.backgrounds && images.backgrounds[currentBgIndex]) {
    const activeBg = images.backgrounds[currentBgIndex];
    ctx.drawImage(activeBg, 0, 0, canvas.width, canvas.height);
  }
}

/** Menggambar crosshair di posisi mouse; membesar dan memerah jika mengarah ke burung */
function drawCrosshair() {
  if (gameState === GAME_STATE.PLAYING) {
    isHoveringBird = false;
    for (let bird of birds) {
      if (bird.state === "flying") {
        let dist = Math.hypot(mouseX - bird.x, mouseY - bird.y);
        if (dist <= bird.radius + 15) {
          isHoveringBird = true;
          break;
        }
      }
    }

    let size = isHoveringBird ? 55 : 40;

    ctx.save();
    if (isHoveringBird) {
      // Filter CSS agar crosshair terlihat merah saat lock-on
      ctx.filter =
        "brightness(0) saturate(100%) invert(27%) sepia(90%) saturate(7498%) hue-rotate(355deg) brightness(95%) contrast(101%)";
    }

    ctx.drawImage(
      images.crosshair,
      mouseX - size / 2,
      mouseY - size / 2,
      size,
      size,
    );
    ctx.restore();
  }
}

/** Menggambar teks hit yang mengambang di atas burung yang tertembak */
function drawFloatingTexts() {
  for (let ft of floatingTexts) {
    ctx.save();
    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.fillStyle = ft.color;
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 4;
    ctx.textAlign = "center";
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

/** HUD: bar bawah (round, amunisi, progress hit) + skor/timer di atas */
function drawHUD() {
  // Bar gelap di bagian bawah layar
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.fillRect(0, canvas.height - 70, canvas.width, 70);

  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, canvas.height - 70, canvas.width, 70);

  ctx.font = 'bold 16px "Courier New", monospace';

  // Nomor round
  ctx.fillStyle = "#facc15";
  ctx.fillText(`ROUND ${round}`, 30, canvas.height - 30);

  // Indikator peluru: kuning = terisi, abu-abu = kosong
  ctx.fillStyle = "#ffffff";
  ctx.fillText("SHOT", 145, canvas.height - 43);

  for (let i = 0; i < maxMagazineAmmo; i++) {
    ctx.fillStyle = i < currentAmmo ? "#facc15" : "#334155";
    ctx.fillRect(140 + i * 14, canvas.height - 32, 10, 16);
  }

  // Progress hit: ikon burung terang = sudah ditembak, gelap = belum
  ctx.fillStyle = "#ffffff";
  ctx.fillText("HIT", 305, canvas.height - 30);

  let startX = 350;
  for (let i = 0; i < birdsNeededToClear; i++) {
    let isHit = i < birdsShotThisRound;
    let birdImg = images.birds[0];

    ctx.save();
    if (!isHit) {
      ctx.filter = "brightness(0.2) grayscale(100%)";
    }
    if (birdImg && birdImg.complete) {
      ctx.drawImage(birdImg, startX + i * 26, canvas.height - 48, 22, 22);
    }
    ctx.restore();
  }

  // Skor & high score (kiri atas), timer (kanan atas) — tanpa kotak latar
  ctx.save();
  ctx.font = 'bold 22px "Courier New", monospace';
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 4;

  let formattedScore = String(score).padStart(6, "0");

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.strokeText(`SCORE: ${formattedScore}`, 30, 40);
  ctx.fillText(`SCORE: ${formattedScore}`, 30, 40);

  ctx.fillStyle = "#facc15";
  ctx.strokeText(`High Score: ${String(highScore).padStart(6, "0")}`, 30, 70);
  ctx.fillText(`High Score: ${String(highScore).padStart(6, "0")}`, 30, 70);

  let mins = Math.floor(gameTimer / 60);
  let secs = gameTimer % 60;
  let timeFormatted = `${mins}:${secs < 10 ? "0" : ""}${secs}`;

  // Timer memerah jika sisa ≤ 10 detik
  ctx.fillStyle = gameTimer <= 10 ? "#ef4444" : "#facc15";
  ctx.textAlign = "right";
  ctx.strokeText(`TIME: ${timeFormatted}`, canvas.width - 30, 40);
  ctx.fillText(`TIME: ${timeFormatted}`, canvas.width - 30, 40);

  ctx.restore();
}

/**
 * Overlay UI sesuai state: loading, menu, reload, game over, credits, pesan round.
 */
function drawUIOverlay() {
  if (gameState === GAME_STATE.LOADING) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#facc15";
    ctx.font = 'bold 36px "Courier New", monospace';
    ctx.textAlign = "center";
    ctx.fillText("LOADING ASSETS...", canvas.width / 2, canvas.height / 2);
    ctx.textAlign = "left";
  } else if (gameState === GAME_STATE.START) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.font = 'bold 56px "Courier New", monospace';
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 6;
    ctx.strokeText("BIRD SHOT", canvas.width / 2, canvas.height / 2 - 110);
    ctx.fillText("BIRD SHOT", canvas.width / 2, canvas.height / 2 - 110);

    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(
      "- RETRO ARCADE EDITION -",
      canvas.width / 2,
      canvas.height / 2 - 60,
    );

    let playYCenter = canvas.height / 2 - 20;
    let creditsYCenter = canvas.height / 2 + 30;
    let espYCenter = canvas.height / 2 + 80;

    // Deteksi hover mouse di tombol menu untuk highlight
    let isHoverPlay =
      mouseX > canvas.width / 2 - 120 &&
      mouseX < canvas.width / 2 + 120 &&
      mouseY > playYCenter - 25 &&
      mouseY < playYCenter + 10;
    let isHoverCredits =
      mouseX > canvas.width / 2 - 120 &&
      mouseX < canvas.width / 2 + 120 &&
      mouseY > creditsYCenter - 25 &&
      mouseY < creditsYCenter + 10;
    let isHoverESP =
      mouseX > canvas.width / 2 - 140 &&
      mouseX < canvas.width / 2 + 140 &&
      mouseY > espYCenter - 25 &&
      mouseY < espYCenter + 10;

    if (isHoverPlay) selectedMenuIndex = 0;
    if (isHoverCredits) selectedMenuIndex = 1;
    if (isHoverESP) selectedMenuIndex = 2;

    ctx.font = 'bold 26px "Courier New", monospace';

    ctx.fillStyle = selectedMenuIndex === 0 ? "#ffffff" : "#64748b";
    ctx.fillText("PLAY", canvas.width / 2, playYCenter);

    ctx.fillStyle = selectedMenuIndex === 1 ? "#ffffff" : "#64748b";
    ctx.fillText("CREDITS", canvas.width / 2, creditsYCenter);

    // Hijau jika ESP32 sudah tersambung
    ctx.fillStyle = port
      ? "#22c55e"
      : selectedMenuIndex === 2
        ? "#ffffff"
        : "#64748b";
    ctx.fillText(
      port ? "ESP32 CONNECTED" : "SAMBUNGKAN ESP32",
      canvas.width / 2,
      espYCenter,
    );

    ctx.textAlign = "left";
  } else if (gameState === GAME_STATE.RELOADING) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";
    ctx.font = 'bold 42px "Courier New", monospace';
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 5;
    ctx.strokeText("RELOADING...", canvas.width / 2, canvas.height / 2 - 20);
    ctx.fillText("RELOADING...", canvas.width / 2, canvas.height / 2 - 20);

    // Progress bar reload
    let barWidth = 260;
    let barHeight = 20;
    let barX = canvas.width / 2 - barWidth / 2;
    let barY = canvas.height / 2 + 20;
    let progress = 1 - reloadTimer / reloadDurationFrames;

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY, barWidth, barHeight);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(barX, barY, barWidth, barHeight);

    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(barX + 3, barY + 3, (barWidth - 6) * progress, barHeight - 6);

    ctx.textAlign = "left";
  } else if (gameState === GAME_STATE.GAME_OVER) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";

    ctx.font = 'bold 64px "Courier New", monospace';
    ctx.fillStyle = "#ef4444";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 6;
    ctx.strokeText("GAME OVER", canvas.width / 2, canvas.height / 2 - 90);
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 90);

    let boxW = 380;
    let boxH = 130;
    let boxX = canvas.width / 2 - boxW / 2;
    let boxY = canvas.height / 2 - 30;

    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.font = 'bold 22px "Courier New", monospace';
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`FINAL SCORE: ${score}`, canvas.width / 2, boxY + 40);
    ctx.fillText(`ROUND REACHED: ${round}`, canvas.width / 2, boxY + 85);

    ctx.font = 'bold 18px "Courier New", monospace';
    ctx.fillStyle = "#38bdf8";
    ctx.fillText(
      "CLICK ANYWHERE TO PLAY AGAIN",
      canvas.width / 2,
      boxY + boxH + 45,
    );

    ctx.textAlign = "left";
  } else if (gameState === GAME_STATE.CREDITS) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.textAlign = "center";

    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 6;
    ctx.strokeText("CREDITS", canvas.width / 2, canvas.height / 2 - 100);
    ctx.fillText("CREDITS", canvas.width / 2, canvas.height / 2 - 100);

    let boxW = 460;
    let boxH = 160;
    let boxX = canvas.width / 2 - boxW / 2;
    let boxY = canvas.height / 2 - 50;

    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX, boxY, boxW, boxH);

    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillStyle = "#ffffff";
    ctx.fillText("BIRD SHOT - RETRO ARCADE", canvas.width / 2, boxY + 40);

    ctx.font = '18px "Courier New", monospace';
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Created with HTML5 Canvas & JS", canvas.width / 2, boxY + 80);
    ctx.fillText(
      "Inspired by Classic NES & Arcade Games",
      canvas.width / 2,
      boxY + 115,
    );

    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillStyle = "#facc15";
    ctx.fillText(
      "Click or Press Enter to Back",
      canvas.width / 2,
      boxY + boxH + 45,
    );

    ctx.textAlign = "left";
  }

  // Pesan tengah layar (misalnya "ROUND 2"), tidak ditampilkan saat reload
  if (messageTimer > 0 && gameState !== GAME_STATE.RELOADING) {
    ctx.save();
    ctx.font = 'bold 44px "Courier New", monospace';
    ctx.fillStyle = "#fef08a";
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 5;
    ctx.textAlign = "center";
    ctx.strokeText(messageText, canvas.width / 2, canvas.height * 0.35);
    ctx.fillText(messageText, canvas.width / 2, canvas.height * 0.35);
    ctx.restore();
  }
}

/**
 * Game loop: update logika → atur kursor → gambar semua layer → flash tembakan.
 * requestAnimationFrame dipanggil ulang setiap frame (~60fps).
 */
function loop() {
  update();

  const container = document.getElementById("game-container") || document.body;

  // Sembunyikan kursor OS saat bermain (diganti crosshair canvas)
  if (gameState === GAME_STATE.PLAYING) {
    container.style.cursor = "none";
  } else if (gameState === GAME_STATE.START) {
    let playYCenter = canvas.height / 2 - 20;
    let creditsYCenter = canvas.height / 2 + 30;
    let espYCenter = canvas.height / 2 + 80;

    let isOverPlay =
      mouseX > canvas.width / 2 - 120 &&
      mouseX < canvas.width / 2 + 120 &&
      mouseY > playYCenter - 25 &&
      mouseY < playYCenter + 10;

    let isOverCredits =
      mouseX > canvas.width / 2 - 120 &&
      mouseX < canvas.width / 2 + 120 &&
      mouseY > creditsYCenter - 25 &&
      mouseY < creditsYCenter + 10;

    let isOverESP =
      mouseX > canvas.width / 2 - 140 &&
      mouseX < canvas.width / 2 + 140 &&
      mouseY > espYCenter - 25 &&
      mouseY < espYCenter + 10;

    // Pointer di tombol menu, default di area lain
    if (isOverPlay || isOverCredits || isOverESP) {
      container.style.cursor = "pointer";
    } else {
      container.style.cursor = "default";
    }
  } else {
    container.style.cursor = "default";
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Urutan gambar: background → burung → teks hit → HUD → crosshair → overlay menu
  drawScenery();
  drawBirds(ctx, birds);
  drawFloatingTexts();
  drawHUD();
  drawCrosshair();
  drawUIOverlay();

  // Flash putih singkat setiap kali menembak
  if (flashTimer > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  requestAnimationFrame(loop);
}

// Mulai loop pertama kali
requestAnimationFrame(loop);
