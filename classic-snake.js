
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best");
const bonusTimerElement = document.getElementById("bonusTimer");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");
const homeBtn = document.getElementById("homeBtn");

const grid = 20;
const total = canvas.width / grid;

const SMALL_POINTS = 5;
const BONUS_POINTS = 10;
const BONUS_INTERVAL = 5;
const BONUS_DURATION = 5000;

const MOVE_INTERVAL = 130;
const BODY_WIDTH = 15;
const WAVE_SIZE = 3.5;
const WAVE_SPEED = 0.009;
const WAVE_LENGTH = 0.11;

let snake = [];
let food = null;
let bonusFood = null;
let bonusExpiresAt = 0;
let smallFoodCount = 0;

let direction = { x: 1, y: 0 };
let nextDirection = { x: 1, y: 0 };

let score = 0;
let best = Number(localStorage.getItem("snakeBest") || 0);

let gameLoop = null;
let animationFrame = null;
let gameState = "ready";
let audioContext = null;

// Movement history: newest head position first.
let pathPoints = [];
let lastMoveTime = 0;

bestElement.textContent = best;


// ====================================
// SOUND
// ====================================

function playTone(frequency, startOffset, duration, volume = 0.07) {
    try {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!audioContext) {
            audioContext = new AudioContextClass();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const now = audioContext.currentTime + startOffset;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "square";
        oscillator.frequency.setValueAtTime(frequency, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(volume, now + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start(now);
        oscillator.stop(now + duration + 0.01);
    } catch (error) {
        console.warn("Sound could not be played:", error);
    }
}

function playEatSound(isBonus = false) {
    if (isBonus) {
        playTone(740, 0, 0.09, 0.08);
        playTone(1040, 0.10, 0.13, 0.08);
    } else {
        playTone(620, 0, 0.07, 0.065);
        playTone(880, 0.075, 0.075, 0.065);
    }
}

function playGameOverSound() {
    playTone(440, 0, 0.12, 0.06);
    playTone(330, 0.14, 0.16, 0.06);
    playTone(220, 0.32, 0.22, 0.06);
}


// ====================================
// FOOD
// ====================================

function randomFreePosition() {
    let position;

    do {
        position = {
            x: Math.floor(Math.random() * (total - 2)) + 1,
            y: Math.floor(Math.random() * (total - 2)) + 1
        };
    } while (
        snake.some(part =>
            part.x === position.x && part.y === position.y
        ) ||
        (food && food.x === position.x && food.y === position.y) ||
        (bonusFood &&
            bonusFood.x === position.x &&
            bonusFood.y === position.y)
    );

    return position;
}

function createFood() {
    food = randomFreePosition();
}

function createBonusFood() {
    if (bonusFood) return;

    bonusFood = randomFreePosition();
    bonusExpiresAt = Date.now() + BONUS_DURATION;

    updateBonusTimer();
}

function updateBonusTimer() {
    if (!bonusFood) {
        bonusTimerElement.textContent = "--";
        return;
    }

    const remaining = Math.max(0, bonusExpiresAt - Date.now());

    bonusTimerElement.textContent =
        Math.ceil(remaining / 1000) + "s";

    if (remaining <= 0) {
        bonusFood = null;
        bonusExpiresAt = 0;
        bonusTimerElement.textContent = "--";
    }
}


// ====================================
// RESET GAME
// ====================================

function resetGame() {
    snake = [
        { x: 10, y: 10 },
        { x: 9, y: 10 },
        { x: 8, y: 10 },
        { x: 7, y: 10 }
    ];

    direction = { x: 1, y: 0 };
    nextDirection = { x: 1, y: 0 };

    score = 0;
    smallFoodCount = 0;

    bonusFood = null;
    bonusExpiresAt = 0;

    scoreElement.textContent = score;
    bonusTimerElement.textContent = "--";

    // Initialize the movement path.
    pathPoints = snake.map(part => ({
        x: part.x * grid + grid / 2,
        y: part.y * grid + grid / 2
    }));

    lastMoveTime = performance.now();

    createFood();
    drawGame();
}


// ====================================
// WOODEN FRAME
// ====================================

function drawWoodenFrame() {
    const woodGradient = ctx.createLinearGradient(0, 0, 400, 400);

    woodGradient.addColorStop(0, "#d49a5b");
    woodGradient.addColorStop(0.35, "#a96835");
    woodGradient.addColorStop(0.7, "#c18449");
    woodGradient.addColorStop(1, "#875027");

    ctx.fillStyle = woodGradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();

    for (let i = 0; i < 400; i += 8) {
        ctx.strokeStyle =
            i % 16 === 0
                ? "rgba(75, 39, 15, 0.16)"
                : "rgba(255, 220, 160, 0.12)";

        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, i);

        ctx.bezierCurveTo(
            120, i - 3,
            260, i + 4,
            400, i
        );

        ctx.stroke();
    }

    ctx.restore();

    ctx.strokeStyle = "#6e401e";
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, 394, 394);

    ctx.strokeStyle = "rgba(255, 220, 165, .55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(7, 7, 386, 386);

    const screws = [
        [10, 10],
        [390, 10],
        [10, 390],
        [390, 390]
    ];

    screws.forEach(([x, y]) => {
        ctx.fillStyle = "#e1bd83";

        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#654321";
        ctx.lineWidth = 1;

        ctx.beginPath();
        ctx.moveTo(x - 1.5, y);
        ctx.lineTo(x + 1.5, y);
        ctx.stroke();
    });

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(
        grid,
        grid,
        canvas.width - grid * 2,
        canvas.height - grid * 2
    );
}


// ====================================
// BACKGROUND
// ====================================

function drawBackground() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawWoodenFrame();
}


// ====================================
// FOOD DRAWING
// ====================================

function drawSmallFood() {
    if (!food) return;

    const x = food.x * grid + grid / 2;
    const y = food.y * grid + grid / 2;

    ctx.save();

    ctx.shadowColor = "rgba(20, 25, 20, 0.16)";
    ctx.shadowBlur = 5;

    ctx.fillStyle = "#252a25";

    ctx.beginPath();
    ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}

function drawBonusFood() {
    if (!bonusFood) return;

    const x = bonusFood.x * grid + grid / 2;
    const y = bonusFood.y * grid + grid / 2;

    const pulse = 1 + Math.sin(Date.now() / 90) * 0.10;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    ctx.shadowColor = "rgba(224, 151, 45, .28)";
    ctx.shadowBlur = 9;

    ctx.fillStyle = "#e5a13a";

    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff4d9";

    ctx.beginPath();
    ctx.arc(-2, -2, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}


// ====================================
// MOVEMENT PATH
// ====================================

// Find the head's current position between two grid steps.
function getCurrentHeadPosition(progress) {
    if (pathPoints.length < 2) {
        return pathPoints[0] || { x: 0, y: 0 };
    }

    const previous = pathPoints[1];
    const current = pathPoints[0];

    return {
        x: previous.x + (current.x - previous.x) * progress,
        y: previous.y + (current.y - previous.y) * progress
    };
}


// Find a point a certain distance behind the head.
function samplePath(distance, currentHead) {
    let remaining = distance;
    let from = currentHead;

    for (let i = 1; i < pathPoints.length; i++) {
        const to = pathPoints[i];

        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const segmentLength = Math.hypot(dx, dy);

        if (segmentLength >= remaining && segmentLength > 0) {
            const ratio = remaining / segmentLength;

            return {
                x: from.x + dx * ratio,
                y: from.y + dy * ratio
            };
        }

        remaining -= segmentLength;
        from = to;
    }

    return from;
}


// Create smooth curved points along the snake.
function getSnakePoints(now) {
    if (!snake.length || !pathPoints.length) return [];

    const elapsed = Math.max(0, now - lastMoveTime);
    const progress = Math.min(1, elapsed / MOVE_INTERVAL);

    const currentHead = getCurrentHeadPosition(progress);

    const bodyLength = Math.max(0, (snake.length - 1) * grid + 8);
    const points = [];

    for (let distance = 7; distance <= bodyLength; distance += 3) {
        const point = samplePath(distance, currentHead);

        points.push({
            x: point.x,
            y: point.y,
            distance
        });
    }

    return {
        head: currentHead,
        body: points
    };
}


// ====================================
// SNAKE BODY
// ====================================

function drawSnakeBody(bodyPoints, now) {
    if (bodyPoints.length < 2) return;

    const animatedPoints = bodyPoints.map((point, index) => {
        const before = bodyPoints[Math.max(0, index - 1)];
        const after = bodyPoints[Math.min(bodyPoints.length - 1, index + 1)];

        const dx = after.x - before.x;
        const dy = after.y - before.y;
        const length = Math.hypot(dx, dy) || 1;

        const normalX = -dy / length;
        const normalY = dx / length;

        // Travelling side-to-side wave.
        const wave =
            Math.sin(now * WAVE_SPEED - point.distance * WAVE_LENGTH)
            * WAVE_SIZE;

        return {
            x: point.x + normalX * wave,
            y: point.y + normalY * wave
        };
    });

    ctx.save();

    ctx.beginPath();
    ctx.moveTo(animatedPoints[0].x, animatedPoints[0].y);

    // Smooth quadratic curves through the body.
    for (let i = 1; i < animatedPoints.length - 1; i++) {
        const current = animatedPoints[i];
        const next = animatedPoints[i + 1];

        const midX = (current.x + next.x) / 2;
        const midY = (current.y + next.y) / 2;

        ctx.quadraticCurveTo(
            current.x,
            current.y,
            midX,
            midY
        );
    }

    const last = animatedPoints[animatedPoints.length - 1];

    ctx.lineTo(last.x, last.y);

    ctx.strokeStyle = "#151515";
    ctx.lineWidth = BODY_WIDTH;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;

    ctx.stroke();

    // Tapered tail.
    const previous = animatedPoints[animatedPoints.length - 2];
    const angle = Math.atan2(
        last.y - previous.y,
        last.x - previous.x
    );

    ctx.translate(last.x, last.y);
    ctx.rotate(angle);

    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#151515";

    ctx.beginPath();
    ctx.moveTo(3, -6);
    ctx.quadraticCurveTo(12, -2, 19, 0);
    ctx.quadraticCurveTo(12, 2, 3, 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}


// ====================================
// SNAKE HEAD
// ====================================

function drawSnakeHead(point) {
    if (!point) return;

    const angle = Math.atan2(direction.y, direction.x);

    ctx.save();

    ctx.translate(point.x, point.y);
    ctx.rotate(angle);

    // Black rounded head.
    ctx.fillStyle = "#151515";

    ctx.shadowColor = "rgba(0,0,0,0.20)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;

    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rounded snout.
    ctx.shadowColor = "transparent";

    ctx.beginPath();
    ctx.ellipse(7, 0, 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // White eyes.
    [-5, 5].forEach(eyeY => {
        ctx.fillStyle = "#ffffff";

        ctx.beginPath();
        ctx.arc(2, eyeY, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#111111";

        ctx.beginPath();
        ctx.arc(3.2, eyeY, 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";

        ctx.beginPath();
        ctx.arc(3.7, eyeY - 0.7, 0.55, 0, Math.PI * 2);
        ctx.fill();
    });

    // Nostrils.
    ctx.fillStyle = "#ffffff";

    ctx.beginPath();
    ctx.arc(10, -1.8, 0.65, 0, Math.PI * 2);
    ctx.arc(10, 1.8, 0.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}


// ====================================
// DRAW SNAKE
// ====================================

function drawSnake(now = performance.now()) {
    if (!snake.length) return;

    const snakePoints = getSnakePoints(now);

    drawSnakeBody(snakePoints.body, now);
    drawSnakeHead(snakePoints.head);
}


// ====================================
// DRAW GAME
// ====================================

function drawGame() {
    drawBackground();
    drawSmallFood();
    drawBonusFood();
    drawSnake();
}


// ====================================
// ANIMATION LOOP
// ====================================

function animateSnake() {
    if (gameState !== "running") {
        animationFrame = null;
        return;
    }

    drawGame();

    animationFrame = requestAnimationFrame(animateSnake);
}

function stopAnimation() {
    if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
    }
}


// ====================================
// BEST SCORE
// ====================================

function updateBestScore() {
    if (score > best) {
        best = score;
        bestElement.textContent = best;
        localStorage.setItem("snakeBest", best);
    }
}


// ====================================
// START GAME
// ====================================

function startGame() {
    if (gameState === "running") return;

    if (gameState === "ready" || gameState === "over") {
        resetGame();
    }

    gameState = "running";

    overlay.style.display = "none";
    pauseBtn.textContent = "PAUSE";

    lastMoveTime = performance.now();

    clearInterval(gameLoop);
    gameLoop = setInterval(updateGame, MOVE_INTERVAL);

    if (animationFrame === null) {
        animateSnake();
    }
}


// ====================================
// GAME MOVEMENT
// ====================================

function updateGame() {
    direction = nextDirection;

    const head = {
        x: snake[0].x + direction.x,
        y: snake[0].y + direction.y
    };

    updateBonusTimer();

    const eatingSmall =
        head.x === food.x && head.y === food.y;

    const eatingBonus =
        bonusFood &&
        head.x === bonusFood.x &&
        head.y === bonusFood.y;

    const willEat = eatingSmall || eatingBonus;

    const bodyToCheck = willEat
        ? snake
        : snake.slice(0, -1);

    // Wooden frame collision.
    const woodCollision =
        head.x <= 0 ||
        head.y <= 0 ||
        head.x >= total - 1 ||
        head.y >= total - 1;

    const bodyCollision = bodyToCheck.some(part =>
        part.x === head.x && part.y === head.y
    );

    if (woodCollision || bodyCollision) {
        endGame();
        return;
    }

    snake.unshift(head);

    // Save the actual path travelled by the head.
    pathPoints.unshift({
        x: head.x * grid + grid / 2,
        y: head.y * grid + grid / 2
    });

    // Keep enough history for the full snake body.
    const maxHistory = snake.length * 2 + 30;
    pathPoints = pathPoints.slice(0, maxHistory);

    lastMoveTime = performance.now();

    if (eatingSmall) {
        score += SMALL_POINTS;
        smallFoodCount++;

        playEatSound(false);
        createFood();

        if (
            smallFoodCount % BONUS_INTERVAL === 0 &&
            !bonusFood
        ) {
            createBonusFood();
        }

    } else if (eatingBonus) {
        score += BONUS_POINTS;

        playEatSound(true);

        bonusFood = null;
        bonusExpiresAt = 0;

        bonusTimerElement.textContent = "--";

    } else {
        snake.pop();
    }

    scoreElement.textContent = score;

    updateBestScore();
}


// ====================================
// GAME OVER
// ====================================

function endGame() {
    clearInterval(gameLoop);
    gameLoop = null;

    stopAnimation();

    gameState = "over";

    playGameOverSound();

    overlayTitle.textContent = "GAME OVER";
    overlayText.textContent = "Your score: " + score;

    startBtn.textContent = "PLAY AGAIN";

    overlay.style.display = "flex";

    drawGame();
}


// ====================================
// PAUSE GAME
// ====================================

function pauseGame() {
    if (gameState !== "running") return;

    clearInterval(gameLoop);
    gameLoop = null;

    stopAnimation();

    gameState = "paused";

    overlayTitle.textContent = "PAUSED";
    overlayText.textContent = "Take a break!";

    startBtn.textContent = "RESUME";
    pauseBtn.textContent = "RESUME";

    overlay.style.display = "flex";

    drawGame();
}


// ====================================
// DIRECTION CONTROLS
// ====================================

function changeDirection(newDirection) {
    if (gameState !== "running" || !newDirection) return;

    if (
        newDirection.x === -direction.x &&
        newDirection.y === -direction.y
    ) {
        return;
    }

    nextDirection = newDirection;
}


// ====================================
// KEYBOARD CONTROLS
// ====================================

document.addEventListener("keydown", event => {
    const keys = {
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },

        w: { x: 0, y: -1 },
        s: { x: 0, y: 1 },
        a: { x: -1, y: 0 },
        d: { x: 1, y: 0 }
    };

    const key =
        event.key.length === 1
            ? event.key.toLowerCase()
            : event.key;

    const newDirection = keys[key];

    if (newDirection) {
        event.preventDefault();
        changeDirection(newDirection);
    }

    if (event.key === " " && gameState === "running") {
        event.preventDefault();
        pauseGame();
    }
});


// ====================================
// MOBILE CONTROLS
// ====================================

document.querySelectorAll(".mobile-controls button")
    .forEach(button => {
        button.addEventListener("click", () => {
            const directions = {
                up: { x: 0, y: -1 },
                down: { x: 0, y: 1 },
                left: { x: -1, y: 0 },
                right: { x: 1, y: 0 }
            };

            changeDirection(directions[button.dataset.dir]);
        });
    });


// ====================================
// BUTTON EVENTS
// ====================================

startBtn.addEventListener("click", startGame);

pauseBtn.addEventListener("click", () => {
    if (gameState === "running") {
        pauseGame();
    } else if (gameState === "paused") {
        startGame();
    }
});

restartBtn.addEventListener("click", () => {
    clearInterval(gameLoop);
    gameLoop = null;

    stopAnimation();

    gameState = "ready";

    resetGame();

    overlayTitle.textContent = "READY?";
    overlayText.textContent = "Start a new game!";

    startBtn.textContent = "START GAME";
    pauseBtn.textContent = "PAUSE";

    overlay.style.display = "flex";
});

if (homeBtn) {
    homeBtn.addEventListener("click", () => {
        window.location.href = "index.html";
    });
}


// ====================================
// INITIALIZE
// ====================================

resetGame();
