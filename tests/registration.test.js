"use strict";

const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");

const serverPath = path.join(__dirname, "..", "server.js");
let serverProcess;
let temporaryDirectory;
let baseUrl;

async function findAvailablePort() {
	const listener = net.createServer();
	await new Promise(function (resolve, reject) {
		listener.once("error", reject);
		listener.listen(0, "127.0.0.1", resolve);
	});

	const address = listener.address();
	const port = address.port;
	await new Promise(function (resolve, reject) {
		listener.close(function (error) {
			if (error) {
				reject(error);
			} else {
				resolve();
			}
		});
	});
	return port;
}

async function waitForServer() {
	const deadline = Date.now() + 10000;
	while (Date.now() < deadline) {
		if (serverProcess.exitCode !== null) {
			throw new Error("El servidor terminó antes de estar disponible.");
		}

		try {
			const response = await fetch(baseUrl + "/api/health");
			if (response.ok) {
				return;
			}
		} catch (error) {
			await new Promise(function (resolve) {
				setTimeout(resolve, 100);
			});
		}
	}

	throw new Error("El servidor no estuvo disponible a tiempo.");
}

async function createAccount(nickname, email) {
	return fetch(baseUrl + "/api/accounts", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			nickname: nickname,
			email: email,
			phone: "+34666777888",
			birthdate: "2000-01-15",
			password: "correcta123",
			confirmPassword: "correcta123"
		})
	});
}

async function login(identifier, password) {
	return fetch(baseUrl + "/api/login", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ identifier: identifier, password: password })
	});
}

async function recordMapVisit(mapId, cookie) {
	const headers = {};
	if (cookie) {
		headers.Cookie = cookie;
	}
	return fetch(baseUrl + "/api/maps/" + encodeURIComponent(mapId) + "/visit", {
		method: "POST",
		headers: headers
	});
}

before(async function () {
	temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "hiddenroom-registration-"));
	const port = await findAvailablePort();
	baseUrl = "http://127.0.0.1:" + port;
	serverProcess = spawn(process.execPath, [serverPath], {
		env: {
			...process.env,
			PORT: String(port),
			HIDDENROOM_DB_PATH: path.join(temporaryDirectory, "accounts.sqlite")
		},
		stdio: "ignore"
	});
	await waitForServer();
});

after(async function () {
	if (serverProcess && serverProcess.exitCode === null) {
		await new Promise(function (resolve) {
			serverProcess.once("exit", resolve);
			serverProcess.kill();
		});
	}
	if (temporaryDirectory) {
		fs.rmSync(temporaryDirectory, { recursive: true, force: true });
	}
});

test("reserva un nickname y rechaza duplicados sin distinguir mayúsculas", async function () {
	let response = await fetch(
		baseUrl + "/api/nicknames/availability?nickname=" + encodeURIComponent("Tesoro")
	);
	assert.deepEqual(await response.json(), { available: true });

	response = await createAccount("Tesoro", "primera@example.com");
	assert.equal(response.status, 201);

	response = await fetch(
		baseUrl + "/api/nicknames/availability?nickname=" + encodeURIComponent("tesoro")
	);
	assert.deepEqual(await response.json(), { available: false });

	response = await createAccount("TESORO", "segunda@example.com");
	assert.equal(response.status, 409);
	assert.deepEqual(await response.json(), {
		field: "nickname",
		message: "Ese nickname ya está pillado. Elige otro."
	});
});

test("solo crea una cuenta si dos registros simultáneos compiten por el mismo nickname", async function () {
	const responses = await Promise.all([
		createAccount("MapaCompartido", "competidor1@example.com"),
		createAccount("mapacompartido", "competidor2@example.com")
	]);

	assert.deepEqual(
		responses.map(function (response) {
			return response.status;
		}).sort(),
		[201, 409]
	);
});

test("inicia sesión con nickname o correo, protege la sesión y permite cerrarla", async function () {
	let response = await createAccount("CuentaAcceso", "acceso@example.com");
	assert.equal(response.status, 201);

	response = await login("CuentaAcceso", "correcta123");
	assert.equal(response.status, 200);
	const nicknameCookie = response.headers.get("set-cookie");
	assert.match(nicknameCookie, /HttpOnly/);
	assert.match(nicknameCookie, /SameSite=Lax/);

	response = await fetch(baseUrl + "/api/session", {
		headers: { Cookie: nicknameCookie.split(";")[0] }
	});
	assert.deepEqual(await response.json(), {
		authenticated: true,
		user: { nickname: "CuentaAcceso", email: "acceso@example.com" }
	});

	response = await login("ACCESO@EXAMPLE.COM", "correcta123");
	assert.equal(response.status, 200);
	const emailCookie = response.headers.get("set-cookie").split(";")[0];

	response = await login("CuentaAcceso", "contraseña-incorrecta");
	assert.equal(response.status, 401);

	response = await fetch(baseUrl + "/api/logout", {
		method: "POST",
		headers: { Cookie: emailCookie }
	});
	assert.equal(response.status, 200);

	response = await fetch(baseUrl + "/api/session", {
		headers: { Cookie: emailCookie }
	});
	assert.deepEqual(await response.json(), { authenticated: false });
});

test("detecta una cuenta inexistente para ofrecer el registro", async function () {
	const response = await login("cuenta-inexistente", "correcta123");
	assert.equal(response.status, 404);
	assert.deepEqual(await response.json(), {
		code: "account_not_found",
		message: "No encontramos una cuenta con ese nickname o correo."
	});
});

test("solo permite una cuenta por correo sin distinguir mayúsculas", async function () {
	let response = await createAccount("CorreoPrimero", "unico@example.com");
	assert.equal(response.status, 201);

	response = await createAccount("CorreoSegundo", "UNICO@EXAMPLE.COM");
	assert.equal(response.status, 409);
	assert.deepEqual(await response.json(), {
		field: "email",
		message: "Ya existe una cuenta con ese email."
	});
});

test("cuenta una sola visita por cuenta y mapa", async function () {
	let response = await recordMapVisit("genshin");
	assert.equal(response.status, 401);

	response = await createAccount("VisitanteUno", "visitante1@example.com");
	assert.equal(response.status, 201);
	response = await login("VisitanteUno", "correcta123");
	assert.equal(response.status, 200);
	const firstCookie = response.headers.get("set-cookie").split(";")[0];

	response = await recordMapVisit("genshin", firstCookie);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		counted: true,
		visits: { genshin: 1, "hollow-knight": 0, hades: 0 }
	});

	response = await recordMapVisit("genshin", firstCookie);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		counted: false,
		visits: { genshin: 1, "hollow-knight": 0, hades: 0 }
	});

	response = await recordMapVisit("hades", firstCookie);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		counted: true,
		visits: { genshin: 1, "hollow-knight": 0, hades: 1 }
	});

	response = await createAccount("VisitanteDos", "visitante2@example.com");
	assert.equal(response.status, 201);
	response = await login("VisitanteDos", "correcta123");
	assert.equal(response.status, 200);
	const secondCookie = response.headers.get("set-cookie").split(";")[0];

	response = await recordMapVisit("genshin", secondCookie);
	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), {
		counted: true,
		visits: { genshin: 2, "hollow-knight": 0, hades: 1 }
	});

	response = await fetch(baseUrl + "/api/maps/visits");
	assert.deepEqual(await response.json(), {
		visits: { genshin: 2, "hollow-knight": 0, hades: 1 }
	});
});
