# CSV Calculator

A TypeScript CLI tool to calculate the sum of costs from CSV files where the "Kind" column equals "On-Demand".

## Features

- Automatically finds "Kind" and "Cost" columns (case-insensitive)
- Filters rows where Kind = "On-Demand"
- Calculates the total sum
- Handles currency symbols ($, etc.)
- Shows detailed results with row counts
- Displays sample matching rows

## Installation

```bash
bun install
```

## Usage

```bash
bun start <path-to-csv-file> [start-date] [end-date]
```

### Examples

**Calculate all On-Demand costs:**
```bash
bun start data.csv
```

**Filter by date range:**
```bash
bun start data.csv 2025-10-01 2025-10-31
```

**Filter from a start date:**
```bash
bun start data.csv 2025-10-15
```

**Filter up to an end date:**
```bash
bun start data.csv "" 2025-10-31
```

Dates should be in `YYYY-MM-DD` format.

### Expected CSV Format

Your CSV should have at least two columns:
- **Kind** (required) - The type of service
- **Cost** (required) - The cost value
- **Date** (optional) - Required only if using date filters

Example CSV:
```csv
Date,ID,Name,Kind,Description,Cost
2025-10-25T10:00:00.000Z,1,Service A,On-Demand,Example,100.50
2025-10-26T11:30:00.000Z,2,Service B,Reserved,Example,200.00
2025-10-27T09:15:00.000Z,3,Service C,On-Demand,Example,150.75
```

## Output

The script will display:
- Column locations found
- Number of matching rows
- Total cost sum
- First 5 matching rows as examples

Example output:
```
Found Kind column at index 2 (column C)
Found Cost column at index 10 (column K)
Found Date column at index 0 (column A)

Date filter active:
  From: 2025-10-01
  To: 2025-10-31

==================================================
Results:
==================================================
Found 15 rows with Kind = "On-Demand"
Total Cost: $1234.56
==================================================

First 5 matching rows:
  Row 2: $100.50
  Row 4: $150.75
  Row 7: $200.00
  Row 9: $175.25
  Row 12: $95.00
  ... and 10 more
```

## Development

Run with auto-reload on file changes:

```bash
bun run dev <path-to-csv-file>
```

## Requirements

- [Bun](https://bun.sh) v1.0 or higher

This project was created using `bun init` in bun v1.2.23. [Bun](https://bun.com) is a fast all-in-one JavaScript runtime.
