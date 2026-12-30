(function () {
  "use strict";

  const config = window.TALLY_DASHBOARD_CONFIG || {};
  const apiUrl = String(config.apiUrl || "").trim();
  const refreshSeconds = Number(config.refreshSeconds) || 30;
  let stockRows = [];
  let godownRows = [];
  let activeView = "group";
  const expandedCollections = {
    group: new Set(),
    godown: new Set()
  };
  const packageConversions = new Map([
    ["bheli", { kilograms: 10, unit: "bag" }],
    ["gur box 2*2 20kg", { kilograms: 20, unit: "box" }],
    ["gur box 27kg", { kilograms: 27, unit: "box" }],
    ["gur katta", { kilograms: 40, unit: "bag" }],
    ["mc12", { kilograms: 38, unit: "bag" }]
  ]);
  const kilogramUnits = new Set(["kg", "kgs", "kilogram", "kilograms"]);
  const pluralPackageUnits = new Map([
    ["bag", "bags"],
    ["box", "boxes"]
  ]);

  const elements = {
    summaryItems: document.getElementById("summary-items"),
    summaryItemsDetail: document.getElementById("summary-items-detail"),
    summaryGroups: document.getElementById("summary-groups"),
    summaryGodowns: document.getElementById("summary-godowns"),
    summaryGodownsDetail: document.getElementById("summary-godowns-detail"),
    summaryLines: document.getElementById("summary-lines"),
    stockCount: document.getElementById("stock-count"),
    stockList: document.getElementById("stock-list"),
    stockSearch: document.getElementById("stock-search"),
    syncStatus: document.getElementById("sync-status"),
    statusDot: document.getElementById("status-dot"),
    syncedAt: document.getElementById("synced-at"),
    inventoryCount: document.getElementById("inventory-count"),
    inventoryList: document.getElementById("inventory-list"),
    inventorySearch: document.getElementById("inventory-search"),
    viewTitle: document.getElementById("view-title"),
    viewDescription: document.getElementById("view-description"),
    errorBanner: document.getElementById("error-banner"),
    viewButtons: [...document.querySelectorAll(".view-button")]
  };

  function toNumber(value) {
    const number = Number(String(value ?? "").replace(/,/g, ""));
    return Number.isFinite(number) ? number : 0;
  }

  function formatNumber(value) {
    return toNumber(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }

  function formatQuantity(row) {
    if (!row.unit) return formatNumber(row.qty);
    const unit = row.qty !== 1 && pluralPackageUnits.has(row.unit)
      ? pluralPackageUnits.get(row.unit)
      : row.unit;
    return `${formatNumber(row.qty)} ${unit}`;
  }

  function normalizeItemName(name) {
    return String(name ?? "")
      .trim()
      .toLowerCase()
      .replace(/^['"]+|['"]+$/g, "")
      .replace(/\s+/g, " ");
  }

  function convertPackageQuantity(row) {
    const conversion = packageConversions.get(normalizeItemName(row.name));
    if (!conversion || !kilogramUnits.has(String(row.unit).trim().toLowerCase())) {
      return row;
    }

    return {
      ...row,
      qty: row.qty / conversion.kilograms,
      unit: conversion.unit
    };
  }

  function escapeHtml(value) {
    const span = document.createElement("span");
    span.textContent = String(value ?? "");
    return span.innerHTML;
  }

  function normalizeStock(stock) {
    return stock.map((row) => {
      if (Array.isArray(row)) {
        return convertPackageQuantity({
          name: row[0] || "",
          group: row[1] || "",
          qty: toNumber(row[2]),
          unit: row[3] || ""
        });
      }
      return convertPackageQuantity({
        name: row.name || row.item || "",
        group: row.group || "",
        qty: toNumber(row.qty ?? row.quantity),
        unit: row.unit || ""
      });
    }).filter((row) => row.name);
  }

  function normalizeGodowns(godowns) {
    return godowns.map((row) => {
      if (Array.isArray(row)) {
        return convertPackageQuantity({
          name: row[0] || "",
          godown: row[1] || "",
          qty: toNumber(row[2]),
          unit: row[3] || "",
          group: row[4] || ""
        });
      }
      return convertPackageQuantity({
        name: row.name || row.item || "",
        godown: row.godown || row.location || "",
        qty: toNumber(row.qty ?? row.quantity),
        unit: row.unit || "",
        group: row.group || ""
      });
    }).filter((row) => row.name && row.godown);
  }

  function groupBy(rows, getKey) {
    const groups = new Map();
    rows.forEach((row) => {
      const key = getKey(row) || "Uncategorized";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    });
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }

  function renderStockList() {
    const query = elements.stockSearch.value.trim().toLowerCase();
    const rows = stockRows.filter((row) =>
      [row.name, row.group, row.unit].join(" ").toLowerCase().includes(query)
    );

    elements.stockCount.textContent = query
      ? `${formatNumber(rows.length)} of ${formatNumber(stockRows.length)} items`
      : `${formatNumber(stockRows.length)} items · All individual stock`;

    if (!rows.length) {
      elements.stockList.innerHTML = `
        <li class="empty-state">${
          query ? "No items match your search." : "No stock items are available yet."
        }</li>
      `;
      return;
    }

    elements.stockList.innerHTML = rows.map((row) => `
      <li class="stock-item">
        <span class="stock-item-name">${escapeHtml(row.name)}</span>
        <span class="stock-item-quantity">${escapeHtml(formatQuantity(row))}</span>
      </li>
    `).join("");
  }

  function renderTable(rows, view) {
    const headings = view === "group"
      ? ["Stock item", "Closing quantity"]
      : ["Stock item", "Group", "Closing quantity"];
    const body = rows.map((row) => {
      const quantity = escapeHtml(formatQuantity(row));
      const cells = view === "group"
        ? `<td>${escapeHtml(row.name)}</td><td class="numeric">${quantity}</td>`
        : `<td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.group || "Uncategorized")}</td><td class="numeric">${quantity}</td>`;
      return `<tr>${cells}</tr>`;
    }).join("");

    return `
      <div class="table-wrap">
        <table>
          <thead><tr>${headings.map((heading) => `<th>${heading}</th>`).join("")}</tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
    `;
  }

  function renderCollections(groups, view) {
    if (!groups.length) return;

    elements.inventoryList.innerHTML = groups.map(([name, rows], index) => {
      const panelId = `inventory-panel-${view}-${index}`;
      const expanded = expandedCollections[view].has(name);
      const details = `${rows.length} ${rows.length === 1 ? "item" : "items"}`;

      return `
        <section class="collection">
          <button class="collection-toggle" type="button" aria-expanded="${expanded}" aria-controls="${panelId}">
            <span class="collection-chevron" aria-hidden="true"></span>
            <span class="collection-name">${escapeHtml(name)}</span>
            <span class="collection-details">${details}</span>
          </button>
          <div class="collection-content" id="${panelId}"${expanded ? "" : " hidden"}>
            ${renderTable(rows, view)}
          </div>
        </section>
      `;
    }).join("");

    elements.inventoryList.querySelectorAll(".collection-toggle").forEach((button, index) => {
      button.addEventListener("click", () => {
        const expanded = button.getAttribute("aria-expanded") === "true";
        const key = groups[index][0];
        if (expanded) {
          expandedCollections[view].delete(key);
        } else {
          expandedCollections[view].add(key);
        }
        button.setAttribute("aria-expanded", String(!expanded));
        document.getElementById(button.getAttribute("aria-controls")).hidden = expanded;
      });
    });
  }

  function renderInventory() {
    const query = elements.inventorySearch.value.trim().toLowerCase();
    const sourceRows = activeView === "group" ? stockRows : godownRows;
    const rows = sourceRows.filter((row) => {
      const searchable = activeView === "group"
        ? [row.name, row.group, row.unit]
        : [row.name, row.group, row.unit, row.godown];
      return searchable.join(" ").toLowerCase().includes(query);
    });
    const groups = groupBy(rows, (row) => activeView === "group" ? row.group : row.godown);

    elements.viewTitle.textContent = activeView === "group" ? "Stock by group" : "Stock by godown";
    elements.viewDescription.textContent = activeView === "group"
      ? "Choose a group to see its stock items."
      : "Choose a godown to see the stock kept there.";
    elements.inventoryCount.textContent = activeView === "group"
      ? `${formatNumber(rows.length)} ${rows.length === 1 ? "item" : "items"} · ${formatNumber(groups.length)} ${groups.length === 1 ? "group" : "groups"}`
      : `${formatNumber(rows.length)} ${rows.length === 1 ? "stock line" : "stock lines"} · ${formatNumber(groups.length)} ${groups.length === 1 ? "godown" : "godowns"}`;

    if (!rows.length) {
      const message = query
        ? "No inventory matches your search."
        : activeView === "group"
          ? "No stock items are available yet."
          : "No godown stock is available yet.";
      elements.inventoryList.innerHTML = `<div class="empty-state">${message}</div>`;
      return;
    }

    renderCollections(groups, activeView);
  }

  function showError(message) {
    elements.errorBanner.hidden = false;
    elements.errorBanner.textContent = message;
    elements.statusDot.classList.add("error");
    elements.syncStatus.textContent = "Data unavailable";
  }

  function clearError() {
    elements.errorBanner.hidden = true;
    elements.statusDot.classList.remove("error");
  }

  function renderSummary() {
    const groups = new Set(stockRows.map((row) => row.group || "Uncategorized"));
    const godowns = new Set(godownRows.map((row) => row.godown).filter(Boolean));
    elements.summaryItems.textContent = formatNumber(stockRows.length);
    elements.summaryItemsDetail.textContent = `${formatNumber(groups.size)} active groups`;
    elements.summaryGroups.textContent = formatNumber(groups.size);
    elements.summaryGodowns.textContent = formatNumber(godowns.size);
    elements.summaryGodownsDetail.textContent =
      godowns.size === 1 ? "Storage location" : "Storage locations";
    elements.summaryLines.textContent = formatNumber(godownRows.length);
  }

  async function loadDashboard() {
    if (!apiUrl || apiUrl.includes("YOUR_")) {
      showError("Add the Apps Script /exec API URL to config.js.");
      return;
    }

    try {
      const response = await fetch(apiUrl, { cache: "no-store" });
      if (!response.ok) throw new Error(`API returned HTTP ${response.status}`);

      const data = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("The Apps Script returned an invalid response.");
      }
      if (data.ok === false || data.error) {
        throw new Error(data.error || "The Apps Script rejected the request.");
      }
      if (!data.summary || typeof data.summary !== "object" ||
          Array.isArray(data.summary) || !Array.isArray(data.stock) ||
          !Array.isArray(data.godowns)) {
        throw new Error("The API response is missing summary, stock, or godown data.");
      }

      stockRows = normalizeStock(data.stock);
      godownRows = normalizeGodowns(data.godowns);
      renderSummary();
      elements.syncedAt.textContent =
        data.summary.syncedAt || data.summary.synced_at || "Sync time unavailable";
      renderStockList();
      renderInventory();
      clearError();
      elements.syncStatus.textContent = "Connected to Tally";
    } catch (error) {
      showError(`Could not load inventory. ${error.message}`);
    }
  }

  elements.viewButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeView = button.dataset.view;
      elements.viewButtons.forEach((viewButton) => {
        const selected = viewButton === button;
        viewButton.classList.toggle("is-active", selected);
        viewButton.setAttribute("aria-pressed", String(selected));
      });
      renderInventory();
    });
  });
  elements.stockSearch.addEventListener("input", renderStockList);
  elements.inventorySearch.addEventListener("input", renderInventory);

  loadDashboard();
  window.setInterval(loadDashboard, refreshSeconds * 1000);
})();
