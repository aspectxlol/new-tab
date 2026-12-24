const RAIN_DROPS = Array.from({ length: 240 }, (_, index) => {
  const seed = index + 1;
  const duration = 0.65 + ((seed * 17) % 75) / 100;

  return {
    left: `${(((seed * 379) % 997) / 997) * 100}%`,
    height: `${7 + ((seed * 29) % 14)}px`,
    opacity: 0.22 + ((seed * 31) % 70) / 100,
    animationDuration: `${duration.toFixed(2)}s`,
    animationDelay: `${(-(((seed * 23) % 100) / 100) * duration).toFixed(2)}s`,
  };
});

const RAIN_CONDITIONS = new Set(["drizzle", "rain", "storm"]);

export default function Landscape({ condition, animationEnabled }) {
  return (
    <div
      className="landscape"
      data-weather={condition}
      data-animation={animationEnabled ? "on" : "off"}
      aria-hidden="true"
    >
      <div className="sun" />
      <div className="cloud cloud-one" />
      <div className="cloud cloud-two" />
      <div className="distant-hill" />
      <div className="near-hill" />
      <div className="greenhouse">
        <div className="greenhouse-glass" />
        <div className="greenhouse-frame" />
        <div className="greenhouse-door" />
        <div className="greenhouse-plant" />
      </div>
      <div className="foreground" />
      {animationEnabled &&
        condition !== "clear" &&
        condition !== "mostly-clear" && (
          <div className={`weather-effects weather-effects--${condition}`}>
            {RAIN_CONDITIONS.has(condition) &&
              RAIN_DROPS.map((style, index) => (
                <span className="rain-drop" key={index} style={style} />
              ))}
          </div>
        )}
    </div>
  );
}
