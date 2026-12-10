(function () {
	"use strict";

	const form = document.getElementById("create-account-form");
	const phoneInput = document.getElementById("phone-number");
	const phoneCountry = document.getElementById("phone-country");
	const fullPhoneInput = document.getElementById("phone");
	const phoneError = document.getElementById("phone-error");
	const birthdateInput = document.getElementById("birthdate");
	const birthdateDay = document.getElementById("birthdate-day");
	const birthdateMonth = document.getElementById("birthdate-month");
	const birthdateYear = document.getElementById("birthdate-year");
	const birthdateFields = [birthdateDay, birthdateMonth, birthdateYear];
	const birthdateError = document.getElementById("birthdate-error");
	const nicknameInput = document.getElementById("nickname");
	const nicknameError = document.getElementById("nickname-error");
	const nicknameAvailability = document.getElementById("nickname-availability");
	const emailInput = document.getElementById("email");
	const passwordInput = document.getElementById("password");
	const confirmPasswordInput = document.getElementById("confirm-password");
	const status = document.getElementById("form-status");
	const submitButton = form.querySelector('button[type="submit"]');
	if (new URLSearchParams(window.location.search).get("reason") === "no-account") {
		status.textContent = "No encontramos una cuenta con esos datos. Puedes crear una ahora.";
		status.classList.add("is-error");
	}
	let nicknameCheckTimer;
	let nicknameCheckSequence = 0;
	const callingCodeData = [
		"AC:247 AD:376 AE:971 AF:93 AG:1268 AI:1264 AL:355 AM:374 AO:244 AQ:672 AR:54 AS:1684 AT:43 AU:61 AW:297 AX:358 AZ:994 BA:387 BB:1246 BD:880 BE:32 BF:226 BG:359 BH:973 BI:257 BJ:229 BL:590 BM:1441 BN:673 BO:591 BQ:5997 BR:55 BS:1242 BT:975 BV:47 BW:267 BY:375 BZ:501",
		"CA:1 CC:61 CD:243 CF:236 CG:242 CH:41 CI:225 CK:682 CL:56 CM:237 CN:86 CO:57 CR:506 CU:53 CV:238 CW:5999 CX:61 CY:357 CZ:420 DE:49 DJ:253 DK:45 DM:1767 DO:1809,1829,1849 DZ:213 EC:593 EE:372 EG:20 EH:212 ER:291 ES:34 ET:251 FI:358 FJ:679 FK:500 FM:691 FO:298 FR:33 GA:241 GB:44 GD:1473 GE:995 GF:594 GG:44 GH:233 GI:350 GL:299 GM:220 GN:224 GP:590 GQ:240 GR:30 GS:500 GT:502 GU:1671 GW:245 GY:592",
		"HK:852 HM:61 HN:504 HR:385 HT:509 HU:36 ID:62 IE:353 IL:972 IM:44 IN:91 IO:246 IQ:964 IR:98 IS:354 IT:39 JE:44 JM:1876 JO:962 JP:81 KE:254 KG:996 KH:855 KI:686 KM:269 KN:1869 KP:850 KR:82 KW:965 KY:1345 KZ:7 LA:856 LB:961 LC:1758 LI:423 LK:94 LR:231 LS:266 LT:370 LU:352 LV:371 LY:218 MA:212 MC:377 MD:373 ME:382 MF:590 MG:261 MH:692 MK:389 ML:223 MM:95 MN:976 MO:853 MP:1670 MQ:596 MR:222 MS:1664 MT:356 MU:230 MV:960 MW:265 MX:52 MY:60 MZ:258 NA:264 NC:687 NE:227 NF:672 NG:234 NI:505 NL:31 NO:47 NP:977 NR:674 NU:683 NZ:64 OM:968",
		"PA:507 PE:51 PF:689 PG:675 PH:63 PK:92 PL:48 PM:508 PN:64 PR:1787,1939 PS:970 PT:351 PW:680 PY:595 QA:974 RE:262 RO:40 RS:381 RU:7 RW:250 SA:966 SB:677 SC:248 SD:249 SE:46 SG:65 SH:290 SI:386 SJ:4779 SK:421 SL:232 SM:378 SN:221 SO:252 SR:597 SS:211 ST:239 SV:503 SX:1721 SY:963 SZ:268 TA:290 TC:1649 TD:235 TF:262 TG:228 TH:66 TJ:992 TK:690 TL:670 TM:993 TN:216 TO:676 TR:90 TT:1868 TV:688 TW:886 TZ:255 UA:380 UG:256 UM:1 US:1 UY:598 UZ:998 VA:379 VC:1784 VE:58 VG:1284 VI:1340 VN:84 VU:678 WF:681 WS:685 XK:377,381,383,386 YE:967 YT:262 ZA:27 ZM:260 ZW:263"
	].join(" ").split(/\s+/).map(function (entry) {
		const parts = entry.split(":");
		return { region: parts[0], prefixes: parts[1].split(",") };
	});
	const fieldErrors = {
		nickname: document.getElementById("nickname-error"),
		email: document.getElementById("email-error"),
		"phone-country": phoneError,
		"phone-number": phoneError,
		"birthdate-day": birthdateError,
		"birthdate-month": birthdateError,
		"birthdate-year": birthdateError,
		password: document.getElementById("password-error"),
		"confirm-password": document.getElementById("confirm-password-error")
	};

	const regionNames = new Intl.DisplayNames(["es"], { type: "region" });
	const callingCodeOptions = callingCodeData.reduce(function (options, country) {
		const countryName = regionNames.of(country.region);
		country.prefixes.forEach(function (prefix) {
			const formattedPrefix = prefix.startsWith("1") && prefix.length === 4
				? "+1 " + prefix.slice(1)
				: "+" + prefix;
			options.push({
				value: prefix,
				label: countryName + " (" + formattedPrefix + ")"
			});
		});
		return options;
	}, []);
	callingCodeOptions.sort(function (first, second) {
		return first.label.localeCompare(second.label, "es");
	});
	callingCodeOptions.forEach(function (option) {
		const element = document.createElement("option");
		element.value = option.value;
		element.textContent = option.label;
		phoneCountry.appendChild(element);
	});
	phoneCountry.value = "34";

	function addOptions(select, options) {
		options.forEach(function (option) {
			const element = document.createElement("option");
			element.value = option.value;
			element.textContent = option.label;
			select.appendChild(element);
		});
	}

	const today = new Date();
	const latestBirthdate = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
	function dateAsInputValue(date) {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, "0");
		const day = String(date.getDate()).padStart(2, "0");
		return year + "-" + month + "-" + day;
	}

	addOptions(birthdateDay, Array.from({ length: 31 }, function (_, index) {
		const day = String(index + 1).padStart(2, "0");
		return { value: day, label: day };
	}));
	addOptions(birthdateMonth, [
		{ value: "01", label: "Enero" },
		{ value: "02", label: "Febrero" },
		{ value: "03", label: "Marzo" },
		{ value: "04", label: "Abril" },
		{ value: "05", label: "Mayo" },
		{ value: "06", label: "Junio" },
		{ value: "07", label: "Julio" },
		{ value: "08", label: "Agosto" },
		{ value: "09", label: "Septiembre" },
		{ value: "10", label: "Octubre" },
		{ value: "11", label: "Noviembre" },
		{ value: "12", label: "Diciembre" }
	]);
	const years = [];
	for (let year = today.getFullYear(); year >= 1900; year -= 1) {
		years.push({ value: String(year), label: String(year) });
	}
	addOptions(birthdateYear, years);

	function updatePhoneError() {
		const wasInvalid = [phoneCountry, phoneInput].some(function (field) {
			return field.getAttribute("aria-invalid") === "true";
		});
		const invalidField = [phoneCountry, phoneInput].find(function (field) {
			return !field.validity.valid;
		});

		[phoneCountry, phoneInput].forEach(function (field) {
			if (field !== invalidField) {
				field.removeAttribute("aria-invalid");
			}
		});

		if (!invalidField) {
			phoneError.textContent = "";
		} else if (wasInvalid) {
			invalidField.setAttribute("aria-invalid", "true");
			phoneError.textContent = invalidField.validationMessage;
		}
	}

	function updatePhoneValidity() {
		const phone = phoneInput.value.trim();
		const digits = phone.replace(/[\s()-]/g, "");
		const fullNumber = phoneCountry.value + digits;
		let message = "";

		if (phoneInput.value && !/^\d{4,15}$/.test(digits)) {
			message = "Introduce un número válido usando entre 4 y 15 cifras.";
		} else if (digits && fullNumber.length > 15) {
			message = "El número completo no puede superar las 15 cifras.";
		}

		phoneInput.setCustomValidity(message);
		fullPhoneInput.value = phoneCountry.value && digits && !message
			? "+" + fullNumber
			: "";
		updatePhoneError();
	}

	function updateBirthdateValidity() {
		const day = Number(birthdateDay.value);
		const month = Number(birthdateMonth.value);
		const year = Number(birthdateYear.value);
		let message = "";

		if (day && month && year) {
			const selectedDate = new Date(year, month - 1, day);
			const birthdate = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
			if (selectedDate.getDate() !== day || selectedDate.getMonth() !== month - 1) {
				message = "Selecciona una fecha de calendario válida.";
			} else if (birthdate > dateAsInputValue(today)) {
				message = "La fecha de nacimiento no puede ser futura.";
			} else if (birthdate > dateAsInputValue(latestBirthdate)) {
				message = "Debes tener al menos 18 años.";
			}
		}

		birthdateYear.setCustomValidity(message);
		birthdateInput.value = message || !day || !month || !year
			? ""
			: year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
		updateBirthdateError();
	}

	function updateBirthdateError() {
		const wasInvalid = birthdateFields.some(function (field) {
			return field.getAttribute("aria-invalid") === "true";
		});
		const invalidField = birthdateFields.find(function (field) {
			return !field.validity.valid;
		});

		birthdateFields.forEach(function (field) {
			if (field !== invalidField) {
				field.removeAttribute("aria-invalid");
			}
		});

		if (!invalidField) {
			birthdateError.textContent = "";
		} else if (wasInvalid) {
			invalidField.setAttribute("aria-invalid", "true");
			birthdateError.textContent = invalidField.validationMessage;
		}
	}

	function updateError(field) {
		const error = fieldErrors[field.id];
		if (!error) {
			return;
		}

		if (field.validity.valid) {
			error.textContent = "";
			field.removeAttribute("aria-invalid");
		} else if (field.getAttribute("aria-invalid") === "true") {
			error.textContent = field.validationMessage;
		}
	}

	function updatePasswordConfirmationValidity() {
		const message = confirmPasswordInput.value && confirmPasswordInput.value !== passwordInput.value
			? "Las contraseñas no coinciden."
			: "";
		confirmPasswordInput.setCustomValidity(message);
		updateError(confirmPasswordInput);
	}

	function clearStatus() {
		status.textContent = "";
		status.classList.remove("is-error");
	}

	function markNicknameTaken(message) {
		nicknameInput.setCustomValidity(message);
		nicknameInput.setAttribute("aria-invalid", "true");
		nicknameError.textContent = message;
		nicknameAvailability.textContent = "";
		nicknameAvailability.classList.remove("is-error");
		nicknameInput.focus();
	}

	nicknameInput.addEventListener("input", function () {
		nicknameCheckSequence += 1;
		const currentSequence = nicknameCheckSequence;
		window.clearTimeout(nicknameCheckTimer);
		nicknameInput.setCustomValidity("");
		nicknameInput.removeAttribute("aria-invalid");
		nicknameError.textContent = "";
		nicknameAvailability.textContent = "";
		nicknameAvailability.classList.remove("is-error");
		const nickname = nicknameInput.value.trim();

		if (!nickname) {
			return;
		}

		nicknameAvailability.textContent = "Comprobando disponibilidad…";
		nicknameCheckTimer = window.setTimeout(async function () {
			try {
				const response = await fetch(
					"/api/nicknames/availability?nickname=" + encodeURIComponent(nickname)
				);
				const result = await response.json();
				if (!response.ok) {
					throw new Error(result.message || "No se pudo comprobar el nickname.");
				}
				if (currentSequence !== nicknameCheckSequence) {
					return;
				}

				if (!result.available) {
					markNicknameTaken("Ese nickname ya está pillado. Elige otro.");
				} else {
					nicknameAvailability.textContent = "Nickname disponible.";
				}
			} catch (error) {
				if (currentSequence !== nicknameCheckSequence) {
					return;
				}
				console.error("No se pudo comprobar la disponibilidad del nickname.", error);
				nicknameAvailability.textContent = "No se pudo comprobar ahora; se verificará al crear la cuenta.";
				nicknameAvailability.classList.add("is-error");
			}
		}, 300);
	});

	phoneInput.addEventListener("input", function () {
		updatePhoneValidity();
		clearStatus();
	});

	phoneCountry.addEventListener("change", function () {
		updatePhoneValidity();
		clearStatus();
	});

	birthdateFields.forEach(function (field) {
		field.addEventListener("change", function () {
			updateBirthdateValidity();
			clearStatus();
		});
	});

	form.addEventListener("input", function (event) {
		if (event.target.id === "password" || event.target.id === "confirm-password") {
			updatePasswordConfirmationValidity();
		}
		if (event.target.id !== "phone-number" && event.target.id !== "phone-country" && event.target.id !== "confirm-password" && !birthdateFields.includes(event.target)) {
			updateError(event.target);
		}
		clearStatus();
	});

	form.addEventListener("invalid", function (event) {
		const field = event.target;
		const error = fieldErrors[field.id];
		if (error) {
			field.setAttribute("aria-invalid", "true");
			error.textContent = field.validationMessage;
		}
		if (birthdateFields.includes(field)) {
			birthdateError.textContent = field.validationMessage;
		}
		if (field.id === "phone-country" || field.id === "phone-number") {
			phoneError.textContent = field.validationMessage;
		}
	}, true);

	form.addEventListener("submit", async function (event) {
		event.preventDefault();
		window.clearTimeout(nicknameCheckTimer);
		nicknameCheckSequence += 1;
		nicknameAvailability.textContent = "";
		nicknameAvailability.classList.remove("is-error");
		clearStatus();
		submitButton.disabled = true;

		try {
			const response = await fetch("/api/accounts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					nickname: nicknameInput.value.trim(),
					email: emailInput.value.trim(),
					phone: fullPhoneInput.value,
					birthdate: birthdateInput.value,
					password: passwordInput.value,
					confirmPassword: confirmPasswordInput.value
				})
			});
			const result = await response.json();

			if (response.status === 409 && result.field === "nickname") {
				markNicknameTaken(result.message);
				return;
			}
			if (response.status === 409 && result.field === "email") {
				emailInput.setAttribute("aria-invalid", "true");
				fieldErrors.email.textContent = result.message;
				emailInput.focus();
				return;
			}
			if (!response.ok) {
				status.textContent = result.message || "No se pudo crear la cuenta.";
				status.classList.add("is-error");
				return;
			}

			status.textContent = "Cuenta creada correctamente. Ya puedes iniciar sesión.";
		} catch (error) {
			console.error("No se pudo crear la cuenta.", error);
			status.textContent = "No se pudo conectar con el servidor. Inténtalo de nuevo.";
			status.classList.add("is-error");
		} finally {
			submitButton.disabled = false;
		}
	});
}());
