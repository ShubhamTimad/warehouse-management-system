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

# 2. Fetch dashboard
r = session.get(f"{url}/warehouse/dashboard", headers=headers)
print(r.status_code)
print(r.text)
