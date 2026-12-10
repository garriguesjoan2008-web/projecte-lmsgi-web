(function () {
	"use strict";

	const map = document.getElementById("welcome-map");
	const toggle = document.getElementById("welcome-map-toggle");
	const closeButton = document.getElementById("welcome-map-close");
	const image = document.getElementById("welcome-map-image");
	const actions = document.getElementById("welcome-map-actions");
	const profileLink = document.getElementById("profile-link");
	const closedImage = "img/Scroll_Map_Feather-transparent-360.png";
	const closedImageSet = "img/Scroll_Map_Feather-transparent-240.png 240w, img/Scroll_Map_Feather-transparent-360.png 360w";
	const openImage = "img/Ilustracion_sin_titulo.png";

	if (profileLink && window.location.protocol !== "file:") {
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
					profileLink.href = "Perfil.html";
				}
			})
			.catch(function (error) {
				console.error("No se pudo comprobar la sesión del usuario.", error);
			});
	}

	function setMapOpen(isOpen) {
		map.classList.toggle("is-open", isOpen);
		toggle.setAttribute("aria-expanded", String(isOpen));
		toggle.setAttribute(
			"aria-label",
			isOpen ? "Cerrar el mapa y volver al inicio" : "Abrir el mapa para ver las opciones"
		);
		closeButton.hidden = !isOpen;
		actions.hidden = !isOpen;

		if (isOpen) {
			image.width = 3000;
			image.height = 3000;
			image.removeAttribute("srcset");
			image.removeAttribute("sizes");
			image.src = openImage;
			image.alt = "Pergamino abierto";
			return;
		}

		image.width = 360;
		image.height = 290;
		image.srcset = closedImageSet;
		image.sizes = "190px";
		image.src = closedImage;
		image.alt = "Pluma sobre un mapa antiguo";
	}

	toggle.addEventListener("click", function () {
		setMapOpen(toggle.getAttribute("aria-expanded") !== "true");
	});

	closeButton.addEventListener("click", function () {
		setMapOpen(false);
		toggle.focus();
	});

	document.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
			setMapOpen(false);
			toggle.focus();
		}
	});
}());
