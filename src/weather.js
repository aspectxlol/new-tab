const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

export const WEATHER_REFRESH_INTERVAL = 15 * 60 * 1000;

function areValidCoordinates(latitude, longitude) {
  return (
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

const WEATHER_CODES = [
  [[0], "clear", "☀", "Clear"],
  [[1], "mostly-clear", "◐", "Mostly clear"],
  [[2], "partly-cloudy", "◐", "Partly cloudy"],
  [[3], "cloudy", "☁", "Cloudy"],
  [[45, 48], "fog", "≋", "Fog"],
  [[51, 53, 55, 56, 57], "drizzle", "☂", "Drizzle"],
  [[61, 63, 65, 66, 67, 80, 81, 82], "rain", "☂", "Rain"],
  [[71, 73, 75, 77, 85, 86], "snow", "❄", "Snow"],
  [[95, 96, 99], "storm", "ϟ", "Thunderstorm"],
];

export function getWeatherPresentation(code, isDay = true) {
  const entry = WEATHER_CODES.find(([codes]) => codes.includes(code));
  if (!entry) {
    return {
      condition: "unknown",
      icon: "?",
      description: "Current conditions",
    };
  }

  const [, condition, defaultIcon, description] = entry;
  const icon =
    !isDay && (condition === "clear" || condition === "mostly-clear")
      ? "☾"
      : !isDay && condition === "partly-cloudy"
        ? "☁"
        : defaultIcon;
  return { condition, icon, description };
}

export function getCurrentCoordinates(
  geolocation = globalThis.navigator?.geolocation,
) {
  if (!geolocation?.getCurrentPosition) {
    return Promise.reject(
      new Error("Location is unavailable in this browser."),
    );
  }

  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      (position) => {
        const latitude = position?.coords?.latitude;
        const longitude = position?.coords?.longitude;
        if (!areValidCoordinates(latitude, longitude)) {
          reject(new Error("Your location could not be determined."));
          return;
        }
        resolve({ latitude, longitude });
      },
      (error) => {
        const message =
          error?.code === 1
            ? "Allow location access to show your local weather."
            : "Your location could not be determined.";
        reject(new Error(message));
      },
      { enableHighAccuracy: false, maximumAge: 600_000, timeout: 10_000 },
    );
  });
}

export async function fetchCurrentWeather(
  latitude,
  longitude,
  fetchImpl = globalThis.fetch,
) {
  if (!areValidCoordinates(latitude, longitude)) {
    throw new TypeError(
      "Weather coordinates must be valid latitude and longitude.",
    );
  }

  const url = new URL(OPEN_METEO_URL);
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,weather_code,is_day",
    temperature_unit: "celsius",
    timezone: "auto",
  });

  const response = await fetchImpl(url);
  if (!response.ok) {
    throw new Error(`Weather service returned HTTP ${response.status}.`);
  }

  const { current } = await response.json();
  if (
    !current ||
    !Number.isFinite(current.temperature_2m) ||
    !Number.isInteger(current.weather_code) ||
    ![0, 1].includes(current.is_day)
  ) {
    throw new Error("Weather service returned incomplete current conditions.");
  }

  return {
    temperatureC: current.temperature_2m,
    isDay: current.is_day === 1,
    ...getWeatherPresentation(current.weather_code, current.is_day === 1),
  };
}
