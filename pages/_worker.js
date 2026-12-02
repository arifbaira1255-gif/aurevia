// AUREVIA — Pages Functions (advanced mode)
// Ported 1:1 from the original Cloudflare Worker "asa" (asa.mcfinderpro.workers.dev).
// Serves the static site through env.ASSETS and the /api/* endpoints through D1.
// Only the notification relay address and the security headers were left unchanged
// so the behaviour matches the source site exactly.

const NOTIFY_EMAIL = "arifbaira4@gmail.com";
const MAX_BODY = 64 * 1024;
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
const SEC = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), microphone=(), camera=()",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Content-Security-Policy":
    "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self' https://formsubmit.co; base-uri 'self'; form-action 'self'",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

const str = (v, max = 5000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v);

function appId() {
  const d = new Date();
  const y = d.getUTCFullYear();
  const rand = crypto.getRandomValues(new Uint8Array(4));
  const hex = [...rand].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return `ASA-${y}-${hex}`;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

async function notify(kind, id, fields) {
  const rows = Object.entries(fields)
    .filter(([, v]) => v)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;border-bottom:1px solid #eee;font:600 12px system-ui;color:#666;text-transform:uppercase;letter-spacing:.06em;vertical-align:top">${esc(k)}</td><td style="padding:6px 12px;border-bottom:1px solid #eee;font:14px system-ui;color:#111">${esc(v).replace(/\n/g, "<br>")}</td></tr>`
    )
    .join("");
  const subject =
    kind === "apply"
      ? `ASA application ${id} — ${fields["Venture"] || fields["Name"] || "new"}`
      : `ASA support ${id} — ${fields["Subject"] || "new request"}`;
  const html = `<div style="max-width:640px;margin:0 auto;font-family:system-ui,-apple-system,sans-serif"><div style="background:#0A0A0B;color:#FBFAF7;padding:20px 24px;border-radius:10px 10px 0 0"><div style="font:600 13px system-ui;letter-spacing:.16em;text-transform:uppercase">ASA</div><div style="font:400 20px Georgia,serif;margin-top:6px">${kind === "apply" ? "New venture application" : "New support request"}</div><div style="font:13px system-ui;color:#B4552D;margin-top:4px">${esc(id)}</div></div><table style="width:100%;border-collapse:collapse;background:#fff;border:1px solid #eee;border-top:0">${rows}</table><div style="padding:14px 24px;font:12px system-ui;color:#888;background:#FBFAF7;border:1px solid #eee;border-top:0;border-radius:0 0 10px 10px">Submitted ${new Date().toISOString()} · ASA Global Venture Studio</div></div>`;
  void html;
  try {
    const r = await fetch(`https://formsubmit.co/ajax/${NOTIFY_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: subject,
        _template: "table",
        _captcha: "false",
        Reference: id,
        ...fields,
      }),
    });
    if (r.ok) return { sent: true, via: "formsubmit" };
    return { sent: false, via: "formsubmit", status: r.status };
  } catch (e) {
    return { sent: false, via: "formsubmit", error: String(e).slice(0, 200) };
  }
}

async function handleApply(req, env) {
  const b = await req.json().catch(() => null);
  if (!b) return json({ ok: false, error: "Invalid request body." }, 400);
  const name = str(b.name, 120),
    email = str(b.email, 200),
    country = str(b.country, 160),
    startup = str(b.startup, 160),
    summary = str(b.summary, 3000),
    problem = str(b.problem, 3000),
    stage = str(b.stage, 80),
    consent = str(b.consent, 10);
  const errors = [];
  if (name.length < 2) errors.push("Please enter your full name.");
  if (!isEmail(email)) errors.push("Please enter a valid email address.");
  if (country.length < 2) errors.push("Please enter your country and city.");
  if (startup.length < 2) errors.push("Please enter a venture or company name.");
  if (summary.length < 20) errors.push("Please describe what the venture is (at least 20 characters).");
  if (problem.length < 20) errors.push("Please describe the problem it solves (at least 20 characters).");
  if (!stage) errors.push("Please select your current stage.");
  if (consent !== "yes") errors.push("Please accept the privacy policy and terms.");
  if (errors.length) return json({ ok: false, error: errors[0], errors }, 400);
  if (str(b._honey, 50)) return json({ ok: true, message: "Thank you — your submission has been received." });

  const needs = Array.isArray(b.needs)
    ? b.needs.map((x) => str(x, 80)).filter(Boolean).join(", ")
    : str(b.needs, 400);
  const id = appId();
  const record = {
    id, kind: "apply", name, email,
    phone: str(b.phone, 60),
    country, role: str(b.role, 80), startup,
    website: str(b.website, 300), summary, problem,
    industry: str(b.industry, 80), model: str(b.model, 80), stage,
    assets: str(b.assets, 3000), needs,
    budget: str(b.budget, 80), timeline: str(b.timeline, 80),
    notes: str(b.notes, 3000), status: "new",
  };
  try {
    await env.DB.prepare(
      `INSERT INTO applications (id, kind, name, email, phone, country, role, startup, website, summary, problem, industry, model, stage, assets, needs, budget, timeline, notes, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`
    )
      .bind(
        record.id, record.kind, record.name, record.email, record.phone, record.country,
        record.role, record.startup, record.website, record.summary, record.problem,
        record.industry, record.model, record.stage, record.assets, record.needs,
        record.budget, record.timeline, record.notes, record.status
      )
      .run();
  } catch (e) {
    return json({ ok: false, error: "We could not save your application. Please try again." }, 500);
  }
  const mail = await notify("apply", id, {
    Name: name, Email: email, Phone: record.phone, Location: country, Role: record.role,
    Venture: startup, Website: record.website, Summary: summary, Problem: problem,
    Industry: record.industry, Model: record.model, Stage: stage,
    "Existing assets": record.assets, Needs: needs, Budget: record.budget,
    Timeline: record.timeline, Notes: record.notes,
  });
  return json({
    ok: true, id,
    message: `Thank you — your application has been received. Your reference is <strong>${esc(id)}</strong>. We will be in touch at ${esc(email)}.`,
    notified: mail.sent,
  });
}

async function handleSupport(req, env) {
  const b = await req.json().catch(() => null);
  if (!b) return json({ ok: false, error: "Invalid request body." }, 400);
  const name = str(b.name, 120),
    email = str(b.email, 200),
    type = str(b.type, 100),
    subject = str(b.subject, 200),
    message = str(b.message, 5000),
    consent = str(b.consent, 10);
  const errors = [];
  if (name.length < 2) errors.push("Please enter your name.");
  if (!isEmail(email)) errors.push("Please enter a valid email address.");
  if (!type) errors.push("Please select what this is about.");
  if (subject.length < 3) errors.push("Please enter a subject.");
  if (message.length < 10) errors.push("Please describe the issue (at least 10 characters).");
  if (consent !== "yes") errors.push("Please accept the privacy policy.");
  if (errors.length) return json({ ok: false, error: errors[0], errors }, 400);
  if (str(b._honey, 50)) return json({ ok: true, message: "Thank you — your request has been received." });

  const id = "SUP-" + appId().slice(4);
  try {
    await env.DB.prepare(
      `INSERT INTO applications (id, kind, name, email, phone, country, role, startup, website, summary, problem, industry, model, stage, assets, needs, budget, timeline, notes, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now'))`
    )
      .bind(
        id, "support", name, email, str(b.phone, 60), "", "", str(b.organisation, 160),
        "", subject, message, type, "", str(b.priority, 40), "", str(b.reference, 80),
        "", "", "", "new"
      )
      .run();
  } catch (e) {
    return json({ ok: false, error: "We could not save your request. Please try again." }, 500);
  }
  const mail = await notify("support", id, {
    Name: name, Email: email, Phone: str(b.phone, 60),
    Organisation: str(b.organisation, 160), Type: type, Subject: subject,
    Details: message, Urgency: str(b.priority, 40), Reference: str(b.reference, 80),
  });
  return json({
    ok: true, id,
    message: `Thank you — your request has been received. Your reference is <strong>${esc(id)}</strong>. We aim to respond within two business days.`,
    notified: mail.sent,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

    if (url.pathname === "/api/apply" && request.method === "POST") {
      const len = Number(request.headers.get("content-length") || 0);
      if (len > MAX_BODY) return json({ ok: false, error: "Submission too large." }, 413);
      return handleApply(request, env);
    }
    if (url.pathname === "/api/support" && request.method === "POST") {
      const len = Number(request.headers.get("content-length") || 0);
      if (len > MAX_BODY) return json({ ok: false, error: "Submission too large." }, 413);
      return handleSupport(request, env);
    }
    if (url.pathname === "/api/health") {
      let db = "unknown";
      try {
        await env.DB.prepare("SELECT 1").first();
        db = "ok";
      } catch {
        db = "error";
      }
      return json({ ok: true, service: "aurevia-api", db, time: new Date().toISOString() });
    }
    if (url.pathname.startsWith("/api/")) return json({ ok: false, error: "Not found." }, 404);

    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(SEC)) h.set(k, v);
    if (/\.(css|js|svg|png|woff2?)$/.test(url.pathname)) {
      h.set("Cache-Control", "public, max-age=31536000, immutable");
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};
