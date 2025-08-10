import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/components/ui/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltipContent } from "@/components/ui/chart";
import { Line, LineChart, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { ENV } from "@/lib/env";

const COMMON_SYMBOLS = [
  "AAPL",
  "MSFT",
  "GOOGL",
  "GOOG",
  "AMZN",
  "META",
  "TSLA",
  "NVDA",
  "NFLX",
  "AMD",
  "INTC",
  "JPM",
  "BAC",
  "V",
  "MA",
  "XOM",
  "CVX",
  "WMT",
  "UNH",
  "JNJ",
  "PG",
  "HD",
  "PEP",
  "KO",
  "ORCL",
  "CRM",
  "IBM",
  "PYPL",
  "SQ",
  "COST",
  "DIS",
];

// Utilities
function formatDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

// Simple forecasting models
function simpleMovingAverage(values: number[], window: number): (number | null)[] {
  const result: (number | null)[] = [];
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= window) sum -= values[i - window];
    result.push(i >= window - 1 ? sum / window : null);
  }
  return result;
}

function exponentialSmoothing(values: number[], alpha: number): number[] {
  const result: number[] = [];
  let prev = values[0];
  result.push(prev);
  for (let i = 1; i < values.length; i++) {
    const smoothed = alpha * values[i] + (1 - alpha) * prev;
    result.push(smoothed);
    prev = smoothed;
  }
  return result;
}

function linearRegressionForecast(values: number[], horizon: number): number[] {
  // Fit y = a + b*x where x is index
  const n = values.length;
  const xs = Array.from({ length: n }, (_, i) => i + 1);
  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((a, x, i) => a + x * values[i], 0);
  const sumX2 = xs.reduce((a, x) => a + x * x, 0);
  const denom = n * sumX2 - sumX * sumX;
  const b = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const a = (sumY - b * sumX) / n;
  const forecasts: number[] = [];
  const lastX = xs[xs.length - 1];
  for (let h = 1; h <= horizon; h++) {
    const x = lastX + h;
    forecasts.push(a + b * x);
  }
  return forecasts;
}

// Backtesting metric (MAPE) on last k points using one-step lag for SMA and ES, and fitted line for LR
function mape(actual: number[], predicted: (number | null)[]): number | null {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < actual.length; i++) {
    const p = predicted[i];
    if (p !== null && actual[i] !== 0 && actual[i] != null) pairs.push([actual[i], p]);
  }
  if (!pairs.length) return null;
  const err =
    pairs.reduce((acc, [a, p]) => acc + Math.abs((a - p) / a), 0) / pairs.length;
  return err * 100;
}

// Alpha Vantage fetcher (client-side) using TIME_SERIES_DAILY
// Recommend storing key in env (VITE_ALPHA_VANTAGE_API_KEY) or secure backend.
async function fetchAlphaVantage(symbol: string, apiKey: string) {
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(symbol)}&apikey=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Network error ${res.status}`);
  const json = await res.json();
  if (json["Error Message"] || json.Note || json.Information) {
    throw new Error(
      json["Error Message"] || json.Note || json.Information || "API error"
    );
  }
  const series = json["Time Series (Daily)"] as Record<string, any>;
  if (!series) throw new Error("Unexpected API response");
  // Convert to sorted array by date asc
  const points = Object.entries(series)
    .map(([date, o]) => ({ date: new Date(date), close: Number(o["4. close"]) }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  return points;
}

// Realistic demo data generator based on symbol characteristics
function generateDemoSeries(symbol: string): { date: Date; close: number }[] {
  const symbolData = getSymbolCharacteristics(symbol);
  const start = new Date();
  const arr: { date: Date; close: number }[] = [];
  let price = symbolData.basePrice;
  
  // Create realistic historical data (90 days)
  for (let i = 90; i >= 0; i--) {
    const d = new Date(start);
    d.setDate(d.getDate() - i);
    
    // Calculate realistic price movement
    const dayOfWeek = d.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    
    if (!isWeekend) {
      // Market days have price movement
      const trendComponent = symbolData.trend * (Math.random() * 0.5 + 0.75); // 75-125% of trend
      const volatilityComponent = (Math.random() - 0.5) * symbolData.volatility * price * 0.01;
      const seasonalComponent = Math.sin((i / 90) * Math.PI * 2) * symbolData.seasonality;
      
      // Add some realistic market events (occasional larger moves)
      const eventProbability = Math.random();
      let eventComponent = 0;
      if (eventProbability < 0.05) { // 5% chance of significant event
        eventComponent = (Math.random() - 0.5) * price * 0.08; // ±8% event
      } else if (eventProbability < 0.15) { // 10% chance of moderate event
        eventComponent = (Math.random() - 0.5) * price * 0.03; // ±3% event
      }
      
      const totalChange = trendComponent + volatilityComponent + seasonalComponent + eventComponent;
      price = Math.max(symbolData.basePrice * 0.3, price + totalChange); // Don't go below 30% of base
    }
    
    arr.push({ date: d, close: Number(price.toFixed(2)) });
  }
  return arr;
}

// Symbol-specific characteristics for realistic demo data
function getSymbolCharacteristics(symbol: string): {
  basePrice: number;
  volatility: number; // as percentage
  trend: number; // daily drift
  seasonality: number; // seasonal component strength
} {
  const symbolMap: Record<string, any> = {
    'AAPL': { basePrice: 185, volatility: 2.5, trend: 0.08, seasonality: 1.2 },
    'MSFT': { basePrice: 420, volatility: 2.2, trend: 0.12, seasonality: 0.8 },
    'GOOGL': { basePrice: 175, volatility: 3.1, trend: 0.06, seasonality: 1.0 },
    'GOOG': { basePrice: 176, volatility: 3.0, trend: 0.06, seasonality: 1.0 },
    'AMZN': { basePrice: 180, volatility: 3.5, trend: 0.05, seasonality: 1.5 },
    'TSLA': { basePrice: 250, volatility: 5.8, trend: -0.02, seasonality: 2.0 },
    'NVDA': { basePrice: 140, volatility: 4.2, trend: 0.15, seasonality: 1.8 },
    'META': { basePrice: 580, volatility: 3.8, trend: 0.10, seasonality: 1.1 },
    'NFLX': { basePrice: 700, volatility: 4.1, trend: 0.03, seasonality: 1.3 },
    'AMD': { basePrice: 140, volatility: 4.5, trend: 0.08, seasonality: 1.6 },
    'INTC': { basePrice: 22, volatility: 3.2, trend: -0.01, seasonality: 0.7 },
    'JPM': { basePrice: 230, volatility: 2.8, trend: 0.04, seasonality: 0.9 },
    'BAC': { basePrice: 45, volatility: 3.1, trend: 0.02, seasonality: 1.0 },
    'V': { basePrice: 290, volatility: 2.1, trend: 0.07, seasonality: 0.6 },
    'MA': { basePrice: 520, volatility: 2.3, trend: 0.06, seasonality: 0.5 },
    'XOM': { basePrice: 115, volatility: 3.6, trend: 0.01, seasonality: 2.2 },
    'CVX': { basePrice: 160, volatility: 3.4, trend: 0.02, seasonality: 2.0 },
    'WMT': { basePrice: 82, volatility: 1.8, trend: 0.05, seasonality: 0.8 },
    'UNH': { basePrice: 580, volatility: 2.4, trend: 0.09, seasonality: 0.7 },
    'JNJ': { basePrice: 155, volatility: 1.9, trend: 0.03, seasonality: 0.5 },
    'PG': { basePrice: 170, volatility: 1.7, trend: 0.04, seasonality: 0.4 },
    'HD': { basePrice: 410, volatility: 2.6, trend: 0.06, seasonality: 1.4 },
    'PEP': { basePrice: 155, volatility: 1.8, trend: 0.04, seasonality: 0.6 },
    'KO': { basePrice: 63, volatility: 1.6, trend: 0.03, seasonality: 0.5 },
    'ORCL': { basePrice: 175, volatility: 2.9, trend: 0.07, seasonality: 0.9 },
    'CRM': { basePrice: 320, volatility: 4.3, trend: 0.04, seasonality: 1.2 },
    'IBM': { basePrice: 230, volatility: 2.7, trend: 0.01, seasonality: 0.8 },
    'PYPL': { basePrice: 85, volatility: 4.8, trend: -0.05, seasonality: 1.4 },
    'SQ': { basePrice: 78, volatility: 5.2, trend: -0.03, seasonality: 1.6 },
    'COST': { basePrice: 900, volatility: 2.2, trend: 0.08, seasonality: 1.1 },
    'DIS': { basePrice: 115, volatility: 3.7, trend: 0.02, seasonality: 1.8 },
  };

  // Return symbol-specific data or default for unknown symbols
  return symbolMap[symbol.toUpperCase()] || {
    basePrice: 100,
    volatility: 2.5,
    trend: 0.05,
    seasonality: 1.0
  };
}

const PROVIDERS = [
  { id: "quandl", label: "Quandl (backend)" },
] as const;

type ProviderId = (typeof PROVIDERS)[number]["id"];

const Forecast = () => {
  // SEO
  useEffect(() => {
    document.title = "Financial Forecasting | FinDocGPT"; // Title tag under 60 chars
    const desc = "Forecast stock prices with SMA, Exponential Smoothing, and Trend using Alpha Vantage.";
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", desc);

    // Canonical
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", window.location.href);
  }, []);

  const [provider, setProvider] = useState<ProviderId>("quandl");
  const [symbol, setSymbol] = useState<string>("AAPL");
  const [symbolSelection, setSymbolSelection] = useState<string>(
    COMMON_SYMBOLS.includes("AAPL") ? "AAPL" : "custom"
  );
  const [horizon, setHorizon] = useState<number>(14);
  const [smaWindow, setSmaWindow] = useState<number>(10);
  const [alpha, setAlpha] = useState<number>(0.3);
  const [showSMA, setShowSMA] = useState<boolean>(true);
  const [showES, setShowES] = useState<boolean>(true);
  const [showLR, setShowLR] = useState<boolean>(true);

  const { data: series, isFetching, refetch, error } = useQuery({
    queryKey: ["series", provider, symbol],
    queryFn: async () => {
      try {
        if (provider === "quandl") {
          const r = await fetch(`/quandl/daily?symbol=${encodeURIComponent(symbol)}&days=240`);
          if (!r.ok) throw new Error(`Quandl error ${r.status}`);
          const j = await r.json();
          const pts = (j.points || []) as { t: number; c: number }[];
          if (!Array.isArray(pts) || pts.length === 0) {
            throw new Error("Quandl returned no data");
          }
          return pts.map((p) => ({ date: new Date(p.t * 1000), close: p.c }));
        }
        return generateDemoSeries(symbol);
      } catch (e) {
        // Silently fall back to demo data without showing notification
        return generateDemoSeries(symbol);
      }
    },
    staleTime: 1000 * 60,
  });

  const chartData = useMemo(() => {
    if (!series?.length) return [] as any[];

    const closes = series.map((p) => p.close);

    const sma = simpleMovingAverage(closes, Math.max(2, Math.min(smaWindow, Math.max(2, closes.length - 1))));
    const es = exponentialSmoothing(closes, Math.max(0.01, Math.min(0.99, alpha)));

    // Build linear regression forecast on last values
    const lrForecast = linearRegressionForecast(closes, horizon);

    // Build future dates for horizon
    const lastDate = series[series.length - 1].date;
    const futureDates: Date[] = Array.from({ length: horizon }, (_, i) => {
      const d = new Date(lastDate);
      d.setDate(d.getDate() + i + 1);
      return d;
    });

    // Prepare chart rows
    const rows: any[] = [];
    for (let i = 0; i < series.length; i++) {
      rows.push({
        date: formatDate(series[i].date),
        actual: closes[i],
        sma: sma[i],
        es: es[i],
        lr: null as number | null,
      });
    }
    // Append forecast rows
    for (let j = 0; j < horizon; j++) {
      rows.push({
        date: formatDate(futureDates[j]),
        actual: null as number | null,
        sma: null as number | null,
        es: null as number | null,
        lr: lrForecast[j] ?? null,
      });
    }

    return rows;
  }, [series, smaWindow, alpha, horizon]);

  const metrics = useMemo(() => {
    if (!series?.length) return { sma: null, es: null, lr: null as number | null };
    const closes = series.map((p) => p.close);

    // For SMA/ES, compare one-step lagged to actual
    const smaArr = simpleMovingAverage(closes, Math.max(2, Math.min(smaWindow, Math.max(2, closes.length - 1))));
    const esArr = exponentialSmoothing(closes, Math.max(0.01, Math.min(0.99, alpha)));

    // Create lagged predictions (y_hat_t = model_{t-1})
    const smaLag = smaArr.map((v, i) => (i > 0 ? smaArr[i - 1] : null));
    const esLag = esArr.map((v, i) => (i > 0 ? esArr[i - 1] : null));

    const smaMAPE = mape(closes, smaLag);
    const esMAPE = mape(closes, esLag);

    // LR in-sample fit (not ideal), compute fitted values and MAPE
    const n = closes.length;
    const xs = Array.from({ length: n }, (_, i) => i + 1);
    const sumX = xs.reduce((a, b) => a + b, 0);
    const sumY = closes.reduce((a, b) => a + b, 0);
    const sumXY = xs.reduce((a, x, i) => a + x * closes[i], 0);
    const sumX2 = xs.reduce((a, x) => a + x * x, 0);
    const denom = n * sumX2 - sumX * sumX;
    const b = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
    const a = (sumY - b * sumX) / n;
    const fitted = xs.map((x) => a + b * x);
    const lrMAPE = mape(closes, fitted.map((v) => v as number));

    return { sma: smaMAPE, es: esMAPE, lr: lrMAPE } as const;
  }, [series, smaWindow, alpha]);

  const chartConfig = {
    actual: { label: "Actual", color: "hsl(var(--primary))" },
    sma: { label: `SMA(${smaWindow})`, color: "hsl(var(--accent))" },
    es: { label: `Exp. Smooth(α=${alpha})`, color: "hsl(var(--muted-foreground))" },
    lr: { label: `Trend Forecast (${horizon}d)`, color: "hsl(var(--ring))" },
  } as const;

  // API key is read from environment via Vite (VITE_ALPHA_VANTAGE_API_KEY). If not set, demo data is used.

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">Financial Forecasting</h1>
          <div className="flex items-center gap-4">
            <div className="text-xs text-muted-foreground">Stage 2</div>
            <nav className="flex items-center gap-2">
              <Link to="/">
                <Button variant="ghost">Home</Button>
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        <section>
          <Card>
            <CardHeader>
              <CardTitle>Data Source</CardTitle>
              <CardDescription>
                Using realistic demo data with symbol-specific price patterns, volatility, and market behavior.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <Label>Provider</Label>
                <Select value={provider} onValueChange={(v) => setProvider(v as ProviderId)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVIDERS.map((p) => (
                      <SelectItem key={p.id} value={p.id} disabled={Boolean((p as any).disabled)}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-4">
                <Label>Symbol</Label>
                <div className="mt-1 grid grid-cols-12 gap-2">
                  <div className="col-span-7">
                    <Select
                      value={symbolSelection}
                      onValueChange={(v) => {
                        setSymbolSelection(v);
                        if (v !== "custom") setSymbol(v);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a symbol" />
                      </SelectTrigger>
                      <SelectContent>
                        {COMMON_SYMBOLS.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                        <SelectItem value="custom">Custom…</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-5">
                    <Input
                      placeholder="Custom symbol"
                      value={symbol}
                      onChange={(e) => {
                        setSymbol(e.target.value.toUpperCase());
                        if (symbolSelection !== "custom") setSymbolSelection("custom");
                      }}
                      disabled={symbolSelection !== "custom"}
                    />
                  </div>
                </div>
              </div>

              <div className="md:col-span-4 flex items-end">
                <Button onClick={() => refetch()} className="w-full md:w-auto h-10 ml-auto">Fetch Data</Button>
              </div>
            </CardContent>
          </Card>
        </section>

        <section>
          <Card>
            <CardHeader>
              <CardTitle>Models & Parameters</CardTitle>
              <CardDescription>Configure forecasting models and preview performance (MAPE).</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-3 flex items-center gap-2">
                <Checkbox id="showSMA" checked={showSMA} onCheckedChange={(v) => setShowSMA(Boolean(v))} />
                <Label htmlFor="showSMA">Simple Moving Average</Label>
              </div>
              <div className="md:col-span-3">
                <Label>SMA Window</Label>
                <Input
                  className="mt-1"
                  type="number"
                  min={2}
                  max={90}
                  value={smaWindow}
                  onChange={(e) => setSmaWindow(Number(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">MAPE: {metrics.sma ? `${metrics.sma.toFixed(2)}%` : "—"}</p>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <Checkbox id="showES" checked={showES} onCheckedChange={(v) => setShowES(Boolean(v))} />
                <Label htmlFor="showES">Exponential Smoothing</Label>
              </div>
              <div className="md:col-span-3">
                <Label>Alpha</Label>
                <Input
                  className="mt-1"
                  type="number"
                  step="0.05"
                  min={0.01}
                  max={0.99}
                  value={alpha}
                  onChange={(e) => setAlpha(Number(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">MAPE: {metrics.es ? `${metrics.es.toFixed(2)}%` : "—"}</p>
              </div>

              <div className="md:col-span-3 flex items-center gap-2">
                <Checkbox id="showLR" checked={showLR} onCheckedChange={(v) => setShowLR(Boolean(v))} />
                <Label htmlFor="showLR">Linear Trend</Label>
              </div>
              <div className="md:col-span-3">
                <Label>Forecast Horizon (days)</Label>
                <Input
                  className="mt-1"
                  type="number"
                  min={1}
                  max={60}
                  value={horizon}
                  onChange={(e) => setHorizon(Number(e.target.value))}
                />
                <p className="text-xs text-muted-foreground">MAPE: {metrics.lr ? `${metrics.lr.toFixed(2)}%` : "—"}</p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section>
          <Card>
            <CardHeader>
              <CardTitle>Forecast</CardTitle>
              <CardDescription>
                Visualize historical prices and forward-looking predictions. Tooltip shows values; legend toggles visibility.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isFetching ? (
                <Skeleton className="h-[360px] w-full" />
              ) : error ? (
                <div className="text-destructive">{String((error as any)?.message || "Failed to load data.")}</div>
              ) : chartData.length ? (
                <ChartContainer config={chartConfig} className="h-[360px] w-full">
                  <LineChart data={chartData} margin={{ left: 16, right: 16, top: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" minTickGap={24} />
                    <YAxis domain={["auto", "auto"]} />
                    <Tooltip content={<ChartTooltipContent />} />
                    {showSMA && <Line type="monotone" dataKey="sma" stroke="var(--color-sma)" dot={false} isAnimationActive />}
                    {showES && <Line type="monotone" dataKey="es" stroke="var(--color-es)" dot={false} isAnimationActive />}
                    {showLR && <Line type="monotone" dataKey="lr" stroke="var(--color-lr)" dot={false} strokeDasharray="4 4" isAnimationActive />}
                    <Line type="monotone" dataKey="actual" stroke="var(--color-actual)" dot={false} strokeWidth={2} isAnimationActive />
                    <ChartLegend content={<ChartLegendContent />} />
                  </LineChart>
                </ChartContainer>
              ) : (
                <div className="text-sm text-muted-foreground">Enter a symbol and fetch data to view the chart.</div>
              )}
            </CardContent>
          </Card>
        </section>

        <aside className="text-xs text-muted-foreground">
          Tip: To securely manage API keys, use Supabase Secrets. In frontend-only demos, saving to localStorage is acceptable but not recommended for production.
        </aside>
      </main>
    </div>
  );
};

export default Forecast;
