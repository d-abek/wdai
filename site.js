"use strict";

const clock = document.querySelector(".clock");
const localTime = new Intl.DateTimeFormat("pl-PL", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit"
});

function updateClock() {
  const now = new Date();
  clock.textContent = localTime.format(now);
  clock.dateTime = now.toISOString();
  clock.hidden = false;
}

updateClock();
window.setInterval(updateClock, 15000);

const profile = document.querySelector("#profile");
if (profile) {
  const cards = [...document.querySelectorAll("[data-character]")];
  const storageKey = "quahog-tv.favorites";
  const picture = profile.querySelector(".profile-picture");
  const favorite = profile.querySelector(".favorite");
  const filters = document.querySelector(".filters");
  const empty = document.querySelector(".empty");
  let currentCard;
  let savedOnly = false;
  let saved = new Set();

  try {
    const stored = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(stored)) saved = new Set(stored);
  } catch {
    // Prywatny tryb przeglądarki może blokować pamięć lokalną.
  }

  function updateFavorite() {
    const active = saved.has(currentCard.dataset.character);
    favorite.setAttribute("aria-pressed", String(active));
    favorite.querySelector("span").textContent = active ? "Usuń z ulubionych" : "Dodaj do ulubionych";
  }

  function filterCards() {
    if (!filters) return;
    for (const card of cards) {
      card.hidden = savedOnly && !saved.has(card.dataset.character);
    }
    empty.hidden = cards.some(card => !card.hidden);
  }

  function openProfile(card) {
    currentCard = card;
    const portrait = card.querySelector("img");
    picture.className = "profile-picture portrait " + card.dataset.character;
    picture.querySelector("img").src = portrait.src;
    profile.querySelector("#profile-name").textContent = card.querySelector("h3").textContent;
    profile.querySelector("#profile-bio").textContent = card.querySelector(".bio").textContent;
    updateFavorite();
    card.querySelector("button").focus({ preventScroll: true });
    profile.showModal();
  }

  for (const card of cards) {
    card.querySelector(".detail-button").hidden = false;
    card.addEventListener("click", () => openProfile(card));
  }

  profile.querySelector(".close").addEventListener("click", () => profile.close());
  profile.addEventListener("click", event => {
    if (event.target !== profile) return;
    const box = profile.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) profile.close();
  });
  profile.addEventListener("close", () => {
    if (currentCard.hidden) filters?.querySelector('[aria-pressed="true"]').focus();
  });
  favorite.addEventListener("click", () => {
    const id = currentCard.dataset.character;
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved]));
    } catch {
      // Wybór pozostaje dostępny w bieżącym widoku.
    }
    updateFavorite();
    filterCards();
  });

  if (filters) {
    filters.hidden = false;
    for (const filter of filters.querySelectorAll("button")) {
      filter.addEventListener("click", () => {
        savedOnly = filter.dataset.filter === "saved";
        for (const button of filters.querySelectorAll("button")) {
          button.setAttribute("aria-pressed", String(button === filter));
        }
        filterCards();
      });
    }
  }
}

const form = document.querySelector("#contact-form");
if (form) {
  const { email, topic, message } = form.elements;
  const status = form.querySelector(".form-status");
  const download = form.querySelector(".download");
  let fileUrl;
  form.querySelector('[type="submit"]').disabled = false;

  function validateFields() {
    email.setCustomValidity(email.validity.patternMismatch ? "Podaj adres w formacie nazwa@domena.pl." : "");
    message.setCustomValidity(message.value && !message.value.trim() ? "Wpisz treść wiadomości." : "");
  }

  function clearDownload() {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
    fileUrl = undefined;
    download.removeAttribute("href");
    download.hidden = true;
    status.textContent = "";
  }

  form.addEventListener("input", () => {
    clearDownload();
    validateFields();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    validateFields();
    if (!form.reportValidity()) return;
    clearDownload();
    const contents = ["FamilyGuy TV", "Od: " + email.value.trim(), "Temat: " + topic.value, "", message.value.trim()];
    fileUrl = URL.createObjectURL(new Blob(["\uFEFF", contents.join("\r\n")], { type: "text/plain;charset=utf-8" }));
    download.href = fileUrl;
    download.hidden = false;
    status.textContent = "Wiadomość demonstracyjna jest gotowa do pobrania.";
  });
}
