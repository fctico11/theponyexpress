const resendBase = "https://api.resend.com";
const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function reply(status, body, headers) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

async function resendPost(path, token, body, signal) {
  return fetch(resendBase + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
}

async function isDuplicate(response) {
  if (![400, 409, 422].includes(response.status)) return false;
  const error = await response.json().catch(() => null);
  return /already (?:exists|been added|in (?:this|the) segment)|duplicate/i.test(error?.message || "");
}

async function joinSegment(email, token, segmentId) {
  const signal = AbortSignal.timeout(8000);
  // Omitting "unsubscribed" preserves the global opt-out of an existing contact.
  const created = await resendPost("/contacts", token, { email, segments: [{ id: segmentId }] }, signal);
  if (created.ok) return true;
  if (!await isDuplicate(created)) {
    console.warn("Waitlist contact creation failed", created.status);
    return false;
  }

  // Someone already in Resend may still be new to the waitlist segment.
  const path = `/contacts/${encodeURIComponent(email)}/segments/${encodeURIComponent(segmentId)}`;
  const added = await resendPost(path, token, undefined, signal);
  if (added.ok || await isDuplicate(added)) return true;
  console.warn("Waitlist segment enrollment failed", added.status);
  return false;
}

export default {
  async fetch(request) {
    if (request.method !== "POST") return reply(405, { ok: false }, { Allow: "POST" });
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "")) {
      return reply(415, { ok: false });
    }
    if (Number(request.headers.get("content-length")) > 2048) return reply(413, { ok: false });
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const [localPart] = email.split("@");
    if (email.length > 254 || localPart.length > 64 || !emailPattern.test(email)) {
      return reply(400, { ok: false });
    }
    if (body.website) return reply(400, { ok: false });

    const token = process.env.RESEND_API_KEY;
    const segmentId = process.env.RESEND_WAITLIST_SEGMENT_ID;
    if (!token || !segmentId) {
      console.warn("Waitlist Resend configuration is missing");
      return reply(503, { ok: false });
    }

    try {
      if (await joinSegment(email, token, segmentId)) return reply(200, { ok: true });
    } catch {
      console.warn("Waitlist Resend request failed");
    }
    return reply(503, { ok: false });
  },
};
