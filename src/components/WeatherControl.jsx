import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchCurrentWeather,
  getCurrentCoordinates,
  WEATHER_REFRESH_INTERVAL,
} from "../weather";

export default function WeatherControl({
  animationEnabled,
  weatherEnabled,
  onAnimationChange,
  onWeatherEnabledChange,
  onWeatherChange,
}) {
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const coordinatesRef = useRef(null);
  const inFlightRef = useRef(null);
  const lastUpdatedRef = useRef(0);

  const loadWeather = useCallback(() => {
    if (inFlightRef.current) return inFlightRef.current;

    setLoading(true);
    setErrorMessage("");

    const request = (async () => {
      try {
        const coordinates =
          coordinatesRef.current ?? (await getCurrentCoordinates());
        coordinatesRef.current = coordinates;
        const currentWeather = await fetchCurrentWeather(
          coordinates.latitude,
          coordinates.longitude,
        );
        setWeather(currentWeather);
        onWeatherChange(currentWeather);
        lastUpdatedRef.current = Date.now();
        return true;
      } catch (error) {
        console.error("Could not load local weather.", error);
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Weather could not be loaded.",
        );
        return false;
      } finally {
        setLoading(false);
        inFlightRef.current = null;
      }
    })();

    inFlightRef.current = request;
    return request;
  }, [onWeatherChange]);

  useEffect(() => {
    if (!weatherEnabled) return undefined;

    const refreshIfStale = () => {
      if (Date.now() - lastUpdatedRef.current >= WEATHER_REFRESH_INTERVAL) {
        void loadWeather();
      }
    };

    refreshIfStale();
    const interval = window.setInterval(
      refreshIfStale,
      WEATHER_REFRESH_INTERVAL,
    );
    return () => window.clearInterval(interval);
  }, [weatherEnabled, loadWeather]);

  async function handleClick() {
    if (!weatherEnabled) {
      if (await loadWeather()) {
        onWeatherEnabledChange(true);
        onAnimationChange(true);
      }
      return;
    }

    if (!weather) {
      await loadWeather();
      return;
    }

    onAnimationChange(!animationEnabled);
  }

  const temperature = weather
    ? `${Math.round(weather.temperatureC)}°C`
    : "--°C";
  const label = weather
    ? `${weather.description}, ${temperature}. Weather animation ${
        animationEnabled ? "on" : "off"
      }. Click to ${animationEnabled ? "turn it off" : "turn it on"}.`
    : errorMessage
      ? `${errorMessage} Click to retry.`
      : "Get your local weather and enable the landscape animation.";

  return (
    <>
      <div className="weather-control-group">
        <button
          className="weather-control"
          type="button"
          aria-label={label}
          aria-pressed={animationEnabled}
          aria-busy={loading}
          data-error={Boolean(errorMessage)}
          title={errorMessage || label}
          onClick={() => void handleClick()}
        >
          <span className="weather-control-icon" aria-hidden="true">
            {loading ? "…" : (weather?.icon ?? (errorMessage ? "!" : "☁"))}
          </span>
          <span className="weather-control-temperature">{temperature}</span>
        </button>
      </div>
      <span className="sr-only" role="status" aria-live="polite">
        {loading ? "Getting local weather." : errorMessage}
      </span>
    </>
  );
}
