import requests

url = "http://localhost:9006/api"
session = requests.Session()

resp = session.post(f"{url}/login", json={
    "email": "shubham@admin.com",
    "password": "shubham@123"
})
token = resp.json()["access_token"]
headers = {"Authorization": f"Bearer {token}"}

r = session.get(f"{url}/admin/org-units?type=PLANT", headers=headers)
print("PLANTS:")
print(r.json())
