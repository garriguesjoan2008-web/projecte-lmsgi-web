(function () {
	"use strict";

	const form = document.getElementById("login-form");
	const identifierInput = document.getElementById("identifier");
	const passwordInput = document.getElementById("password");
	const status = document.getElementById("form-status");
	const submitButton = form.querySelector('button[type="submit"]');

	if (window.location.protocol !== "file:") {
		fetch("/api/session")
			.then(async function (response) {
				const result = await response.json();
				if (!response.ok) {
					throw new Error(result.message || "No se pudo comprobar la sesión.");
				}
				return result;
			})
			.then(function (session) {
				if (session.authenticated) {
					window.location.replace("Perfil.html");
				}
			})
			.catch(function (error) {
				console.error("No se pudo comprobar la sesión actual.", error);
			});
	}

	form.addEventListener("input", function () {
		status.textContent = "";
		status.classList.remove("is-error");
	});

	form.addEventListener("submit", async function (event) {
		event.preventDefault();
		status.textContent = "";
		status.classList.remove("is-error");
		submitButton.disabled = true;

		try {
			const response = await fetch("/api/login", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					identifier: identifierInput.value.trim(),
					password: passwordInput.value
				})
			});
			const result = await response.json();

			if (response.status === 404 && result.code === "account_not_found") {
				window.location.assign("CrearCuenta.html?reason=no-account");
				return;
			}
			if (!response.ok) {
				status.textContent = result.message || "No se pudo iniciar sesión.";
				status.classList.add("is-error");
				return;
			}

			window.location.assign("Perfil.html");
		} catch (error) {
			console.error("No se pudo iniciar sesión.", error);
			status.textContent = "No se pudo conectar con el servidor. Inténtalo de nuevo.";
			status.classList.add("is-error");
		} finally {
			submitButton.disabled = false;
		}
	});
}());
