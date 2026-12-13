const yearSelect = document.querySelector("#year-select");
const currentYear = new Date().getFullYear();

for (const year of [currentYear, currentYear + 1]) {
  const option = document.createElement("option");
  option.value = year;
  option.textContent = year;
  yearSelect.append(option);
}
