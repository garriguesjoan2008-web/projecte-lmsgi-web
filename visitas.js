(async function () {
	const mapId = document.body.dataset.mapId;
	const visitCounters = document.querySelectorAll("[data-map-visits]");
	const visitStatus = document.querySelector("[data-visits-status]");
	const popularMaps = document.querySelector("[data-popular-maps]");
	const popularTable = document.querySelector("[data-popular-table]");
	const mapSearch = document.querySelector("[data-map-search]");
	const tagFilters = document.querySelector("[data-tag-filters]");
	const filterStatus = document.querySelector("[data-map-filter-status]");
	const filterEmpty = document.querySelector("[data-map-filter-empty]");
	const searchMenu = document.querySelector(".map-search-menu");
	const tagFilterMenu = document.querySelector(".tag-filter-menu");
	const tagFilterToggle = document.querySelector("[data-tag-toggle]");
	const tagCount = document.querySelector("[data-tag-count]");
	let showPreviewForTableLink;
	let hideTablePreview;

	const previewLinks = document.querySelectorAll(".map-preview-link");
	if (previewLinks.length) {
		const preview = document.createElement("img");
		preview.className = "map-preview-float";
		preview.alt = "";
		preview.setAttribute("aria-hidden", "true");
		preview.hidden = true;
		document.body.appendChild(preview);

		let activeLink = null;
		const positionPreview = function () {
			if (!activeLink || preview.hidden || !preview.naturalWidth) {
				return;
			}

			const linkBounds = activeLink.getBoundingClientRect();
			const previewBounds = preview.getBoundingClientRect();
			const gap = 14;
			const edge = 12;
			const right = linkBounds.right + gap;
			const left = linkBounds.left - previewBounds.width - gap;
			let previewLeft;

			if (right + previewBounds.width <= window.innerWidth - edge) {
				previewLeft = right;
			} else if (left >= edge) {
				previewLeft = left;
			} else {
				previewLeft = Math.max(edge, Math.min(right, window.innerWidth - previewBounds.width - edge));
			}

			const previewTop = Math.max(
				edge,
				Math.min(
					linkBounds.top + linkBounds.height / 2 - previewBounds.height / 2,
					window.innerHeight - previewBounds.height - edge
				)
			);
			preview.style.left = previewLeft + "px";
			preview.style.top = previewTop + "px";
		};

		const hidePreview = function () {
			activeLink = null;
			preview.hidden = true;
		};

		const showPreview = function (link) {
			const image = link.querySelector("img");
			if (!image) {
				return;
			}

			activeLink = link;
			preview.hidden = false;
			preview.sizes = image.sizes || "220px";
			preview.srcset = image.getAttribute("srcset") || "";
			if (preview.src !== image.src) {
				preview.src = image.src;
			}
			if (preview.complete) {
				positionPreview();
			} else {
				preview.onload = positionPreview;
			}
		};
		showPreviewForTableLink = showPreview;
		hideTablePreview = hidePreview;

		previewLinks.forEach(function (link) {
			link.addEventListener("pointerenter", function () {
				showPreview(link);
			});
			link.addEventListener("pointerleave", function () {
				if (!link.matches(":focus-visible")) {
					hidePreview();
				}
			});
			link.addEventListener("focus", function () {
				showPreview(link);
			});
			link.addEventListener("blur", hidePreview);
		});
		window.addEventListener("resize", positionPreview);
		window.addEventListener("scroll", positionPreview, true);
	}

	function validateVisitCounts(visits) {
		if (!visits || typeof visits !== "object" || Array.isArray(visits)) {
			throw new Error("El registro de visitas recibido no tiene un formato válido.");
		}
		Object.keys(visits).forEach(function (id) {
			if (!Number.isSafeInteger(visits[id]) || visits[id] < 0) {
				throw new Error("Uno de los contadores de visitas recibidos no es válido.");
			}
		});
		return visits;
	}

	try {
		let visits = {};
		if (mapId) {
			const response = await fetch("/api/maps/" + encodeURIComponent(mapId) + "/visit", {
				method: "POST"
			});
			const result = await response.json();
			if (response.status === 401) {
				if (visitStatus) {
					visitStatus.hidden = false;
				}
			} else if (!response.ok) {
				throw new Error(result.message || "No se pudo registrar la visita.");
			} else {
				visits = validateVisitCounts(result.visits);
			}
		} else {
			const response = await fetch("/api/maps/visits");
			const result = await response.json();
			if (!response.ok) {
				throw new Error(result.message || "No se pudieron cargar las visitas.");
			}
			visits = validateVisitCounts(result.visits);
		}

		visitCounters.forEach(function (counter) {
			const count = visits[counter.dataset.mapVisits] || 0;
			if (!Number.isSafeInteger(count) || count < 0) {
				throw new Error("Uno de los contadores de visitas no es válido.");
			}
			counter.textContent = count + (count === 1 ? " visita" : " visitas");
		});

		if (popularMaps) {
			const rankedMaps = Array.from(visitCounters).map(function (counter, index) {
				const card = counter.closest(".map-card");
				const count = visits[counter.dataset.mapVisits] || 0;
				if (!Number.isSafeInteger(count) || count < 0) {
					throw new Error("Uno de los contadores de visitas no es válido.");
				}
				return {
					card: card,
					count: count,
					index: index
				};
			}).sort(function (first, second) {
				return second.count - first.count || first.index - second.index;
			});

			rankedMaps.forEach(function (map, index) {
				const card = map.card.cloneNode(true);
				const visits = card.querySelector("[data-map-visits]");
				card.removeAttribute("id");
				card.removeAttribute("tabindex");
				card.setAttribute("aria-label", "Posición " + (index + 1) + " en mapas con más visitas");
				visits.textContent = map.count + (map.count === 1 ? " visita" : " visitas");
				popularMaps.appendChild(card);
			});
		}

		if (popularTable) {
			const categoryIcons = {
				"Action RPG": "⚔️",
				"Acción": "💥",
				"Aventura de acción": "🗡️",
				"Aventura gráfica": "🧩",
				"Aventura narrativa": "💬",
				"Auto battler": "♟️",
				"Battle royale": "🪂",
				"Cartas coleccionables": "🃏",
				"Carreras": "🏎️",
				"Construcción de ciudades": "🏙️",
				"Cooperativo": "🤝",
				"Defensa de torres": "🏰",
				"Deportes": "⚽",
				"Disparos en primera persona (FPS)": "🎯",
				"Disparos en tercera persona (TPS)": "🔭",
				"Estrategia 4X": "🌌",
				"Estrategia en tiempo real": "⏱️",
				"Estrategia por turnos": "♟️",
				"Gestión": "📊",
				"Hack and slash": "🪓",
				"Lucha": "🥊",
				"Metroidvania": "🐞",
				"Metroidvania 3D": "🚀",
				"MMORPG": "🐉",
				"MOBA": "👥",
				"Mundo abierto": "🗺️",
				"Música y ritmo": "🎵",
				"Novela visual": "📖",
				"Party game": "🎉",
				"Plataformas 2D": "🏃",
				"Plataformas 3D": "🎮",
				"Puzles": "🧠",
				"Roguelike de acción": "🔥",
				"Roguelike de cartas": "🎴",
				"Roguelite": "🔁",
				"RPG": "🧙",
				"RPG japonés (JRPG)": "🌸",
				"RPG occidental (CRPG)": "📜",
				"RPG táctico": "🛡️",
				"Sandbox": "🧱",
				"Shooter de extracción": "🎒",
				"Shooter de héroes": "🦸",
				"Shooter táctico": "🎖️",
				"Sigilo": "🥷",
				"Simulación": "⚙️",
				"Simulación de vida": "🌱",
				"Soulslike": "💀",
				"Supervivencia": "🏕️",
				"Terror": "👻",
				"Terror y supervivencia": "🧟"
			};
			Array.from(popularTable.querySelectorAll("tr")).sort(function (first, second) {
				const firstCategory = first.cells[0].dataset.categoryLabel || first.cells[0].textContent.trim();
				const secondCategory = second.cells[0].dataset.categoryLabel || second.cells[0].textContent.trim();
				return firstCategory.localeCompare(
					secondCategory,
					"es",
					{ sensitivity: "base" }
				);
			}).forEach(function (row) {
				popularTable.appendChild(row);
			});
			Array.from(popularTable.querySelectorAll("tr")).forEach(function (row) {
				const categoryCell = row.cells[0];
				const category = categoryCell.dataset.categoryLabel || categoryCell.textContent.trim();
				const icon = categoryIcons[category];
				if (!icon || categoryCell.querySelector(".category-icon")) {
					return;
				}

				categoryCell.dataset.categoryLabel = category;
				const iconElement = document.createElement("span");
				iconElement.className = "category-icon";
				iconElement.setAttribute("aria-hidden", "true");
				iconElement.textContent = icon;
				categoryCell.prepend(iconElement);
			});

			const gameRows = Array.from(popularTable.querySelectorAll("tr[data-game-tags]"));
			const trackedGames = gameRows.map(function (row) {
				return {
					id: row.dataset.mapId,
					name: row.dataset.mapGame,
					mapName: row.dataset.mapName,
					href: row.dataset.mapHref,
					tags: row.dataset.gameTags.split("|"),
					image: row.querySelector(".map-preview-link img")
				};
			});
			const categories = Array.from(popularTable.querySelectorAll("tr"));
			const categoryDefaults = new Map(categories.map(function (row) {
				return [row, {
					game: row.cells[1].textContent,
					mapNodes: Array.from(row.cells[2].childNodes).map(function (node) {
						return node.cloneNode(true);
					}),
					visits: row.cells[3].hasAttribute("data-map-visits")
						? "0 visitas"
						: row.cells[3].textContent
				}];
			}));
			const renderCategoryLeaders = function (counts) {
				hideTablePreview();
				categories.forEach(function (row) {
					const defaults = categoryDefaults.get(row);
					row.cells[1].textContent = defaults.game;
					row.cells[2].replaceChildren(...defaults.mapNodes.map(function (node) {
						return node.cloneNode(true);
					}));
					row.cells[3].textContent = defaults.visits;

					const category = row.cells[0].dataset.categoryLabel || row.cells[0].textContent.trim();
					const candidates = trackedGames.filter(function (game) {
						return game.tags.includes(category);
					});
					if (!candidates.length) {
						return;
					}

					const leader = candidates.sort(function (first, second) {
						return (counts[second.id] || 0) - (counts[first.id] || 0)
							|| first.name.localeCompare(second.name, "es", { sensitivity: "base" });
					})[0];
					const visits = counts[leader.id] || 0;
					if (!visits) {
						return;
					}

					row.cells[1].textContent = leader.name;
					const mapLink = document.createElement("a");
					mapLink.className = "map-preview-link";
					mapLink.href = leader.href;
					mapLink.appendChild(document.createTextNode(leader.mapName));
					if (leader.image) {
						mapLink.appendChild(leader.image.cloneNode(true));
					}
					row.cells[2].replaceChildren(mapLink);
					row.cells[3].textContent = visits + (visits === 1 ? " visita" : " visitas");
				});
			};
			renderCategoryLeaders(visits);

			popularTable.addEventListener("pointerover", function (event) {
				const link = event.target.closest(".map-preview-link");
				if (link && !link.contains(event.relatedTarget)) {
					showPreviewForTableLink(link);
				}
			});
			popularTable.addEventListener("pointerout", function (event) {
				const link = event.target.closest(".map-preview-link");
				if (link && !link.contains(event.relatedTarget) && !link.matches(":focus-visible")) {
					hideTablePreview();
				}
			});
			popularTable.addEventListener("focusin", function (event) {
				const link = event.target.closest(".map-preview-link");
				if (link) {
					showPreviewForTableLink(link);
				}
			});
			popularTable.addEventListener("focusout", function (event) {
				const link = event.target.closest(".map-preview-link");
				if (link && !link.contains(event.relatedTarget)) {
					hideTablePreview();
				}
			});

		}
	} catch (error) {
		console.error("No se pudo actualizar el registro de visitas.", error);
		let status = document.querySelector("[data-visits-status]");
		if (!status) {
			status = document.createElement("p");
			status.className = "visits-status";
			status.setAttribute("role", "status");
			const pageShell = document.querySelector(".page-shell") || document.body;
			pageShell.appendChild(status);
		}
		status.hidden = false;
		status.classList.add("visits-status");
		const message = status.querySelector("[data-visits-message]");
		const loginLink = status.querySelector("[data-visits-login]");
		if (message) {
			message.textContent = "No se pudieron cargar o registrar las visitas en el servidor. Inténtalo más tarde.";
			if (loginLink) {
				loginLink.hidden = true;
			}
		} else {
			status.textContent = "No se pudieron cargar o registrar las visitas en el servidor. Inténtalo más tarde.";
		}
	}

	const keyboardTable = document.querySelector(".trending-table");
	if (keyboardTable) {
		const speechControls = document.querySelector("[data-table-speech-controls]");
		const speechStart = document.querySelector("[data-speech-start]");
		const speechPause = document.querySelector("[data-speech-pause]");
		const speechStop = document.querySelector("[data-speech-stop]");
		const speechStatus = document.querySelector("[data-speech-status]");

		if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
			speechControls.hidden = false;
			let isReading = false;
			let isPaused = false;
			let activeUtterance = null;

			const setSpeechState = function (message, reading, paused) {
				isReading = reading;
				isPaused = paused;
				speechPause.disabled = !reading;
				const pauseIcon = speechPause.querySelector(".table-speech-icon");
				pauseIcon.dataset.state = paused ? "play" : "pause";
				pauseIcon.firstElementChild.setAttribute(
					"d",
					paused ? "m8 5 12 7-12 7z" : "M8 5v14M16 5v14"
				);
				speechPause.setAttribute("aria-label", paused ? "Reanudar" : "Pausar");
				speechPause.title = paused ? "Reanudar" : "Pausar";
				speechStop.disabled = !reading;
				speechStatus.textContent = message;
			};

			speechStart.addEventListener("click", function () {
				isReading = false;
				activeUtterance = null;
				window.speechSynthesis.cancel();
				const rows = Array.from(keyboardTable.tBodies[0].rows);
				const headers = Array.from(keyboardTable.tHead.rows[0].cells).map(function (cell) {
					return cell.textContent.trim();
				});
				const tableText = rows.map(function (row) {
					return Array.from(row.cells).map(function (cell, index) {
						const mapLink = cell.querySelector(".map-preview-link");
						const value = mapLink
							? mapLink.textContent.trim()
							: cell.dataset.categoryLabel || cell.textContent.trim();
						return headers[index] + ": " + value;
					}).join(". ");
				}).join(". ");

				const utterance = new SpeechSynthesisUtterance(tableText);
				utterance.lang = "es-ES";
				const spanishVoice = window.speechSynthesis.getVoices().find(function (voice) {
					return voice.lang.toLocaleLowerCase().startsWith("es");
				});
				if (spanishVoice) {
					utterance.voice = spanishVoice;
				}
				utterance.onend = function () {
					if (isReading && activeUtterance === utterance) {
						activeUtterance = null;
						setSpeechState("Lectura de la tabla terminada.", false, false);
					}
				};
				utterance.onerror = function (event) {
					if (isReading && activeUtterance === utterance && event.error !== "canceled" && event.error !== "interrupted") {
						activeUtterance = null;
						setSpeechState("No se pudo completar la lectura en voz alta.", false, false);
					}
				};

				activeUtterance = utterance;
				setSpeechState("Leyendo la tabla en voz alta.", true, false);
				window.speechSynthesis.speak(utterance);
			});

			speechPause.addEventListener("click", function () {
				if (!isReading) {
					return;
				}
				if (isPaused) {
					window.speechSynthesis.resume();
					setSpeechState("Lectura reanudada.", true, false);
				} else {
					window.speechSynthesis.pause();
					setSpeechState("Lectura pausada.", true, true);
				}
			});

			speechStop.addEventListener("click", function () {
				if (!isReading) {
					return;
				}
				isReading = false;
				activeUtterance = null;
				window.speechSynthesis.cancel();
				setSpeechState("Lectura detenida.", false, false);
			});
		} else {
			document.querySelector("[data-table-speech-controls]").remove();
		}

		const keyboardRows = Array.from(keyboardTable.tBodies[0].rows);
		const keyboardCells = keyboardRows.map(function (row) {
			return Array.from(row.cells);
		});
		keyboardCells.forEach(function (cells, rowIndex) {
			cells.forEach(function (cell, cellIndex) {
				cell.tabIndex = rowIndex === 0 && cellIndex === 0 ? 0 : -1;
			});
		});

		keyboardTable.addEventListener("keydown", function (event) {
			const target = event.target;
			const cell = target.closest("td");
			if (!cell || !keyboardTable.contains(cell)) {
				return;
			}

			const rowIndex = keyboardRows.indexOf(cell.parentElement);
			const cellIndex = Array.from(cell.parentElement.cells).indexOf(cell);
			let nextRow = rowIndex;
			let nextCell = cellIndex;

			switch (event.key) {
				case "ArrowUp":
					nextRow = Math.max(0, rowIndex - 1);
					break;
				case "ArrowDown":
					nextRow = Math.min(keyboardRows.length - 1, rowIndex + 1);
					break;
				case "ArrowLeft":
					nextCell = Math.max(0, cellIndex - 1);
					break;
				case "ArrowRight":
					nextCell = Math.min(keyboardCells[rowIndex].length - 1, cellIndex + 1);
					break;
				case "Home":
					nextCell = 0;
					break;
				case "End":
					nextCell = keyboardCells[rowIndex].length - 1;
					break;
				case "Enter":
					if (target.closest("a")) {
						return;
					}
					const mapLink = keyboardRows[rowIndex].querySelector(".map-preview-link");
					if (mapLink) {
						event.preventDefault();
						mapLink.click();
					}
					return;
				default:
					return;
			}

			event.preventDefault();
			cell.tabIndex = -1;
			const destination = keyboardCells[nextRow][nextCell];
			destination.tabIndex = 0;
			destination.focus();
		});
	}

	if (mapSearch && tagFilters && filterStatus && filterEmpty) {
		const searchToggle = searchMenu.querySelector("summary");
		searchMenu.addEventListener("toggle", function () {
			if (searchMenu.open) {
				mapSearch.focus();
			}
		});
		searchMenu.addEventListener("keydown", function (event) {
			if (event.key === "Escape" && searchMenu.open) {
				searchMenu.open = false;
				searchToggle.focus();
			}
		});
		document.addEventListener("click", function (event) {
			if (searchMenu.open && !searchMenu.contains(event.target)) {
				searchMenu.open = false;
			}
		});

		const catalogMaps = Array.from(document.querySelectorAll(".all-maps .map-card"));
		const tagsByMap = new Map();
		const allTags = [
			"Acción",
			"Action RPG",
			"Aventura de acción",
			"Aventura gráfica",
			"Aventura narrativa",
			"Auto battler",
			"Battle royale",
			"Carreras",
			"Cartas coleccionables",
			"Construcción de ciudades",
			"Cooperativo",
			"Defensa de torres",
			"Deportes",
			"Disparos en primera persona (FPS)",
			"Disparos en tercera persona (TPS)",
			"Estrategia 4X",
			"Estrategia en tiempo real",
			"Estrategia por turnos",
			"Gestión",
			"Hack and slash",
			"Lucha",
			"Metroidvania",
			"Metroidvania 3D",
			"MMORPG",
			"MOBA",
			"Mundo abierto",
			"Música y ritmo",
			"Novela visual",
			"Party game",
			"Plataformas 2D",
			"Plataformas 3D",
			"Puzles",
			"Roguelike de acción",
			"Roguelike de cartas",
			"Roguelite",
			"RPG",
			"RPG japonés (JRPG)",
			"RPG occidental (CRPG)",
			"RPG táctico",
			"Sandbox",
			"Shooter de extracción",
			"Shooter de héroes",
			"Shooter táctico",
			"Sigilo",
			"Simulación",
			"Simulación de vida",
			"Soulslike",
			"Supervivencia",
			"Terror",
			"Terror y supervivencia"
		];
		const normalize = function (value) {
			return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").trim();
		};

		catalogMaps.forEach(function (card) {
			const tags = card.dataset.tags.split(",").map(function (tag) {
				return tag.trim();
			}).filter(Boolean);
			tagsByMap.set(card.id, tags);
			const tagList = card.querySelector("[data-card-tags]");
			tags.forEach(function (tag) {
				const item = document.createElement("li");
				item.textContent = tag;
				tagList.appendChild(item);
			});
		});

		document.querySelectorAll("[data-popular-maps] .map-card").forEach(function (card) {
			const mapId = card.querySelector("[data-map-visits]").dataset.mapVisits;
			const sourceCard = catalogMaps.find(function (map) {
				return map.querySelector("[data-map-visits]").dataset.mapVisits === mapId;
			});
			const tagList = card.querySelector("[data-card-tags]");
			tagsByMap.get(sourceCard.id).forEach(function (tag) {
				const item = document.createElement("li");
				item.textContent = tag;
				tagList.appendChild(item);
			});
		});

		const tagNames = allTags.slice().sort(function (first, second) {
			return first.localeCompare(second, "es", { sensitivity: "base" });
		});
		tagCount.textContent = "(" + tagNames.length + ")";
		const selectedTags = new Set();
		tagNames.forEach(function (tag) {
			const button = document.createElement("button");
			button.className = "tag-filter__button";
			button.type = "button";
			button.textContent = tag;
			button.setAttribute("aria-pressed", "false");
			button.addEventListener("click", function () {
				if (selectedTags.has(tag)) {
					selectedTags.delete(tag);
					button.setAttribute("aria-pressed", "false");
				} else {
					selectedTags.add(tag);
					button.setAttribute("aria-pressed", "true");
				}
				updateMapFilters();
			});
			tagFilters.appendChild(button);
		});

		tagFilterToggle.addEventListener("click", function () {
			const isOpen = tagFilterMenu.classList.toggle("is-open");
			tagFilterToggle.setAttribute("aria-expanded", String(isOpen));
		});
		tagFilterMenu.addEventListener("mouseenter", function () {
			tagFilterToggle.setAttribute("aria-expanded", "true");
		});
		tagFilterMenu.addEventListener("mouseleave", function () {
			if (!tagFilterMenu.classList.contains("is-open")) {
				tagFilterToggle.setAttribute("aria-expanded", "false");
			}
		});
		tagFilterMenu.addEventListener("focusin", function () {
			tagFilterToggle.setAttribute("aria-expanded", "true");
		});
		tagFilterMenu.addEventListener("focusout", function (event) {
			if (!tagFilterMenu.contains(event.relatedTarget) && !tagFilterMenu.classList.contains("is-open")) {
				tagFilterToggle.setAttribute("aria-expanded", "false");
			}
		});
		tagFilterMenu.addEventListener("keydown", function (event) {
			if (event.key === "Escape" && tagFilterMenu.classList.contains("is-open")) {
				tagFilterMenu.classList.remove("is-open");
				tagFilterToggle.setAttribute("aria-expanded", "false");
				tagFilterToggle.focus();
			}
		});
		document.addEventListener("click", function (event) {
			if (!tagFilterMenu.contains(event.target)) {
				tagFilterMenu.classList.remove("is-open");
				tagFilterToggle.setAttribute("aria-expanded", "false");
			}
		});

		function updateMapFilters() {
			const query = normalize(mapSearch.value);
			let visibleCount = 0;

			catalogMaps.forEach(function (card) {
				const tags = tagsByMap.get(card.id);
				const matchesSearch = !query || normalize(card.textContent + " " + tags.join(" ")).includes(query);
				const matchesTags = selectedTags.size === 0 || tags.some(function (tag) {
					return selectedTags.has(tag);
				});
				const visible = matchesSearch && matchesTags;
				card.hidden = !visible;
				if (visible) {
					visibleCount += 1;
				}
			});

			document.querySelectorAll("[data-popular-maps] .map-card").forEach(function (card) {
				const sourceCard = catalogMaps.find(function (map) {
					return map.id === card.id || map.querySelector("[data-map-visits]").dataset.mapVisits ===
						card.querySelector("[data-map-visits]").dataset.mapVisits;
				});
				const visible = sourceCard && !sourceCard.hidden;
				card.hidden = !visible;
			});

			document.querySelector(".popular-maps").hidden =
				!document.querySelector("[data-popular-maps] .map-card:not([hidden])");
			document.querySelector(".all-maps").hidden = visibleCount === 0;
			filterEmpty.hidden = visibleCount > 0;
			filterStatus.textContent = visibleCount + (visibleCount === 1 ? " mapa" : " mapas");
		}

		mapSearch.addEventListener("input", updateMapFilters);
		updateMapFilters();
	}
})();
