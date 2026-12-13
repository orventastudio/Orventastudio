"use strict";

require("dotenv").config();

const path = require("node:path");
const express = require("express");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const nodemailer = require("nodemailer");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const RECIPIENT = "Orventastudio@gmail.com";
const services = new Set([
  "New website",
  "Website redesign",
  "E-commerce store",
  "UI/UX design",
  "SEO optimization",
  "Other"
]);

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "12kb" }));

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many messages. Please try again in 15 minutes." }
});

function isSingleLine(value, maxLength) {
  return typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength &&
    !/[\r\n]/.test(value);
}

app.post("/api/contact", contactLimiter, async (req, res) => {
  const { name, email, phone = "", service, message } = req.body || {};
  const cleanName = typeof name === "string" ? name.trim() : "";
  const cleanEmail = typeof email === "string" ? email.trim() : "";
  const cleanPhone = typeof phone === "string" ? phone.trim() : "";
  const cleanMessage = typeof message === "string" ? message.trim() : "";

  if (
    !isSingleLine(cleanName, 120) ||
    !isSingleLine(cleanEmail, 254) ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) ||
    (cleanPhone && (!isSingleLine(cleanPhone, 40) || !/^[+\d\s()-]+$/.test(cleanPhone))) ||
    !services.has(service) ||
    cleanMessage.length < 10 ||
    cleanMessage.length > 5000
  ) {
    return res.status(400).json({ error: "Please check your details and try again." });
  }

  try {
    await req.app.locals.mailer.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: RECIPIENT,
      replyTo: cleanEmail,
      subject: `New website inquiry: ${cleanName}`,
      text: [
        `Name: ${cleanName}`,
        `Email: ${cleanEmail}`,
        `Phone: ${cleanPhone || "Not provided"}`,
        `Service: ${service}`,
        "",
        "Project details:",
        cleanMessage
      ].join("\n")
    });

    return res.json({ ok: true });
  } catch (error) {
    console.error("Contact email delivery failed:", error);
    return res.status(502).json({
      error: "We couldn't send your message right now. Please try again later."
    });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.use("/assets", express.static(path.join(__dirname, "assets"), {
  dotfiles: "deny",
  index: false,
  maxAge: "1d"
}));

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "Your message is too large." });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid request. Please try again." });
  }

  console.error("Request failed:", err);
  return res.status(500).json({ error: "Something went wrong. Please try again." });
});

function validateConfiguration() {
  const required = ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"];
  const missing = required.filter(key => !process.env[key]);

  if (missing.length) {
    throw new Error(`Missing required mail configuration: ${missing.join(", ")}`);
  }

  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error("PORT must be a valid port number.");
  }

  const smtpPort = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  return {
    host: process.env.SMTP_HOST,
    port: smtpPort,
    secure: process.env.SMTP_SECURE === "true" || smtpPort === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  };
}

async function start() {
  try {
    const mailer = nodemailer.createTransport(validateConfiguration());
    await mailer.verify();
    app.locals.mailer = mailer;
    app.listen(PORT, () => {
      console.log(`Orventa Studio is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Unable to start the contact email service:", error.message);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  start();
}

module.exports = app;
