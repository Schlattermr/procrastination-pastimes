// Calls the API and returns { ok, status, data }. Throws only if the server can't be reached.
export async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`/api/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Plain text message
  }
  return { ok: response.ok, status: response.status, data };
}

// Turns a failed response into something to show the user
export function errorMessage({ status, data }) {
  if (status === 429) return 'Too many tries. Wait a minute and try again.';
  if (data?.errors) return Object.values(data.errors).flat().join(' ');
  return typeof data === 'string' && data ? data : 'Something went wrong. Please try again.';
}
