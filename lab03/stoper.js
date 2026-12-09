const display = document.querySelector('#czas');
const startButton = document.querySelector('#start');
const stopButton = document.querySelector('#stop');
let elapsed = 0;
let startedAt = 0;
let interval = null;

function showTime() {
  const runningTime = interval === null ? 0 : performance.now() - startedAt;
  const seconds = Math.floor((elapsed + runningTime) / 1000);
  const minutes = Math.floor(seconds / 60);
  display.textContent = minutes ? `${minutes}min ${seconds % 60}s` : `${seconds}s`;
}

function stopTimer() {
  if (interval !== null) {
    elapsed += performance.now() - startedAt;
    clearInterval(interval);
    interval = null;
  }
  startButton.disabled = false;
  stopButton.disabled = true;
  showTime();
}

startButton.addEventListener('click', () => {
  startedAt = performance.now();
  interval = setInterval(showTime, 100);
  startButton.disabled = true;
  stopButton.disabled = false;
});

stopButton.addEventListener('click', stopTimer);
document.querySelector('#reset').addEventListener('click', () => {
  stopTimer();
  elapsed = 0;
  showTime();
});
