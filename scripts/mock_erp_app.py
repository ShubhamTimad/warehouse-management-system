#!/usr/bin/env python3
"""
Mock ERP / SAP Integration Simulator Application
Runs on port 8085 (or user-defined port).
Simulates an external ERP (SAP S/4HANA, Oracle ERP, MES) integrating with our WMS.

Usage:
    python scripts/mock_erp_app.py
    python scripts/mock_erp_app.py --port 8085
"""

import argparse
import json
import os
import sys
import time
from typing import Any

import httpx
import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse, JSONResponse
from pydantic import BaseModel

app = FastAPI(title="External ERP / SAP Simulator")

# Store for incoming webhooks received from WMS
INCOMING_WEBHOOKS: list[dict[str, Any]] = []

# Default WMS URL from environment or fallback
DEFAULT_WMS_URL = os.environ.get("WMS_URL", "http://backend:9006")

HTML_PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>External ERP / SAP Integration Simulator (Port 9002)</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    pre { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
  </style>
</head>
<body class="bg-slate-100 text-slate-800 min-h-screen">
  <!-- Top Navigation Bar -->
  <header class="bg-slate-900 text-white px-6 py-4 shadow-md flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-3">
      <div class="size-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-white shadow-md text-sm">
        SAP
      </div>
      <div>
        <h1 class="text-base font-bold leading-tight flex items-center gap-2">
          <span>External ERP (SAP S/4HANA) Simulator</span>
          <span class="text-[10px] font-semibold bg-blue-900 text-blue-200 px-2 py-0.5 rounded-full border border-blue-700">Port 9002</span>
        </h1>
        <p class="text-xs text-slate-400">Tester Sandbox for Inbound & Outbound Integration APIs</p>
      </div>
    </div>

    <div class="flex items-center gap-3">
      <a href="http://185.209.229.33:3000/admin?tab=integration" target="_blank" class="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-3 rounded-lg shadow transition">
        <span>↗ Open WMS Integration Dashboard</span>
      </a>
      <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950 text-emerald-400 border border-emerald-800 text-xs font-semibold">
        <span class="size-2 rounded-full bg-emerald-400 animate-pulse"></span>
        Ready on Port <strong id="current-port">9002</strong>
      </span>
    </div>
  </header>

  <main class="max-w-7xl mx-auto p-6 space-y-6">
    <!-- Step 1: Target Connection Setup -->
    <div class="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <span class="size-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">1</span>
          <span>Target WMS Connection Settings</span>
        </h2>
        <div class="flex items-center gap-1.5 text-xs">
          <span class="text-slate-500 font-semibold text-[11px]">Quick Presets:</span>
          <button type="button" onclick="setPresetUrl('http://backend:9006')" class="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded border border-slate-300">
            Internal Docker (http://backend:9006)
          </button>
          <button type="button" onclick="setPresetUrl('http://185.209.229.33:9001')" class="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded border border-slate-300">
            VPS Public (http://185.209.229.33:9001)
          </button>
          <button type="button" onclick="setPresetUrl('http://localhost:9001')" class="text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded border border-slate-300">
            Localhost (9001)
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Target WMS Base URL</label>
          <input type="text" id="wms-url" value="" class="w-full text-xs font-mono rounded-lg border border-slate-300 px-3 py-2 bg-slate-50 focus:bg-white" />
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
            <span>🔑 Connect & Get Token</span>
          </button>
        </div>
      </div>

      <!-- Token status banner -->
      <div id="token-status" class="mt-3 p-3 rounded-lg border border-emerald-200 bg-emerald-50/70 text-xs hidden">
        <div class="flex items-center justify-between">
          <span class="font-bold text-emerald-900 flex items-center gap-1.5">
            <span class="size-2 rounded-full bg-emerald-500"></span> Active OAuth 2.0 Bearer Token (Authenticated):
          </span>
          <span class="text-[10px] font-mono text-emerald-800 bg-emerald-200 px-2 py-0.5 rounded font-bold">Expires in: 3600s</span>
        </div>
        <p id="token-val" class="font-mono text-[11px] text-slate-700 break-all mt-1 bg-white p-2 rounded border border-emerald-200"></p>
      </div>
    </div>

    <!-- Step 2: Test Scenarios -->
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Left Column: Test Scenarios -->
      <div class="space-y-4">
        <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <span class="size-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">2</span>
          <span>Tester Scenarios (Click to Execute)</span>
        </h2>

        <!-- SCENARIO 1: Positive Goods Receipt -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-black bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">POST</span>
              <h3 class="text-xs font-bold text-slate-900">Scenario 1: Positive Goods Receipt (GRN)</h3>
            </div>
            <button onclick="randomizeGrnPayload()" class="text-[11px] font-semibold text-blue-600 hover:underline">🎲 Randomize PO/Doc #</button>
          </div>
          <p class="text-[11px] text-slate-500">
            Simulates SAP sending incoming PO with Material <code>EP1014</code> (Heat Resistant Silicone Sealant), Qty 25.
            <br/><span class="text-emerald-700 font-bold">Expected: HTTP 201 Created &middot; Status: PROCESSED OK in WMS.</span>
          </p>

          <textarea id="payload-grn" rows="6" class="w-full text-[11px] font-mono p-2 rounded-lg border border-slate-200 bg-slate-950 text-slate-50"></textarea>

          <button onclick="sendGrn()" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            ▶ Run Test: Inbound Goods Receipt (GRN)
          </button>
        </div>

        <!-- SCENARIO 2: Positive Material Order -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-black bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded">POST</span>
              <h3 class="text-xs font-bold text-slate-900">Scenario 2: Positive Material / Delivery Order</h3>
            </div>
          </div>
          <p class="text-[11px] text-slate-500">
            Simulates ERP sending a sales or transfer order into WMS.
            <br/><span class="text-emerald-700 font-bold">Expected: HTTP 201 Created &middot; Appears in WMS Order list.</span>
          </p>

          <button onclick="sendOrder()" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            ▶ Run Test: Inbound Material Order
          </button>
        </div>

        <!-- SCENARIO 3: Negative Test (Invalid Payload) -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-black bg-rose-100 text-rose-800 px-1.5 py-0.5 rounded">POST</span>
              <h3 class="text-xs font-bold text-slate-900">Scenario 3: Negative Test (Invalid / Missing Fields)</h3>
            </div>
          </div>
          <p class="text-[11px] text-slate-500">
            Sends an incomplete payload missing required PO items.
            <br/><span class="text-rose-700 font-bold">Expected: HTTP 400 &middot; Status: FAILED in WMS with error reason.</span>
          </p>

          <button onclick="sendInvalidPayload()" class="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            ▶ Run Test: Negative / Validation Error Logging
          </button>
        </div>

        <!-- SCENARIO 4: Pull Outbound Stock Movements -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-mono font-black bg-slate-200 text-slate-800 px-1.5 py-0.5 rounded">GET</span>
              <h3 class="text-xs font-bold text-slate-900">Scenario 4: Pull Stock Movement Delta Stream</h3>
            </div>
          </div>
          <p class="text-[11px] text-slate-500">
            ERP queries WMS for all newly added, issued, and transferred stock movements.
            <br/><span class="text-blue-700 font-bold">Expected: HTTP 200 OK &middot; Returns delta events list.</span>
          </p>

          <button onclick="pullStockMovements()" class="w-full bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs py-2 px-4 rounded-lg shadow transition cursor-pointer">
            ▶ Run Test: Pull Stock Delta Stream
          </button>
        </div>
      </div>

      <!-- Right Column: Results & Live Webhook Listener -->
      <div class="space-y-4">
        <h2 class="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="size-5 rounded-full bg-blue-600 text-white text-[10px] flex items-center justify-center font-bold">3</span>
            <span>Execution Results & Verification</span>
          </div>
          <button onclick="clearConsole()" class="text-[11px] font-semibold text-slate-500 hover:text-slate-800">Clear</button>
        </h2>

        <!-- Latest Result Card -->
        <div id="latest-result-card" class="hidden rounded-xl border p-4 shadow-xs">
          <div class="flex items-center justify-between font-bold text-xs">
            <span id="result-status-title" class="flex items-center gap-1.5"></span>
            <span id="result-duration" class="font-mono text-[11px] text-slate-500"></span>
          </div>
          <p id="result-instruction" class="text-xs mt-2 font-medium"></p>
        </div>

        <!-- Live Console Logs -->
        <div class="bg-slate-950 rounded-xl p-4 border border-slate-800 text-slate-200 font-mono text-xs h-[300px] overflow-y-auto space-y-3 shadow-inner" id="console-logs">
          <div class="text-slate-500">Ready for testing. Select any test scenario on the left.</div>
        </div>

        <!-- Webhook Receiver -->
        <div class="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-2">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="size-2 rounded-full bg-emerald-500 animate-ping"></span>
              <h3 class="text-xs font-bold text-slate-900">Webhook Receiver (WMS Outbound Events)</h3>
            </div>
            <button onclick="fetchWebhooks()" class="text-[11px] text-blue-600 font-semibold hover:underline">↻ Refresh</button>
          </div>
          <p class="text-[11px] text-slate-500">
            Configure this Webhook URL in WMS Settings &rarr; Integration:
            <code class="block font-bold text-blue-700 bg-blue-50 px-2 py-1 rounded border border-blue-200 mt-1 font-mono text-[10px]" id="webhook-url-label">http://185.209.229.33:9002/webhook/wms-events</code>
          </p>

          <div id="webhook-feed" class="max-h-[140px] overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs space-y-2">
            <p class="text-slate-400 text-center py-4">No outbound webhooks received yet.</p>
          </div>
        </div>
      </div>
    </div>
  </main>

  <script>
    let currentToken = "";

    function setPresetUrl(url) {
      document.getElementById("wms-url").value = url;
    }

    function showResultCard(status, title, instruction, duration, transactionId) {
      const card = document.getElementById("latest-result-card");
      const titleEl = document.getElementById("result-status-title");
      const durEl = document.getElementById("result-duration");
      const instEl = document.getElementById("result-instruction");

      card.classList.remove("hidden");
      durEl.innerText = duration + "ms";

      const txBadge = transactionId
        ? `<div class="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-slate-300 font-mono text-xs font-bold text-blue-700 shadow-2xs"><span>Transaction ID:</span> <span>${transactionId}</span></div>`
        : "";

      if (status >= 200 && status < 300) {
        card.className = "rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-xs";
        titleEl.className = "text-emerald-800 font-bold flex items-center gap-1.5";
        titleEl.innerHTML = `✓ ${title} (HTTP ${status} SUCCESS)`;
        instEl.className = "text-xs mt-2 text-emerald-900 font-medium";
        instEl.innerHTML = `<div><strong>Verification:</strong> ${instruction} <a href="http://185.209.229.33:3000/admin?tab=integration" target="_blank" class="underline font-bold text-blue-700 ml-1">Open WMS System Integration ↗</a></div>${txBadge}`;
      } else {
        card.className = "rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-xs";
        titleEl.className = "text-rose-800 font-bold flex items-center gap-1.5";
        titleEl.innerHTML = `❌ ${title} (HTTP ${status})`;
        instEl.className = "text-xs mt-2 text-rose-900 font-medium";
        instEl.innerHTML = `<div><strong>Verification:</strong> ${instruction} <a href="http://185.209.229.33:3000/admin?tab=integration" target="_blank" class="underline font-bold text-blue-700 ml-1">Check FAILED Log in WMS ↗</a></div>${txBadge}`;
      }
    }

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
      document.getElementById("latest-result-card").classList.add("hidden");
    }

    function randomizeGrnPayload() {
      const now = Date.now();
      const poNum = "PO-45000" + (now % 10000);
      const sapDoc = "5000" + (now % 100000);

      const payload = {
        MBLNR: sapDoc,
        BUDAT: new Date().toISOString().split("T")[0],
        BLDAT: new Date().toISOString().split("T")[0],
        WERKS: "PUNE",
        LGNUM: "PUN-RM",
        LIFNR: "SUP-GL",
        EBELN: poNum,
        XBLNR: "CHALLAN-" + (now % 1000),
        BKTXT: "Live Demo SAP Integration Test",
        ITEMS: [
          {
            MATNR: "PUN-BAT-001",
            MAKTX: "Isopropyl Alcohol (IPA)",
            MATKL: "CHEMICALS",
            ERFMG: 25.0,
            ERFME: "L",
            BWART: "101",
            CHARG: "BATCH-" + new Date().getFullYear() + "-A",
            LGPLA: "PUN-RM-SL01-R01-B01"
          }
        ]
      };
      document.getElementById("payload-grn").value = JSON.stringify(payload, null, 2);
    }

    async function requestOAuthToken() {
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const clientId = document.getElementById("client-id").value;
      const clientSecret = document.getElementById("client-secret").value;
      const t0 = performance.now();

      try {
        const res = await fetch("/api/proxy/oauth-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, client_id: clientId, client_secret: clientSecret })
        });
        const data = await res.json();
        const duration = Math.round(performance.now() - t0);
        logConsole("OAuth 2.0 Token Request", res.status, data);

        if (res.ok && data.access_token) {
          currentToken = data.access_token;
          document.getElementById("token-val").innerText = currentToken;
          document.getElementById("token-status").classList.remove("hidden");
          showResultCard(res.status, "Authentication Successful", "Token generated and active. You can now execute Inbound tests.", duration);
        } else {
          showResultCard(res.status, "Authentication Failed", data.error || data.detail || "Invalid credentials", duration);
        }
      } catch (err) {
        logConsole("OAuth 2.0 Token Failed", 500, err.message);
        showResultCard(500, "Connection Error", "Could not connect to WMS at " + wmsUrl, 0);
      }
    }

    async function sendGrn() {
      if (!currentToken) await requestOAuthToken();
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const payloadStr = document.getElementById("payload-grn").value;
      const t0 = performance.now();

      try {
        const payload = JSON.parse(payloadStr);
        const res = await fetch("/api/proxy/send-grn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, token: currentToken, payload: payload })
        });
        const data = await res.json();
        const duration = Math.round(performance.now() - t0);
        logConsole("Inbound Goods Receipt (GRN)", res.status, data);

        const txId = data.transaction_id || data.transaction_code || "";
        if (res.ok) {
          showResultCard(res.status, "Goods Receipt Created", `PO ${payload.EBELN} processed. Open WMS &rarr; System Integration &rarr; Inbound Log to see PROCESSED record.`, duration, txId);
        } else {
          showResultCard(res.status, "Goods Receipt Error", data.detail || data.error || "WMS rejected payload", duration, txId);
        }
      } catch (err) {
        logConsole("Inbound GRN Error", 500, err.message);
        showResultCard(500, "Network Error", err.message, 0);
      }
    }

    async function sendOrder() {
      if (!currentToken) await requestOAuthToken();
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const now = Date.now();
      const orderPayload = {
        ORDER_NO: "ORD-SAP-" + (now % 10000),
        ORDER_TYPE: "STANDARD",
        WERKS: "PUNE",
        LGNUM: "PUN-RM",
        ITEMS: [
          {
            POSNR: "000010",
            MATNR: "PUN-BAT-001",
            MAKTX: "Isopropyl Alcohol (IPA)",
            KWMENG: 10.0,
            VRKME: "L"
          }
        ]
      };
      const t0 = performance.now();

      try {
        const res = await fetch("/api/proxy/send-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, token: currentToken, payload: orderPayload })
        });
        const data = await res.json();
        const duration = Math.round(performance.now() - t0);
        logConsole("Inbound Material Order", res.status, data);

        const txId = data.transaction_id || data.transaction_code || "";
        if (res.ok) {
          showResultCard(res.status, "Material Order Created", `Order ${orderPayload.ORDER_NO} accepted by WMS.`, duration, txId);
        } else {
          showResultCard(res.status, "Order Creation Error", data.detail || data.error || "Rejected", duration, txId);
        }
      } catch (err) {
        logConsole("Order Error", 500, err.message);
      }
    }

    async function sendInvalidPayload() {
      if (!currentToken) await requestOAuthToken();
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const badPayload = {
        MBLNR: "INVALID_TEST_DOC",
        ITEMS: []
      };
      const t0 = performance.now();

      try {
        const res = await fetch("/api/proxy/send-grn", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ wms_url: wmsUrl, token: currentToken, payload: badPayload })
        });
        const data = await res.json();
        const duration = Math.round(performance.now() - t0);
        logConsole("Negative Test: Invalid Payload", res.status, data);
        const txId = data.transaction_id || data.transaction_code || "";
        showResultCard(res.status, "Negative Test Triggered", "WMS correctly logged this as FAILED. Check WMS Inbound Log to verify the failure message and error count.", duration, txId);
      } catch (err) {
        logConsole("Failure Test Error", 500, err.message);
      }
    }

    async function pullStockMovements() {
      if (!currentToken) await requestOAuthToken();
      const wmsUrl = document.getElementById("wms-url").value.replace(/\\/$/, "");
      const t0 = performance.now();

      try {
        const res = await fetch(`/api/proxy/stock-movements?wms_url=${encodeURIComponent(wmsUrl)}&token=${encodeURIComponent(currentToken)}`);
        const data = await res.json();
        const duration = Math.round(performance.now() - t0);
        logConsole("Pull Stock Delta Movements", res.status, data);
        showResultCard(res.status, "Stock Delta Pulled", `Retrieved ${data.items?.length || 0} movement delta events from WMS.`, duration);
      } catch (err) {
        logConsole("Stock Delta Error", 500, err.message);
      }
    }

    async function fetchWebhooks() {
      try {
        const res = await fetch("/api/webhooks");
        const list = await res.json();
        const container = document.getElementById("webhook-feed");
        if (!list || list.length === 0) {
          container.innerHTML = '<p class="text-slate-400 text-center py-4">No outbound webhooks received yet.</p>';
          return;
        }
        container.innerHTML = list.map((item, idx) => `
          <div class="bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
            <div class="flex items-center justify-between font-bold text-slate-800 text-[11px]">
              <span class="text-blue-700">#${idx + 1} Webhook: ${item.event_type || 'WMS_EVENT'}</span>
              <span class="text-slate-500 font-normal text-[10px]">${item.received_at}</span>
            </div>
            <pre class="mt-1 text-[10px] text-slate-700 bg-slate-50 p-1.5 rounded overflow-x-auto leading-tight">${JSON.stringify(item.payload, null, 2)}</pre>
          </div>
        `).join("");
      } catch (err) {
        console.error(err);
      }
    }

    window.addEventListener("DOMContentLoaded", () => {
      randomizeGrnPayload();
      const currentHost = window.location.hostname || "185.209.229.33";
      const currentPort = window.location.port || "9002";

      document.getElementById("current-port").innerText = currentPort;
      document.getElementById("webhook-url-label").innerText = `http://${currentHost}:${currentPort}/webhook/wms-events`;

      // Set default WMS URL
      const initialWmsUrl = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
        ? "http://localhost:9001"
        : "http://backend:9006";
      document.getElementById("wms-url").value = initialWmsUrl;

      setInterval(fetchWebhooks, 3000);
    });
  </script>
</body>
</html>
"""


@app.api_route("/", methods=["GET", "HEAD"], response_class=HTMLResponse)
async def serve_dashboard():
    return HTML_PAGE


@app.api_route("/healthz", methods=["GET", "HEAD"])
async def healthz():
    return {"status": "ok", "app": "mock-erp-simulator"}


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
    endpoints = [
        f"{req.wms_url.rstrip('/')}/integration/sap/goods-receipt",
        f"{req.wms_url.rstrip('/')}/warehouse/integration/sap/goods-receipt",
        f"{req.wms_url.rstrip('/')}/api/integration/sap/goods-receipt",
        f"{req.wms_url.rstrip('/')}/api/warehouse/integration/sap/goods-receipt",
        f"{req.wms_url.rstrip('/')}/lpn/oracle/lpn/import",
    ]
    async with httpx.AsyncClient(timeout=15.0) as client:
        last_resp = None
        for ep in endpoints:
            try:
                resp = await client.post(ep, headers=headers, json=req.payload)
                if resp.status_code != 404:
                    try:
                        body = resp.json()
                    except Exception:
                        body = resp.text
                    return JSONResponse(status_code=resp.status_code, content=body)
                else:
                    try:
                        body = resp.json()
                        detail = body.get("detail", "")
                        if detail != "Not Found":
                            return JSONResponse(status_code=404, content=body)
                    except Exception:
                        pass
                last_resp = resp
            except Exception as exc:
                return JSONResponse(status_code=502, content={"error": f"Failed to send GRN to {ep}: {str(exc)}"})
        return JSONResponse(status_code=404, content={"detail": f"Goods Receipt endpoint not found at {endpoints}"})


@app.post("/api/proxy/send-order")
async def proxy_send_order(req: GrnProxyRequest):
    headers = {
        "Authorization": f"Bearer {req.token}",
        "Content-Type": "application/json",
        "X-Correlation-ID": f"MOCK-SAP-{int(time.time())}",
    }
    endpoints = [
        f"{req.wms_url.rstrip('/')}/integration/sap/order",
        f"{req.wms_url.rstrip('/')}/warehouse/integration/sap/order",
        f"{req.wms_url.rstrip('/')}/api/integration/sap/order",
        f"{req.wms_url.rstrip('/')}/api/warehouse/integration/sap/order",
    ]
    async with httpx.AsyncClient(timeout=15.0) as client:
        for ep in endpoints:
            try:
                resp = await client.post(ep, headers=headers, json=req.payload)
                if resp.status_code != 404:
                    try:
                        body = resp.json()
                    except Exception:
                        body = resp.text
                    return JSONResponse(status_code=resp.status_code, content=body)
                else:
                    try:
                        body = resp.json()
                        detail = body.get("detail", "")
                        if detail != "Not Found":
                            return JSONResponse(status_code=404, content=body)
                    except Exception:
                        pass
            except Exception as exc:
                return JSONResponse(status_code=502, content={"error": f"Failed to send Order to {ep}: {str(exc)}"})
        return JSONResponse(status_code=404, content={"detail": f"Order endpoint not found at {endpoints}"})


@app.get("/api/proxy/stock-movements")
async def proxy_stock_movements(wms_url: str, token: str):
    headers = {"Authorization": f"Bearer {token}"}
    endpoints = [
        f"{wms_url.rstrip('/')}/oauth/stock-movements?limit=10",
        f"{wms_url.rstrip('/')}/warehouse/oauth/stock-movements?limit=10",
        f"{wms_url.rstrip('/')}/warehouse/integration/sap/stock-movements?limit=10",
    ]
    async with httpx.AsyncClient(timeout=10.0) as client:
        for ep in endpoints:
            try:
                resp = await client.get(ep, headers=headers)
                if resp.status_code != 404:
                    return JSONResponse(status_code=resp.status_code, content=resp.json())
            except Exception as exc:
                return JSONResponse(status_code=502, content={"error": str(exc)})
        return JSONResponse(status_code=404, content={"detail": "Stock movements endpoint not found"})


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
    print(f"👉 Open in your browser: http://185.209.229.33:{args.port} (or http://localhost:{args.port})")
    print(f"👉 Webhook Receiver URL:  http://185.209.229.33:{args.port}/webhook/wms-events")
    print("=" * 65)

    uvicorn.run(app, host=args.host, port=args.port)


if __name__ == "__main__":
    main()
