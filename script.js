
const message = document.getElementById("message");

function showMessage(text) {
    message.textContent = text;
    message.style.display = "block";

    setTimeout(() => {
        message.style.display = "none";
    }, 2500);
}

// Game selection
document.querySelectorAll(".game-btn").forEach(button => {
    button.addEventListener("click", () => {
        const game = button.dataset.game;

        if (game === "Classic Snake") {
            window.location.href = "classic-snake.html";
        } else {
            showMessage(game + " is coming soon!");
        }
    });
});

// Sign-in button
document.getElementById("loginBtn").addEventListener("click", () => {
    showMessage("User accounts are coming soon!");
});
