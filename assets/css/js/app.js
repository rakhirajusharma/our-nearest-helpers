(function () {
  "use strict";

  const categories = Array.isArray(window.ONH_CATEGORIES)
    ? window.ONH_CATEGORIES
    : [];

  const state = {
    query: "",
    activeCategory: "all",
    lastFocusedElement: null,
    location: null,
    toastTimer: null
  };

  const elements = {};

  function cacheElements() {
    elements.scrollProgress =
      document.getElementById("scroll-progress");

    elements.menuButton =
      document.getElementById("menu-button");

    elements.mobileMenu =
      document.getElementById("mobile-menu");

    elements.mainSearch =
      document.getElementById("main-search");

    elements.helperSearch =
      document.getElementById("helper-search");

    elements.filterRow =
      document.getElementById("filter-row");

    elements.categoryGrid =
      document.getElementById("category-grid");

    elements.emptyState =
      document.getElementById("empty-state");

    elements.locationModal =
      document.getElementById("location-modal");

    elements.modalClose =
      document.getElementById("modal-close");

    elements.useLocation =
      document.getElementById("use-location");

    elements.manualLocationForm =
      document.getElementById("manual-location-form");

    elements.manualLocation =
      document.getElementById("manual-location");

    elements.modalMessage =
      document.getElementById("modal-message");

    elements.locationStatus =
      document.getElementById("location-status");

    elements.locationSummary =
      document.getElementById("location-summary");

    elements.toast =
      document.getElementById("toast");
  }

  function normalize(value) {
    return String(value || "")
      .trim()
      .toLocaleLowerCase();
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function getVisibleCategories() {
    const query = normalize(state.query);

    return categories
      .filter((category) => {
        return (
          state.activeCategory === "all" ||
          category.id === state.activeCategory
        );
      })

      .map((category) => {
        if (!query) {
          return category;
        }

        const categoryMatches =
          normalize(category.title).includes(query);

        const helpers = categoryMatches
          ? category.helpers
          : category.helpers.filter((helper) =>
              normalize(helper).includes(query)
            );

        return {
          ...category,
          helpers
        };
      })

      .filter((category) => {
        return category.helpers.length > 0;
      });
  }

  function renderFilters() {
    const filters = [
      {
        id: "all",
        title: "All helpers"
      },

      ...categories.map((category) => ({
        id: category.id,
        title: category.title
      }))
    ];

    elements.filterRow.innerHTML = filters
      .map((filter) => {
        const active =
          filter.id === state.activeCategory;

        return `
          <button
            class="filter-chip${active ? " is-active" : ""}"
            type="button"
            data-filter="${escapeHtml(filter.id)}"
            aria-pressed="${active}"
          >
            ${escapeHtml(filter.title)}
          </button>
        `;
      })
      .join("");
  }

  function renderCategories() {
    const visibleCategories =
      getVisibleCategories();

    elements.categoryGrid.innerHTML =
      visibleCategories
        .map((category, index) => {
          const helperTags = category.helpers
            .map((helper) => {
              return `
                <button
                  class="helper-tag"
                  type="button"
                  data-helper="${escapeHtml(helper)}"
                >
                  ${escapeHtml(helper)}
                </button>
              `;
            })
            .join("");

          return `
            <article class="category-card">
              <div class="card-top">
                <span
                  class="category-icon"
                  aria-hidden="true"
                >
                  ${escapeHtml(category.icon)}
                </span>

                <small>
                  ${String(index + 1).padStart(2, "0")}
                </small>
              </div>

              <h3>${escapeHtml(category.title)}</h3>

              <div class="helper-tags">
                ${helperTags}
              </div>
            </article>
          `;
        })
        .join("");

    const hasResults =
      visibleCategories.length > 0;

    elements.categoryGrid.hidden =
      !hasResults;

    elements.emptyState.hidden =
      hasResults;
  }

  function updateSearch(query, source) {
    state.query = query;

    if (source !== elements.mainSearch) {
      elements.mainSearch.value = query;
    }

    if (source !== elements.helperSearch) {
      elements.helperSearch.value = query;
    }

    renderCategories();
  }

  function handleFilterClick(event) {
    const button =
      event.target.closest("[data-filter]");

    if (!button) {
      return;
    }

    state.activeCategory =
      button.dataset.filter || "all";

    renderFilters();
    renderCategories();
  }

  function handleHelperClick(event) {
    const button =
      event.target.closest("[data-helper]");

    if (!button) {
      return;
    }

    const helper =
      button.dataset.helper || "Helper";

    updateSearch(helper, null);

    showToast(
      `${helper} selected. Choose a location to continue.`
    );

    window.setTimeout(() => {
      openLocationModal(button);
    }, 220);
  }

  function openLocationModal(trigger) {
    state.lastFocusedElement =
      trigger || document.activeElement;

    elements.locationModal.hidden = false;

    document.body.classList.add("modal-open");

    resetModalMessage();

    window.requestAnimationFrame(() => {
      elements.modalClose.focus();
    });
  }

  function closeLocationModal() {
    elements.locationModal.hidden = true;

    document.body.classList.remove("modal-open");

    if (
      state.lastFocusedElement instanceof HTMLElement
    ) {
      state.lastFocusedElement.focus();
    }
  }

  function setModalMessage(message, type) {
    elements.modalMessage.textContent =
      message;

    elements.modalMessage.classList.toggle(
      "is-error",
      type === "error"
    );

    elements.modalMessage.classList.toggle(
      "is-success",
      type === "success"
    );
  }

  function resetModalMessage() {
    setModalMessage(
      "No account required. Your location is not stored.",
      "neutral"
    );
  }

  function updateLocationUI(label) {
    elements.locationStatus.textContent =
      "LOCATION READY";

    elements.locationStatus.parentElement
      .classList.add("is-ready");

    elements.locationSummary.textContent =
      `Selected area: ${label}`;
  }

  function acceptLocation(location) {
    state.location = location;

    updateLocationUI(location.label);

    closeLocationModal();

    showToast(
      `Location ready: ${location.label}`
    );
  }

  function requestCurrentLocation() {
    if (!navigator.geolocation) {
      setModalMessage(
        "Location is not supported on this device. Please enter a city, town, or postal code.",
        "error"
      );

      return;
    }

    elements.useLocation.disabled = true;

    setModalMessage(
      "Waiting for your browser permission…",
      "neutral"
    );

    const config =
      window.ONH_CONFIG || {};

    navigator.geolocation.getCurrentPosition(
      (position) => {
        elements.useLocation.disabled = false;

        acceptLocation({
          type: "coordinates",

          latitude: Number(
            position.coords.latitude.toFixed(5)
          ),

          longitude: Number(
            position.coords.longitude.toFixed(5)
          ),

          label: "Your current location"
        });
      },

      (error) => {
        elements.useLocation.disabled = false;

        const message =
          error && error.code === 1
            ? "Location permission was not granted. Manual search is always available."
            : "We could not detect your location. Please enter your area manually.";

        setModalMessage(
          message,
          "error"
        );
      },

      {
        enableHighAccuracy: true,

        timeout:
          config.locationTimeoutMs || 12000,

        maximumAge:
          config.locationMaximumAgeMs || 300000
      }
    );
  }

  function submitManualLocation(event) {
    event.preventDefault();

    const label =
      elements.manualLocation.value.trim();

    if (label.length < 2) {
      setModalMessage(
        "Please enter a valid city, town, or postal code.",
        "error"
      );

      elements.manualLocation.focus();

      return;
    }

    acceptLocation({
      type: "manual",
      label
    });

    elements.manualLocationForm.reset();
      }
    function showToast(message) {
    window.clearTimeout(
      state.toastTimer
    );

    elements.toast.textContent =
      message;

    elements.toast.hidden = false;

    state.toastTimer =
      window.setTimeout(() => {
        elements.toast.hidden = true;
      }, 3600);
  }

  function handleModalClick(event) {
    if (
      event.target === elements.locationModal
    ) {
      closeLocationModal();
    }
  }

  function handleGlobalKeydown(event) {
    if (
      event.key === "Escape" &&
      !elements.locationModal.hidden
    ) {
      closeLocationModal();
      return;
    }

    if (
      event.key !== "Tab" ||
      elements.locationModal.hidden
    ) {
      return;
    }

    const focusable = Array.from(
      elements.locationModal.querySelectorAll(
        'button:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      )
    );

    if (!focusable.length) {
      return;
    }

    const first = focusable[0];
    const last =
      focusable[focusable.length - 1];

    if (
      event.shiftKey &&
      document.activeElement === first
    ) {
      event.preventDefault();
      last.focus();
    } else if (
      !event.shiftKey &&
      document.activeElement === last
    ) {
      event.preventDefault();
      first.focus();
    }
  }

  function setupMobileMenu() {
    elements.menuButton.addEventListener(
      "click",
      () => {
        const willOpen =
          elements.mobileMenu.hidden;

        elements.mobileMenu.hidden =
          !willOpen;

        elements.menuButton.setAttribute(
          "aria-expanded",
          String(willOpen)
        );

        elements.menuButton.setAttribute(
          "aria-label",
          willOpen
            ? "Close navigation"
            : "Open navigation"
        );
      }
    );

    elements.mobileMenu.addEventListener(
      "click",
      (event) => {
        if (event.target.matches("a")) {
          elements.mobileMenu.hidden = true;

          elements.menuButton.setAttribute(
            "aria-expanded",
            "false"
          );

          elements.menuButton.setAttribute(
            "aria-label",
            "Open navigation"
          );
        }
      }
    );
  }

  function setupScrollProgress() {
    let ticking = false;

    function update() {
      const scrollable =
        document.documentElement.scrollHeight -
        window.innerHeight;

      const progress =
        scrollable > 0
          ? (window.scrollY / scrollable) * 100
          : 0;

      elements.scrollProgress.style.width =
        `${Math.min(
          100,
          Math.max(0, progress)
        )}%`;

      ticking = false;
    }

    window.addEventListener(
      "scroll",

      () => {
        if (!ticking) {
          window.requestAnimationFrame(update);
          ticking = true;
        }
      },

      {
        passive: true
      }
    );

    update();
  }

  function setupRevealAnimations() {
    const revealItems =
      document.querySelectorAll(".reveal");

    if (
      !("IntersectionObserver" in window)
    ) {
      revealItems.forEach((item) => {
        item.classList.add("is-visible");
      });

      return;
    }

    const observer =
      new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add(
                "is-visible"
              );

              observer.unobserve(
                entry.target
              );
            }
          });
        },

        {
          threshold: 0.12
        }
      );

    revealItems.forEach((item) => {
      observer.observe(item);
    });
  }

  function bindEvents() {
    document
      .querySelectorAll("[data-open-location]")
      .forEach((button) => {
        button.addEventListener(
          "click",
          () => openLocationModal(button)
        );
      });

    document
      .querySelectorAll("[data-profile-demo]")
      .forEach((button) => {
        button.addEventListener(
          "click",
          () => {
            showToast(
              "The complete professional profile will connect in the helper-network stage."
            );
          }
        );
      });

    elements.mainSearch.addEventListener(
      "input",
      (event) => {
        updateSearch(
          event.target.value,
          elements.mainSearch
        );
      }
    );

    elements.helperSearch.addEventListener(
      "input",
      (event) => {
        updateSearch(
          event.target.value,
          elements.helperSearch
        );
      }
    );

    elements.filterRow.addEventListener(
      "click",
      handleFilterClick
    );

    elements.categoryGrid.addEventListener(
      "click",
      handleHelperClick
    );

    elements.modalClose.addEventListener(
      "click",
      closeLocationModal
    );

    elements.locationModal.addEventListener(
      "click",
      handleModalClick
    );

    elements.useLocation.addEventListener(
      "click",
      requestCurrentLocation
    );

    elements.manualLocationForm.addEventListener(
      "submit",
      submitManualLocation
    );

    document.addEventListener(
      "keydown",
      handleGlobalKeydown
    );
  }

  function init() {
    cacheElements();
    renderFilters();
    renderCategories();
    setupMobileMenu();
    setupScrollProgress();
    setupRevealAnimations();
    bindEvents();
  }

  if (
    document.readyState === "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      init,
      {
        once: true
      }
    );
  } else {
    init();
  }
})();
