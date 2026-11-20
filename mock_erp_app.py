#!/usr/bin/env python3
"""
Mock ERP / SAP Integration Simulator Application
Runs on port 8085 (or user-defined port).
Simulates an external ERP (SAP S/4HANA, Oracle ERP, MES) integrating with our WMS.

Usage:
    python scripts/mock_erp_app.py
    python scripts/mock_erp_app.py --port 9090
"""

import argparse
import json
import os
import sys
import time
from typing import Any

import httpx
import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel

app = FastAPI(title="External ERP / SAP Simulator")

# Store for incoming webhooks received from WMS
INCOMING_WEBHOOKS: list[dict[str, Any]] = []

HTML_PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>External ERP / SAP Integration Simulator</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    pre { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  </style>
</head>
<body class="bg-slate-100 text-slate-800 min-h-screen">
  <!-- Top Bar -->
  <header class="bg-slate-900 text-white px-6 py-4 shadow-md flex items-center justify-between">
    <div class="flex items-center gap-3">
      <div class="size-9 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white shadow">
        ERP
      </div>
      <div>
        <h1 class="text-base font-bold leading-tight">External ERP (SAP S/4HANA / Oracle) Simulator</h1>
        <p class="text-xs text-slate-400">Test Inbound & Outbound Integration Services with WMS</p>
      </div>
    </div>
    <div class="flex items-center gap-2 text-xs">
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-semibold">
        <span class="size-2 rounded-full bg-emerald-400 animate-pulse"></span>
        Simulator Port: <strong id="current-port">8085</strong>
      </span>
    </div>
  </header>

  <main class="max-w-7xl mx-auto p-6 space-y-6">
    <!-- Configuration Card -->
    <div class="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
      <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">1. Target WMS Connection Settings</h2>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Target WMS Base URL</label>
          <input type="text" id="wms-url" value="http://localhost:9000" class="w-full text-xs font-mono rounded-lg border border-slate-300 px-3 py-2 bg-slate-50 focus:bg-white" />
          <p class="text-[10px] text-slate-500 mt-1">e.g. http://localhost:9000 or http://185.209.229.33:9000</p>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">OAuth Client ID</label>
          <input type="text" id="client-id" value="sap_client_s4h" class="w-full text-xs font-mono rounded-lg border border-slate-300 px-3 py-2 bg-slate-50" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">OAuth Client Secret</label>
          <input type="password" id="client-secret" value="sap_secret_998877" class="w-full text-xs font-mono rounded-lg border border-slate-300 px-3 py-2 bg-slate-50" />
        </div>
        <div class="flex items-end">
          <button type="button" onclick="requestOAuthToken()" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer flex items-center justify-center gap-1.5">
            <span>🔑 Get OAuth2 Token</span>
          </button>
        </div>
      </div>

      <!-- Token status banner -->
      <div id="token-status" class="mt-3 p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs hidden">
        <div class="flex items-center justify-between">
          <span class="font-bold text-slate-700">Active Bearer Token:</span>
          <span id="token-expiry" class="text-[10px] font-mono text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">Expires in: 3600s</span>
        </div>
        <p id="token-val" class="font-mono text-[11px] text-slate-800 break-all mt-1 bg-white p-2 rounded border border-slate-200"></p>
      </div>
    </div>

    <!-- Actions Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Left Column: Inbound Test Actions (ERP -> WMS) -->
      <div class="space-y-5">
        <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <span>2. Inbound Test Actions</span>
          <span class="text-[10px] font-semibold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">Calls WMS Inbound APIs</span>
        </h2>

        <!-- Action A: Goods Receipt (GRN) -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-bold bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">POST</span>
              <h3 class="text-xs font-bold text-slate-900">Send Goods Receipt (GRN)</h3>
            </div>
            <button onclick="randomizeGrnPayload()" class="text-[11px] text-blue-600 hover:underline">🎲 Randomize PO/Doc #</button>
          </div>
          <p class="text-[11px] text-slate-500">Pushes a new SAP Goods Receipt into WMS. Shows as <strong>PROCESSED OK</strong> in WMS.</p>

          <textarea id="payload-grn" rows="8" class="w-full text-[11px] font-mono p-2.5 rounded-lg border border-slate-200 bg-slate-950 text-slate-50"></textarea>

          <button onclick="sendGrn()" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            🚀 Send Inbound Goods Receipt to WMS
          </button>
        </div>

        <!-- Action B: Bad / Invalid Payload (Test Failure Logging) -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-bold bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded">POST</span>
              <h3 class="text-xs font-bold text-slate-900">Send Invalid Payload (Failure Test)</h3>
            </div>
          </div>
          <p class="text-[11px] text-slate-500">Sends malformed data missing mandatory PO/items to verify WMS logs it as <strong>FAILED</strong> with error details.</p>

          <button onclick="sendInvalidPayload()" class="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            ⚠️ Send Bad Payload (Trigger & Verify Failed Log)
          </button>
        </div>

        <!-- Action C: Pull Stock Movement Delta (WMS -> ERP) -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-bold bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded">GET</span>
              <h3 class="text-xs font-bold text-slate-900">Pull Stock Movements Delta</h3>
            </div>
          </div>
          <p class="text-[11px] text-slate-500">Pulls stream of newly received, issued, and transferred stock movements from WMS.</p>

          <button onclick="pullStockMovements()" class="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            📥 Pull Latest Stock Delta from WMS
          </button>
        </div>
      </div>

      <!-- Right Column: Live Console & Webhook Feed -->
      <div class="space-y-5">
        <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center justify-between">
          <span>3. Live Transaction Console</span>
          <button onclick="clearConsole()" class="text-[11px] text-slate-500 hover:text-slate-800">Clear</button>
        </h2>

        <!-- Console Window -->
        <div class="bg-slate-950 rounded-xl p-4 border border-slate-800 text-slate-200 font-mono text-xs h-[360px] overflow-y-auto space-y-3 shadow-inner" id="console-logs">
          <div class="text-slate-500">System Ready. Click any action on the left to start testing.</div>
        </div>

        <!-- Outbound Webhook Receiver Feed -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="size-2 rounded-full bg-emerald-500 animate-ping"></span>
              <h3 class="text-xs font-bold text-slate-900">Incoming Webhooks (WMS Outbound Events)</h3>
            </div>
            <button onclick="fetchWebhooks()" class="text-[11px] text-blue-600 hover:underline">↻ Check Webhooks</button>
          </div>
          <p class="text-[11px] text-slate-500">
            Set WMS Outbound Destination URL to: <br/>
            <code class="font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 inline-block mt-0.5" id="webhook-url-label">http://localhost:8085/webhook/wms-events</code>
          </p>

          <div id="webhook-feed" class="max-h-[160px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs space-y-2">
            <p class="text-slate-400 text-center py-4">No webhooks received yet. When WMS fires an outbound event, it appears here.</p>
          </div>
        </div>
      </div>
    </div>
  </main>

  <script>
    let currentToken = "";

    function logConsole(title, status, data) {
      const el = document.getElementById("console-logs");
      const time = new Date().toLocaleTimeString();
      const isOk = status >= 200 && status < 300;
      const color = isOk ? "text-emerald-400" : "text-rose-400";

      const entry = document.createElement("div");
      entry.className = "border-b border-slate-800 pb-2 space-y-1";
      entry.innerHTML = `
        <div class="flex items-center justify-between text-[11px]">
          <span class="font-bold ${color}">[${status}] ${title}</span>
          <span class="text-slate-500">${time}</span>
        </div>
        <pre class="text-[10px] text-slate-300 bg-slate-900 p-2 rounded overflow-x-auto">${typeof data === "object" ? JSON.stringify(data, null, 2) : data}</pre>
      `;
      el.prepend(entry);
    }

    function clearConsole() {
      document.getElementById("console-logs").innerHTML = '<div class="text-slate-500">Console cleared.</div>';
    }

    function randomizeGrnPayload() {
      const now = Date.now();
      const poNum = "PO-45000" + (now % 10000);
      const sapDoc = "5000" + (now % 100000);

      const payload = {
        MBLNR: sapDoc,
        BUDAT: new Date().toISOString().split("T")[0],
        BLDAT: new Date().toISOString().split("T")[0],
        WERKS: "PLANT-01",
        LGNUM: "WH-MAIN",
        LIFNR: "SUP-1001",
        EBELN: poNum,
        XBLNR: "CHALLAN-" + (now % 1000),
        BKTXT: "Live Demo External ERP Simulation",
        ITEMS: [
          {
            MATNR: "EP1014",
            MAKTX: "Heat Resistant Silicone Sealant",
            MATKL: "ADHESIVES",
            ERFMG: 25.0,
            ERFME: "ROLL",
            BWART: "101",
            CHARG: "BATCH-" + new Date().getFullYear() + "-A",
            LGPLA: "BIN-A-01"
          }
        ]
      };
      document.getElementById("payload-grn").value = JSON.stringify(payload, null, 2);
    }

    async function requestOAuthToken() {
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const clientId = document.getElementById("client-id").value;
      const clientSecret = document.getElementById("client-secret").value;

      try {
        const res = await fetch("/api/proxy/oauth-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, client_id: clientId, client_secret: clientSecret })
        });
        const data = await res.json();
        logConsole("OAuth 2.0 Token Request", res.status, data);

        if (res.ok && data.access_token) {
          currentToken = data.access_token;
          document.getElementById("token-val").innerText = currentToken;
          document.getElementById("token-status").classList.remove("hidden");
        }
      } catch (err) {
        logConsole("OAuth 2.0 Token Failed", 500, err.message);
      }
    }

    async function sendGrn() {
      if (!currentToken) {
        await requestOAuthToken();
      }
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const payloadStr = document.getElementById("payload-grn").value;

      try {
        const payload = JSON.parse(payloadStr);
        const res = await fetch("/api/proxy/send-grn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, token: currentToken, payload: payload })
        });
        const data = await res.json();
        logConsole("Inbound Goods Receipt (GRN)", res.status, data);
      } catch (err) {
        logConsole("Inbound GRN Error", 500, err.message);
      }
    }

    async function sendInvalidPayload() {
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const badPayload = {
        MBLNR: "INVALID_TEST_DOC",
        ITEMS: [] // Missing required fields & items
      };

      try {
        const res = await fetch("/api/proxy/send-grn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, token: currentToken, payload: badPayload })
        });
        const data = await res.json();
        logConsole("Invalid Payload Sent (Failure Test)", res.status, data);
      } catch (err) {
        logConsole("Failure Test Error", 500, err.message);
      }
    }

    async function pullStockMovements() {
      if (!currentToken) await requestOAuthToken();
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");

      try {
        const res = await fetch(`/api/proxy/stock-movements?wms_url=${encodeURIComponent(wmsUrl)}&token=${encodeURIComponent(currentToken)}`);
        const data = await res.json();
        logConsole("Pull Stock Delta Movements", res.status, data);
      } catch (err) {
        logConsole("Stock Delta Error", 500, err.message);
      }
    }

    async function fetchWebhooks() {
      try {
        const res = await fetch("/api/webhooks");
        const list = await res.json();
        const container = document.getElementById("webhook-feed");
        if (list.length === 0) {
          container.innerHTML = '<p class="text-slate-400 text-center py-4">No webhooks received yet.</p>';
          return;
        }
        container.innerHTML = list.map((item, idx) => `
          <div class="bg-white p-2.5 rounded border border-slate-200">
            <div class="flex items-center justify-between font-bold text-slate-800 text-[11px]">
              <span>#${idx + 1} Webhook Event: ${item.event_type || 'WMS_EVENT'}</span>
              <span class="text-slate-500 font-normal">${item.received_at}</span>
            </div>
            <pre class="mt-1 text-[10px] text-slate-600 bg-slate-50 p-1.5 rounded overflow-x-auto">${JSON.stringify(item.payload, null, 2)}</pre>
          </div>
        `).join("");
      } catch (err) {
        console.error(err);
      }
    }

    // Auto-initialize
    window.addEventListener("DOMContentLoaded", () => {
      randomizeGrnPayload();
      document.getElementById("current-port").innerText = window.location.port || "8085";
      document.getElementById("webhook-url-label").innerText = `http://${window.location.hostname || 'localhost'}:${window.location.port || '8085'}/webhook/wms-events`;
      setInterval(fetchWebhooks, 3000);
    });
  </script>
</body>
</html>
"""


@app.get("/", response_class=HTMLResponse)
async def serve_dashboard():
    return HTML_PAGE


class TokenProxyRequest(BaseModel):
    wms_url: str
    client_id: str
    client_secret: str


@app.post("/api/proxy/oauth-token")
async def proxy_oauth_token(req: TokenProxyRequest):
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.post(
                f"{req.wms_url.rstrip('/')}/oauth/token",
                json={
                    "grant_type": "client_credentials",
                    "client_id": req.client_id,
                    "client_secret": req.client_secret,
                    "scope": "warehouse.goods_receipt.create warehouse.orders.create warehouse.stock.read",
                },
            )
            return JSONResponse(status_code=resp.status_code, content=resp.json())
        except Exception as exc:
            return JSONResponse(status_code=502, content={"error": f"Failed to reach WMS at {req.wms_url}: {str(exc)}"})


class GrnProxyRequest(BaseModel):
    wms_url: str
    token: str
    payload: dict[str, Any]


@app.post("/api/proxy/send-grn")
async def proxy_send_grn(req: GrnProxyRequest):
    headers = {
        "Authorization": f"Bearer {req.token}",
        "Content-Type": "application/json",
        "X-Correlation-ID": f"MOCK-SAP-{int(time.time())}",
    }
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.post(
                f"{req.wms_url.rstrip('/')}/integration/sap/goods-receipt",
                headers=headers,
                json=req.payload,
            )
            try:
                body = resp.json()
            except Exception:
                body = resp.text
            return JSONResponse(status_code=resp.status_code, content=body)
        except Exception as exc:
            return JSONResponse(status_code=502, content={"error": f"Failed to send GRN: {str(exc)}"})


@app.get("/api/proxy/stock-movements")
async def proxy_stock_movements(wms_url: str, token: str):
    headers = {"Authorization": f"Bearer {token}"}
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            resp = await client.get(
                f"{wms_url.rstrip('/')}/oauth/stock-movements?limit=10",
                headers=headers,
            )
            return JSONResponse(status_code=resp.status_code, content=resp.json())
        except Exception as exc:
            return JSONResponse(status_code=502, content={"error": str(exc)})


@app.post("/webhook/wms-events")
async def receive_wms_webhook(request: Request):
    try:
        body = await request.json()
    except Exception:
        body = await request.body()
        body = body.decode("utf-8", errors="ignore")

    entry = {
        "received_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "event_type": request.headers.get("x-event-type", "WMS_EVENT"),
        "payload": body,
    }
    INCOMING_WEBHOOKS.insert(0, entry)
    if len(INCOMING_WEBHOOKS) > 50:
        INCOMING_WEBHOOKS.pop()

    return {"status": "received", "timestamp": entry["received_at"]}


@app.get("/api/webhooks")
async def get_webhooks():
    return INCOMING_WEBHOOKS


def main():
    parser = argparse.ArgumentParser(description="External ERP / SAP Integration Simulator")
    parser.add_argument("--port", type=int, default=8085, help="Port to run simulator (default: 8085)")
    parser.add_argument("--host", type=str, default="0.0.0.0", help="Host interface (default: 0.0.0.0)")
    args = parser.parse_args()

    print("=" * 65)
    print(f"🏭 External ERP / SAP Simulator is running!")
    print(f"👉 Open in your browser: http://localhost:{args.port}")
    print(f"👉 Webhook Receiver URL:  http://localhost:{args.port}/webhook/wms-events")
    print("=" * 65)

    uvicorn.run(app, host=args.host, port=args.port)


if __name__ == "__main__":
    main()
