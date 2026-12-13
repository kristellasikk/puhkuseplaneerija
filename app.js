const yearSelect = document.querySelector("#year-select");
const maxLeaveDaysSelect = document.querySelector("#max-leave-days");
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
let loadedHolidayYear = null;
let loadedHolidays = [];
let holidayRequestId = 0;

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
    syncPlanCardControls();
    renderPlans();
  } catch (error) {
    showPlansMessage("Plaanide laadimine ebaõnnestus. Kontrolli ühendust ja andmebaasi õigusi.", "danger");
    console.error("Plaanide lugemine ebaõnnestus:", error);
  }
}

function showCardPlanMessage(card, message, type = "info") {
  let status = card.querySelector("[data-plan-message]");
  if (!message) {
    status?.remove();
    return;
  }

  if (!status) {
    status = document.createElement("div");
    status.dataset.planMessage = "true";
    status.setAttribute("role", "status");
    card.querySelector(".card-body").append(status);
  }
  status.className = `alert alert-${type} py-2 mt-3 mb-0`;
  status.textContent = message;
}

function updatePlanFormWarning(form) {
  const memberSelect = form.querySelector('[name="pereliige_id"]');
  const warning = form.querySelector("[data-balance-warning]");
  if (!memberSelect || !warning) return;

  const member = familyMembers.find((item) => String(item.id) === memberSelect.value);
  if (!member) return;

  const remaining = Number(member.puhkusepaevi) - usedVacationDays(member.id) - Number(form.dataset.cost);
  warning.className = remaining < 0 ? "small text-danger mb-2" : "small text-secondary mb-2";
  warning.textContent = remaining < 0
    ? `Hoiatus: pärast seda plaani jääks ${Math.abs(remaining)} puhkusepäeva puudu.`
    : `Pärast seda plaani jääks ${remaining} puhkusepäeva alles.`;
}

function syncPlanCardControls() {
  for (const card of results.querySelectorAll(".card[data-start]")) {
    const openButton = card.querySelector("[data-open-plan]");
    const noMembersMessage = card.querySelector("[data-no-members]");
    const form = card.querySelector(".plan-form");

    if (familyLoadState === "loading") {
      openButton.hidden = false;
      openButton.disabled = true;
      if (form) {
        form.querySelector('[name="pereliige_id"]').disabled = true;
        form.querySelector('[type="submit"]').disabled = true;
      }
      const message = noMembersMessage ?? document.createElement("p");
      message.className = "text-secondary mt-3 mb-0";
      message.dataset.noMembers = "true";
      message.textContent = "Pereliikmete laadimine…";
      if (!noMembersMessage) card.querySelector(".card-body").append(message);
      continue;
    }

    if (familyLoadState === "error") {
      openButton.hidden = true;
      openButton.setAttribute("aria-expanded", "false");
      form?.remove();
      const message = noMembersMessage ?? document.createElement("p");
      message.className = "text-danger mt-3 mb-0";
      message.dataset.noMembers = "true";
      message.textContent = "Pereliikmete nimekirja ei saanud laadida.";
      if (!noMembersMessage) card.querySelector(".card-body").append(message);
      continue;
    }

    if (familyLoadState === "loaded" && familyMembers.length === 0) {
      openButton.hidden = true;
      openButton.disabled = true;
      openButton.setAttribute("aria-expanded", "false");
      form?.remove();
      const message = noMembersMessage ?? document.createElement("p");
      message.className = "text-secondary mt-3 mb-0";
      message.dataset.noMembers = "true";
      message.textContent = "Lisa esmalt jaotises Pere pereliige";
      if (!noMembersMessage) card.querySelector(".card-body").append(message);
      continue;
    }

    noMembersMessage?.remove();
    openButton.hidden = false;
    openButton.disabled = false;
    if (!form) continue;

    const memberSelect = form.querySelector('[name="pereliige_id"]');
    memberSelect.disabled = false;
    form.querySelector('[type="submit"]').disabled = false;
    const previousMemberId = memberSelect.value;
    memberSelect.replaceChildren();
    for (const member of familyMembers) {
      const option = document.createElement("option");
      option.value = String(member.id);
      option.textContent = member.nimi;
      memberSelect.append(option);
    }
    memberSelect.value = familyMembers.some((member) => String(member.id) === previousMemberId)
      ? previousMemberId
      : String(familyMembers[0].id);
    updatePlanFormWarning(form);
  }
}

function openPlanForm(card) {
  if (familyLoadState !== "loaded" || familyMembers.length === 0) return;

  const existingForm = card.querySelector(".plan-form");
  if (existingForm) {
    existingForm.remove();
    card.querySelector("[data-open-plan]").setAttribute("aria-expanded", "false");
    showCardPlanMessage(card, "");
    return;
  }

  const form = document.createElement("form");
  form.className = "plan-form mt-3";
  form.dataset.start = card.dataset.start;
  form.dataset.end = card.dataset.end;
  form.dataset.cost = card.dataset.cost;
  form.dataset.total = card.dataset.total;

  const memberLabel = document.createElement("label");
  memberLabel.className = "form-label";
  memberLabel.textContent = "Pereliige";
  const memberSelect = document.createElement("select");
  memberSelect.className = "form-select mb-2";
  memberSelect.name = "pereliige_id";
  memberSelect.required = true;
  for (const member of familyMembers) {
    const option = document.createElement("option");
    option.value = String(member.id);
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
  memberSelect.addEventListener("change", () => updatePlanFormWarning(form));

  const saveButton = document.createElement("button");
  saveButton.className = "btn btn-primary btn-sm";
  saveButton.type = "submit";
  saveButton.textContent = "Salvesta plaan";
  form.append(memberLabel, noteLabel, warning, saveButton);
  updatePlanFormWarning(form);
  card.querySelector(".card-body").append(form);
  card.querySelector("[data-open-plan]").setAttribute("aria-expanded", "true");
  showCardPlanMessage(card, "");
}

async function savePlan(event) {
  event.preventDefault();
  if (!database) return;

  const form = event.target.closest(".plan-form");
  if (!form) return;

  const card = form.closest(".card");
  const memberSelect = form.querySelector('[name="pereliige_id"]');
  const selectedMemberId = String(memberSelect.value || "").trim();
  const selectedMember = familyMembers.find((member) => String(member.id) === selectedMemberId);
  if (!selectedMember) {
    showCardPlanMessage(card, "Palun vali kehtiv pereliige.", "warning");
    return;
  }

  const formData = new FormData(form);
  const plan = {
    pereliige_id: selectedMember.id,
    algus: form.dataset.start,
    lopp: form.dataset.end,
    puhkusepaevi_kulub: Number(form.dataset.cost),
    vabu_paevi_kokku: Number(form.dataset.total),
    markus: String(formData.get("markus")).trim() || null,
  };

  const saveButton = form.querySelector('[type="submit"]');
  saveButton.disabled = true;
  saveButton.textContent = "Salvestan…";

  try {
    const { data: duplicates, error: duplicateError } = await database
      .from("plaanid")
      .select("id")
      .eq("pereliige_id", selectedMember.id)
      .eq("algus", plan.algus)
      .eq("lopp", plan.lopp)
      .limit(1);
    if (duplicateError) throw duplicateError;
    if ((duplicates?.length ?? 0) > 0) {
      showCardPlanMessage(card, "See pereliige on selle plaani juba salvestanud.", "warning");
      saveButton.disabled = false;
      saveButton.textContent = "Salvesta plaan";
      return;
    }

    const { error } = await database.from("plaanid").insert(plan);
    if (error) throw error;

    form.reset();
    form.remove();
    card.querySelector("[data-open-plan]").setAttribute("aria-expanded", "false");
    showCardPlanMessage(card, `Salvestatud: ${selectedMember.nimi}`, "success");
    await loadPlans();
  } catch (error) {
    showCardPlanMessage(card, "Plaani salvestamine ebaõnnestus. Kontrolli valitud pereliiget, andmebaasi õigusi ja veerge.", "danger");
    if (form.isConnected) {
      saveButton.disabled = false;
      saveButton.textContent = "Salvesta plaan";
    }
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
  syncPlanCardControls();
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
    syncPlanCardControls();
    renderPlans();
  } catch (error) {
    familyLoadState = "error";
    syncPlanCardControls();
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
    syncPlanCardControls();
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

function formatShortDate(date, selectedYear) {
  const yearSuffix = selectedYear !== undefined && date.getUTCFullYear() !== Number(selectedYear)
    ? `.${date.getUTCFullYear()}`
    : "";
  return `${weekdayNames[date.getUTCDay()]} ${date.getUTCDate()}.${String(date.getUTCMonth() + 1).padStart(2, "0")}${yearSuffix}`;
}

function findBridgeDays(year, holidays, maxLeaveDays) {
  const holidayDates = new Set(holidays.map((holiday) => holiday.date));
  const freeBlocks = [];
  let currentBlock = null;
  const day = new Date(Date.UTC(year, 0, 1));
  const searchEnd = new Date(Date.UTC(year + 2, 0, 1));

  while (day < searchEnd) {
    const weekday = day.getUTCDay();
    const isFree = weekday === 0 || weekday === 6 || holidayDates.has(dateKey(day));
    if (isFree) {
      if (!currentBlock) currentBlock = { start: new Date(day), end: new Date(day) };
      else currentBlock.end = new Date(day);
    } else if (currentBlock) {
      freeBlocks.push(currentBlock);
      currentBlock = null;
    }
    day.setUTCDate(day.getUTCDate() + 1);
  }
  if (currentBlock) freeBlocks.push(currentBlock);

  const suggestions = [];
  for (let startIndex = 0; startIndex < freeBlocks.length - 1; startIndex += 1) {
    const leaveDates = [];
    for (let endIndex = startIndex + 1; endIndex < freeBlocks.length; endIndex += 1) {
      const gapDay = new Date(freeBlocks[endIndex - 1].end);
      gapDay.setUTCDate(gapDay.getUTCDate() + 1);
      while (gapDay < freeBlocks[endIndex].start) {
        leaveDates.push(new Date(gapDay));
        gapDay.setUTCDate(gapDay.getUTCDate() + 1);
      }

      if (leaveDates.length > maxLeaveDays) break;
      if (!leaveDates.some((leaveDate) => leaveDate.getUTCFullYear() === year)) continue;

      const start = new Date(freeBlocks[startIndex].start);
      const end = new Date(freeBlocks[endIndex].end);
      const totalDays = Math.round((end - start) / 86_400_000) + 1;
      suggestions.push({
        leaveDates: [...leaveDates],
        start,
        end,
        totalDays,
        ratio: totalDays / leaveDates.length,
      });
    }
  }

  const uniqueSuggestions = [...new Map(
    suggestions.map((suggestion) => [`${dateKey(suggestion.start)}:${dateKey(suggestion.end)}`, suggestion]),
  ).values()];

  return uniqueSuggestions
    .filter((suggestion) => !uniqueSuggestions.some((other) => (
      other !== suggestion
      && other.start <= suggestion.start
      && other.end >= suggestion.end
      && other.ratio > suggestion.ratio
    )))
    .sort((a, b) => b.ratio - a.ratio || b.totalDays - a.totalDays);
}

function renderBridgeDayCards(year, holidays) {
  const selectedYear = Number(year);
  const maxLeaveDays = Number(maxLeaveDaysSelect.value);
  const suggestions = findBridgeDays(selectedYear, holidays, maxLeaveDays);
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
    title.textContent = `Võta vabaks ${suggestion.leaveDates.map((date) => formatShortDate(date, selectedYear)).join(" ja ")}`;
    const detail = document.createElement("p");
    detail.className = "card-text mb-0";
    detail.textContent = `${suggestion.totalDays} päeva järjest vaba (${formatShortDate(suggestion.start, selectedYear)} – ${formatShortDate(suggestion.end, selectedYear)}), kulub ${suggestion.leaveDates.length} puhkusepäev${suggestion.leaveDates.length === 1 ? "" : "a"}.`;
    const saveButton = document.createElement("button");
    saveButton.className = "btn btn-outline-primary btn-sm mt-3";
    saveButton.type = "button";
    saveButton.dataset.openPlan = "true";
    saveButton.textContent = "Lisa plaaniks";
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
  syncPlanCardControls();
}

function handleBridgeCardClick(event) {
  const clickedElement = event.target instanceof Element ? event.target : event.target.parentElement;
  const saveButton = clickedElement?.closest("[data-open-plan]");
  if (!saveButton || saveButton.disabled || !results.contains(saveButton)) return;

  openPlanForm(saveButton.closest(".card"));
}

results.addEventListener("click", handleBridgeCardClick);
results.addEventListener("submit", savePlan);

for (const year of [currentYear, currentYear + 1]) {
  const option = document.createElement("option");
  option.value = year;
  option.textContent = year;
  yearSelect.append(option);
}

function renderHolidayResults(year, holidays) {
  const selectedYear = Number(year);
  const selectedYearHolidays = holidays.filter((holiday) => holiday.date.startsWith(`${selectedYear}-`));
  const table = document.createElement("table");
  table.className = "table table-striped table-hover";

  const thead = document.createElement("thead");
  thead.innerHTML = "<tr><th scope=\"col\">Kuupäev</th><th scope=\"col\">Nädalapäev</th><th scope=\"col\">Püha</th></tr>";
  table.append(thead);

  const tbody = document.createElement("tbody");
  for (const holiday of selectedYearHolidays) {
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
  renderBridgeDayCards(selectedYear, holidays);
}

async function loadHolidays(year) {
  const requestId = ++holidayRequestId;
  loadedHolidayYear = null;
  loadedHolidays = [];
  results.replaceChildren();
  const loadingMessage = document.createElement("p");
  loadingMessage.className = "text-secondary";
  loadingMessage.textContent = "Pühade laadimine…";
  results.append(loadingMessage);

  try {
    const yearsToLoad = [Number(year), Number(year) + 1];
    const holidayLists = await Promise.all(yearsToLoad.map(async (holidayYear) => {
      const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${holidayYear}/EE`);
      if (!response.ok) throw new Error(`Päring ebaõnnestus (${response.status})`);
      return response.json();
    }));

    if (requestId !== holidayRequestId) return;
    loadedHolidayYear = Number(year);
    loadedHolidays = holidayLists.flat();
    renderHolidayResults(year, loadedHolidays);
  } catch (error) {
    if (requestId !== holidayRequestId) return;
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

maxLeaveDaysSelect.addEventListener("change", () => {
  if (loadedHolidayYear !== null) renderHolidayResults(loadedHolidayYear, loadedHolidays);
});

loadHolidays(yearSelect.value);
initializeSupabase();
