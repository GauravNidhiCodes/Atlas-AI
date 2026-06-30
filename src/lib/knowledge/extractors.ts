import path from "path";
import mammoth from "mammoth";
import Papa from "papaparse";
import type { ExtractedDocument } from "./types";

async function extractPdf(buffer: Buffer): Promise<ExtractedDocument> {
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return {
      text: result.text.trim(),
      metadata: { pageCount: result.pages?.length ?? 0 },
    };
  } finally {
    await parser.destroy();
  }
}

async function extractDocx(buffer: Buffer): Promise<ExtractedDocument> {
  const result = await mammoth.extractRawText({ buffer });
  return { text: result.value.trim() };
}

function extractPlainText(buffer: Buffer): ExtractedDocument {
  return { text: buffer.toString("utf-8").trim() };
}

function extractCsv(buffer: Buffer): ExtractedDocument {
  const parsed = Papa.parse<string[]>(buffer.toString("utf-8"), {
    skipEmptyLines: true,
  });

  const rows = parsed.data as string[][];
  const lines = rows.map((row, index) => {
    if (index === 0) {
      return `Headers: ${row.join(" | ")}`;
    }
    return `Row ${index}: ${row.join(" | ")}`;
  });

  return {
    text: lines.join("\n"),
    metadata: { rowCount: rows.length },
  };
}

export async function extractTextFromFile(
  buffer: Buffer,
  mimeType: string,
  filename: string
): Promise<ExtractedDocument> {
  const ext = path.extname(filename).toLowerCase();

  if (mimeType === "application/pdf" || ext === ".pdf") {
    return extractPdf(buffer);
  }

  if (
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ext === ".docx"
  ) {
    return extractDocx(buffer);
  }

  if (mimeType.includes("csv") || ext === ".csv") {
    return extractCsv(buffer);
  }

  if (
    mimeType.startsWith("text/") ||
    ext === ".txt" ||
    ext === ".md" ||
    ext === ".markdown"
  ) {
    return extractPlainText(buffer);
  }

  throw new Error(`Unsupported file type: ${mimeType || ext}`);
}
