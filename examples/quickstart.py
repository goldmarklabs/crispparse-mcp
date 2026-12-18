import os, requests
h = {"Content-Type": "application/json"}
if os.getenv("CRISPPARSE_API_KEY"):
    h["Authorization"] = f"Bearer {os.environ['CRISPPARSE_API_KEY']}"
r = requests.post("https://crispparse.com/api/v1/extract/fast", headers=h, json={"url": "https://example.com", "mode": "markdown"}, timeout=15)
print(r.status_code, r.json())
