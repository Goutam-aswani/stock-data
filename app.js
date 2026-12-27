(function () {
  "use strict";

  const config = window.TALLY_DASHBOARD_CONFIG || {};
  const apiUrl = String(config.apiUrl || "").trim();
  const refreshSeconds = Number(config.refreshSeconds) || 30;
  let stockRows = [];

  const elements = {
    activeItems: document.getElementById("active-items"),
    totalValue: document.getElementById("total-value"),
    lowStock: document.getElementById("low-stock"),
    syncedAt: document.getElementById("synced-at"),
    syncStatus: document.getElementById("sync-status"),
    statusDot: document.getElementById("status-dot"),
    godownList: document.getElementById("godown-list"),
    godownCount: document.getElementById("godown-count"),
    stockTable: document.getElementById("stock-table"),
    search: document.getElementById("stock-search"),
    errorBanner: document.getElementById("error-banner")
  };

  function formatNumber(value) {
    const number = Number(value);
    return Number.isFinite(number)
      ? number.toLocaleString("en-IN", { maximumFractionDigits: 2 })
      : "0";
  }

  function formatCurrency(value) {
    const number = Number(value);
    return Number.isFinite(number)
      ? number.toLocaleString("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 2
        })
      : "₹0";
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

  function normalizeStock(stock) {
    if (!Array.isArray(stock)) return [];
    return stock.map((row) => {
      if (Array.isArray(row)) {
        return {
          name: row[0] || "",
          group: row[1] || "",
          qty: Number(row[2] || 0),
          unit: row[3] || "",
          value: Number(row[4] || 0)
        };
      }
      return {
        name: row.name || row.item || "",
        group: row.group || "",
        qty: Number(row.qty || row.quantity || 0),
        unit: row.unit || "",
        value: Number(row.value || 0)
      };
    });
  }

  function normalizeGodowns(godowns) {
    if (!Array.isArray(godowns)) return [];

    const totals = new Map();
    godowns.forEach((row) => {
      let name;
      let qty;
      if (Array.isArray(row)) {
        name = row[1] || "";
        qty = Number(row[2] || 0);
      } else {
        name = row.godown || row.location || row.name || "";
        qty = Number(row.qty || row.quantity || 0);
      }
      if (!name) return;
      totals.set(name, (totals.get(name) || 0) + qty);
    });
    return [...totals.entries()]
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty);
  }

  function renderStock(rows) {
    if (!rows.length) {
      elements.stockTable.innerHTML =
        '<tr><td colspan="4" class="empty-state">No stock data</td></tr>';
      return;
    }

    elements.stockTable.innerHTML = rows.map((row) => `
      <tr>
        <td>${escapeHtml(row.name)}</td>
        <td>${escapeHtml(row.group)}</td>
        <td>${formatNumber(row.qty)} ${escapeHtml(row.unit)}</td>
        <td>${formatCurrency(row.value)}</td>
      </tr>
    `).join("");
  }

  function renderGodowns(rows) {
    elements.godownCount.textContent =
      `${rows.length} ${rows.length === 1 ? "location" : "locations"}`;

    if (!rows.length) {
      elements.godownList.innerHTML =
        '<div class="empty-state">No godown data</div>';
      return;
    }

    elements.godownList.innerHTML = rows.map((row) => `
      <div class="godown-row">
        <div>
          <div class="godown-name">${escapeHtml(row.name)}</div>
        </div>
        <span class="godown-value">${formatNumber(row.qty)}</span>
      </div>
    `).join("");
  }

  function escapeHtml(value) {
    const span = document.createElement("span");
    span.textContent = String(value);
    return span.innerHTML;
  }

  function applySearch() {
    const query = elements.search.value.trim().toLowerCase();
    if (!query) {
      renderStock(stockRows);
      return;
    }
    renderStock(stockRows.filter((row) =>
      [row.name, row.group, row.unit]
        .join(" ")
        .toLowerCase()
        .includes(query)
    ));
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
      const summary = data.summary || {};
      stockRows = normalizeStock(data.stock);
      const godowns = normalizeGodowns(data.godowns);

      elements.activeItems.textContent =
        formatNumber(summary.activeItems ?? summary.active_items ?? stockRows.length);
      elements.totalValue.textContent =
        formatCurrency(summary.totalStockValue ?? summary.total_stock_value);
      elements.lowStock.textContent =
        formatNumber(summary.lowStockCount ?? summary.low_stock_count);
      elements.syncedAt.textContent =
        summary.syncedAt || summary.synced_at || "Unknown";

      renderStock(stockRows);
      renderGodowns(godowns);
      clearError();
      elements.syncStatus.textContent = "Synced from Tally";
      elements.statusDot.classList.remove("error");
    } catch (error) {
      showError(
        `Dashboard API could not be loaded. Confirm Apps Script deploys doGet() and allows Anyone access. ${error.message}`
      );
    }
  }

  elements.search.addEventListener("input", applySearch);
  loadDashboard();
  window.setInterval(loadDashboard, refreshSeconds * 1000);
})();
