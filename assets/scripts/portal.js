const greetingEl = document.getElementById('greeting');
const clockEl = document.getElementById('clock');
const searchForm = document.querySelector('.search');
const searchEl = document.getElementById('search');
const sections = document.querySelectorAll('.section');
const emptyEl = document.getElementById('empty');
const weatherEl = document.getElementById('weather');

const WEATHER_CACHE_KEY = 'portal-weather';
const WEATHER_TTL_MS = 30 * 60 * 1000;

const dateFmt = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const timeFmt = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function salutation(date) {
  const hour = date.getHours();
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

function renderClock() {
  const now = new Date();
  const user = greetingEl.dataset.user;
  greetingEl.textContent = user ? `${salutation(now)} ${user}` : salutation(now);
  clockEl.textContent = `${dateFmt.format(now)} · ${timeFmt.format(now)}`;
  clockEl.dateTime = now.toISOString();
}

function filterApps() {
  const query = searchEl.value.trim().toLocaleLowerCase('fr');
  let visible = 0;

  sections.forEach((section) => {
    let sectionVisible = 0;

    section.querySelectorAll('.app').forEach((app) => {
      const haystack = `${app.dataset.name} ${app.dataset.category} ${app.dataset.description ?? ''}`.toLocaleLowerCase('fr');
      const match = query === '' || haystack.includes(query);
      app.hidden = !match;
      if (match) sectionVisible += 1;
    });

    section.hidden = sectionVisible === 0;
    visible += sectionVisible;
  });

  emptyEl.hidden = visible !== 0;
}

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
});

searchEl.addEventListener('input', filterApps);

document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;

  const active = document.activeElement;
  const tag = active?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || active?.isContentEditable) return;

  event.preventDefault();
  searchEl.focus();
});

function weatherLabel(code) {
  if (code === 0) return 'Ensoleillé';
  if (code <= 2) return 'Peu nuageux';
  if (code === 3) return 'Nuageux';
  if (code === 45 || code === 48) return 'Brouillard';
  if (code >= 51 && code <= 57) return 'Bruine';
  if (code >= 61 && code <= 67) return 'Pluie';
  if (code >= 80 && code <= 82) return 'Averses';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'Neige';
  if (code >= 95) return 'Orage';
  return '';
}

function showWeather({ temperature, code }) {
  const label = weatherLabel(code);
  weatherEl.textContent = label ? `${Math.round(temperature)} °C · ${label}` : `${Math.round(temperature)} °C`;
  weatherEl.hidden = false;
}

function readWeatherCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY));
    if (cached && Date.now() - cached.at < WEATHER_TTL_MS) return cached;
  } catch {
  }
  return null;
}

function currentPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      maximumAge: WEATHER_TTL_MS,
      timeout: 10000,
    });
  });
}

async function updateWeather() {
  const cached = readWeatherCache();
  if (cached) {
    showWeather(cached);
    return;
  }

  if (!('geolocation' in navigator)) return;

  try {
    const { coords } = await currentPosition();
    const params = new URLSearchParams({
      latitude: coords.latitude.toFixed(3),
      longitude: coords.longitude.toFixed(3),
      current: 'temperature_2m,weather_code',
      timezone: 'auto',
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) return;

    const { current } = await response.json();
    const weather = {
      temperature: current.temperature_2m,
      code: current.weather_code,
      at: Date.now(),
    };
    showWeather(weather);

    try {
      localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(weather));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  } catch {
    // Permission denied, timeout or network error: keep the line hidden.
  }
}

renderClock();
setInterval(renderClock, 1000);
updateWeather();
setInterval(updateWeather, WEATHER_TTL_MS);
searchEl.focus();
