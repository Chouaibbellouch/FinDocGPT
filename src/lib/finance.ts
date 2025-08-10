import * as pdfjsLib from "pdfjs-dist";
// Vite worker import for pdf.js
// @ts-ignore - Vite will turn this into a Worker constructor
import PdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?worker";
import Sentiment from "sentiment";
import Fuse from "fuse.js";

pdfjsLib.GlobalWorkerOptions.workerPort = new (PdfWorker as unknown as { new (): Worker })();

export type AnalyzedDoc = {
  name: string;
  text: string;
  metrics: MetricEntry[];
  sentiment: SentimentSummary;
};

export type MetricEntry = {
  metric: "revenue" | "net_income" | "expenses" | "ebitda" | "eps" | "unknown";
  value: number;
  unit: "USD" | "M" | "B" | "%" | "units";
  sentence: string;
};

export type SentimentSummary = {
  positive: number;
  negative: number;
  neutral: number;
  score: number; // aggregated score
};

// Utilities
const MONEY = /\$?\s?([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]+)?)(\s?(million|billion|m|b))?/i;
const PCT = /([+-]?\d+(?:\.\d+)?)%/i;

export async function extractTextFromFile(file: File): Promise<string> {
  const type = file.type || "";
  const fileName = file.name.toLowerCase();
  
  try {
    if (type.includes("pdf") || fileName.endsWith(".pdf")) {
      return await extractTextFromPdf(file);
    } else if (type.includes("json") || fileName.endsWith(".json")) {
      return await extractJSONText(file);
    } else if (type.includes("csv") || fileName.endsWith(".csv")) {
      return await extractCSVText(file);
    } else {
      // Fallback: read as text with better processing
      return await extractPlainText(file);
    }
  } catch (error) {
    console.error('Error extracting text from file:', error);
    throw new Error(`Failed to extract text from ${file.name}. Error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function extractPlainText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      try {
        const result = String(reader.result || "");
        // Clean up the text for better processing
        const cleaned = result
          .replace(/\r\n/g, '\n')
          .replace(/\r/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .replace(/\s{2,}/g, ' ')
          .trim();
        resolve(cleaned);
      } catch (e) {
        reject(e);
      }
    };
    reader.readAsText(file);
  });
}

async function extractJSONText(file: File): Promise<string> {
  const text = await extractPlainText(file);
  try {
    const json = JSON.parse(text);
    // Convert JSON to readable text format, focusing on text values
    return flattenJSONToText(json);
  } catch {
    // If not valid JSON, treat as regular text
    return text;
  }
}

function flattenJSONToText(obj: any, prefix = ''): string {
  let result = '';
  
  if (typeof obj === 'string') {
    return obj + ' ';
  } else if (typeof obj === 'number') {
    return obj.toString() + ' ';
  } else if (Array.isArray(obj)) {
    obj.forEach((item, idx) => {
      result += flattenJSONToText(item, `${prefix}[${idx}]`);
    });
  } else if (obj && typeof obj === 'object') {
    Object.entries(obj).forEach(([key, value]) => {
      if (typeof value === 'string' && value.length > 10) {
        result += `${key}: ${value}\n`;
      } else {
        result += flattenJSONToText(value, `${prefix}.${key}`);
      }
    });
  }
  
  return result;
}

async function extractCSVText(file: File): Promise<string> {
  const text = await extractPlainText(file);
  const lines = text.split('\n').filter(line => line.trim());
  
  if (lines.length === 0) return '';
  
  const header = lines[0]?.split(',').map(h => h.trim().replace(/"/g, '')) || [];
  
  let result = `CSV Document with ${lines.length - 1} data rows.\nColumns: ${header.join(', ')}\n\n`;
  
  // Process sample rows to create readable text
  const sampleRows = lines.slice(1, Math.min(11, lines.length));
  sampleRows.forEach((line, idx) => {
    const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
    result += `Row ${idx + 1}:\n`;
    header.forEach((col, colIdx) => {
      if (values[colIdx] && values[colIdx] !== '') {
        result += `  ${col}: ${values[colIdx]}\n`;
      }
    });
    result += '\n';
  });
  
  if (lines.length > 11) {
    result += `... and ${lines.length - 11} more rows\n`;
  }
  
  return result;
}

async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items.map((it: any) => ("str" in it ? it.str : ""));
    fullText += strings.join(" ") + "\n";
  }
  return fullText;
}

export function analyzeSentiment(text: string): SentimentSummary {
  const sentiment = new Sentiment();
  const sentences = splitSentences(text).filter(Boolean);
  let positive = 0,
    negative = 0,
    neutral = 0,
    score = 0;
  for (const s of sentences) {
    const res = sentiment.analyze(s);
    score += res.score;
    if (res.score > 0) positive++;
    else if (res.score < 0) negative++;
    else neutral++;
  }
  return { positive, negative, neutral, score };
}

export function extractMetrics(text: string): MetricEntry[] {
  const sentences = splitSentences(text);
  const out: MetricEntry[] = [];
  for (const s of sentences) {
    const sLower = s.toLowerCase();
    let metric: MetricEntry["metric"] | null = null;
    if (/(revenue|sales)/i.test(s)) metric = "revenue";
    else if (/(net income|net profit)/i.test(s)) metric = "net_income";
    else if (/expense|operating expense|opex/i.test(s)) metric = "expenses";
    else if (/ebitda/i.test(s)) metric = "ebitda";
    else if (/eps|earnings per share/i.test(s)) metric = "eps";

    // Try money first
    const m = s.match(MONEY);
    if (m) {
      const raw = Number(m[1].replace(/,/g, ""));
      const unitLabel = (m[3] || "").toLowerCase();
      let value = raw;
      let unit: MetricEntry["unit"] = "USD";
      if (["m", "million"].includes(unitLabel)) {
        value = raw * 1_000_000;
        unit = "M";
      } else if (["b", "billion"].includes(unitLabel)) {
        value = raw * 1_000_000_000;
        unit = "B";
      }
      out.push({ metric: metric ?? "unknown", value, unit, sentence: s.trim() });
      continue;
    }
    // Then percent for EPS or generic
    const p = s.match(PCT);
    if (p && metric) {
      const value = Number(p[1]);
      out.push({ metric, value, unit: "%", sentence: s.trim() });
      continue;
    }
  }
  return out;
}

export function detectAnomalies(docs: AnalyzedDoc[]): { description: string; sentence?: string }[] {
  // Very simple diff-based anomaly: for each metric type, compare latest two values
  const anomalies: { description: string; sentence?: string }[] = [];
  const byMetric: Record<string, MetricEntry[]> = {};
  for (const d of docs) {
    for (const m of d.metrics) {
      if (!byMetric[m.metric]) byMetric[m.metric] = [];
      byMetric[m.metric].push(m);
    }
  }
  for (const [metric, arr] of Object.entries(byMetric)) {
    if (arr.length < 2) continue;
    const last = arr[arr.length - 1];
    const prev = arr[arr.length - 2];
    if (!last || !prev) continue;
    if (prev.value === 0) continue;
    const change = ((last.value - prev.value) / Math.abs(prev.value)) * 100;
    if (Math.abs(change) >= 20) {
      anomalies.push({
        description: `${metric} changed by ${change.toFixed(1)}% between the last two documents`,
        sentence: last.sentence,
      });
    }
  }
  return anomalies;
}

export async function answerQuestion(docs: AnalyzedDoc[], question: string): Promise<{ answer: string; supporting: string[] }> {
  if (!docs.length) {
    return { answer: "No documents available to analyze.", supporting: [] };
  }

  // Get all sentences and create better chunks
  const chunks = docs.flatMap((d) => createTextChunks(d.text, d.name));
  
  // Use Fuse.js for initial retrieval
  const fuse = new Fuse(chunks, { 
    keys: ['text'],
    includeScore: true, 
    threshold: 0.6,
    minMatchCharLength: 3
  });
  
  const results = fuse.search(question).slice(0, 5);
  const relevantChunks = results.map(r => r.item);
  
  // Try OpenAI for intelligent answering if API key available
  const openaiAnswer = await tryOpenAIAnswer(question, relevantChunks);
  if (openaiAnswer) {
    return openaiAnswer;
  }

  // Fallback to improved heuristic approach
  return fallbackAnswer(question, chunks);
}

async function tryOpenAIAnswer(question: string, chunks: TextChunk[]): Promise<{ answer: string; supporting: string[] } | null> {
  try {
    const { ENV } = await import('./env');
    if (!ENV.openaiApiKey) {
      console.log('No OpenAI API key available, using fallback');
      return null;
    }

    const context = chunks.map(c => `[${c.source}] ${c.text}`).join('\n\n');
    
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ENV.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: `You are a financial analyst assistant. Answer questions based on the provided document context. 
            Be concise but comprehensive. If you can't find relevant information, say so clearly.
            Focus on financial metrics, trends, and insights from the documents.`
          },
          {
            role: 'user',
            content: `Context from financial documents:\n${context}\n\nQuestion: ${question}\n\nProvide a clear answer based on the context above.`
          }
        ],
        max_tokens: 500,
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      console.error('OpenAI API error:', response.status);
      return null;
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content?.trim();
    
    if (answer) {
      return {
        answer,
        supporting: chunks.slice(0, 3).map(c => `[${c.source}] ${c.text.substring(0, 200)}...`)
      };
    }
  } catch (error) {
    console.error('OpenAI API error:', error);
  }
  
  return null;
}

function fallbackAnswer(question: string, chunks: TextChunk[]): { answer: string; supporting: string[] } {
  const qLower = question.toLowerCase();
  
  // Enhanced keyword matching
  const keywordGroups = [
    { keywords: ['revenue', 'sales', 'income', 'earnings'], weight: 3 },
    { keywords: ['profit', 'margin', 'ebitda'], weight: 3 },
    { keywords: ['cash', 'flow', 'liquidity'], weight: 2 },
    { keywords: ['debt', 'liability', 'leverage'], weight: 2 },
    { keywords: ['growth', 'increase', 'decrease'], weight: 2 },
    { keywords: ['risk', 'risks', 'challenge'], weight: 2 },
    { keywords: ['guidance', 'forecast', 'outlook'], weight: 2 },
    { keywords: ['quarter', 'quarterly', 'annual'], weight: 1 },
  ];

  // Score chunks based on relevance
  const scoredChunks = chunks.map(chunk => {
    let score = 0;
    const text = chunk.text.toLowerCase();
    
    // Keyword matching with weights
    keywordGroups.forEach(group => {
      const questionHasKeyword = group.keywords.some(kw => qLower.includes(kw));
      const textHasKeyword = group.keywords.some(kw => text.includes(kw));
      
      if (questionHasKeyword && textHasKeyword) {
        score += group.weight;
      }
    });

    // Number/percentage matching (important for financial data)
    const numberMatches = text.match(/\$?[\d,]+\.?\d*[%]?|\d+\.?\d*%/g) || [];
    if (numberMatches.length > 0 && (qLower.includes('how much') || qLower.includes('what') || qLower.includes('amount'))) {
      score += 2;
    }

    return { chunk, score };
  });

  // Sort by score and get top candidates
  const topChunks = scoredChunks
    .filter(sc => sc.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(sc => sc.chunk);

  if (topChunks.length === 0) {
    return {
      answer: "I couldn't find relevant information to answer your question. Try rephrasing or asking about specific financial metrics like revenue, profit, or cash flow.",
      supporting: []
    };
  }

  // Create a comprehensive answer from top chunks
  const answer = topChunks[0].text;
  const supporting = topChunks.map(c => `[${c.source}] ${c.text}`);

  return { answer, supporting };
}

interface TextChunk {
  text: string;
  source: string;
}

function createTextChunks(text: string, source: string): TextChunk[] {
  // Better sentence splitting that preserves financial context
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z])/)
    .map(s => s.trim())
    .filter(s => s.length > 20); // Filter out very short sentences

  // Group sentences into meaningful chunks (2-3 sentences each)
  const chunks: TextChunk[] = [];
  for (let i = 0; i < sentences.length; i += 2) {
    const chunkText = sentences.slice(i, i + 3).join(' ');
    if (chunkText.trim()) {
      chunks.push({ text: chunkText, source });
    }
  }

  return chunks;
}

function isRelevantSentence(q: string, s: string) {
  const keys = [
    ["revenue", "sales"],
    ["net income", "net profit"],
    ["eps", "earnings per share"],
    ["ebitda"],
    ["expense", "opex"],
    ["guidance"],
    ["risk", "risks"],
  ];
  return keys.some((alts) => alts.some((k) => q.includes(k) && s.includes(k)));
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
