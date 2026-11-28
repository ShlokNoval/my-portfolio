const started = performance.timeOrigin;

export function metrics(fps = null) {
  const network = navigator.connection;

  return {
    "Page uptime": `${Math.floor((Date.now() - started) / 1000)} s`,

    "Measured frame rate":
      fps === null ? "Not sampling" : `${fps.toFixed(1)} fps`,

    Viewport: `${innerWidth} × ${innerHeight} CSS px`,

    "Device pixel ratio": String(devicePixelRatio),

    Language: navigator.language,

    "Color scheme preference": matchMedia("(prefers-color-scheme: dark)")
      .matches
      ? "dark"
      : "light",

    "Reduced motion preference": matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "reduce"
      : "no preference",

    "JS heap used (browser-reported)": Number.isFinite(
      performance.memory?.usedJSHeapSize,
    )
      ? `${(performance.memory.usedJSHeapSize / 1048576).toFixed(1)} MiB`
      : "Unavailable",

    "Network type (browser-reported)": network?.effectiveType ?? "Unavailable",

    "Downlink estimate (browser-reported)": Number.isFinite(network?.downlink)
      ? `${network.downlink} Mb/s`
      : "Unavailable",

    "RTT estimate (browser-reported)": Number.isFinite(network?.rtt)
      ? `${network.rtt} ms`
      : "Unavailable",
  };
}
