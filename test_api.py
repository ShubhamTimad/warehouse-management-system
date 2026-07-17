import requests

url = "http://localhost:9006/api"
session = requests.Session()

# 1. Login
resp = session.post(f"{url}/login", json={
    "email": "shubham@admin.com",
    "password": "shubham@123"
})
if resp.status_code != 200:
    print("Login failed:", resp.text)
    exit(1)

token = resp.json()["access_token"]
headers = {"Authorization": f"Bearer {token}"}

# 2. Check all endpoints
endpoints = [
    "/admin/users",
    "/admin/roles",
    "/admin/permissions/catalog",
    "/admin/org-units?type=PLANT",
    "/admin/warehouses?limit=200",
    "/admin/storage-locations?limit=200",
    "/admin/storage-types?limit=200",
    "/admin/stations?limit=200",
    "/admin/racks?limit=200",
    "/admin/levels?limit=200",
    "/admin/bins?limit=200",
    "/admin/purchase-orders?limit=200",
    "/admin/purchase-orders/form-options",
    "/admin/settings/password-policy",
    "/admin/settings/auth-policy",
    "/admin/settings/session-idle",
    "/admin/settings/financial-year",
    "/admin/settings/warehouse-codes",
]

for ep in endpoints:
    r = session.get(f"{url}{ep}", headers=headers)
    if r.status_code != 200:
        print(f"FAILED: {ep} - {r.status_code} {r.text}")
    else:
        print(f"OK: {ep}")
