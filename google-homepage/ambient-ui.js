const weatherSummary = document.querySelector("#weather-summary");
const localDateTime = document.querySelector("#local-date-time");
const localTimezone = "America/Los_Angeles";

function updateLocalDateTime() {
  localDateTime.textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: localTimezone,
  }).format(new Date()).toLowerCase();
}

const weatherDescriptions = new Map([
  [0, "clear"], [1, "mostly clear"], [2, "partly cloudy"], [3, "overcast"],
  [45, "foggy"], [48, "freezing fog"], [51, "light drizzle"], [53, "drizzle"],
  [55, "heavy drizzle"], [56, "freezing drizzle"], [57, "heavy freezing drizzle"],
  [61, "light rain"], [63, "rain"], [65, "heavy rain"], [66, "freezing rain"],
  [67, "heavy freezing rain"], [71, "light snow"], [73, "snow"], [75, "heavy snow"],
  [77, "snow grains"], [80, "light showers"], [81, "showers"], [82, "heavy showers"],
  [85, "light snow showers"], [86, "heavy snow showers"], [95, "thunderstorm"],
  [96, "thunderstorm with hail"], [99, "thunderstorm with heavy hail"],
]);

async function updateWeather() {
  const query = new URLSearchParams({
    latitude: "37.8715",
    longitude: "-122.2730",
    current: "temperature_2m,weather_code",
    temperature_unit: "fahrenheit",
    timezone: localTimezone,
  });

  try {
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
    if (!response.ok) throw new Error("weather request failed");
    const data = await response.json();
    const current = data.current;
    const temperature = Math.round(current.temperature_2m);
    const conditions = weatherDescriptions.get(current.weather_code) || "current conditions";
    weatherSummary.textContent = `berkeley, ca · ${temperature}°f · ${conditions}`;
  } catch {
    weatherSummary.textContent = "berkeley, ca · weather unavailable";
  }
}

updateLocalDateTime();
updateWeather();
window.setInterval(updateLocalDateTime, 1000);
window.setInterval(updateWeather, 10 * 60 * 1000);
