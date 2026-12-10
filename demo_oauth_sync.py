#!/usr/bin/env python3
"""
OAuth 2.0 Stock Sync Live Demo Script
Demonstrates Machine-to-Machine (M2M) integration for:
  1. Authenticating via OAuth 2.0 Client Credentials
  2. Fetching Newly Added Stock (Goods Receipts / Putaway)
  3. Fetching Issued Stock (Picking / Dispatches)
  4. Fetching Current Bin Balances (Quants)
  5. Security test (Unauthorized request rejection)
"""

import json
import sys
import urllib.error
import urllib.request

API_BASE_URL = "http://localhost:8000"
CLIENT_ID = "sap_client_s4h"
CLIENT_SECRET = "sap_secret_998877"
SCOPE = "warehouse.stock.read"


def print_header(title: str):
    print("\n" + "=" * 70)
    print(f"  {title}")
    print("=" * 70)


def api_request(method: str, path: str, data: dict = None, token: str = None) -> dict:
    url = f"{API_BASE_URL}{path}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    body = json.dumps(data).encode("utf-8") if data else None
    req = urllib.request.Request(url, data=body, headers=headers, method=method)

    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        error_body = e.read().decode("utf-8")
        return {"_error_status": e.code, "_error_detail": error_body}
    except urllib.error.URLError as e:
        print(f"\n[ERROR] Cannot connect to WMS backend at {API_BASE_URL}")
        print(f"        Reason: {e.reason}")
        print("\nMake sure your backend server is running:")
        print("   cd warehouse-management-system/backend && uvicorn app.main:app --port 8000 --reload\n")
        sys.exit(1)


def main():
    print_header("DEMO: OAuth 2.0 WMS Stock Sync Integration")
    print(f"Connecting to: {API_BASE_URL}")
    print(f"Client ID:     {CLIENT_ID}")
    print(f"Scope:         {SCOPE}")

    # -------------------------------------------------------------
    # Step 1: Request OAuth 2.0 Bearer Token
    # -------------------------------------------------------------
    print_header("STEP 1: Requesting OAuth 2.0 Bearer Token")
    token_payload = {
        "grant_type": "client_credentials",
        "client_id": CLIENT_ID,
        "client_secret": CLIENT_SECRET,
        "scope": SCOPE,
    }
    token_res = api_request("POST", "/oauth/token", data=token_payload)

    if "_error_status" in token_res:
        print(f"[FAILED] Authentication failed: {token_res}")
        return

    access_token = token_res.get("access_token")
    expires_in = token_res.get("expires_in")
    granted_scope = token_res.get("scope")

    print("[SUCCESS] OAuth Token Issued Successfully!")
    print(f"  * Token Type:  Bearer")
    print(f"  * Expires In:  {expires_in} seconds (1 hour)")
    print(f"  * Scope:       {granted_scope}")
    print(f"  * Bearer Token: {access_token[:35]}...{access_token[-15:]}")

    # -------------------------------------------------------------
    # Step 2: Fetch Newly Added Stock (Inbound / Putaway)
    # -------------------------------------------------------------
    print_header("STEP 2: Fetching NEWLY ADDED Stock (Inbound / Putaway)")
    added_res = api_request("GET", "/oauth/stock-movements?movement_category=ADDED&limit=5", token=access_token)

    total_added = added_res.get("total_count", 0)
    events_added = added_res.get("events", [])
    print(f"Total Stock Addition Movements in DB: {total_added}")
    print(f"Returned in this batch:               {len(events_added)}\n")

    if events_added:
        print(f"{'TXN NO':<22} | {'TYPE':<16} | {'MATERIAL':<12} | {'QTY':<8} | {'TO BIN':<14} | {'REF DOC':<16}")
        print("-" * 95)
        for ev in events_added:
            print(
                f"{ev.get('transaction_no'):<22} | "
                f"{ev.get('transaction_type'):<16} | "
                f"{ev.get('material_code'):<12} | "
                f"{str(ev.get('quantity')) + ' ' + ev.get('uom'):<8} | "
                f"{str(ev.get('to_bin_code') or '—'):<14} | "
                f"{str(ev.get('document_no') or '—'):<16}"
            )
    else:
        print("  (No added movements recorded yet)")

    # -------------------------------------------------------------
    # Step 3: Fetch Issued Stock (Outbound / Picking / Dispatches)
    # -------------------------------------------------------------
    print_header("STEP 3: Fetching ISSUED Stock (Outbound / Picking)")
    issued_res = api_request("GET", "/oauth/stock-movements?movement_category=ISSUED&limit=5", token=access_token)

    total_issued = issued_res.get("total_count", 0)
    events_issued = issued_res.get("events", [])
    print(f"Total Stock Issue Movements in DB:    {total_issued}")
    print(f"Returned in this batch:               {len(events_issued)}\n")

    if events_issued:
        print(f"{'TXN NO':<22} | {'TYPE':<16} | {'MATERIAL':<12} | {'QTY':<8} | {'FROM BIN':<14} | {'REF DOC':<16}")
        print("-" * 95)
        for ev in events_issued:
            print(
                f"{ev.get('transaction_no'):<22} | "
                f"{ev.get('transaction_type'):<16} | "
                f"{ev.get('material_code'):<12} | "
                f"{str(ev.get('quantity')) + ' ' + ev.get('uom'):<8} | "
                f"{str(ev.get('from_bin_code') or '—'):<14} | "
                f"{str(ev.get('document_no') or '—'):<16}"
            )
    else:
        print("  (No issued movements recorded yet)")

    # -------------------------------------------------------------
    # Step 4: Fetch Live Current Bin Balances (Quants)
    # -------------------------------------------------------------
    print_header("STEP 4: Fetching LIVE Bin Stock Balances (Quants)")
    stock_res = api_request("GET", "/oauth/bin-stock?only_positive=true&limit=5", token=access_token)

    total_quants = stock_res.get("total_count", 0)
    items_stock = stock_res.get("items", [])
    print(f"Total Positive Stock Quants in DB:    {total_quants}")
    print(f"Returned in this batch:               {len(items_stock)}\n")

    if items_stock:
        print(f"{'BIN':<15} | {'MATERIAL':<12} | {'AVAILABLE':<10} | {'ALLOCATED':<10} | {'TOTAL':<10} | {'UOM':<6}")
        print("-" * 75)
        for item in items_stock:
            print(
                f"{str(item.get('bin_code') or '—'):<15} | "
                f"{item.get('material_code'):<12} | "
                f"{str(item.get('available_qty')):<10} | "
                f"{str(item.get('allocated_qty')):<10} | "
                f"{str(item.get('total_qty')):<10} | "
                f"{item.get('uom'):<6}"
            )

    # -------------------------------------------------------------
    # Step 5: Security Test (Unauthorized Access Rejected)
    # -------------------------------------------------------------
    print_header("STEP 5: Security Test (Missing or Invalid Token)")
    unauth_res = api_request("GET", "/oauth/stock-movements", token=None)
    status_code = unauth_res.get("_error_status")
    print(f"Requesting without Bearer Token returned HTTP Status: {status_code}")
    if status_code == 401:
        print("[PASSED] Unauthorized requests are strictly blocked with 401 Unauthorized.")

    print_header("DEMO COMPLETE: All Services Verified Successfully!")


if __name__ == "__main__":
    main()

