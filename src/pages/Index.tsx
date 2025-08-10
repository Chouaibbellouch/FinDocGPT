import { useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, FileText, TrendingUp, Target } from "lucide-react";

const Index = () => {
  useEffect(() => {
    document.title = "FinDocGPT | Home"; // Title tag under 60 chars
    const desc = "AI-powered financial document analysis, forecasting, and investment strategy recommendations.";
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5">
      <div className="mx-auto max-w-6xl px-4 py-12">
        {/* Hero Section */}
        <header className="text-center space-y-6 mb-16">
          <div className="space-y-3">
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent">
              FinDocGPT
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto">
              AI-powered financial document analysis, forecasting, and investment strategy recommendations
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 text-sm">
            <Badge variant="secondary">Document Analysis</Badge>
            <Badge variant="secondary">Financial Forecasting</Badge>
            <Badge variant="secondary">Investment Strategy</Badge>
            <Badge variant="secondary">Risk Assessment</Badge>
          </div>
        </header>

        {/* Features Grid */}
        <div className="grid gap-6 md:grid-cols-3 mb-12">
          <Card className="group hover:shadow-lg transition-all duration-300 border-2 hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                  <FileText className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="text-lg">Stage 1: Document Analysis</CardTitle>
              </div>
              <CardDescription>
                Extract insights from financial documents using advanced NLP and sentiment analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  PDF & text document parsing
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Financial metrics extraction
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Sentiment & anomaly detection
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Interactive Q&A system
                </li>
              </ul>
              <Button asChild className="w-full">
                <a href="/analyze">Start Document Analysis</a>
              </Button>
            </CardContent>
          </Card>

          <Card className="group hover:shadow-lg transition-all duration-300 border-2 hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                  <TrendingUp className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="text-lg">Stage 2: Financial Forecasting</CardTitle>
              </div>
              <CardDescription>
                Predict future financial outcomes using machine learning models and market data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Stock price predictions
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Multiple forecasting models
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Alpha Vantage integration
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Interactive visualizations
                </li>
              </ul>
              <Button asChild className="w-full" variant="outline">
                <a href="/forecast">Financial Forecasting</a>
              </Button>
            </CardContent>
          </Card>

          <Card className="group hover:shadow-lg transition-all duration-300 border-2 hover:border-primary/20">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                  <Target className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="text-lg">Stage 3: Investment Strategy</CardTitle>
              </div>
              <CardDescription>
                AI-powered investment recommendations based on analysis and forecasting insights
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Buy/Sell/Hold recommendations
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Risk assessment & scoring
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Strategic decision support
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  Target prices & stop losses
                </li>
              </ul>
              <Button asChild className="w-full" variant="outline">
                <a href="/strategy">Investment Strategy</a>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* How It Works Section */}
        <section className="mb-12">
          <h2 className="text-3xl font-semibold tracking-tight mb-6">How It Works</h2>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <FileText className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-lg font-semibold">Upload Financial Documents</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                Start by uploading financial documents such as annual reports, SEC filings, or earnings call transcripts.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <TrendingUp className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-lg font-semibold">Analyze & Forecast</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                Our AI algorithms will analyze the documents, extract key metrics, and generate financial forecasts.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Target className="h-5 w-5 text-primary" />
                </div>
                <h3 className="text-lg font-semibold">Get Investment Recommendations</h3>
              </div>
              <p className="text-sm text-muted-foreground">
                Receive AI-powered investment recommendations with buy/sell/hold actions, risk assessments, and strategic reasoning.
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="text-center text-muted-foreground py-8">
          <p className="text-sm">
            &copy; {new Date().getFullYear()} FinDocGPT. All rights reserved.
          </p>
        </footer>
      </div>
    </div>
  );
};

export default Index;
