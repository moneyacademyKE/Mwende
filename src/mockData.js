// src/mockData.js

// Generate a high-fidelity SVG invoice as a base64 Data URL
function generateSvgInvoice(vendor, invoiceNo, date, amount, items) {
  const itemLines = items.map((item, index) => `
    <text x="50" y="${280 + index * 25}" font-family="Helvetica, Arial" font-size="14" fill="#4b5563">${item.name}</text>
    <text x="350" y="${280 + index * 25}" font-family="Helvetica, Arial" font-size="14" fill="#4b5563" text-anchor="end">${item.qty}</text>
    <text x="450" y="${280 + index * 25}" font-family="Helvetica, Arial" font-size="14" fill="#4b5563" text-anchor="end">$${item.rate.toFixed(2)}</text>
    <text x="550" y="${280 + index * 25}" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#1f2937" text-anchor="end">$${item.total.toFixed(2)}</text>
  `).join("");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="100%" height="100%">
      <!-- Background Card -->
      <rect width="600" height="800" rx="16" fill="#ffffff" filter="drop-shadow(0 4px 6px rgba(0, 0, 0, 0.05))" />
      <rect width="600" height="15" fill="#003366" />
      
      <!-- Logo & Header -->
      <text x="50" y="70" font-family="Helvetica, Arial" font-size="22" font-weight="bold" fill="#003366">${vendor}</text>
      <text x="550" y="70" font-family="Helvetica, Arial" font-size="24" font-weight="bold" fill="#9ca3af" text-anchor="end">INVOICE</text>
      
      <!-- Meta Details -->
      <text x="50" y="120" font-family="Helvetica, Arial" font-size="12" fill="#9ca3af">FROM</text>
      <text x="50" y="140" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#4b5563">${vendor} Ltd.</text>
      <text x="50" y="158" font-family="Helvetica, Arial" font-size="12" fill="#4b5563">finance@${vendor.toLowerCase().replace(/\s+/g, "")}.com</text>
      
      <text x="350" y="120" font-family="Helvetica, Arial" font-size="12" fill="#9ca3af">TO</text>
      <text x="350" y="140" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#4b5563">Mwende Enterprises</text>
      <text x="350" y="158" font-family="Helvetica, Arial" font-size="12" fill="#4b5563">Nairobi, Kenya</text>
      
      <line x1="50" y1="190" x2="550" y2="190" stroke="#f3f4f6" stroke-width="2" />
      
      <!-- Invoice Info -->
      <text x="50" y="220" font-family="Helvetica, Arial" font-size="12" fill="#9ca3af">INVOICE NO.</text>
      <text x="50" y="240" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#1f2937">${invoiceNo}</text>
      
      <text x="250" y="220" font-family="Helvetica, Arial" font-size="12" fill="#9ca3af">DATE</text>
      <text x="250" y="240" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#1f2937">${date}</text>
      
      <text x="450" y="220" font-family="Helvetica, Arial" font-size="12" fill="#9ca3af">DUE DATE</text>
      <text x="450" y="240" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#1f2937">${date}</text>
      
      <line x1="50" y1="260" x2="550" y2="260" stroke="#003366" stroke-width="2" />
      
      <!-- Table Headers -->
      <text x="50" y="275" font-family="Helvetica, Arial" font-size="11" font-weight="bold" fill="#003366">DESCRIPTION</text>
      <text x="350" y="275" font-family="Helvetica, Arial" font-size="11" font-weight="bold" fill="#003366" text-anchor="end">QTY</text>
      <text x="450" y="275" font-family="Helvetica, Arial" font-size="11" font-weight="bold" fill="#003366" text-anchor="end">RATE</text>
      <text x="550" y="275" font-family="Helvetica, Arial" font-size="11" font-weight="bold" fill="#003366" text-anchor="end">TOTAL</text>
      
      <!-- Table Rows -->
      ${itemLines}
      
      <!-- Divider -->
      <line x1="50" y1="450" x2="550" y2="450" stroke="#f3f4f6" stroke-width="2" />
      
      <!-- Total Calculation -->
      <text x="350" y="490" font-family="Helvetica, Arial" font-size="14" fill="#9ca3af">Subtotal</text>
      <text x="550" y="490" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#4b5563" text-anchor="end">$${amount.toFixed(2)}</text>
      
      <text x="350" y="515" font-family="Helvetica, Arial" font-size="14" fill="#9ca3af">Tax (VAT 0%)</text>
      <text x="550" y="515" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#4b5563" text-anchor="end">$0.00</text>
      
      <rect x="330" y="535" width="230" height="40" rx="8" fill="#f5f8fa" />
      <text x="350" y="560" font-family="Helvetica, Arial" font-size="14" font-weight="bold" fill="#003366">Total Due</text>
      <text x="550" y="560" font-family="Helvetica, Arial" font-size="16" font-weight="bold" fill="#003366" text-anchor="end">$${amount.toFixed(2)}</text>
      
      <!-- Terms -->
      <text x="50" y="650" font-family="Helvetica, Arial" font-size="12" font-weight="bold" fill="#4b5563">Terms &amp; Conditions</text>
      <text x="50" y="670" font-family="Helvetica, Arial" font-size="11" fill="#9ca3af">Please pay within 30 days of the invoice date.</text>
      <text x="50" y="685" font-family="Helvetica, Arial" font-size="11" fill="#9ca3af">Bank: Standard Chartered, Account: 01092837492-KES</text>
      
      <!-- Footer Note -->
      <text x="300" y="750" font-family="Helvetica, Arial" font-size="12" fill="#9ca3af" text-anchor="middle">Thank you for your business!</text>
    </svg>
  `;
  return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
}

// Exportable Mock Documents
export const mockDocuments = [
  {
    id: "aws-invoice",
    fileName: "aws_invoice_june_2025.pdf",
    vendor: "Amazon Web Services",
    date: "2025-06-05",
    amount: 542.20,
    dataUrl: generateSvgInvoice("Amazon Web Services", "INV-AWS-85929", "2025-06-05", 542.20, [
      { name: "EC2 Cloud Compute Service", qty: 1, rate: 320.10, total: 320.10 },
      { name: "S3 Secure File Storage", qty: 1, rate: 45.50, total: 45.50 },
      { name: "RDS Database Instance", qty: 1, rate: 176.60, total: 176.60 }
    ])
  },
  {
    id: "apex-rent",
    fileName: "apex_office_rent_june_2025.pdf",
    vendor: "Apex Properties",
    date: "2025-06-01",
    amount: 1200.00,
    dataUrl: generateSvgInvoice("Apex Properties", "REC-APX-00482", "2025-06-01", 1200.00, [
      { name: "Monthly Office Rent - Suite 402", qty: 1, rate: 1200.00, total: 1200.00 }
    ])
  },
  {
    id: "apple-macbook",
    fileName: "apple_equipment_macbook.pdf",
    vendor: "Apple Store",
    date: "2025-05-18",
    amount: 2499.00,
    dataUrl: generateSvgInvoice("Apple Store", "INV-APL-82949", "2025-05-18", 2499.00, [
      { name: "MacBook Pro 14-inch M3 Max (36GB/1TB)", qty: 1, rate: 2499.00, total: 2499.00 }
    ])
  },
  {
    id: "mwende-consultants",
    fileName: "mwende_consultancy_june.pdf",
    vendor: "Mwende Consultants",
    date: "2025-06-07",
    amount: 3500.00,
    dataUrl: generateSvgInvoice("Mwende Consultants", "INV-MWN-00109", "2025-06-07", 3500.00, [
      { name: "SaaS Database Architecture Consulting", qty: 1, rate: 3500.00, total: 3500.00 }
    ])
  }
];

// Helper to convert base64 Data URL to a File object for uploads
export function dataUrlToFile(dataUrl, fileName) {
  const arr = dataUrl.split(",");
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], fileName, { type: mime });
}

// Seed Transactions to load into D1 database
export const seedTransactions = [
  // ==================== FY 2024 (Comparative Year) ====================
  {
    tx: {
      date: "2024-01-01",
      description: "Equity Capital Injection",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "cash", debit: 5000000, credit: 0 }, // $50,000.00
      { account_id: "share_capital", debit: 0, credit: 5000000 }
    ]
  },
  {
    tx: {
      date: "2024-01-15",
      description: "Annual Office Space Lease Paid",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "rent_expense", debit: 1200000, credit: 0 }, // $12,000.00
      { account_id: "cash", debit: 0, credit: 1200000 }
    ]
  },
  {
    tx: {
      date: "2024-06-30",
      description: "Mid-Year Enterprise SaaS Contract",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "cash", debit: 3500000, credit: 0 }, // $35,000.00
      { account_id: "receivables", debit: 1000000, credit: 0 }, // $10,000.00
      { account_id: "revenue", debit: 0, credit: 4500000 } // $45,000.00
    ]
  },
  {
    tx: {
      date: "2024-11-20",
      description: "AWS Cloud Infrastructure - FY24",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "software_expense", debit: 500000, credit: 0 }, // $5,000.00
      { account_id: "cash", debit: 0, credit: 500000 }
    ]
  },
  {
    tx: {
      date: "2024-12-10",
      description: "Office Utilities - Water &amp; Electricity",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "utilities_expense", debit: 300000, credit: 0 }, // $3,000.00
      { account_id: "cash", debit: 0, credit: 300000 }
    ]
  },
  {
    tx: {
      date: "2024-12-31",
      description: "Income Tax Provision FY2024",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "tax_expense", debit: 500000, credit: 0 }, // $5,000.00
      { account_id: "tax_payable", debit: 0, credit: 500000 }
    ]
  },

  // ==================== FY 2025 (Current Year) ====================
  {
    tx: {
      date: "2025-01-01",
      description: "Long-Term Expansion Loan Received",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "cash", debit: 1500000, credit: 0 }, // $15,000.00
      { account_id: "loans", debit: 0, credit: 1500000 }
    ]
  },
  {
    tx: {
      date: "2025-01-15",
      description: "Purchase of Server Rack Equipment",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "equipment", debit: 600000, credit: 0 }, // $6,000.00
      { account_id: "cash", debit: 0, credit: 600000 }
    ]
  },
  {
    tx: {
      date: "2025-02-01",
      description: "SaaS Sales Contract - Acme Corp",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "receivables", debit: 6000000, credit: 0 }, // $60,000.00
      { account_id: "revenue", debit: 0, credit: 6000000 }
    ]
  },
  {
    tx: {
      date: "2025-03-10",
      description: "SaaS Subscription Payment Received",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "cash", debit: 5000000, credit: 0 }, // $50,000.00
      { account_id: "receivables", debit: 0, credit: 5000000 }
    ]
  },
  {
    tx: {
      date: "2025-06-01",
      description: "Rent Payment Suite 402 - Paid Cash",
      file_url: "/api/documents/apex-rent",
      file_name: "apex_office_rent_june_2025.pdf"
    },
    lines: [
      { account_id: "rent_expense", debit: 150000, credit: 0 }, // $1,500.00
      { account_id: "cash", debit: 0, credit: 150000 }
    ]
  },
  {
    tx: {
      date: "2025-10-15",
      description: "IT Software Subscriptions (GitHub/Slack/Google)",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "software_expense", debit: 400000, credit: 0 }, // $4,000.00
      { account_id: "cash", debit: 0, credit: 400000 }
    ]
  },
  {
    tx: {
      date: "2025-12-31",
      description: "FY2025 Equipment Depreciation Charge",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "depreciation_expense", debit: 120000, credit: 0 }, // $1,200.00
      { account_id: "equipment", debit: 0, credit: 120000 }
    ]
  },
  {
    tx: {
      date: "2025-12-31",
      description: "Income Tax Provision FY2025",
      file_url: null,
      file_name: null
    },
    lines: [
      { account_id: "tax_expense", debit: 800000, credit: 0 }, // $8,000.00
      { account_id: "tax_payable", debit: 0, credit: 800000 }
    ]
  }
];
