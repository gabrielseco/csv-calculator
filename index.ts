#!/usr/bin/env bun

const csvFilePath = process.argv[2];
const startDateArg = process.argv[3];
const endDateArg = process.argv[4];

if (!csvFilePath) {
  console.error("Usage: bun start <path-to-csv-file> [start-date] [end-date]");
  console.error("Example: bun start data.csv");
  console.error("Example: bun start data.csv 2025-10-01 2025-10-31");
  console.error("\nDates should be in YYYY-MM-DD format");
  process.exit(1);
}

// Parse date range if provided
let startDate: Date | null = null;
let endDate: Date | null = null;

if (startDateArg) {
  startDate = new Date(startDateArg);
  if (isNaN(startDate.getTime())) {
    console.error(`Error: Invalid start date "${startDateArg}". Use YYYY-MM-DD format`);
    process.exit(1);
  }
}

if (endDateArg) {
  endDate = new Date(endDateArg);
  endDate.setHours(23, 59, 59, 999); // Set to end of day
  if (isNaN(endDate.getTime())) {
    console.error(`Error: Invalid end date "${endDateArg}". Use YYYY-MM-DD format`);
    process.exit(1);
  }
}

if (startDate && endDate && startDate > endDate) {
  console.error("Error: Start date must be before end date");
  process.exit(1);
}

// Read the CSV file
const file = Bun.file(csvFilePath);

// Check if file exists
if (!(await file.exists())) {
  console.error(`Error: File "${csvFilePath}" not found`);
  process.exit(1);
}

const text = await file.text();

// Simple CSV parser that handles quoted values
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

// Parse CSV
const lines = text.trim().split("\n");
const headers = parseCSVLine(lines[0]);

// Find column indexes
const dateIndex = headers.findIndex(h => h.trim().toLowerCase() === "date");
const kindIndex = headers.findIndex(h => h.trim().toLowerCase() === "kind");
const costIndex = headers.findIndex(h => h.trim().toLowerCase() === "cost");
const modelIndex = headers.findIndex(h => h.trim().toLowerCase() === "model");

if (kindIndex === -1 || costIndex === -1) {
  console.error("Error: Could not find 'Kind' or 'Cost' columns in CSV");
  console.error("Available columns:", headers.map(h => h.trim()));
  process.exit(1);
}

console.log(`Found Kind column at index ${kindIndex} (column ${String.fromCharCode(65 + kindIndex)})`);
console.log(`Found Cost column at index ${costIndex} (column ${String.fromCharCode(65 + costIndex)})`);

if (dateIndex !== -1) {
  console.log(`Found Date column at index ${dateIndex} (column ${String.fromCharCode(65 + dateIndex)})`);
}

if (modelIndex !== -1) {
  console.log(`Found Model column at index ${modelIndex} (column ${String.fromCharCode(65 + modelIndex)})`);
}

if ((startDate || endDate) && dateIndex === -1) {
  console.error("\nWarning: Date filtering requested but no 'Date' column found in CSV");
  process.exit(1);
}

if (startDate || endDate) {
  console.log(`\nDate filter active:`);
  if (startDate) console.log(`  From: ${startDate.toISOString().split('T')[0]}`);
  if (endDate) console.log(`  To: ${endDate.toISOString().split('T')[0]}`);
}

// Calculate sum
let sum = 0;
let count = 0;
const details: { row: number; kind: string; cost: number; date?: string; model?: string }[] = [];

for (let i = 1; i < lines.length; i++) {
  const row = parseCSVLine(lines[i]);
  const kind = row[kindIndex]?.trim();
  const costStr = row[costIndex]?.trim();
  const dateStr = dateIndex !== -1 ? row[dateIndex]?.trim() : null;
  const modelStr = modelIndex !== -1 ? row[modelIndex]?.trim() : null;

  // Check if kind matches
  if (kind === "On-Demand") {
    // Check date filter if applicable
    if (dateStr && (startDate || endDate)) {
      const rowDate = new Date(dateStr);

      // Skip if date is invalid
      if (isNaN(rowDate.getTime())) {
        continue;
      }

      // Skip if outside date range
      if (startDate && rowDate < startDate) {
        continue;
      }
      if (endDate && rowDate > endDate) {
        continue;
      }
    }

    // Remove currency symbols and parse number
    const cost = parseFloat(costStr.replace(/[^0-9.-]/g, ""));
    if (!isNaN(cost)) {
      sum += cost;
      count++;
      details.push({ row: i + 1, kind, cost, date: dateStr || undefined, model: modelStr || undefined });
    }
  }
}

console.log(`\n${"=".repeat(50)}`);
console.log(`Results:`);
console.log(`${"=".repeat(50)}`);
console.log(`Found ${count} rows with Kind = "On-Demand"`);
console.log(`Total Cost: $${sum.toFixed(2)}`);
console.log(`${"=".repeat(50)}`);

// Show summary by model if available
if (details.length > 0 && details[0]?.model) {
  const modelSummary = new Map<string, { cost: number; count: number }>();

  details.forEach(({ model, cost }) => {
    if (model) {
      const existing = modelSummary.get(model) || { cost: 0, count: 0 };
      existing.cost += cost;
      existing.count += 1;
      modelSummary.set(model, existing);
    }
  });

  console.log(`\nOn-Demand costs by model:`);
  console.log(`${"=".repeat(50)}`);

  // Sort by cost (highest first)
  const sortedModels = Array.from(modelSummary.entries()).sort((a, b) => b[1].cost - a[1].cost);

  sortedModels.forEach(([model, data]) => {
    const percentage = ((data.cost / sum) * 100).toFixed(1);
    console.log(`${model}:`);
    console.log(`  Total: $${data.cost.toFixed(2)} (${percentage}% of total)`);
    console.log(`  Events: ${data.count}`);
  });
}

// Show matching rows with dates
if (details.length > 0) {
  // Group by date if dates are available
  if (details[0]?.date) {
    const groupedByDate = new Map<string, { cost: number; count: number; events: typeof details }>();

    details.forEach((detail) => {
      if (detail.date) {
        const dateOnly = new Date(detail.date).toISOString().split('T')[0];
        const existing = groupedByDate.get(dateOnly) || { cost: 0, count: 0, events: [] };
        existing.cost += detail.cost;
        existing.count += 1;
        existing.events.push(detail);
        groupedByDate.set(dateOnly, existing);
      }
    });

    // Sort by date (most recent first)
    const sortedDates = Array.from(groupedByDate.keys()).sort((a, b) => b.localeCompare(a));

    console.log(`\nOn-Demand usage by date:`);
    console.log(`${"=".repeat(50)}`);

    sortedDates.forEach((dateKey) => {
      const data = groupedByDate.get(dateKey)!;
      console.log(`\n${dateKey}:`);
      console.log(`  Total: $${data.cost.toFixed(2)} (${data.count} events)`);
      console.log(`  Events:`);
      data.events.forEach(({ date, cost, row }) => {
        const time = new Date(date!).toLocaleTimeString();
        console.log(`    ${time} - $${cost.toFixed(2)} (Row ${row})`);
      });
    });
  } else {
    console.log(`\nOn-Demand usage events:`);
    details.forEach(({ row, cost }) => {
      console.log(`  Row ${row}: $${cost.toFixed(2)}`);
    });
  }
}