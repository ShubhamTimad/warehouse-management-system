import requests

url = "http://localhost:9006/api"
session = requests.Session()

resp = session.post(f"{url}/login", json={
    "email": "shubham@admin.com",
    "password": "shubham@123"
})
token = resp.json()["access_token"]
headers = {"Authorization": f"Bearer {token}"}

payload = {
    "name": "Test Plant from API",
    "code": "TEST-PLANT-001",
    "type": "PLANT",
    "parent_id": None
}

r = session.post(f"{url}/admin/org-units", json=payload, headers=headers)
print(f"Status: {r.status_code}")
print(r.text)
