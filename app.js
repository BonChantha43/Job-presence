const SHEET_ID = "1Xch-exM1W8MdOlGiw7vlmh94W-6ldsaWaToU_Q5OMUI";
const SHEET_NAME = "ច្បាប់ម៉ោងការងារ";

const QUERY = encodeURIComponent("select B, C, D, F, H, J, L");
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?sheet=${encodeURIComponent(SHEET_NAME)}&range=B8:L13129&tq=${QUERY}`;

let allData = [];
let filteredData = [];
let selectedNames = [];

let generationChartInstance = null;
let monthChartInstance = null;

const statusText = document.getElementById("statusText");
const tableBody = document.getElementById("tableBody");

const totalCount = document.getElementById("totalCount");
const filteredCount = document.getElementById("filteredCount");
const uniqueNameCount = document.getElementById("uniqueNameCount");
const rangeLabel = document.getElementById("rangeLabel");
const resultCount = document.getElementById("resultCount");

const nameSearchInput = document.getElementById("nameSearchInput");
const nameDropdown = document.getElementById("nameDropdown");
const selectedNamesBox = document.getElementById("selectedNames");

const dateFilter = document.getElementById("dateFilter");
const startDateFilter = document.getElementById("startDateFilter");
const endDateFilter = document.getElementById("endDateFilter");
const generationFilter = document.getElementById("generationFilter");

const resetBtn = document.getElementById("resetBtn");
const refreshBtn = document.getElementById("refreshBtn");
const exportBtn = document.getElementById("exportBtn");
const printBtn = document.getElementById("printBtn");

async function fetchSheetData() {
  try {
    setStatus("កំពុងផ្ទុកទិន្នន័យ...");
    const res = await fetch(SHEET_URL);
    const text = await res.text();

    const jsonText = text.substring(
      text.indexOf("{"),
      text.lastIndexOf("}") + 1
    );

    const json = JSON.parse(jsonText);
    const rows = json.table.rows || [];

    allData = rows
      .map((row, index) => {
        const cells = row.c || [];
        return {
          id: index + 1,
          name: getCellValue(cells, 0),
          className: getCellValue(cells, 1),
          gender: getCellValue(cells, 2),
          generation: getCellValue(cells, 3),
          leaveDateRaw: getCellValue(cells, 4),
          reason: getCellValue(cells, 5),
          duration: getCellValue(cells, 6),
        };
      })
      .filter(item => item.name || item.className || item.reason)
      .map(item => ({
        ...item,
        leaveDate: formatDate(item.leaveDateRaw),
        leaveDateISO: toISODate(item.leaveDateRaw),
      }));

    populateGenerationFilter(allData);
    applyDefaultThreeMonths();
    renderSelectedNames();
    applyFilters();

    setStatus(`បានផ្ទុកទិន្នន័យ ${allData.length} ជួរ`);
  } catch (error) {
    console.error(error);
    setStatus("មិនអាចទាញទិន្នន័យពី Google Sheet បានទេ");
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          មានបញ្ហាក្នុងការទាញទិន្នន័យ។ សូមពិនិត្យថា Google Sheet អាចមើលជា Public បាន។
        </td>
      </tr>
    `;
  }
}

function getCellValue(cells, index) {
  if (!cells[index]) return "";
  return cells[index].f || cells[index].v || "";
}

function setStatus(message) {
  statusText.textContent = message;
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!isNaN(date.getTime())) {
    return date.toLocaleDateString("en-CA");
  }
  return String(value).trim();
}

function toISODate(value) {
  if (!value) return "";

  const date = new Date(value);
  if (!isNaN(date.getTime())) {
    return date.toISOString().split("T")[0];
  }

  const text = String(value).trim();
  const parsed = new Date(text);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split("T")[0];
  }

  return "";
}

function populateGenerationFilter(data) {
  const generations = [...new Set(
    data.map(item => item.generation).filter(Boolean)
  )].sort();

  generationFilter.innerHTML = `<option value="">ទាំងអស់</option>`;

  generations.forEach(gen => {
    const option = document.createElement("option");
    option.value = gen;
    option.textContent = gen;
    generationFilter.appendChild(option);
  });
}

function getUniqueNames(data) {
  return [...new Set(
    data.map(item => String(item.name || "").trim()).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b));
}

function applyDefaultThreeMonths() {
  const maxDate = getMaxDateFromData();
  const end = maxDate || new Date();
  const start = new Date(end);
  start.setMonth(start.getMonth() - 3);

  startDateFilter.value = formatDateToInput(start);
  endDateFilter.value = formatDateToInput(end);
  dateFilter.value = "";
}

function getMaxDateFromData() {
  const validDates = allData
    .map(item => item.leaveDateISO)
    .filter(Boolean)
    .map(dateStr => new Date(dateStr))
    .filter(date => !isNaN(date.getTime()));

  if (!validDates.length) return null;

  return new Date(Math.max(...validDates));
}

function formatDateToInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isDateInRange(itemDate, startDate, endDate) {
  if (!itemDate) return false;
  if (startDate && itemDate < startDate) return false;
  if (endDate && itemDate > endDate) return false;
  return true;
}

function updateNameDropdown() {
  const keyword = nameSearchInput.value.trim().toLowerCase();
  const names = getUniqueNames(allData)
    .filter(name => !selectedNames.includes(name))
    .filter(name => !keyword || name.toLowerCase().includes(keyword))
    .slice(0, 30);

  if (!names.length) {
    nameDropdown.innerHTML = "";
    nameDropdown.classList.add("hidden");
    return;
  }

  nameDropdown.innerHTML = names
    .map(name => `<div class="name-option" data-name="${escapeHtml(name)}">${escapeHtml(name)}</div>`)
    .join("");

  nameDropdown.classList.remove("hidden");
}

function addSelectedName(name) {
  if (!name || selectedNames.includes(name)) return;
  selectedNames.push(name);
  renderSelectedNames();
  nameSearchInput.value = "";
  nameDropdown.classList.add("hidden");
  applyFilters();
}

function removeSelectedName(name) {
  selectedNames = selectedNames.filter(item => item !== name);
  renderSelectedNames();
  applyFilters();
}

function renderSelectedNames() {
  if (!selectedNames.length) {
    selectedNamesBox.innerHTML = "";
    return;
  }

  selectedNamesBox.innerHTML = selectedNames.map(name => `
    <div class="user-chip">
      <span>${escapeHtml(name)}</span>
      <button type="button" onclick="removeSelectedName('${jsEscape(name)}')">×</button>
    </div>
  `).join("");
}

function applyFilters() {
  const selectedDate = dateFilter.value;
  const startDate = startDateFilter.value;
  const endDate = endDateFilter.value;
  const selectedGeneration = generationFilter.value;

  filteredData = allData.filter(item => {
    const matchName = !selectedNames.length || selectedNames.includes(item.name);
    const matchGeneration = !selectedGeneration || item.generation === selectedGeneration;

    let matchDate = true;
    if (selectedDate) {
      matchDate = item.leaveDateISO === selectedDate;
    } else if (startDate || endDate) {
      matchDate = isDateInRange(item.leaveDateISO, startDate, endDate);
    }

    return matchName && matchGeneration && matchDate;
  });

  updateRangeLabel();
  renderStats();
  renderTable();
  renderCharts();
}

function updateRangeLabel() {
  const selectedDate = dateFilter.value;
  const startDate = startDateFilter.value;
  const endDate = endDateFilter.value;

  if (selectedDate) {
    rangeLabel.textContent = selectedDate;
    return;
  }

  if (startDate && endDate) {
    rangeLabel.textContent = `${startDate} ដល់ ${endDate}`;
    return;
  }

  if (startDate && !endDate) {
    rangeLabel.textContent = `ចាប់ពី ${startDate}`;
    return;
  }

  if (!startDate && endDate) {
    rangeLabel.textContent = `ដល់ ${endDate}`;
    return;
  }

  rangeLabel.textContent = "៣ ខែចុងក្រោយ";
}

function renderStats() {
  totalCount.textContent = allData.length;
  filteredCount.textContent = filteredData.length;
  resultCount.textContent = filteredData.length;

  const uniqueNames = [...new Set(
    filteredData.map(item => item.name).filter(Boolean)
  )];

  uniqueNameCount.textContent = uniqueNames.length;
}

function renderTable() {
  if (!filteredData.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">មិនមានទិន្នន័យត្រូវនឹងលក្ខខណ្ឌស្វែងរកទេ</td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = filteredData.map((item, index) => `
    <tr>
      <td>${index + 1}</td>
      <td><strong>${escapeHtml(item.name || "-")}</strong></td>
      <td>${escapeHtml(item.className || "-")}</td>
      <td><span class="badge">${escapeHtml(item.generation || "-")}</span></td>
      <td>${escapeHtml(item.reason || "-")}</td>
      <td>${escapeHtml(item.leaveDate || "-")}</td>
      <td>${escapeHtml(item.duration || "-")}</td>
    </tr>
  `).join("");
}

function renderCharts() {
  renderGenerationChart();
  renderMonthChart();
}

function renderGenerationChart() {
  const ctx = document.getElementById("generationChart");
  const generationMap = {};

  filteredData.forEach(item => {
    const key = item.generation || "មិនបានបញ្ជាក់";
    generationMap[key] = (generationMap[key] || 0) + 1;
  });

  if (generationChartInstance) generationChartInstance.destroy();

  generationChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: Object.keys(generationMap),
      datasets: [{
        label: "ចំនួន",
        data: Object.values(generationMap),
        backgroundColor: "#1f4ea3",
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      },
      plugins: {
        legend: {
          display: false
        }
      }
    }
  });
}

function renderMonthChart() {
  const ctx = document.getElementById("monthChart");
  const monthMap = {};

  filteredData.forEach(item => {
    if (!item.leaveDateISO) return;
    const monthKey = item.leaveDateISO.slice(0, 7);
    monthMap[monthKey] = (monthMap[monthKey] || 0) + 1;
  });

  const labels = Object.keys(monthMap).sort();
  const values = labels.map(label => monthMap[label]);

  if (monthChartInstance) monthChartInstance.destroy();

  monthChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "ចំនួន",
        data: values,
        borderColor: "#1f4ea3",
        backgroundColor: "rgba(31, 78, 163, 0.15)",
        tension: 0.3,
        fill: true
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      }
    }
  });
}

function exportToCSV() {
  if (!filteredData.length) {
    alert("មិនមានទិន្នន័យសម្រាប់ Export");
    return;
  }

  const headers = [
    "ល.រ",
    "ឈ្មោះ",
    "ថ្នាក់",
    "ជំនាន់",
    "មូលហេតុ",
    "ថ្ងៃចេញ",
    "រយៈពេលច្បាប់"
  ];

  const rows = filteredData.map((item, index) => [
    index + 1,
    item.name,
    item.className,
    item.generation,
    item.reason,
    item.leaveDate,
    item.duration
  ]);

  const csvContent = [headers, ...rows]
    .map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob(["\uFEFF" + csvContent], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "law-dashboard-data.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function printReport() {
  if (!filteredData.length) {
    alert("មិនមានទិន្នន័យសម្រាប់ Print");
    return;
  }

  const startDate = startDateFilter.value || "-";
  const endDate = endDateFilter.value || "-";
  const exactDate = dateFilter.value || "-";
  const generation = generationFilter.value || "ទាំងអស់";
  const namesText = selectedNames.length ? selectedNames.join(", ") : "ទាំងអស់";

  const uniqueNames = [...new Set(filteredData.map(item => item.name).filter(Boolean))].length;

  const reportRows = filteredData.map((item, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(item.name || "-")}</td>
      <td>${escapeHtml(item.className || "-")}</td>
      <td>${escapeHtml(item.generation || "-")}</td>
      <td>${escapeHtml(item.reason || "-")}</td>
      <td>${escapeHtml(item.leaveDate || "-")}</td>
      <td>${escapeHtml(item.duration || "-")}</td>
    </tr>
  `).join("");

  const reportHTML = `
  <!DOCTYPE html>
  <html lang="km">
  <head>
    <meta charset="UTF-8" />
    <title>PDF Report</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Khmer:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <style>
      * {
        box-sizing: border-box;
        font-family: "Noto Sans Khmer", sans-serif;
      }
      body {
        margin: 0;
        padding: 24px;
        color: #111827;
        background: #ffffff;
      }
      .report {
        width: 100%;
        border: 1px solid #d1d5db;
        padding: 20px;
      }
      .report-header {
        border-bottom: 2px solid #111827;
        padding-bottom: 12px;
        margin-bottom: 18px;
      }
      .report-header h1 {
        font-size: 24px;
        margin-bottom: 6px;
      }
      .report-header p {
        margin: 0;
        color: #4b5563;
        font-size: 14px;
      }
      .filter-box, .summary-box {
        border: 1px solid #d1d5db;
        padding: 14px;
        margin-bottom: 14px;
      }
      .filter-grid, .summary-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px 20px;
      }
      .filter-item, .summary-item {
        font-size: 14px;
        line-height: 1.8;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 10px;
        font-size: 13px;
      }
      th, td {
        border: 1px solid #d1d5db;
        padding: 8px;
        text-align: left;
      }
      th {
        background: #f3f4f6;
      }
      .footer {
        margin-top: 12px;
        font-size: 12px;
        color: #4b5563;
      }
      @page {
        size: A4 portrait;
        margin: 12mm;
      }
    </style>
  </head>
  <body>
    <div class="report">
      <div class="report-header">
        <h1>របាយការណ៍ច្បាប់ម៉ោងការងារ</h1>
        <p>LAW Dashboard Report</p>
      </div>

      <div class="filter-box">
        <div class="filter-grid">
          <div class="filter-item"><strong>ឈ្មោះដែលបានជ្រើស:</strong> ${escapeHtml(namesText)}</div>
          <div class="filter-item"><strong>មើលតាមថ្ងៃ:</strong> ${escapeHtml(exactDate)}</div>
          <div class="filter-item"><strong>ចាប់ពីថ្ងៃ:</strong> ${escapeHtml(startDate)}</div>
          <div class="filter-item"><strong>ដល់ថ្ងៃ:</strong> ${escapeHtml(endDate)}</div>
          <div class="filter-item"><strong>ជំនាន់:</strong> ${escapeHtml(generation)}</div>
          <div class="filter-item"><strong>ចំនួនលទ្ធផល:</strong> ${filteredData.length}</div>
        </div>
      </div>

      <div class="summary-box">
        <div class="summary-grid">
          <div class="summary-item"><strong>ចំនួនសរុប:</strong> ${allData.length}</div>
          <div class="summary-item"><strong>លទ្ធផលបច្ចុប្បន្ន:</strong> ${filteredData.length}</div>
          <div class="summary-item"><strong>ចំនួនឈ្មោះខុសគ្នា:</strong> ${uniqueNames}</div>
          <div class="summary-item"><strong>ថ្ងៃបោះពុម្ព:</strong> ${new Date().toLocaleString()}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>ល.រ</th>
            <th>ឈ្មោះ</th>
            <th>ថ្នាក់</th>
            <th>ជំនាន់</th>
            <th>មូលហេតុ</th>
            <th>ថ្ងៃចេញ</th>
            <th>រយៈពេលច្បាប់</th>
          </tr>
        </thead>
        <tbody>
          ${reportRows}
        </tbody>
      </table>

      <div class="footer">
        បោះពុម្ពនៅថ្ងៃទី: ${new Date().toLocaleString()}
      </div>
    </div>
  </body>
  </html>
  `;

  const printWindow = window.open("", "_blank");
  printWindow.document.open();
  printWindow.document.write(reportHTML);
  printWindow.document.close();

  setTimeout(() => {
    printWindow.focus();
    printWindow.print();
  }, 1000);
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function jsEscape(text) {
  return String(text)
    .replaceAll("\\", "\\\\")
    .replaceAll("'", "\\'");
}

nameSearchInput.addEventListener("input", updateNameDropdown);

nameSearchInput.addEventListener("focus", updateNameDropdown);

document.addEventListener("click", (event) => {
  const inside = event.target.closest(".name-select-box");
  if (!inside) {
    nameDropdown.classList.add("hidden");
  }
});

nameDropdown.addEventListener("click", (event) => {
  const option = event.target.closest(".name-option");
  if (!option) return;
  addSelectedName(option.dataset.name);
});

dateFilter.addEventListener("change", () => {
  if (dateFilter.value) {
    startDateFilter.value = "";
    endDateFilter.value = "";
  } else if (!startDateFilter.value && !endDateFilter.value) {
    applyDefaultThreeMonths();
  }
  applyFilters();
});

startDateFilter.addEventListener("change", () => {
  if (startDateFilter.value || endDateFilter.value) {
    dateFilter.value = "";
  }
  applyFilters();
});

endDateFilter.addEventListener("change", () => {
  if (startDateFilter.value || endDateFilter.value) {
    dateFilter.value = "";
  }
  applyFilters();
});

generationFilter.addEventListener("change", applyFilters);

resetBtn.addEventListener("click", () => {
  selectedNames = [];
  renderSelectedNames();
  nameSearchInput.value = "";
  generationFilter.value = "";
  dateFilter.value = "";
  applyDefaultThreeMonths();
  applyFilters();
});

refreshBtn.addEventListener("click", fetchSheetData);
exportBtn.addEventListener("click", exportToCSV);
printBtn.addEventListener("click", printReport);

fetchSheetData();