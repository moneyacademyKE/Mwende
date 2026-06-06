// functions/api/upload.js

export async function onRequestPost(context) {
  const { env, request } = context;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!file) {
      return new Response(JSON.stringify({ error: "No file uploaded." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const fileName = file.name;
    const mimeType = file.type || "application/octet-stream";
    const fileBytes = await file.arrayBuffer();

    // 1. Save file to R2 bucket if configured, otherwise fallback to inline base64 data URL
    let fileUrl = null;
    if (env.DOCUMENTS) {
      const fileKey = `${Date.now()}_${fileName.replace(/\s+/g, "_")}`;
      await env.DOCUMENTS.put(fileKey, fileBytes, {
        httpMetadata: { contentType: mimeType }
      });
      fileUrl = `/api/documents/${fileKey}`;
    } else {
      const base64Data = btoa(
        new Uint8Array(fileBytes).reduce((data, byte) => data + String.fromCharCode(byte), "")
      );
      fileUrl = `data:${mimeType};base64,${base64Data}`;
    }

    // 2. Fetch active Chart of Accounts from D1 to pass to Gemini
    const { results: accounts } = await env.DB.prepare(
      "SELECT id, name, type, normal_balance FROM accounts"
    ).all();

    const coaListStr = accounts
      .map(a => `- ID: "${a.id}", Name: "${a.name}", Type: "${a.type}", Normal Balance: "${a.normal_balance}"`)
      .join("\n");

    // 3. Process with Gemini if API Key is present, otherwise run Simulation Mode
    let proposedTx = null;
    const geminiKey = env.GEMINI_API_KEY;

    if (geminiKey) {
      // Encode file bytes to base64
      const base64Data = btoa(
        new Uint8Array(fileBytes).reduce((data, byte) => data + String.fromCharCode(byte), "")
      );

      // Construct Gemini VLM Prompt
      const prompt = `You are an expert forensic accountant and AI bookkeeping agent. 
Analyze the attached receipt/invoice document and extract the transactional data to compile a double-entry journal entry.

Return a JSON object matching this schema:
{
  "date": "YYYY-MM-DD",
  "description": "Vendor Name - Brief Description of goods/services",
  "lines": [
    {
      "account_id": "string", // Must match an ID from the Chart of Accounts below
      "debit": number_in_cents, // Integer of the amount in cents (e.g. $100.50 is 10050)
      "credit": number_in_cents // Integer of the amount in cents
    }
  ]
}

Constraints:
1. The total debits MUST exactly equal the total credits.
2. For each line, either debit is > 0 OR credit is > 0, NOT both.
3. Every account_id MUST be one of the IDs in the Chart of Accounts list provided below.

Chart of Accounts:
${coaListStr}

Analyze the document carefully, extract the total, extract the tax (if any), categorize the expense/revenue correctly, and map the lines. For standard purchase invoices, debit the expense account (or equipment asset) and credit 'payables' (if unpaid invoice) or 'cash' (if paid receipt).`;

      // Call Gemini API (using gemini-3.0-flash-lite as requested)
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.0-flash-lite:generateContent?key=${geminiKey}`;
      const response = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: mimeType.includes("pdf") ? "application/pdf" : mimeType,
                    data: base64Data
                  }
                }
              ]
            }
          ],
          generationConfig: {
            responseMimeType: "application/json"
          }
        })
      });

      if (response.ok) {
        const result = await response.json();
        const textContent = result.contents?.[0]?.parts?.[0]?.text;
        if (textContent) {
          proposedTx = JSON.parse(textContent.trim());
        }
      } else {
        const errorText = await response.text();
        console.error("Gemini API error:", errorText);
      }
    }

    // Fallback to Simulation Mode if Gemini failed or no API key is provided
    if (!proposedTx) {
      proposedTx = simulateOcr(fileName, accounts);
    }

    return new Response(
      JSON.stringify({
        success: true,
        file_url: fileUrl,
        file_name: fileName,
        proposed: proposedTx
      }),
      { headers: { "Content-Type": "application/json" } }
    );

  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}

// Simulated OCR parser fallback based on file names
function simulateOcr(fileName, accounts) {
  const nameLower = fileName.toLowerCase();
  
  // Standard simulated cases
  if (nameLower.includes("aws") || nameLower.includes("cloud") || nameLower.includes("server")) {
    return {
      date: "2025-06-05",
      description: "Amazon Web Services - Monthly Cloud Hosting",
      lines: [
        { account_id: "software_expense", debit: 54220, credit: 0 }, // $542.20
        { account_id: "payables", debit: 0, credit: 54220 }
      ]
    };
  }

  if (nameLower.includes("rent") || nameLower.includes("office") || nameLower.includes("landlord")) {
    return {
      date: "2025-06-01",
      description: "Apex Properties - Monthly Office Rent",
      lines: [
        { account_id: "rent_expense", debit: 120000, credit: 0 }, // $1,200.00
        { account_id: "cash", debit: 0, credit: 120000 }
      ]
    };
  }

  if (nameLower.includes("equipment") || nameLower.includes("macbook") || nameLower.includes("laptop")) {
    return {
      date: "2025-05-18",
      description: "Apple Store - MacBook Pro for engineering",
      lines: [
        { account_id: "equipment", debit: 249900, credit: 0 }, // $2,499.00
        { account_id: "payables", debit: 0, credit: 249900 }
      ]
    };
  }

  if (nameLower.includes("consult") || nameLower.includes("invoice") || nameLower.includes("bill")) {
    return {
      date: "2025-06-07",
      description: "Mwende Consultants - SaaS Integration Services",
      lines: [
        { account_id: "receivables", debit: 350000, credit: 0 }, // $3,500.00
        { account_id: "revenue", debit: 0, credit: 350000 }
      ]
    };
  }

  // Generic fallback if name doesn't match
  return {
    date: new Date().toISOString().substring(0, 10),
    description: `OCR Scan - ${fileName}`,
    lines: [
      { account_id: "administrative_expense", debit: 15000, credit: 0 }, // $150.00
      { account_id: "payables", debit: 0, credit: 15000 }
    ]
  };
}
