// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

const MONTHS = [
  { short: "Oca", long: "Ocak", year: "2026" },
  { short: "Şub", long: "Şubat", year: "2026" },
  { short: "Mar", long: "Mart", year: "2026" },
  { short: "Nis", long: "Nisan", year: "2026" },
  { short: "May", long: "Mayıs", year: "2026" },
  { short: "Haz", long: "Haziran", year: "2026" },
  { short: "Tem", long: "Temmuz", year: "2026" },
  { short: "Ağu", long: "Ağustos", year: "2026" },
  { short: "Eyl", long: "Eylül", year: "2026" },
  { short: "Eki", long: "Ekim", year: "2026" },
  { short: "Kas", long: "Kasım", year: "2026" },
  { short: "Ara", long: "Aralık", year: "2026" },
];

// Average monthly price, as in the Figma design (1:18091). `top` is each bar
// column's top padding in the design; it sets the bar height. Ağustos has no data.
const AVERAGE = [
  { price: 1300, top: 80 },
  { price: 1300, top: 80 },
  { price: 1700, top: 23 },
  { price: 1700, top: 23 },
  { price: 1300, top: 80 },
  { price: 1300, top: 80 },
  { price: 1700, top: 35 },
  null,
  { price: 1100, top: 96 },
  { price: 1800, top: 0 },
  { price: 800, top: 122, cheapest: true },
  { price: 1100, top: 96 },
];

// Sample per-airline prices (TL) for the multi-airline comparison.
// Colors are fixed per airline (never by rank), taken from the reference
// screenshot the user supplied.
const AIRLINES = {
  THY: {
    logo: "assets/logo-thy.svg",
    color: "#e9f5fe",
    prices: [1450, 1420, 1850, 1880, 1500, 1560, 1920, null, 1280, 1950, 980, 1300],
  },
  Pegasus: {
    logo: "assets/logo-pegasus.svg",
    color: "#071f39",
    prices: [1150, 1100, 1600, 1650, 1200, 1250, 1700, null, 990, 1750, 800, 1050],
  },
  AJet: {
    logo: "assets/logo-ajet.svg",
    color: "#b9d3ea",
    prices: [1050, 1000, 1500, 1550, 1150, 1180, 1620, null, 940, 1680, 760, 990],
  },
  SunExpress: {
    logo: "assets/logo-sunexpress.svg",
    color: "#7999b5",
    prices: [1250, 1200, 1700, 1720, 1320, 1380, 1800, null, 1100, 1850, 880, 1150],
  },
};

const AIRLINE_ORDER = Object.keys(AIRLINES);

// The chart shows six months at a time: Ocak–Haziran, then Temmuz–Aralık.
const PAGE_SIZE = 6;
const PAGE_COUNT = Math.ceil(MONTHS.length / PAGE_SIZE);
const Y_MAX = 2000;
const Y_TICKS = [2000, 1500, 1000, 500, 0];

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const state = {
  selected: new Set(), // airline names
  view: "chart", // "chart" | "table"
  page: 0, // 0: Ocak–Haziran, 1: Temmuz–Aralık
};

// Indexes (into MONTHS) of the months on the current page.
const visibleMonths = () =>
  MONTHS.map((_, i) => i).slice(state.page * PAGE_SIZE, (state.page + 1) * PAGE_SIZE);

const formatPrice = (value) => value.toLocaleString("tr-TR");

const selectedAirlines = () => AIRLINE_ORDER.filter((name) => state.selected.has(name));

// ---------------------------------------------------------------------------
// Chart: single series (Figma design) — all airlines, or one airline's prices
// ---------------------------------------------------------------------------

// Bar sizes for one airline, scaled like the design: the cheapest month gets
// the design's shortest bar (100px) and the most expensive its tallest (220px).
// The cheapest month is highlighted, as in the design.
function airlinePoints(name) {
  const prices = AIRLINES[name].prices;
  const known = prices.filter((price) => price !== null);
  const min = Math.min(...known);
  const max = Math.max(...known);

  return prices.map((price) => {
    if (price === null) return null;
    const cheapest = price === min;
    const barHeight = max === min ? 220 : 100 + ((price - min) / (max - min)) * 120;
    const labelHeight = cheapest ? 14 : 16;
    return { price, top: Math.round(240 - labelHeight - 4 - barHeight), cheapest };
  });
}

function renderSingleChart(points, { wide = false } = {}) {
  const columns = visibleMonths().map((i) => {
    const month = MONTHS[i];
    const point = points[i];
    const item = point
      ? `<div class="graph-item${point.cheapest ? " graph-item--cheapest" : ""}" style="padding-top:${point.top}px">
           <span class="bar-value">${formatPrice(point.price)}</span>
           <div class="bar"></div>
         </div>`
      : `<div class="graph-item">
           <div class="date-selection"><i class="fa-solid fa-search" aria-hidden="true"></i></div>
         </div>`;

    return `<div class="month">
              <div class="month-bars">${item}</div>
              <p class="month-label">${month.short}<br />${month.year}</p>
            </div>`;
  }).join("");

  return `<div class="chart-bars${wide ? " chart-bars--wide" : ""}">${columns}</div>`;
}

// ---------------------------------------------------------------------------
// Chart: grouped bars — two or more airlines selected
// ---------------------------------------------------------------------------

function renderLegend(airlines) {
  return `<ul class="chart-legend">
    ${airlines
      .map(
        (name) => `<li class="legend-item">
          <span class="legend-dot" style="background:${AIRLINES[name].color}"></span>
          <span>${name}</span>
        </li>`
      )
      .join("")}
  </ul>`;
}

function renderGroupedChart(airlines) {
  const tickTop = (tick) => `top:${(1 - tick / Y_MAX) * 100}%`;
  const yAxis = Y_TICKS.map((tick) => `<span class="y-tick" style="${tickTop(tick)}">${formatPrice(tick)}</span>`).join("");
  const gridLines = Y_TICKS.map((tick) => `<span class="grid-line" style="${tickTop(tick)}"></span>`).join("");

  const groups = visibleMonths().map((i) => {
    const hasData = airlines.some((name) => AIRLINES[name].prices[i] !== null);
    const bars = hasData
      ? airlines
          .map((name) => {
            const price = AIRLINES[name].prices[i];
            const height = (price / Y_MAX) * 100;
            return `<span class="group-bar" style="height:${height}%;background:${AIRLINES[name].color}"></span>`;
          })
          .join("")
      : `<span class="group-empty"><i class="fa-solid fa-search" aria-hidden="true"></i></span>`;

    return `<div class="bar-group${hasData ? "" : " bar-group--empty"}" data-month="${i}">${bars}</div>`;
  }).join("");

  const labels = visibleMonths()
    .map((i) => `<p class="month-label">${MONTHS[i].short}<br />${MONTHS[i].year}</p>`)
    .join("");

  return `
    ${renderLegend(airlines)}
    <div class="grouped-chart">
      <div class="y-axis">${yAxis}</div>
      <div class="plot">
        <div class="grid">${gridLines}</div>
        <div class="bar-groups">${groups}</div>
        <div class="chart-tooltip" role="tooltip" hidden></div>
      </div>
      <div class="x-axis">${labels}</div>
    </div>`;
}

function initGroupedTooltip(area, airlines) {
  const plot = area.querySelector(".plot");
  const tooltip = area.querySelector(".chart-tooltip");
  if (!plot) return;

  plot.querySelectorAll(".bar-group:not(.bar-group--empty)").forEach((group) => {
    group.addEventListener("mouseenter", () => {
      const i = Number(group.dataset.month);
      const month = MONTHS[i];
      // The cheapest airline(s) of the month are shown in green and bold.
      const cheapest = Math.min(...airlines.map((name) => AIRLINES[name].prices[i]));
      const rows = airlines
        .map((name) => {
          const price = AIRLINES[name].prices[i];
          const isCheapest = price === cheapest;
          return `<div class="tooltip-row${isCheapest ? " tooltip-row--cheapest" : ""}">
            <span class="legend-dot" style="background:${AIRLINES[name].color}"></span>
            <span class="tooltip-name">${name}${isCheapest ? '<span class="visually-hidden"> (en ucuz)</span>' : ""}</span>
            <span class="tooltip-value">${formatPrice(price)} TL</span>
          </div>`;
        })
        .join("");
      tooltip.innerHTML = `<div class="tooltip-title">${month.long} ${month.year}</div>${rows}`;
      tooltip.hidden = false;
      group.classList.add("is-hovered");

      // Place beside the hovered month, flipping left near the right edge.
      const plotBox = plot.getBoundingClientRect();
      const groupBox = group.getBoundingClientRect();
      const tipWidth = tooltip.offsetWidth;
      let left = groupBox.right - plotBox.left + 8;
      if (left + tipWidth > plotBox.width) left = groupBox.left - plotBox.left - tipWidth - 8;
      tooltip.style.left = `${left}px`;
      tooltip.style.top = "0px";
    });

    group.addEventListener("mouseleave", () => {
      tooltip.hidden = true;
      group.classList.remove("is-hovered");
    });
  });
}

// ---------------------------------------------------------------------------
// Table view — same data as the chart
// ---------------------------------------------------------------------------

function renderTable(airlines) {
  const rows = airlines.length >= 1
    ? airlines.map((name) => ({
        label: airlines.length >= 2
          ? `<span class="legend-dot" style="background:${AIRLINES[name].color}"></span>${name}`
          : name,
        values: AIRLINES[name].prices,
      }))
    : [{ label: "Ortalama", values: AVERAGE.map((point) => (point ? point.price : null)) }];

  const months = visibleMonths();
  const head = months.map((i) => `<th scope="col">${MONTHS[i].short}<br />${MONTHS[i].year}</th>`).join("");
  const body = rows
    .map(
      (row) => `<tr>
        <th scope="row"><span class="table-airline">${row.label}</span></th>
        ${months.map((i) => `<td>${row.values[i] === null ? "–" : formatPrice(row.values[i])}</td>`).join("")}
      </tr>`
    )
    .join("");

  return `<table class="price-table">
    <caption class="visually-hidden">Aylara göre fiyatlar (TL)</caption>
    <thead><tr><th scope="col"><span class="visually-hidden">Hava yolu</span></th>${head}</tr></thead>
    <tbody>${body}</tbody>
  </table>`;
}

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------

// `slide` (-1 or 1) plays a short slide-in from that side after a page change.
function renderChartArea(slide = 0) {
  const area = document.getElementById("chart-area");
  const airlines = selectedAirlines();

  if (state.view === "table") {
    area.innerHTML = renderTable(airlines);
  } else if (airlines.length >= 2) {
    area.innerHTML = renderGroupedChart(airlines);
    initGroupedTooltip(area, airlines);
  } else if (airlines.length === 1) {
    area.innerHTML = renderSingleChart(airlinePoints(airlines[0]));
  } else {
    // No airline selected: wider bars so the six months fill the chart.
    area.innerHTML = renderSingleChart(AVERAGE, { wide: true });
  }

  // Only a page change animates; any other re-render shows the content at once.
  area.classList.remove("slide-from-left", "slide-from-right");
  if (slide) {
    void area.offsetWidth; // restart the animation
    area.classList.add(slide > 0 ? "slide-from-right" : "slide-from-left");
  }
}

// Date range: the arrows move between the two six-month pages.
function updateDateRange() {
  const months = visibleMonths();
  const first = MONTHS[months[0]];
  const last = MONTHS[months[months.length - 1]];
  document.getElementById("date-range-text").textContent =
    `${first.long} ${first.year} – ${last.long} ${last.year}`;

  document.querySelectorAll(".date-range .icon-button").forEach((button) => {
    const target = state.page + Number(button.dataset.step);
    button.disabled = target < 0 || target >= PAGE_COUNT;
  });
}

function initDateRange() {
  const area = document.getElementById("chart-area");
  area.addEventListener("animationend", () => area.classList.remove("slide-from-left", "slide-from-right"));

  document.querySelectorAll(".date-range .icon-button").forEach((button) => {
    button.addEventListener("click", () => {
      const step = Number(button.dataset.step);
      const target = state.page + step;
      if (target < 0 || target >= PAGE_COUNT) return;

      state.page = target;
      updateDateRange();
      renderChartArea(step);
    });
  });
  updateDateRange();
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

// Segmented controls: one active segment per control. The chart one also
// switches between the chart and the table view.
function initSegmentedControls() {
  document.querySelectorAll(".segmented").forEach((control) => {
    control.addEventListener("click", (event) => {
      const segment = event.target.closest(".segment");
      if (!segment) return;

      control.querySelectorAll(".segment").forEach((item) => {
        const active = item === segment;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-selected", String(active));
      });

      if (segment.dataset.view) {
        state.view = segment.dataset.view;
        renderChartArea();
      }
    });
  });
}

// Airline combobox: multi-select list of 4 airlines.
function initAirlineCombobox() {
  const combobox = document.getElementById("airline-combobox");
  const trigger = combobox.querySelector(".combobox-trigger");
  const list = document.getElementById("airline-list");
  const value = document.getElementById("airline-value");
  const logos = document.getElementById("airline-logos");
  const flag = trigger.querySelector(".input-icon");

  const setOpen = (open) => {
    list.hidden = !open;
    combobox.classList.toggle("is-open", open);
    trigger.setAttribute("aria-expanded", String(open));
  };

  // With a selection, the field shows the selected airlines' logos and
  // "x hava yolu seçildi" instead of the flag icon and "Tüm Hava Yolları".
  const updateValue = () => {
    const airlines = selectedAirlines();
    const hasSelection = airlines.length > 0;

    logos.innerHTML = airlines
      .map((name) => `<img src="${AIRLINES[name].logo}" alt="${name}" />`)
      .join("");
    logos.hidden = !hasSelection;
    flag.hidden = hasSelection;

    value.textContent = hasSelection ? `${airlines.length} hava yolu seçildi` : "Tüm Hava Yolları";
    value.classList.toggle("input-value-selected", hasSelection);
  };

  trigger.addEventListener("click", () => setOpen(list.hidden));

  // Picking an option toggles it and keeps the list open for more picks.
  list.addEventListener("click", (event) => {
    const option = event.target.closest(".dropdown-option");
    if (!option) return;

    const name = option.dataset.value;
    if (state.selected.has(name)) state.selected.delete(name);
    else state.selected.add(name);

    option.setAttribute("aria-selected", String(state.selected.has(name)));
    updateValue();
    renderChartArea();
  });

  document.addEventListener("click", (event) => {
    if (!combobox.contains(event.target)) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !list.hidden) {
      setOpen(false);
      trigger.focus();
    }
  });
}

renderChartArea();
initDateRange();
initSegmentedControls();
initAirlineCombobox();
