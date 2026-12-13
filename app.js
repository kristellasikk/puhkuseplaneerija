const yearSelect = document.querySelector("#year-select");
const results = document.querySelector("#results");
const familyForm = document.querySelector("#member-form");
const familyList = document.querySelector("#family-list");
const familyStatus = document.querySelector("#family-status");
const plansStatus = document.querySelector("#plans-status");
const plansList = document.querySelector("#plans-list");
const currentYear = new Date().getFullYear();
const weekdayNames = ["P", "E", "T", "K", "N", "R", "L"];
let database = null;
let familyMembers = [];
let savedPlans = [];
let familyLoadState = "loading";

function showFamilyMessage(message, type = "info") {
  familyStatus.replaceChildren();
  if (!message) return;

  const alert = document.createElement("div");
  alert.className = `alert alert-${type} py-2`;
  alert.textContent = message;
  familyStatus.append(alert);
}

function showPlansMessage(message, type = "info") {
  plansStatus.replaceChildren();
  if (!message) return;

  const alert = document.createElement("div");
  alert.className = `alert alert-${type} py-2`;
  alert.textContent = message;
  plansStatus.append(alert);
}

function formatPlanDate(value) {
  return new Intl.DateTimeFormat("et-EE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

function usedVacationDays(memberId) {
  return savedPlans
    .filter((plan) => String(plan.pereliige_id) === String(memberId))
    .reduce((total, plan) => total + Number(plan.puhkusepaevi_kulub), 0);
}

function renderPlans() {
  plansList.replaceChildren();
  if (familyLoadState !== "loaded") {
    const statusMessage = document.createElement("p");
    statusMessage.className = familyLoadState === "error" ? "text-danger" : "text-secondary";
    statusMessage.textContent = familyLoadState === "error"
      ? "Pereliikmete nimekirja ei saanud laadida."
      : "Pereliikmete laadimine…";
    plansList.append(statusMessage);
    return;
  }

  if (!familyMembers.length) {
    const emptyFamilyMessage = document.createElement("p");
    emptyFamilyMessage.className = "text-secondary";
    emptyFamilyMessage.textContent = "Lisa esmalt jaotises „Pere” vähemalt üks pereliige.";
    plansList.append(emptyFamilyMessage);
    return;
  }

  const balances = document.createElement("div");
  balances.className = "row g-3 mb-4";
  for (const member of familyMembers) {
    const remaining = Number(member.puhkusepaevi) - usedVacationDays(member.id);
    const column = document.createElement("div");
    column.className = "col-12 col-md-6 col-lg-4";
    const card = document.createElement("div");
    card.className = `card h-100${remaining < 0 ? " border-danger" : ""}`;
    const body = document.createElement("div");
    body.className = "card-body";
    const name = document.createElement("h3");
    name.className = "h6 card-title";
    name.textContent = member.nimi;
    const balance = document.createElement("p");
    balance.className = `card-text mb-0${remaining < 0 ? " text-danger fw-semibold" : ""}`;
    balance.textContent = `${remaining} puhkusepäeva alles (${usedVacationDays(member.id)} plaanides kasutatud)`;
    body.append(name, balance);

    if (remaining < 0) {
      const warning = document.createElement("p");
      warning.className = "text-danger small mt-2 mb-0";
      warning.setAttribute("role", "alert");
      warning.textContent = `Hoiatus: plaane on ${Math.abs(remaining)} päeva võrra rohkem kui puhkusepäevi.`;
      body.append(warning);
    }

    card.append(body);
    column.append(card);
    balances.append(column);
  }
  plansList.append(balances);

  if (!savedPlans.length) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "text-secondary";
    emptyMessage.textContent = "Salvestatud plaane pole veel.";
    plansList.append(emptyMessage);
    return;
  }

  const list = document.createElement("div");
  list.className = "list-group";
  for (const plan of savedPlans) {
    const member = familyMembers.find((item) => String(item.id) === String(plan.pereliige_id));
    const item = document.createElement("article");
    item.className = "list-group-item d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3";
    const details = document.createElement("div");
    const dates = document.createElement("h3");
    dates.className = "h6 mb-1";
    dates.textContent = `${formatPlanDate(plan.algus)} – ${formatPlanDate(plan.lopp)}`;
    const summary = document.createElement("p");
    summary.className = "mb-1";
    summary.textContent = `${member?.nimi ?? "Tundmatu pereliige"}: ${plan.vabu_paevi_kokku} vaba päeva, kulub ${plan.puhkusepaevi_kulub} puhkusepäeva`;
    details.append(dates, summary);
    if (plan.markus) {
      const note = document.createElement("p");
      note.className = "text-secondary mb-0";
      note.textContent = plan.markus;
      details.append(note);
    }

    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-outline-danger btn-sm align-self-start";
    deleteButton.type = "button";
    deleteButton.dataset.deletePlan = plan.id;
    deleteButton.textContent = "Kustuta plaan";
    item.append(details, deleteButton);
    list.append(item);
  }
  plansList.append(list);
}

async function loadPlans() {
  if (!database) return;

  showPlansMessage("Plaanide laadimine…");
  try {
    const { data, error } = await database
      .from("plaanid")
      .select("id, pereliige_id, algus, lopp, puhkusepaevi_kulub, vabu_paevi_kokku, markus")
      .order("algus", { ascending: true });
    if (error) throw error;

    savedPlans = data;
    showPlansMessage("");
    renderPlans();
  } catch (error) {
    showPlansMessage("Plaanide laadimine ebaõnnestus. Kontrolli ühendust ja andmebaasi õigusi.", "danger");
    console.error("Plaanide lugemine ebaõnnestus:", error);
  }
}

function openPlanForm(card) {
  const existingForm = card.querySelector(".plan-form");
  if (existingForm) {
    existingForm.remove();
    return;
  }

  const form = document.createElement("form");
  form.className = "plan-form mt-3";
  form.dataset.start = card.dataset.start;
  form.dataset.end = card.dataset.end;
  form.dataset.cost = card.dataset.cost;
  form.dataset.total = card.dataset.total;

  if (!familyMembers.length) {
    const message = document.createElement("p");
    message.className = "alert alert-warning py-2 mb-0";
    message.textContent = "Plaanide salvestamiseks lisa esmalt pereliige.";
    form.append(message);
    card.querySelector(".card-body").append(form);
    return;
  }

  const memberLabel = document.createElement("label");
  memberLabel.className = "form-label";
  memberLabel.textContent = "Pereliige";
  const memberSelect = document.createElement("select");
  memberSelect.className = "form-select mb-2";
  memberSelect.name = "pereliige_id";
  memberSelect.required = true;
  for (const member of familyMembers) {
    const option = document.createElement("option");
    option.value = member.id;
    option.textContent = member.nimi;
    memberSelect.append(option);
  }
  memberLabel.append(memberSelect);

  const noteLabel = document.createElement("label");
  noteLabel.className = "form-label";
  noteLabel.textContent = "Märkus (valikuline)";
  const note = document.createElement("textarea");
  note.className = "form-control mb-2";
  note.name = "markus";
  note.rows = 2;
  note.maxLength = 1000;
  noteLabel.append(note);

  const warning = document.createElement("p");
  warning.className = "small mb-2";
  warning.dataset.balanceWarning = "true";
  const updateWarning = () => {
    const member = familyMembers.find((item) => String(item.id) === memberSelect.value);
    const remaining = Number(member.puhkusepaevi) - usedVacationDays(member.id) - Number(form.dataset.cost);
    warning.className = remaining < 0 ? "small text-danger mb-2" : "small text-secondary mb-2";
    warning.textContent = remaining < 0
      ? `Hoiatus: pärast seda plaani jääks ${Math.abs(remaining)} puhkusepäeva puudu.`
      : `Pärast seda plaani jääks ${remaining} puhkusepäeva alles.`;
  };
  memberSelect.addEventListener("change", updateWarning);
  updateWarning();

  const saveButton = document.createElement("button");
  saveButton.className = "btn btn-primary btn-sm";
  saveButton.type = "submit";
  saveButton.textContent = "Salvesta plaan";
  form.append(memberLabel, noteLabel, warning, saveButton);
  card.querySelector(".card-body").append(form);
}

async function savePlan(event) {
  event.preventDefault();
  if (!database) return;

  const form = event.target;
  const formData = new FormData(form);
  const plan = {
    pereliige_id: formData.get("pereliige_id"),
    algus: form.dataset.start,
    lopp: form.dataset.end,
    puhkusepaevi_kulub: Number(form.dataset.cost),
    vabu_paevi_kokku: Number(form.dataset.total),
    markus: String(formData.get("markus")).trim() || null,
  };

  try {
    const { error } = await database.from("plaanid").insert(plan);
    if (error) throw error;

    showPlansMessage("Plaan salvestati.", "success");
    await loadPlans();
  } catch (error) {
    showPlansMessage("Plaani salvestamine ebaõnnestus. Kontrolli andmebaasi õigusi ja veerge.", "danger");
    console.error("Plaani salvestamine ebaõnnestus:", error);
  }
}

async function deletePlan(planId) {
  if (!database) return;

  try {
    const { error } = await database.from("plaanid").delete().eq("id", planId);
    if (error) throw error;

    showPlansMessage("Plaan kustutati.", "success");
    await loadPlans();
  } catch (error) {
    showPlansMessage("Plaani kustutamine ebaõnnestus. Kontrolli andmebaasi õigusi.", "danger");
    console.error("Plaani kustutamine ebaõnnestus:", error);
  }
}

function renderFamilyMembers(members) {
  familyList.replaceChildren();

  for (const member of members) {
    const item = document.createElement("li");
    item.className = "list-group-item d-flex justify-content-between align-items-center gap-3";
    const summary = document.createElement("span");
    summary.textContent = `${member.nimi} — ${member.puhkusepaevi} puhkusepäeva`;
    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-outline-danger btn-sm";
    deleteButton.type = "button";
    deleteButton.dataset.deleteMember = member.id;
    deleteButton.textContent = "Kustuta";
    deleteButton.setAttribute("aria-label", `Kustuta pereliige ${member.nimi}`);
    item.append(summary, deleteButton);
    familyList.append(item);
  }
}

async function loadFamilyMembers() {
  if (!database) return;

  familyLoadState = "loading";
  renderPlans();
  showFamilyMessage("Pereliikmete laadimine…");
  try {
    const { data, error } = await database
      .from("pereliikmed")
      .select("id, nimi, puhkusepaevi")
      .order("nimi");
    if (error) throw error;

    renderFamilyMembers(data);
    familyMembers = data;
    familyLoadState = "loaded";
    showFamilyMessage(data.length ? "" : "Pereliikmeid pole veel lisatud.");
    renderPlans();
  } catch (error) {
    familyLoadState = "error";
    renderPlans();
    showFamilyMessage("Pereliikmete laadimine ebaõnnestus. Kontrolli ühendust ja andmebaasi õigusi.", "danger");
    console.error("Pereliikmete lugemine ebaõnnestus:", error);
  }
}

async function addFamilyMember(event) {
  event.preventDefault();
  if (!database) return;

  const formData = new FormData(familyForm);
  const nimi = String(formData.get("nimi")).trim();
  const puhkusepaevi = Number(formData.get("puhkusepaevi"));
  if (!nimi || !Number.isInteger(puhkusepaevi) || puhkusepaevi < 0) {
    showFamilyMessage("Sisesta nimi ja null või suurem täisarv puhkusepäevi.", "warning");
    return;
  }

  try {
    const { error } = await database
      .from("pereliikmed")
      .insert({ nimi, puhkusepaevi });
    if (error) throw error;

    familyForm.reset();
    showFamilyMessage("Pereliige lisatud.", "success");
    await loadFamilyMembers();
  } catch (error) {
    showFamilyMessage("Pereliikme lisamine ebaõnnestus. Kontrolli andmebaasi õigusi.", "danger");
    console.error("Pereliikme lisamine ebaõnnestus:", error);
  }
}

async function deleteFamilyMember(memberId) {
  if (!database) return;

  try {
    const { error } = await database
      .from("pereliikmed")
      .delete()
      .eq("id", memberId);
    if (error) throw error;

    showFamilyMessage("Pereliige kustutatud.", "success");
    await loadFamilyMembers();
  } catch (error) {
    showFamilyMessage("Pereliikme kustutamine ebaõnnestus. Kontrolli andmebaasi õigusi ja seotud plaane.", "danger");
    console.error("Pereliikme kustutamine ebaõnnestus:", error);
  }
}

function initializeSupabase() {
  const config = window.SUPABASE_CONFIG;
  if (!config?.url || !config?.publishableKey || !window.supabase?.createClient) {
    familyLoadState = "error";
    renderPlans();
    showFamilyMessage("Ühenduse loomiseks täida config.js failis Supabase Project URL ja publishable võti.", "warning");
    return;
  }

  database = window.supabase.createClient(config.url, config.publishableKey);
  loadFamilyMembers();
  loadPlans();
}

familyForm.addEventListener("submit", addFamilyMember);
familyList.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-member]");
  if (deleteButton) deleteFamilyMember(deleteButton.dataset.deleteMember);
});
plansList.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-plan]");
  if (deleteButton) deletePlan(deleteButton.dataset.deletePlan);
});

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
    card.dataset.start = dateKey(suggestion.start);
    card.dataset.end = dateKey(suggestion.end);
    card.dataset.cost = suggestion.leaveDates.length;
    card.dataset.total = suggestion.totalDays;
    const body = document.createElement("div");
    body.className = "card-body";
    const title = document.createElement("h3");
    title.className = "h5 card-title";
    title.textContent = `Võta vabaks ${suggestion.leaveDates.map(formatShortDate).join(" ja ")}`;
    const detail = document.createElement("p");
    detail.className = "card-text mb-0";
    detail.textContent = `${suggestion.totalDays} päeva järjest vaba (${formatShortDate(suggestion.start)} – ${formatShortDate(suggestion.end)}), kulub ${suggestion.leaveDates.length} puhkusepäev${suggestion.leaveDates.length === 1 ? "" : "a"}.`;
    const saveButton = document.createElement("button");
    saveButton.className = "btn btn-outline-primary btn-sm mt-3";
    saveButton.type = "button";
    saveButton.dataset.openPlan = "true";
    saveButton.textContent = "Salvesta plaan";
    body.append(title, detail, saveButton);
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

results.addEventListener("click", (event) => {
  const saveButton = event.target.closest("[data-open-plan]");
  if (saveButton) openPlanForm(saveButton.closest(".card"));
});
results.addEventListener("submit", savePlan);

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
initializeSupabase();
