import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchCurrentWeather,
  getCurrentCoordinates,
  getWeatherPresentation,
} from "../src/weather.js";

test("maps Open-Meteo weather codes to landscape conditions", () => {
  assert.equal(getWeatherPresentation(0).condition, "clear");
  assert.equal(getWeatherPresentation(3).condition, "cloudy");
  assert.equal(getWeatherPresentation(61).condition, "rain");
  assert.equal(getWeatherPresentation(71).condition, "snow");
  assert.equal(getWeatherPresentation(95).condition, "storm");
  assert.equal(getWeatherPresentation(100).condition, "unknown");
  assert.equal(getWeatherPresentation(0, false).icon, "☾");
});

test("gets current Celsius weather for validated coordinates", async () => {
  let requestUrl;
  const weather = await fetchCurrentWeather(47.6, -122.3, async (url) => {
    requestUrl = url;
    return {
      ok: true,
      json: async () => ({
        current: { temperature_2m: 18.4, weather_code: 61, is_day: 1 },
      }),
    };
  });

  assert.equal(requestUrl.hostname, "api.open-meteo.com");
  assert.equal(requestUrl.searchParams.get("latitude"), "47.6");
  assert.equal(requestUrl.searchParams.get("longitude"), "-122.3");
  assert.equal(requestUrl.searchParams.get("temperature_unit"), "celsius");
  assert.deepEqual(weather, {
    temperatureC: 18.4,
    isDay: true,
    condition: "rain",
    icon: "☂",
    description: "Rain",
  });
});

test("rejects invalid coordinates and incomplete weather responses", async () => {
  await assert.rejects(
    fetchCurrentWeather(91, 0, async () => {}),
    /valid latitude and longitude/,
  );
  await assert.rejects(
    fetchCurrentWeather(0, 0, async () => ({
      ok: true,
      json: async () => ({ current: { temperature_2m: "warm" } }),
    })),
    /incomplete current conditions/,
  );
});

test("reports weather service failures", async () => {
  await assert.rejects(
    fetchCurrentWeather(0, 0, async () => ({ ok: false, status: 503 })),
    /HTTP 503/,
  );
});

test("requests a coarse, cached browser location", async () => {
  let options;
  const location = await getCurrentCoordinates({
    getCurrentPosition(success, _error, requestedOptions) {
      options = requestedOptions;
      success({ coords: { latitude: 12, longitude: 34 } });
    },
  });

  assert.deepEqual(location, { latitude: 12, longitude: 34 });
  assert.equal(options.enableHighAccuracy, false);
  assert.equal(options.maximumAge, 600_000);
});

test("reports denied browser location access", async () => {
  await assert.rejects(
    getCurrentCoordinates({
      getCurrentPosition(_success, error) {
        error({ code: 1 });
      },
    }),
    /Allow location access/,
  );
});

test("rejects invalid browser coordinates", async () => {
  await assert.rejects(
    getCurrentCoordinates({
      getCurrentPosition(success) {
        success({ coords: { latitude: 91, longitude: 34 } });
      },
    }),
    /location could not be determined/,
  );
});
