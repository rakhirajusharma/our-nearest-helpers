(function () {
  "use strict";

  window.ONH_CONFIG = Object.freeze({
    appName: "Our Nearest Helpers",
    appShortName: "ONH",
    edition: "Foundation Edition",
    year: 2026,
    creatorName: "Vanshika Vaishnav",
    defaultLanguage: "en",
    englishFallback: true,
    locationStorageEnabled: false,
    locationTimeoutMs: 12000,
    locationMaximumAgeMs: 300000,
    demoMode: true,

    future: Object.freeze({
      mapsProvider: "google",
      placesProvider: "google",
      helperRegistrationEnabled: false,
      liveNearbySearchEnabled: false
    })
  });
})();
