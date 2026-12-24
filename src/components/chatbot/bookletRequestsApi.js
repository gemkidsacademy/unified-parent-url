const REQUESTS_URL =
  "https://krishbackend-production-9603.up.railway.app/booklet-access-requests";

async function send(url, options) {
  const response = await fetch(url, options);
  if (response.ok) return response.json();
  const error = new Error(`Booklet requests: ${response.status}`);
  error.status = response.status;
  throw error;
}

// Requests of the logged-in admin's own centre. Waiting ones come first.
export async function loadBookletRequests() {
  return (await send(REQUESTS_URL)).requests;
}

export function decideBookletRequest(id, approve) {
  return send(`${REQUESTS_URL}/${id}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ approve }),
  });
}
