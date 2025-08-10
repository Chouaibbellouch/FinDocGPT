import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import {
  AnalyzedDoc,
  analyzeSentiment,
  answerQuestion,
  detectAnomalies,
  extractMetrics,
  extractTextFromFile,
} from "@/lib/finance";
import { PieChart, Pie, Cell, Tooltip as ReTooltip, ResponsiveContainer, Legend } from "recharts";
import { Upload, HelpCircle, PieChart as PieChartIcon, AlertTriangle, CheckCircle2 } from "lucide-react";

const COLORS = ["hsl(var(--positive))", "hsl(var(--negative))", "hsl(var(--neutral-strong))"];

const Analyze = () => {
  const { toast } = useToast();
  const [, setFiles] = useState<File[]>([]);
  const [docs, setDocs] = useState<AnalyzedDoc[]>([]);
  const [loading, setLoading] = useState(false);

  const [question, setQuestion] = useState("");
  const [qa, setQa] = useState<{ answer: string; supporting: string[] } | null>(null);

  useEffect(() => {
    document.title = "FinDocGPT – Insights & Analysis";
  }, []);

  const onFilesChange = async (newFiles: FileList | null) => {
    if (!newFiles || newFiles.length === 0) return;
    const list = Array.from(newFiles);
    setFiles(list);
    setLoading(true);
    try {
      const analyzed: AnalyzedDoc[] = [];
      for (const f of list) {
        const text = await extractTextFromFile(f);
        const sentiment = analyzeSentiment(text);
        const metrics = extractMetrics(text);
        analyzed.push({ name: f.name, text, sentiment, metrics });
      }
      setDocs(analyzed);
      // Store analysis results for use in other stages
      localStorage.setItem('finDocGPT_analysis', JSON.stringify({
        docs: analyzed,
        timestamp: Date.now(),
        summary: {
          totalDocs: analyzed.length,
          averageSentiment: analyzed.reduce((acc, doc) => acc + doc.sentiment.score, 0) / analyzed.length,
          totalMetrics: analyzed.reduce((acc, doc) => acc + doc.metrics.length, 0)
        }
      }));
      toast({ title: "Documents processed", description: `${analyzed.length} file(s) analyzed.` });
    } catch (e: any) {
      toast({ title: "Failed to process files", description: e?.message ?? String(e) });
    } finally {
      setLoading(false);
    }
  };

  const onAsk = async () => {
    if (!docs.length) {
      toast({ title: "Upload documents first", description: "Please add at least one file." });
      return;
    }
    if (!question.trim()) return;
    
    setLoading(true);
    try {
      const res = await answerQuestion(docs, question.trim());
      setQa(res);
    } catch (error) {
      toast({ 
        title: "Error processing question", 
        description: "Please try again or rephrase your question." 
      });
      console.error('Question processing error:', error);
    } finally {
      setLoading(false);
    }
  };

  const sentimentData = useMemo(() => {
    const total = docs.reduce(
      (acc, d) => {
        acc.positive += d.sentiment.positive;
        acc.negative += d.sentiment.negative;
        acc.neutral += d.sentiment.neutral;
        return acc;
      },
      { positive: 0, negative: 0, neutral: 0 }
    );
    return [
      { name: "Positive", value: total.positive },
      { name: "Negative", value: total.negative },
      { name: "Neutral", value: total.neutral },
    ];
  }, [docs]);

  const anomalies = useMemo(() => detectAnomalies(docs), [docs]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-gradient-to-r from-background to-muted/40">
        <div className="container mx-auto px-4 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold font-display tracking-tight">FinDocGPT – Insights & Analysis</h1>
            <p className="text-sm text-muted-foreground">Local-only processing • Upload PDFs or text and ask finance questions</p>
          </div>
          <nav className="flex items-center gap-2">
            <Link to="/">
              <Button variant="ghost">Home</Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 grid gap-6">
        <section>
          <Card className="animate-fade-in">
            <CardHeader>
              <CardTitle>
                <div className="flex items-center gap-2">
                  <Upload className="h-4 w-4 text-muted-foreground" />
                  <span>Upload financial documents (PDF or text)</span>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Input type="file" multiple accept=".pdf,.txt,.md,.csv,.json" onChange={(e) => onFilesChange(e.target.files)} />
              <div className="text-sm text-muted-foreground space-y-1">
                <p>✅ Supported: PDF, TXT, CSV, JSON, MD files</p>
                <p>🔒 Files are processed locally in your browser. No data leaves your device.</p>
                <p>💡 Best for: Financial reports, earnings statements, SEC filings, research notes</p>
              </div>
              {docs.length > 0 && (
                <div className="text-xs text-muted-foreground">
                  <Badge variant="secondary">{docs.length} file(s) ready</Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        <section className="grid gap-4 md:grid-cols-3 animate-fade-in">
          <Card className="md:col-span-2 animate-fade-in">
            <CardHeader>
              <CardTitle>
                <div className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-muted-foreground" />
                  <span>Ask questions</span>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <div className="flex gap-2">
                <Input
                  placeholder="e.g., What was the quarterly revenue? What are key risks?"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onAsk()}
                />
                <Button onClick={onAsk} disabled={loading || !question.trim()}>
                  {loading ? "Processing..." : "Ask"}
                </Button>
              </div>
              {docs.length > 0 && !qa && (
                <div className="grid gap-2">
                  <div className="text-xs font-medium text-muted-foreground">💡 Try asking:</div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      "What was the revenue?",
                      "What are the main risks?",
                      "How much profit was made?",
                      "What's the company's guidance?",
                      "Any unusual expenses?"
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        onClick={() => setQuestion(suggestion)}
                        className="text-xs px-2 py-1 bg-muted hover:bg-muted/80 rounded border text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {loading && (
                <div className="grid gap-2 animate-pulse">
                  <div className="text-sm text-muted-foreground">🤖 Analyzing documents...</div>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-5/6" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              )}
              {qa && (
                <div className="grid gap-3 p-4 bg-muted/20 rounded-lg border">
                  <div className="text-sm">
                    <div className="font-medium text-green-700 dark:text-green-400 mb-2">💡 Answer:</div>
                    <div className="leading-relaxed">{qa.answer}</div>
                  </div>
                  {qa.supporting.length > 0 && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                        📄 View supporting evidence ({qa.supporting.length} sources)
                      </summary>
                      <div className="mt-3 space-y-2">
                        {qa.supporting.map((s, i) => (
                          <div key={i} className="text-muted-foreground bg-background p-3 rounded border-l-2 border-muted">
                            <div className="text-xs font-medium mb-1">Source {i + 1}:</div>
                            <div className="text-sm">{s}</div>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="animate-fade-in">
            <CardHeader>
              <CardTitle>
                <div className="flex items-center gap-2">
                  <PieChartIcon className="h-4 w-4 text-muted-foreground" />
                  <span>Overall sentiment</span>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div style={{ height: 260 }} className="animate-fade-in">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sentimentData} dataKey="value" nameKey="name" outerRadius={84} innerRadius={48}>
                      {sentimentData.map((_, i) => (
                        <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <ReTooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 flex items-center justify-center gap-3 text-sm">
                <Badge variant="secondary" className="gap-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-[hsl(var(--positive))]" />
                  <span className="text-[hsl(var(--positive))]">Positive</span>
                  <span className="text-muted-foreground">{sentimentData[0]?.value ?? 0}</span>
                </Badge>
                <Badge variant="secondary" className="gap-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-[hsl(var(--negative))]" />
                  <span className="text-[hsl(var(--negative))]">Negative</span>
                  <span className="text-muted-foreground">{sentimentData[1]?.value ?? 0}</span>
                </Badge>
                <Badge variant="secondary" className="gap-2">
                  <span className="inline-block h-2 w-2 rounded-full bg-[hsl(var(--neutral-strong))]" />
                  <span className="text-[hsl(var(--neutral-strong))]">Neutral</span>
                  <span className="text-muted-foreground">{sentimentData[2]?.value ?? 0}</span>
                </Badge>
              </div>
            </CardContent>
          </Card>
        </section>

        <section>
          <Card className="animate-fade-in">
            <CardHeader>
              <CardTitle>
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-muted-foreground" />
                  <span>Anomaly detection</span>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {anomalies.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-[hsl(var(--positive))]" />
                  <span>No significant anomalies detected yet.</span>
                </div>
              ) : (
                <ul className="list-disc pl-5 space-y-2 text-sm">
                  {anomalies.map((a, i) => (
                    <li key={i}>
                      <div>{a.description}</div>
                      {a.sentence && <div className="text-muted-foreground">{a.sentence}</div>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>

      </main>

      <footer className="border-t border-border">
        <div className="container mx-auto px-4 py-6 text-sm text-muted-foreground">
          Built for AkashX.ai – Stage 1 (Local only). No data leaves your device.
        </div>
      </footer>
    </div>
  );
};


export default Analyze;
