
import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { TrendingUp, TrendingDown, AlertTriangle, Target, DollarSign, BarChart3 } from "lucide-react";
import { AnalyzedDoc, detectAnomalies } from "@/lib/finance";

const COMMON_SYMBOLS = [
  "AAPL", "MSFT", "GOOGL", "GOOG", "AMZN", "TSLA", "NVDA", "META", 
  "NFLX", "AMD", "INTC", "JPM", "BAC", "V", "MA", "XOM", "CVX", 
  "WMT", "UNH", "JNJ", "PG", "HD", "PEP", "KO", "ORCL", "CRM", 
  "IBM", "PYPL", "SQ", "COST", "DIS"
];

// Mock data structures for demonstration
type AnalysisData = {
  sentiment: "positive" | "negative" | "neutral";
  sentimentScore: number;
  keyMetrics: {
    revenue: number;
    netIncome: number;
    eps: number;
  };
  anomalies: string[];
};

type ForecastData = {
  currentPrice: number;
  predictedPrice: number;
  confidence: number;
  trend: "bullish" | "bearish" | "neutral";
  volatility: "low" | "medium" | "high";
};

type InvestmentRecommendation = {
  action: "BUY" | "SELL" | "HOLD";
  confidence: number;
  reasoning: string[];
  riskLevel: "low" | "medium" | "high";
  targetPrice?: number;
  stopLoss?: number;
};

// Mock data for demonstration
const mockAnalysis: AnalysisData = {
  sentiment: "positive",
  sentimentScore: 0.7,
  keyMetrics: {
    revenue: 394328000000,
    netIncome: 99803000000,
    eps: 6.16,
  },
  anomalies: ["Revenue growth exceeded expectations by 15%"],
};

const mockForecast: ForecastData = {
  currentPrice: 185.64,
  predictedPrice: 198.50,
  confidence: 0.82,
  trend: "bullish",
  volatility: "medium",
};

// Load real document analysis from localStorage
function loadDocumentAnalysis(): { docs: AnalyzedDoc[]; summary: any } | null {
  try {
    const stored = localStorage.getItem('finDocGPT_analysis');
    if (!stored) return null;
    
    const data = JSON.parse(stored);
    // Check if data is less than 24 hours old
    const isRecent = data.timestamp && (Date.now() - data.timestamp) < 24 * 60 * 60 * 1000;
    
    return isRecent ? data : null;
  } catch {
    return null;
  }
}

// Generate analysis from real documents or fallback to symbol-specific mock data
function generateSymbolAnalysis(symbol: string): AnalysisData {
  const documentAnalysis = loadDocumentAnalysis();
  
  if (documentAnalysis && documentAnalysis.docs.length > 0) {
    // Use real document analysis
    const docs = documentAnalysis.docs;
    const totalSentiment = docs.reduce((acc, doc) => ({
      positive: acc.positive + doc.sentiment.positive,
      negative: acc.negative + doc.sentiment.negative,
      neutral: acc.neutral + doc.sentiment.neutral,
      score: acc.score + doc.sentiment.score
    }), { positive: 0, negative: 0, neutral: 0, score: 0 });

    const avgSentimentScore = totalSentiment.score / docs.length;
    const sentiment: "positive" | "negative" | "neutral" = 
      avgSentimentScore > 0.1 ? "positive" : 
      avgSentimentScore < -0.1 ? "negative" : "neutral";

    // Extract financial metrics from documents
    const allMetrics = docs.flatMap(doc => doc.metrics);
    const keyMetrics = {
      revenue: allMetrics.find(m => m.metric === "revenue")?.value || 0,
      netIncome: allMetrics.find(m => m.metric === "net_income")?.value || 0,
      eps: allMetrics.find(m => m.metric === "eps")?.value || 0
    };

    // Generate anomalies from document analysis
    const anomalies = detectAnomalies(docs);
    const anomalyDescriptions = anomalies.map(a => a.description);

    return {
      sentiment,
      sentimentScore: Math.max(0, Math.min(1, (avgSentimentScore + 1) / 2)), // Normalize to 0-1
      keyMetrics,
      anomalies: anomalyDescriptions.length > 0 ? anomalyDescriptions : [`Analysis based on ${docs.length} uploaded document(s)`]
    };
  }

  // Fallback to symbol-specific mock data if no real documents
  return generateMockSymbolAnalysis(symbol);
}

// Symbol-specific mock data generators (fallback when no documents uploaded)
function generateMockSymbolAnalysis(symbol: string): AnalysisData {
  const symbolData: Record<string, AnalysisData> = {
    'AAPL': {
      sentiment: "positive",
      sentimentScore: 0.75,
      keyMetrics: { revenue: 394328000000, netIncome: 99803000000, eps: 6.16 },
      anomalies: ["iPhone sales exceeded expectations", "Services revenue growth accelerated"]
    },
    'MSFT': {
      sentiment: "positive", 
      sentimentScore: 0.82,
      keyMetrics: { revenue: 211915000000, netIncome: 72361000000, eps: 9.65 },
      anomalies: ["Azure cloud growth outpaced AWS", "AI integration boosting productivity suite"]
    },
    'GOOGL': {
      sentiment: "positive",
      sentimentScore: 0.68,
      keyMetrics: { revenue: 307394000000, netIncome: 73795000000, eps: 5.80 },
      anomalies: ["Search ad revenue stabilized", "YouTube growth slowing but AI investments increasing"]
    },
    'TSLA': {
      sentiment: "neutral",
      sentimentScore: 0.45,
      keyMetrics: { revenue: 96773000000, netIncome: 15000000000, eps: 4.73 },
      anomalies: ["Production targets missed", "Price cuts impacting margins", "Cybertruck delays continue"]
    },
    'NVDA': {
      sentiment: "positive",
      sentimentScore: 0.92,
      keyMetrics: { revenue: 79775000000, netIncome: 32972000000, eps: 13.31 },
      anomalies: ["AI chip demand exceeding supply", "Data center revenue tripled", "Gaming segment recovering"]
    },
    'META': {
      sentiment: "positive",
      sentimentScore: 0.71,
      keyMetrics: { revenue: 134902000000, netIncome: 39098000000, eps: 14.87 },
      anomalies: ["Metaverse losses narrowing", "Reality Labs showing progress", "Ad targeting improvements"]
    },
    'AMZN': {
      sentiment: "positive",
      sentimentScore: 0.65,
      keyMetrics: { revenue: 574785000000, netIncome: 30425000000, eps: 2.90 },
      anomalies: ["AWS growth accelerating", "Prime membership fees increased", "Logistics efficiency improving"]
    },
    'NFLX': {
      sentiment: "positive",
      sentimentScore: 0.73,
      keyMetrics: { revenue: 33723000000, netIncome: 5407000000, eps: 12.12 },
      anomalies: ["Subscriber growth in emerging markets", "Password sharing crackdown successful"]
    },
    'JPM': {
      sentiment: "positive",
      sentimentScore: 0.67,
      keyMetrics: { revenue: 162349000000, netIncome: 49552000000, eps: 16.86 },
      anomalies: ["Net interest income benefiting from rate hikes", "Credit loss provisions stable"]
    },
    'V': {
      sentiment: "positive",
      sentimentScore: 0.79,
      keyMetrics: { revenue: 32653000000, netIncome: 17274000000, eps: 8.28 },
      anomalies: ["Cross-border transaction volume recovering", "Digital payments adoption accelerating"]
    },
    'XOM': {
      sentiment: "neutral",
      sentimentScore: 0.52,
      keyMetrics: { revenue: 413680000000, netIncome: 55740000000, eps: 13.24 },
      anomalies: ["Oil price volatility impacting margins", "Renewable energy investments increasing"]
    },
    'WMT': {
      sentiment: "positive",
      sentimentScore: 0.69,
      keyMetrics: { revenue: 648125000000, netIncome: 15080000000, eps: 5.49 },
      anomalies: ["E-commerce growth accelerating", "Supply chain optimization reducing costs"]
    }
  };

  return symbolData[symbol] || {
    sentiment: "neutral",
    sentimentScore: 0.5,
    keyMetrics: { revenue: 50000000000, netIncome: 5000000000, eps: 2.50 },
    anomalies: ["Standard market performance", "No significant anomalies detected"]
  };
}

function generateSymbolForecast(symbol: string): ForecastData {
  const symbolData: Record<string, ForecastData> = {
    'AAPL': {
      currentPrice: 185.64,
      predictedPrice: 205.20,
      confidence: 0.78,
      trend: "bullish",
      volatility: "low"
    },
    'MSFT': {
      currentPrice: 420.15,
      predictedPrice: 465.80,
      confidence: 0.85,
      trend: "bullish", 
      volatility: "low"
    },
    'GOOGL': {
      currentPrice: 175.32,
      predictedPrice: 185.90,
      confidence: 0.72,
      trend: "bullish",
      volatility: "medium"
    },
    'TSLA': {
      currentPrice: 248.50,
      predictedPrice: 235.20,
      confidence: 0.65,
      trend: "bearish",
      volatility: "high"
    },
    'NVDA': {
      currentPrice: 140.75,
      predictedPrice: 175.60,
      confidence: 0.88,
      trend: "bullish",
      volatility: "high"
    },
    'META': {
      currentPrice: 580.25,
      predictedPrice: 635.40,
      confidence: 0.76,
      trend: "bullish",
      volatility: "medium"
    },
    'AMZN': {
      currentPrice: 179.85,
      predictedPrice: 195.30,
      confidence: 0.70,
      trend: "bullish",
      volatility: "medium"
    },
    'JPM': {
      currentPrice: 230.45,
      predictedPrice: 245.80,
      confidence: 0.68,
      trend: "bullish",
      volatility: "medium"
    },
    'XOM': {
      currentPrice: 115.20,
      predictedPrice: 108.50,
      confidence: 0.62,
      trend: "bearish",
      volatility: "high"
    },
    'NFLX': {
      currentPrice: 700.25,
      predictedPrice: 765.80,
      confidence: 0.74,
      trend: "bullish",
      volatility: "medium"
    },
    'V': {
      currentPrice: 290.45,
      predictedPrice: 315.60,
      confidence: 0.81,
      trend: "bullish",
      volatility: "low"
    },
    'WMT': {
      currentPrice: 82.15,
      predictedPrice: 89.30,
      confidence: 0.73,
      trend: "bullish",
      volatility: "low"
    },
    'GOOG': {
      currentPrice: 176.20,
      predictedPrice: 186.75,
      confidence: 0.72,
      trend: "bullish",
      volatility: "medium"
    },
    'AMD': {
      currentPrice: 140.80,
      predictedPrice: 158.40,
      confidence: 0.69,
      trend: "bullish",
      volatility: "high"
    },
    'INTC': {
      currentPrice: 22.35,
      predictedPrice: 24.10,
      confidence: 0.58,
      trend: "neutral",
      volatility: "medium"
    },
    'BAC': {
      currentPrice: 45.20,
      predictedPrice: 48.90,
      confidence: 0.66,
      trend: "bullish",
      volatility: "medium"
    },
    'MA': {
      currentPrice: 520.75,
      predictedPrice: 565.20,
      confidence: 0.80,
      trend: "bullish",
      volatility: "low"
    },
    'CVX': {
      currentPrice: 160.30,
      predictedPrice: 155.80,
      confidence: 0.61,
      trend: "bearish",
      volatility: "high"
    }
  };

  return symbolData[symbol] || {
    currentPrice: 100.00,
    predictedPrice: 105.00,
    confidence: 0.60,
    trend: "neutral" as const,
    volatility: "medium"
  };
}

function generateRecommendation(
  analysis: AnalysisData, 
  forecast: ForecastData, 
  riskTolerance: "conservative" | "moderate" | "aggressive",
  symbol: string
): InvestmentRecommendation {
  const reasoning: string[] = [];
  let confidenceScore = 0;
  let action: "BUY" | "SELL" | "HOLD" = "HOLD";

  // Symbol-specific analysis
  reasoning.push(`${symbol} Analysis:`);
  
  // Sentiment analysis with symbol context
  if (analysis.sentiment === "positive" && analysis.sentimentScore > 0.7) {
    reasoning.push(`Strong positive sentiment (${(analysis.sentimentScore * 100).toFixed(0)}%) from recent financial reports`);
    confidenceScore += 35;
  } else if (analysis.sentiment === "positive" && analysis.sentimentScore > 0.5) {
    reasoning.push(`Moderate positive sentiment (${(analysis.sentimentScore * 100).toFixed(0)}%) detected in documents`);
    confidenceScore += 20;
  } else if (analysis.sentiment === "negative") {
    reasoning.push(`Negative sentiment (${(analysis.sentimentScore * 100).toFixed(0)}%) indicates potential concerns`);
    confidenceScore -= 25;
  } else {
    reasoning.push(`Neutral sentiment (${(analysis.sentimentScore * 100).toFixed(0)}%) suggests mixed signals`);
  }

  // Company-specific anomalies
  if (analysis.anomalies.length > 0) {
    reasoning.push(`Key insights: ${analysis.anomalies.slice(0, 2).join(", ")}`);
    if (analysis.sentimentScore > 0.6) {
      confidenceScore += 15; // Positive anomalies boost confidence
    } else {
      confidenceScore -= 10; // Negative anomalies reduce confidence
    }
  }

  // Forecast analysis with symbol context
  const priceChange = ((forecast.predictedPrice - forecast.currentPrice) / forecast.currentPrice) * 100;
  if (priceChange > 10) {
    reasoning.push(`Strong upside potential: ${priceChange.toFixed(1)}% predicted gain (${forecast.currentPrice.toFixed(2)} → ${forecast.predictedPrice.toFixed(2)})`);
    confidenceScore += 40;
  } else if (priceChange > 5) {
    reasoning.push(`Moderate upside: ${priceChange.toFixed(1)}% predicted gain (${forecast.currentPrice.toFixed(2)} → ${forecast.predictedPrice.toFixed(2)})`);
    confidenceScore += 25;
  } else if (priceChange < -5) {
    reasoning.push(`Downside risk: ${Math.abs(priceChange).toFixed(1)}% predicted decline (${forecast.currentPrice.toFixed(2)} → ${forecast.predictedPrice.toFixed(2)})`);
    confidenceScore -= 30;
  } else {
    reasoning.push(`Limited price movement expected: ${priceChange.toFixed(1)}% change predicted`);
    confidenceScore += 5;
  }

  // Risk tolerance adjustment
  if (riskTolerance === "conservative") {
    if (forecast.volatility === "high") {
      reasoning.push("High volatility conflicts with conservative risk profile");
    confidenceScore -= 25;
    } else if (forecast.volatility === "low") {
      reasoning.push("Low volatility aligns with conservative approach");
      confidenceScore += 15;
    }
  } else if (riskTolerance === "aggressive") {
    if (forecast.volatility === "high" && priceChange > 5) {
      reasoning.push("High volatility acceptable for aggressive growth strategy");
      confidenceScore += 10;
    }
  }

  // Volatility assessment
  if (forecast.volatility === "high") {
    reasoning.push(`High volatility expected - suitable for ${riskTolerance} investors only`);
    if (riskTolerance !== "aggressive") confidenceScore -= 15;
  } else if (forecast.volatility === "low") {
    reasoning.push("Low volatility provides stable investment opportunity");
    confidenceScore += 10;
  }

  // Confidence level from forecast
  const forecastConfidence = forecast.confidence * 100;
  reasoning.push(`Forecast confidence: ${forecastConfidence.toFixed(0)}%`);
  if (forecast.confidence > 0.8) {
    confidenceScore += 20;
  } else if (forecast.confidence < 0.6) {
    confidenceScore -= 15;
  }

  // Determine action based on confidence score
  if (confidenceScore >= 40) {
    action = "BUY";
  } else if (confidenceScore <= -20) {
    action = "SELL";
  } else {
    action = "HOLD";
  }

  // Risk assessment
  let riskLevel: "low" | "medium" | "high" = "medium";
  if (forecast.volatility === "high" || analysis.anomalies.length > 2) {
    riskLevel = "high";
  } else if (forecast.volatility === "low" && analysis.sentiment === "positive") {
    riskLevel = "low";
  }

  return {
    action,
    confidence: Math.max(0, Math.min(100, confidenceScore + 50)), // Normalize to 0-100
    reasoning,
    riskLevel,
    targetPrice: action === "BUY" ? forecast.predictedPrice * 1.1 : undefined,
    stopLoss: action === "BUY" ? forecast.currentPrice * 0.9 : undefined,
  };
}

const Strategy = () => {
  // SEO
  useEffect(() => {
    document.title = "Investment Strategy | FinDocGPT";
    const desc = "AI-powered investment recommendations based on document analysis and financial forecasting.";
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", desc);

    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", window.location.href);
  }, []);

  const [symbol, setSymbol] = useState("AAPL");
  const [investmentAmount, setInvestmentAmount] = useState(10000);
  const [riskTolerance, setRiskTolerance] = useState<"conservative" | "moderate" | "aggressive">("moderate");
  
  // Generate symbol-specific analysis and forecast data
  const analysis = useMemo(() => generateSymbolAnalysis(symbol), [symbol]);
  const forecast = useMemo(() => generateSymbolForecast(symbol), [symbol]);
  const [recommendation, setRecommendation] = useState<InvestmentRecommendation | null>(null);
  
  // Check if we have real document analysis
  const hasRealDocuments = useMemo(() => {
    const documentAnalysis = loadDocumentAnalysis();
    return documentAnalysis && documentAnalysis.docs.length > 0;
  }, []);

  // Clear recommendation when symbol changes
  useEffect(() => {
    setRecommendation(null);
  }, [symbol]);

  const handleGenerateStrategy = () => {
    const rec = generateRecommendation(analysis, forecast, riskTolerance, symbol);
    setRecommendation(rec);
  };

  const getActionColor = (action: string) => {
    switch (action) {
      case "BUY": return "text-green-600 bg-green-50 border-green-200";
      case "SELL": return "text-red-600 bg-red-50 border-red-200";
      case "HOLD": return "text-yellow-600 bg-yellow-50 border-yellow-200";
      default: return "text-gray-600 bg-gray-50 border-gray-200";
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "low": return "text-green-600 bg-green-50";
      case "medium": return "text-yellow-600 bg-yellow-50";
      case "high": return "text-red-600 bg-red-50";
      default: return "text-gray-600 bg-gray-50";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">Investment Strategy</h1>
          <div className="flex items-center gap-4">
          <div className="text-xs text-muted-foreground">Stage 3</div>
            <nav className="flex items-center gap-2">
              <Link to="/">
                <Button variant="ghost">Home</Button>
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {!hasRealDocuments && (
          <Card className="bg-blue-50 border-blue-200">
            <CardHeader>
              <CardTitle className="text-blue-800 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                No Document Analysis Found
              </CardTitle>
              <CardDescription className="text-blue-700">
                For the most accurate investment recommendations, upload and analyze financial documents in{" "}
                <Link to="/analyze" className="font-medium underline hover:no-underline">
                  Stage 1: Document Analysis
                </Link>{" "}
                first. Currently using demo data for demonstration purposes.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
        
        <section>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                Investment Parameters
                {hasRealDocuments ? (
                  <Badge variant="default" className="bg-green-100 text-green-800 border-green-200">
                    Using Document Analysis
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
                    Using Demo Data
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                {hasRealDocuments 
                  ? "Investment recommendations based on your uploaded financial documents and forecasting models."
                  : "Configure your investment preferences and generate AI-powered recommendations using demo data."
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-12">
              <div className="md:col-span-3">
                <Label>Symbol</Label>
                <Select value={symbol} onValueChange={setSymbol}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select symbol" />
                  </SelectTrigger>
                  <SelectContent>
                    {COMMON_SYMBOLS.map((sym) => (
                      <SelectItem key={sym} value={sym}>
                        {sym}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-3">
                <Label>Investment Amount ($)</Label>
                <Input 
                  className="mt-1" 
                  type="number" 
                  value={investmentAmount} 
                  onChange={(e) => setInvestmentAmount(Number(e.target.value))} 
                />
              </div>

              <div className="md:col-span-3">
                <Label>Risk Tolerance</Label>
                <Select value={riskTolerance} onValueChange={(v) => setRiskTolerance(v as any)}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conservative">Conservative</SelectItem>
                    <SelectItem value="moderate">Moderate</SelectItem>
                    <SelectItem value="aggressive">Aggressive</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="md:col-span-3 flex items-end">
                <Button onClick={handleGenerateStrategy} className="w-full">
                  Generate Strategy
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Analysis Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Document Sentiment</span>
                  <Badge className={analysis.sentiment === "positive" ? "bg-green-100 text-green-800" : analysis.sentiment === "negative" ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-800"}>
                    {analysis.sentiment}
                  </Badge>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Sentiment Score</span>
                  <span className="text-sm">{(analysis.sentimentScore * 100).toFixed(0)}%</span>
                </div>

                <Separator />

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-sm">Revenue</span>
                    <span className="text-sm font-mono">${(analysis.keyMetrics.revenue / 1e9).toFixed(1)}B</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">Net Income</span>
                    <span className="text-sm font-mono">${(analysis.keyMetrics.netIncome / 1e9).toFixed(1)}B</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sm">EPS</span>
                    <span className="text-sm font-mono">${analysis.keyMetrics.eps}</span>
                  </div>
                </div>

                {analysis.anomalies.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <AlertTriangle className="h-4 w-4 text-yellow-600" />
                        Anomalies Detected
                      </div>
                      {analysis.anomalies.map((anomaly, idx) => (
                        <p key={idx} className="text-xs text-muted-foreground">{anomaly}</p>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </section>

          <section>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Forecast Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Current Price</span>
                  <span className="text-sm font-mono">${forecast.currentPrice}</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Predicted Price</span>
                  <span className="text-sm font-mono">${forecast.predictedPrice}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Confidence</span>
                  <span className="text-sm">{(forecast.confidence * 100).toFixed(0)}%</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Trend</span>
                  <Badge className={forecast.trend === "bullish" ? "bg-green-100 text-green-800" : forecast.trend === "bearish" ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-800"}>
                    {forecast.trend}
                  </Badge>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Volatility</span>
                  <Badge className={getRiskColor(forecast.volatility)}>
                    {forecast.volatility}
                  </Badge>
                </div>

                <Separator />

                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    +{(((forecast.predictedPrice - forecast.currentPrice) / forecast.currentPrice) * 100).toFixed(1)}%
                  </div>
                  <div className="text-xs text-muted-foreground">Potential Upside</div>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>

        {recommendation && (
          <section>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5" />
                  Investment Recommendation
                </CardTitle>
                <CardDescription>
                  AI-generated recommendation based on document analysis and forecast data.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-center">
                  <div className={`inline-flex items-center gap-2 px-6 py-3 rounded-lg border-2 ${getActionColor(recommendation.action)}`}>
                    {recommendation.action === "BUY" && <TrendingUp className="h-6 w-6" />}
                    {recommendation.action === "SELL" && <TrendingDown className="h-6 w-6" />}
                    {recommendation.action === "HOLD" && <DollarSign className="h-6 w-6" />}
                    <span className="text-2xl font-bold">{recommendation.action}</span>
                  </div>
                  <div className="mt-2">
                    <div className="text-lg font-semibold">Confidence: {recommendation.confidence}%</div>
                    <Badge className={getRiskColor(recommendation.riskLevel)}>
                      {recommendation.riskLevel} risk
                    </Badge>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-semibold">Reasoning:</h4>
                  <ul className="space-y-1">
                    {recommendation.reasoning.map((reason, idx) => (
                      <li key={idx} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="text-primary">•</span>
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>

                {recommendation.action === "BUY" && (
                  <>
                    <Separator />
                    <div className="grid gap-4 md:grid-cols-2">
                      {recommendation.targetPrice && (
                        <div className="text-center">
                          <div className="text-lg font-semibold text-green-600">
                            ${recommendation.targetPrice.toFixed(2)}
                          </div>
                          <div className="text-xs text-muted-foreground">Target Price</div>
                        </div>
                      )}
                      {recommendation.stopLoss && (
                        <div className="text-center">
                          <div className="text-lg font-semibold text-red-600">
                            ${recommendation.stopLoss.toFixed(2)}
                          </div>
                          <div className="text-xs text-muted-foreground">Stop Loss</div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground">
                    <strong>Disclaimer:</strong> This recommendation is generated by AI based on historical data and sentiment analysis. 
                    It should not be considered as financial advice. Always consult with a qualified financial advisor before making investment decisions.
                  </p>
                </div>
              </CardContent>
            </Card>
          </section>
        )}

        <aside className="text-xs text-muted-foreground">
          Investment strategies combine insights from document analysis (Stage 1) and financial forecasting (Stage 2) 
          to provide data-driven recommendations for your investment decisions.
        </aside>
      </main>
    </div>
  );
};

export default Strategy;
