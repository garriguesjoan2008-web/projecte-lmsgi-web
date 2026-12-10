(function () {
	"use strict";

	const nickname = document.getElementById("profile-nickname");
	const email = document.getElementById("profile-email");
	const logoutButton = document.getElementById("logout-button");
	const status = document.getElementById("profile-status");

	async function loadProfile() {
		try {
			const response = await fetch("/api/session");
			const result = await response.json();
			if (!response.ok) {
				throw new Error(result.message || "No se pudo comprobar la sesión.");
			}
			if (!result.authenticated) {
				window.location.replace("IniciarSesion.html");
				return;
			}

			nickname.textContent = result.user.nickname;
			email.textContent = result.user.email;
		} catch (error) {
			console.error("No se pudo cargar el perfil.", error);
			status.textContent = "No se pudo comprobar la sesión. Inténtalo de nuevo.";
			status.classList.add("is-error");
		}
	}

	logoutButton.addEventListener("click", async function () {
		logoutButton.disabled = true;
		status.textContent = "";
		status.classList.remove("is-error");

		try {
			const response = await fetch("/api/logout", { method: "POST" });
			const result = await response.json();
			if (!response.ok) {
				throw new Error(result.message || "No se pudo cerrar la sesión.");
			}
			window.location.replace("index.html");
		} catch (error) {
			console.error("No se pudo cerrar la sesión.", error);
			status.textContent = "No se pudo cerrar la sesión. Inténtalo de nuevo.";
			status.classList.add("is-error");
		} finally {
			logoutButton.disabled = false;
		}
	});

	loadProfile();
}());
