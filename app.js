const yearSelect = document.querySelector("#year-select");
const results = document.querySelector("#results");
const currentYear = new Date().getFullYear();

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
      nameCell.textContent = holiday.localName;

      row.append(dateCell, weekdayCell, nameCell);
      tbody.append(row);
    }
    table.append(tbody);

    results.replaceChildren(table);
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
