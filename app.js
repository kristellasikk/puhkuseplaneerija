const yearSelect = document.querySelector("#year-select");
const results = document.querySelector("#results");
const currentYear = new Date().getFullYear();
const weekdayNames = ["P", "E", "T", "K", "N", "R", "L"];

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function formatShortDate(date) {
  return `${weekdayNames[date.getUTCDay()]} ${date.getUTCDate()}.${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function findBridgeDays(year, holidays) {
  const holidayDates = new Set(holidays.map((holiday) => holiday.date));
  const freeDates = [];
  const day = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));

  while (day < yearEnd) {
    const weekday = day.getUTCDay();
    if (weekday === 0 || weekday === 6 || holidayDates.has(dateKey(day))) {
      freeDates.push(new Date(day));
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }

  const suggestions = [];
  for (let index = 0; index < freeDates.length - 1; index += 1) {
    const firstFreeDay = freeDates[index];
    const nextFreeDay = freeDates[index + 1];
    const gap = Math.round((nextFreeDay - firstFreeDay) / 86_400_000) - 1;

    if (gap === 1 || gap === 2) {
      const leaveDates = Array.from({ length: gap }, (_, offset) => {
          const date = new Date(firstFreeDay);
          date.setUTCDate(date.getUTCDate() + offset + 1);
          return date;
        });
      const start = new Date(firstFreeDay);
      const end = new Date(nextFreeDay);

      // Extend the continuous break through every adjacent weekend or holiday.
      while (start > new Date(Date.UTC(year, 0, 1))) {
        const previousDay = new Date(start);
        previousDay.setUTCDate(previousDay.getUTCDate() - 1);
        const weekday = previousDay.getUTCDay();
        if (weekday !== 0 && weekday !== 6 && !holidayDates.has(dateKey(previousDay))) break;
        start.setUTCDate(start.getUTCDate() - 1);
      }
      while (end < new Date(Date.UTC(year, 11, 31))) {
        const nextDay = new Date(end);
        nextDay.setUTCDate(nextDay.getUTCDate() + 1);
        const weekday = nextDay.getUTCDay();
        if (weekday !== 0 && weekday !== 6 && !holidayDates.has(dateKey(nextDay))) break;
        end.setUTCDate(end.getUTCDate() + 1);
      }

      const totalDays = Math.round((end - start) / 86_400_000) + 1;
      suggestions.push({ leaveDates, start, end, totalDays, ratio: totalDays / gap });
    }
  }

  return suggestions.sort((a, b) => b.ratio - a.ratio || b.totalDays - a.totalDays);
}

function renderBridgeDayCards(year, holidays) {
  const suggestions = findBridgeDays(Number(year), holidays);
  const heading = document.createElement("h2");
  heading.className = "h4 mb-3";
  heading.textContent = "Sildpäevade soovitused";

  const grid = document.createElement("div");
  grid.className = "row g-3";

  for (const suggestion of suggestions) {
    const column = document.createElement("div");
    column.className = "col-12 col-lg-6";
    const card = document.createElement("article");
    card.className = "card h-100";
    const body = document.createElement("div");
    body.className = "card-body";
    const title = document.createElement("h3");
    title.className = "h5 card-title";
    title.textContent = `Võta vabaks ${suggestion.leaveDates.map(formatShortDate).join(" ja ")}`;
    const detail = document.createElement("p");
    detail.className = "card-text mb-0";
    detail.textContent = `${suggestion.totalDays} päeva järjest vaba (${formatShortDate(suggestion.start)} – ${formatShortDate(suggestion.end)}), kulub ${suggestion.leaveDates.length} puhkusepäev${suggestion.leaveDates.length === 1 ? "" : "a"}.`;
    body.append(title, detail);
    card.append(body);
    column.append(card);
    grid.append(column);
  }

  if (suggestions.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "text-secondary";
    emptyMessage.textContent = "Sellel aastal sildpäevi ei leitud.";
    results.append(heading, emptyMessage);
    return;
  }

  results.append(heading, grid);
}

for (const year of [currentYear, currentYear + 1]) {
  const option = document.createElement("option");
  option.value = year;
  option.textContent = year;
  yearSelect.append(option);
}

async function loadHolidays(year) {
  results.replaceChildren();
  const loadingMessage = document.createElement("p");
  loadingMessage.className = "text-secondary";
  loadingMessage.textContent = "Pühade laadimine…";
  results.append(loadingMessage);

  try {
    const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/EE`);
    if (!response.ok) {
      throw new Error(`Päring ebaõnnestus (${response.status})`);
    }

    const holidays = await response.json();
    const table = document.createElement("table");
    table.className = "table table-striped table-hover";

    const thead = document.createElement("thead");
    thead.innerHTML = "<tr><th scope=\"col\">Kuupäev</th><th scope=\"col\">Nädalapäev</th><th scope=\"col\">Püha</th></tr>";
    table.append(thead);

    const tbody = document.createElement("tbody");
    for (const holiday of holidays) {
      const date = new Date(`${holiday.date}T00:00:00`);
      const row = document.createElement("tr");
      const dateCell = document.createElement("td");
      const weekdayCell = document.createElement("td");
      const nameCell = document.createElement("td");

      dateCell.textContent = new Intl.DateTimeFormat("et-EE", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
      weekdayCell.textContent = new Intl.DateTimeFormat("et-EE", {
        weekday: "long",
      }).format(date);
      nameCell.textContent = holiday.localName.replace(/\s+and\s+/gi, " ja ");

      row.append(dateCell, weekdayCell, nameCell);
      tbody.append(row);
    }
    table.append(tbody);

    results.replaceChildren(table);
    renderBridgeDayCards(year, holidays);
  } catch (error) {
    const errorMessage = document.createElement("div");
    errorMessage.className = "alert alert-danger";
    errorMessage.setAttribute("role", "alert");
    errorMessage.textContent = "Pühade laadimine ebaõnnestus. Palun proovi hiljem uuesti.";
    results.replaceChildren(errorMessage);
    console.error("Eesti riigipühade laadimine ebaõnnestus:", error);
  }
}

yearSelect.addEventListener("change", () => {
  loadHolidays(yearSelect.value);
});

loadHolidays(yearSelect.value);
