"use strict";

const crypto = require("node:crypto");
const express = require("express");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { promisify } = require("node:util");
const Database = require("better-sqlite3");

const app = express();
const scrypt = promisify(crypto.scrypt);
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || "127.0.0.1";
const sessionCookieName = "hiddenroom_session";
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000;
const trackedMapIds = ["genshin", "hollow-knight", "hades"];
const trackedMapIdSet = new Set(trackedMapIds);
const databasePath = process.env.HIDDENROOM_DB_PATH
	|| path.join(os.homedir(), ".hiddenroom", "accounts.sqlite");

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma("journal_mode = WAL");
database.pragma("foreign_keys = ON");
database.exec(`
	CREATE TABLE IF NOT EXISTS accounts (
		id INTEGER PRIMARY KEY,
		nickname TEXT NOT NULL,
		nickname_key TEXT NOT NULL UNIQUE,
		email TEXT NOT NULL,
		email_key TEXT NOT NULL UNIQUE,
		phone TEXT NOT NULL,
		birthdate TEXT NOT NULL,
		password_salt TEXT NOT NULL,
		password_hash TEXT NOT NULL,
		created_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS sessions (
		token_hash TEXT PRIMARY KEY,
		account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
		expires_at INTEGER NOT NULL
	);

	CREATE TABLE IF NOT EXISTS map_visits (
		account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
		map_id TEXT NOT NULL CHECK (map_id IN ('genshin', 'hollow-knight', 'hades')),
		visited_at INTEGER NOT NULL,
		PRIMARY KEY (account_id, map_id)
	)
`);

app.use(express.json({ limit: "12kb" }));

function normalizeNickname(nickname) {
	return nickname.normalize("NFKC").trim().toLowerCase();
}

function normalizeEmail(email) {
	return email.normalize("NFKC").trim().toLowerCase();
}

function getSessionToken(request) {
	const cookieHeader = request.headers.cookie || "";
	const cookiePrefix = sessionCookieName + "=";
	const cookie = cookieHeader.split(";").map(function (part) {
		return part.trim();
	}).find(function (part) {
		return part.startsWith(cookiePrefix);
	});

	if (!cookie) {
		return "";
	}

	const token = cookie.slice(cookiePrefix.length);
	return /^[a-f0-9]{64}$/.test(token) ? token : "";
}

function getCurrentAccount(request) {
	const token = getSessionToken(request);
	if (!token) {
		return null;
	}

	const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
	const session = database.prepare(`
		SELECT accounts.id, accounts.nickname, accounts.email, sessions.expires_at
		FROM sessions
		JOIN accounts ON accounts.id = sessions.account_id
		WHERE sessions.token_hash = ?
	`).get(tokenHash);

	if (!session) {
		return null;
	}
	if (session.expires_at <= Date.now()) {
		database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
		return null;
	}

	return session;
}

function setSessionCookie(response, token, maxAgeSeconds) {
	const attributes = [
		sessionCookieName + "=" + token,
		"Path=/",
		"HttpOnly",
		"SameSite=Lax",
		"Max-Age=" + maxAgeSeconds
	];
	if (process.env.NODE_ENV === "production") {
		attributes.push("Secure");
	}
	response.setHeader("Set-Cookie", attributes.join("; "));
}

function clearSessionCookie(response) {
	setSessionCookie(response, "", 0);
}

function getMapVisitCounts() {
	const counts = {};
	trackedMapIds.forEach(function (mapId) {
		counts[mapId] = 0;
	});

	database.prepare(`
		SELECT map_id, COUNT(*) AS count
		FROM map_visits
		GROUP BY map_id
	`).all().forEach(function (row) {
		counts[row.map_id] = row.count;
	});

	return counts;
}

function latestEligibleBirthdate() {
	const now = new Date();
	return new Date(Date.UTC(
		now.getUTCFullYear() - 18,
		now.getUTCMonth(),
		now.getUTCDate()
	)).toISOString().slice(0, 10);
}

function isValidBirthdate(birthdate) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
		return false;
	}

	const parsed = new Date(birthdate + "T00:00:00.000Z");
	if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthdate) {
		return false;
	}

	const today = new Date().toISOString().slice(0, 10);
	return birthdate <= today && birthdate <= latestEligibleBirthdate();
}

function sendNicknameConflict(response) {
	return response.status(409).json({
		field: "nickname",
		message: "Ese nickname ya está pillado. Elige otro."
	});
}

app.get("/api/health", function (request, response) {
	response.json({ ok: true });
});

app.get("/api/session", function (request, response) {
	const account = getCurrentAccount(request);
	if (!account) {
		if (getSessionToken(request)) {
			clearSessionCookie(response);
		}
		return response.json({ authenticated: false });
	}

	return response.json({
		authenticated: true,
		user: { nickname: account.nickname, email: account.email }
	});
});

app.get("/api/maps/visits", function (request, response) {
	return response.json({ visits: getMapVisitCounts() });
});

app.post("/api/maps/:mapId/visit", function (request, response) {
	const mapId = request.params.mapId;
	if (!trackedMapIdSet.has(mapId)) {
		return response.status(404).json({ message: "No se encontró el mapa solicitado." });
	}

	const account = getCurrentAccount(request);
	if (!account) {
		return response.status(401).json({
			code: "authentication_required",
			message: "Inicia sesión para registrar esta visita."
		});
	}

	const result = database.prepare(`
		INSERT OR IGNORE INTO map_visits (account_id, map_id, visited_at)
		VALUES (?, ?, ?)
	`).run(account.id, mapId, Date.now());

	return response.json({
		counted: result.changes === 1,
		visits: getMapVisitCounts()
	});
});

app.get("/api/nicknames/availability", function (request, response) {
	const nickname = typeof request.query.nickname === "string"
		? request.query.nickname.normalize("NFKC").trim()
		: "";

	if (!nickname) {
		return response.status(400).json({ message: "Escribe un nickname para comprobarlo." });
	}
	const nicknameKey = normalizeNickname(nickname);
	const account = database.prepare(
		"SELECT 1 FROM accounts WHERE nickname_key = ?"
	).get(nicknameKey);

	return response.json({ available: !account });
});

app.post("/api/accounts", async function (request, response) {
	const body = request.body;
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		return response.status(400).json({ message: "Los datos enviados no son válidos." });
	}

	const nickname = typeof body.nickname === "string" ? body.nickname.normalize("NFKC").trim() : "";
	const email = typeof body.email === "string" ? body.email.trim() : "";
	const phone = typeof body.phone === "string" ? body.phone : "";
	const birthdate = typeof body.birthdate === "string" ? body.birthdate : "";
	const password = typeof body.password === "string" ? body.password : "";
	const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

	if (!nickname || nickname.length > 64) {
		return response.status(400).json({
			field: "nickname",
			message: "El nickname es obligatorio y no puede superar los 64 caracteres."
		});
	}
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		return response.status(400).json({ field: "email", message: "Introduce un email válido." });
	}
	if (!/^\+[1-9]\d{3,14}$/.test(phone)) {
		return response.status(400).json({ field: "phone", message: "Introduce un teléfono válido." });
	}
	if (!isValidBirthdate(birthdate)) {
		return response.status(400).json({
			field: "birthdate",
			message: "La fecha debe ser válida y debes tener al menos 18 años."
		});
	}
	if (password.length < 8) {
		return response.status(400).json({
			field: "password",
			message: "La contraseña debe tener al menos 8 caracteres."
		});
	}
	if (password !== confirmPassword) {
		return response.status(400).json({
			field: "confirmPassword",
			message: "Las contraseñas no coinciden."
		});
	}

	const nicknameKey = normalizeNickname(nickname);
	const emailKey = normalizeEmail(email);
	const passwordSalt = crypto.randomBytes(16);
	const passwordHash = await scrypt(password, passwordSalt, 64);

	try {
		database.prepare(`
			INSERT INTO accounts (
				nickname, nickname_key, email, email_key, phone, birthdate,
				password_salt, password_hash, created_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		`).run(
			nickname,
			nicknameKey,
			email,
			emailKey,
			phone,
			birthdate,
			passwordSalt.toString("hex"),
			passwordHash.toString("hex"),
			new Date().toISOString()
		);
	} catch (error) {
		if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
			if (error.message.includes("accounts.nickname_key")) {
				return sendNicknameConflict(response);
			}
			if (error.message.includes("accounts.email_key")) {
				return response.status(409).json({
					field: "email",
					message: "Ya existe una cuenta con ese email."
				});
			}
		}

		console.error("No se pudo guardar la cuenta.", error);
		return response.status(500).json({ message: "No se pudo crear la cuenta. Inténtalo de nuevo." });
	}

	return response.status(201).json({ message: "Cuenta creada correctamente." });
});

app.post("/api/login", async function (request, response) {
	const body = request.body;
	if (!body || typeof body !== "object" || Array.isArray(body)) {
		return response.status(400).json({ message: "Los datos enviados no son válidos." });
	}

	const identifier = typeof body.identifier === "string"
		? body.identifier.normalize("NFKC").trim()
		: "";
	const password = typeof body.password === "string" ? body.password : "";
	if (!identifier || !password) {
		return response.status(400).json({
			message: "Introduce tu nickname o correo y tu contraseña."
		});
	}

	const identifierKey = identifier.toLowerCase();
	const account = database.prepare(`
		SELECT id, nickname, email, password_salt, password_hash
		FROM accounts
		WHERE nickname_key = ? OR email_key = ?
	`).get(identifierKey, identifierKey);

	if (!account) {
		return response.status(404).json({
			code: "account_not_found",
			message: "No encontramos una cuenta con ese nickname o correo."
		});
	}

	const passwordSalt = Buffer.from(account.password_salt, "hex");
	const storedHash = Buffer.from(account.password_hash, "hex");
	const submittedHash = await scrypt(password, passwordSalt, 64);
	const passwordMatches = storedHash.length === submittedHash.length
		&& crypto.timingSafeEqual(storedHash, submittedHash);
	if (!passwordMatches) {
		return response.status(401).json({
			code: "invalid_credentials",
			message: "La contraseña no es correcta."
		});
	}

	const currentToken = getSessionToken(request);
	if (currentToken) {
		const currentTokenHash = crypto.createHash("sha256").update(currentToken).digest("hex");
		database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(currentTokenHash);
	}

	database.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
	const token = crypto.randomBytes(32).toString("hex");
	const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
	const expiresAt = Date.now() + sessionDurationMs;
	database.prepare(`
		INSERT INTO sessions (token_hash, account_id, expires_at)
		VALUES (?, ?, ?)
	`).run(tokenHash, account.id, expiresAt);
	setSessionCookie(response, token, Math.floor(sessionDurationMs / 1000));

	return response.json({
		authenticated: true,
		user: { nickname: account.nickname, email: account.email }
	});
});

app.post("/api/logout", function (request, response) {
	const token = getSessionToken(request);
	if (token) {
		const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
		database.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
	}
	clearSessionCookie(response);
	return response.json({ authenticated: false });
});

app.use("/api", function (request, response) {
	response.status(404).json({ message: "No se encontró el recurso solicitado." });
});

app.use(express.static(__dirname, { dotfiles: "ignore" }));

app.use(function (error, request, response, next) {
	if (response.headersSent) {
		return next(error);
	}

	console.error("Error procesando la solicitud.", error);
	const statusCode = error.type === "entity.too.large"
		? 413
		: error.type === "entity.parse.failed"
			? 400
			: 500;
	const message = statusCode === 500
		? "Error interno al procesar la solicitud."
		: "No se pudo procesar la solicitud.";
	return response.status(statusCode).json({ message: message });
});

app.listen(port, host, function () {
	console.log("HiddenRoom está disponible en http://" + host + ":" + port);
});
