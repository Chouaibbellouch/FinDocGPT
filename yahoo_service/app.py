from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import yfinance as yf

app = FastAPI(title="Yahoo Finance Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Point(BaseModel):
    date: str
    close: float


@app.get("/history")
def history(symbol: str, period: str = "1mo", interval: str = "1d"):
    try:
        # Use yf.download, which is generally more robust than Ticker.history
        # Try a few fallback combinations if the first attempt returns empty
        attempts = [
            (period, interval),
            ("3mo", "1d"),
            ("6mo", "1d"),
            ("60d", "1d"),
            ("30d", "1d"),
        ]

        df = None
        for p, i in attempts:
            df = yf.download(
                symbol,
                period=p,
                interval=i,
                auto_adjust=False,
                actions=False,
                progress=False,
                threads=False,
            )
            if df is not None and not df.empty:
                period, interval = p, i
                break

        if df is None or df.empty:
            # Last resort: use explicit start date
            import datetime as _dt
            start = (_dt.datetime.utcnow() - _dt.timedelta(days=90)).strftime("%Y-%m-%d")
            df = yf.download(
                symbol,
                start=start,
                interval="1d",
                auto_adjust=False,
                actions=False,
                progress=False,
                threads=False,
            )
            period, interval = "custom_start_90d", "1d"
            if df is None or df.empty:
                raise HTTPException(status_code=404, detail="No data returned from Yahoo Finance")

        df = df.dropna(subset=["Close"])  # ensure closes present

        def to_date_str(idx):
            try:
                return idx.to_pydatetime().strftime("%Y-%m-%d")
            except Exception:
                return str(idx)

        points = [
            {"date": to_date_str(idx), "close": float(row["Close"])}
            for idx, row in df.iterrows()
        ]
        return {"symbol": symbol.upper(), "period": period, "interval": interval, "points": points}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

