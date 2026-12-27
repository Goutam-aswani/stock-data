function doPost(e) {
  try {
    const payload = JSON.parse(e.postData.contents);
    const secret = PropertiesService
      .getScriptProperties()
      .getProperty("SYNC_SECRET");

    if (!secret || payload.token !== secret) {
      return textResponse("Unauthorized");
    }

    const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    writeSheet(spreadsheet, "Summary", [
      ["Metric", "Value"],
      ["Active items", payload.summary.active_items],
      ["Total stock value", payload.summary.total_stock_value],
      ["Low stock count", payload.summary.low_stock_count],
      ["Synced at", payload.synced_at]
    ]);

    writeSheet(
      spreadsheet,
      "Stock",
      [["Name", "Group", "Qty", "Unit", "Value"]].concat(
        payload.stock.map((item) => [
          item.name,
          item.group,
          item.qty,
          item.unit,
          item.value
        ])
      )
    );

    writeSheet(
      spreadsheet,
      "Godowns",
      [["Name", "Godown", "Qty", "Unit", "Group"]].concat(payload.godowns)
    );

    return textResponse("Success");
  } catch (error) {
    console.error(error);
    return textResponse("Error: " + error.message);
  }
}

function doGet() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const summarySheet = spreadsheet.getSheetByName("Summary");
  const stockSheet = spreadsheet.getSheetByName("Stock");
  const godownSheet = spreadsheet.getSheetByName("Godowns");

  if (!summarySheet || !stockSheet || !godownSheet) {
    return jsonResponse({
      error: "Expected Summary, Stock, and Godowns sheets were not found."
    });
  }

  const stockValues = stockSheet.getDataRange().getDisplayValues();
  const godownValues = godownSheet.getDataRange().getDisplayValues();

  const stock = stockValues.slice(1).map((row) => ({
    name: row[0],
    group: row[1],
    qty: Number(row[2]) || 0,
    unit: row[3],
    value: Number(row[4]) || 0
  }));

  const godowns = godownValues.slice(1).map((row) => ({
    name: row[0],
    godown: row[1],
    qty: Number(row[2]) || 0,
    unit: row[3],
    group: row[4]
  }));

  return jsonResponse({
    summary: {
      activeItems: readSummaryValue(summarySheet, "Active items"),
      totalStockValue: readSummaryValue(summarySheet, "Total stock value"),
      lowStockCount: readSummaryValue(summarySheet, "Low stock count"),
      syncedAt: readSummaryValue(summarySheet, "Synced at")
    },
    stock: stock,
    godowns: godowns
  });
}

function readSummaryValue(summarySheet, metric) {
  const values = summarySheet.getDataRange().getDisplayValues();
  const row = values.find((entry) => entry[0] === metric);
  return row ? row[1] : "";
}

function writeSheet(spreadsheet, name, values) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  sheet.clear();
  sheet.getRange(1, 1, values.length, values[0].length).setValues(values);
  sheet.setFrozenRows(1);

  if (values.length > 1) {
    sheet.autoResizeColumns(
      1,
      Math.min(values[0].length, sheet.getMaxColumns())
    );
  }
}

function textResponse(text) {
  return ContentService
    .createTextOutput(text)
    .setMimeType(ContentService.MimeType.TEXT);
}

function jsonResponse(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
