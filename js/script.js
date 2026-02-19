(() => {
  "use strict";

  // -----------------------------
  // LocalStorage keys & seed data
  // -----------------------------
  const LS = Object.freeze({
    users: "HMS_USERS",
    appointments: "HMS_APPOINTMENTS",
    bills: "HMS_BILLS",
    session: "HMS_SESSION",
    theme: "HMS_THEME",
    seeded: "HMS_SEEDED_V1",
  });

  const ROLES = Object.freeze({
    admin: "admin",
    doctor: "doctor",
    patient: "patient",
  });

  function nowIso() {
    return new Date().toISOString();
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function normalizeUsername(u) {
    return String(u || "").trim().toLowerCase();
  }

  function safeText(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    }[c]));
  }

  function cssEscape(value) {
    // Avoid hard dependency on CSS.escape for older browsers.
    const v = String(value ?? "");
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(v);
    return v.replace(/["\\]/g, "\\$&");
  }

  function money(n) {
    const val = Number(n);
    const x = Number.isFinite(val) ? val : 0;
    return x.toFixed(2);
  }

  function parseMoney(n) {
    const val = Number(n);
    if (!Number.isFinite(val)) return 0;
    return Math.max(0, Math.round(val * 100) / 100);
  }

  function matchesDate(datetimeLocal, yyyyMmDd) {
    if (!yyyyMmDd) return true;
    // datetimeLocal is stored as "YYYY-MM-DDTHH:mm"
    return String(datetimeLocal || "").slice(0, 10) === yyyyMmDd;
  }

  function statusClass(status) {
    if (status === "Completed") return "completed";
    if (status === "Cancelled") return "cancelled";
    return "booked";
  }

  // -----------------------------
  // Data access
  // -----------------------------
  const DB = {
    getUsers() {
      return readJSON(LS.users, []);
    },
    saveUsers(users) {
      writeJSON(LS.users, users);
    },
    getAppointments() {
      return readJSON(LS.appointments, []);
    },
    saveAppointments(appts) {
      writeJSON(LS.appointments, appts);
    },
    getBills() {
      return readJSON(LS.bills, []);
    },
    saveBills(bills) {
      writeJSON(LS.bills, bills);
    },
  };

  function ensureSeed() {
    const seeded = readJSON(LS.seeded, false);
    if (seeded) return;

    const users = DB.getUsers();
    const adminExists = users.some((u) => u.role === ROLES.admin);
    if (!adminExists) {
      users.push({
        id: uid("usr"),
        role: ROLES.admin,
        name: "System Admin",
        username: "admin",
        email: "admin@hospital.local",
        password: "admin123",
        createdAt: nowIso(),
      });
    }

    // Helpful demo doctors so patients can book immediately.
    const hasDoctor = users.some((u) => u.role === ROLES.doctor);
    if (!hasDoctor) {
      users.push(
        {
          id: uid("usr"),
          role: ROLES.doctor,
          name: "Dr. A. Sharma",
          username: "drsharma",
          email: "drsharma@hospital.local",
          password: "dr12345",
          specialization: "Cardiology",
          fee: 800,
          phone: "",
          createdAt: nowIso(),
        },
        {
          id: uid("usr"),
          role: ROLES.doctor,
          name: "Dr. N. Iyer",
          username: "driyer",
          email: "driyer@hospital.local",
          password: "dr12345",
          specialization: "Dermatology",
          fee: 600,
          phone: "",
          createdAt: nowIso(),
        }
      );
    }

    DB.saveUsers(users);
    writeJSON(LS.seeded, true);
  }

  // -----------------------------
  // Session / route protection
  // -----------------------------
  function setSession(userId) {
    writeJSON(LS.session, { userId, createdAt: nowIso() });
  }

  function clearSession() {
    localStorage.removeItem(LS.session);
  }

  function getSession() {
    const s = readJSON(LS.session, null);
    if (!s || !s.userId) return null;
    return s;
  }

  function getCurrentUser() {
    const s = getSession();
    if (!s) return null;
    const users = DB.getUsers();
    return users.find((u) => u.id === s.userId) || null;
  }

  function redirect(path) {
    window.location.href = path;
  }

  function requireRole(expectedRole) {
    const user = getCurrentUser();
    if (!user) {
      redirect("index.html");
      return null;
    }
    if (user.role !== expectedRole) {
      if (user.role === ROLES.admin) redirect("admin.html");
      else if (user.role === ROLES.doctor) redirect("doctor.html");
      else redirect("patient.html");
      return null;
    }
    return user;
  }

  // -----------------------------
  // Theme
  // -----------------------------
  function applyTheme(theme) {
    document.body.classList.toggle("theme-dark", theme === "dark");
  }

  function getTheme() {
    return localStorage.getItem(LS.theme) || "light";
  }

  function setTheme(theme) {
    localStorage.setItem(LS.theme, theme);
    applyTheme(theme);
  }

  function initThemeToggle() {
    applyTheme(getTheme());
    const btn = document.getElementById("themeToggle");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const next = getTheme() === "dark" ? "light" : "dark";
      setTheme(next);
    });
  }

  // -----------------------------
  // UI helpers
  // -----------------------------
  function showBanner({ errorEl, okEl }, type, text) {
    const isError = type === "error";
    if (errorEl) {
      errorEl.style.display = isError ? "block" : "none";
      errorEl.textContent = isError ? text : "";
    }
    if (okEl) {
      okEl.style.display = !isError ? "block" : "none";
      okEl.textContent = !isError ? text : "";
    }
  }

  function initLogout() {
    const btn = document.getElementById("logoutBtn");
    if (!btn) return;
    btn.addEventListener("click", () => {
      clearSession();
      redirect("index.html");
    });
  }

  function initTabs() {
    const navLinks = Array.from(document.querySelectorAll("[data-nav]"));
    const sections = Array.from(document.querySelectorAll("[data-section]"));
    if (!navLinks.length || !sections.length) return;

    function activate(name) {
      navLinks.forEach((a) => a.classList.toggle("active", a.dataset.nav === name));
      sections.forEach((s) => s.classList.toggle("active", s.dataset.section === name));
    }

    navLinks.forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        const name = a.dataset.nav;
        if (!name) return;
        activate(name);
        history.replaceState(null, "", `#${name}`);
      });
    });

    const hash = (window.location.hash || "").replace("#", "");
    if (hash) activate(hash);
  }

  function setWho(user) {
    const whoName = document.getElementById("whoName");
    const whoMeta = document.getElementById("whoMeta");
    if (whoName) whoName.textContent = user?.name || "";
    if (whoMeta) {
      if (user?.role === ROLES.doctor) whoMeta.textContent = `Role: Doctor • ${user.specialization || "General"} • Fee ₹${user.fee ?? 0}`;
      else if (user?.role === ROLES.patient) whoMeta.textContent = `Role: Patient • ${user.email || ""}`;
      else whoMeta.textContent = "Role: Admin";
    }
  }

  // -----------------------------
  // Auth
  // -----------------------------
  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
  }

  function validateUsername(username) {
    const u = normalizeUsername(username);
    return /^[a-z0-9_]{3,20}$/.test(u);
  }

  function validatePassword(pw) {
    return String(pw || "").length >= 6;
  }

  function initLoginPage() {
    const form = document.getElementById("loginForm");
    const errorEl = document.getElementById("loginMsg");
    const okEl = document.getElementById("loginOk");
    if (!form) return;

    const qs = new URLSearchParams(window.location.search);
    if (qs.get("registered") === "1") {
      showBanner({ errorEl, okEl }, "ok", "Registration successful. Please login.");
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const role = document.getElementById("loginRole")?.value;
      const username = normalizeUsername(document.getElementById("loginUsername")?.value);
      const password = String(document.getElementById("loginPassword")?.value || "");

      if (!role || !username || !password) {
        showBanner({ errorEl, okEl }, "error", "Please fill all login fields.");
        return;
      }

      const users = DB.getUsers();
      const user = users.find((u) => u.role === role && normalizeUsername(u.username) === username);
      if (!user || user.password !== password) {
        showBanner({ errorEl, okEl }, "error", "Invalid username or password for the selected role.");
        return;
      }

      setSession(user.id);
      if (user.role === ROLES.admin) redirect("admin.html");
      else if (user.role === ROLES.doctor) redirect("doctor.html");
      else redirect("patient.html");
    });
  }

  function initRegisterPage() {
    const form = document.getElementById("registerForm");
    const errorEl = document.getElementById("regMsg");
    const okEl = document.getElementById("regOk");
    if (!form) return;

    const roleSel = document.getElementById("regRole");
    const doctorExtra = document.getElementById("doctorExtra");
    const specialization = document.getElementById("regSpecialization");
    const fee = document.getElementById("regFee");

    const toggleDoctorFields = () => {
      const r = roleSel?.value;
      const isDoctor = r === ROLES.doctor;
      if (doctorExtra) doctorExtra.style.display = isDoctor ? "block" : "none";
      if (specialization) specialization.required = isDoctor;
      if (fee) fee.required = isDoctor;
    };
    if (roleSel) {
      toggleDoctorFields();
      roleSel.addEventListener("change", toggleDoctorFields);
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const role = roleSel?.value;
      if (role !== ROLES.doctor && role !== ROLES.patient) {
        showBanner({ errorEl, okEl }, "error", "Please select a valid role.");
        return;
      }

      const name = String(document.getElementById("regName")?.value || "").trim();
      const email = String(document.getElementById("regEmail")?.value || "").trim();
      const usernameRaw = String(document.getElementById("regUsername")?.value || "");
      const username = normalizeUsername(usernameRaw);
      const pw = String(document.getElementById("regPassword")?.value || "");
      const pw2 = String(document.getElementById("regPassword2")?.value || "");
      const phone = String(document.getElementById("regPhone")?.value || "").trim();

      if (!name || !email || !username || !pw || !pw2) {
        showBanner({ errorEl, okEl }, "error", "All required fields must be filled.");
        return;
      }
      if (!validateEmail(email)) {
        showBanner({ errorEl, okEl }, "error", "Please enter a valid email address.");
        return;
      }
      if (!validateUsername(username)) {
        showBanner(
          { errorEl, okEl },
          "error",
          "Username must be 3-20 characters, lowercase letters/numbers/underscore only."
        );
        return;
      }
      if (!validatePassword(pw)) {
        showBanner({ errorEl, okEl }, "error", "Password must be at least 6 characters.");
        return;
      }
      if (pw !== pw2) {
        showBanner({ errorEl, okEl }, "error", "Passwords do not match.");
        return;
      }

      let specializationVal = "";
      let feeVal = 0;
      if (role === ROLES.doctor) {
        specializationVal = String(specialization?.value || "").trim();
        feeVal = parseMoney(fee?.value);
        if (!specializationVal) {
          showBanner({ errorEl, okEl }, "error", "Doctor specialization is required.");
          return;
        }
      }

      const users = DB.getUsers();
      const usernameTaken = users.some((u) => normalizeUsername(u.username) === username);
      const emailTaken = users.some((u) => String(u.email || "").toLowerCase() === email.toLowerCase());
      if (usernameTaken) {
        showBanner({ errorEl, okEl }, "error", "Username already exists. Choose a different one.");
        return;
      }
      if (emailTaken) {
        showBanner({ errorEl, okEl }, "error", "Email already exists. Use a different email.");
        return;
      }

      users.push({
        id: uid("usr"),
        role,
        name,
        email,
        username,
        password: pw,
        phone,
        specialization: role === ROLES.doctor ? specializationVal : "",
        fee: role === ROLES.doctor ? feeVal : 0,
        createdAt: nowIso(),
      });
      DB.saveUsers(users);

      showBanner({ errorEl, okEl }, "ok", "Account created successfully. Redirecting to login...");
      setTimeout(() => redirect("index.html?registered=1"), 700);
    });
  }

  // -----------------------------
  // Admin
  // -----------------------------
  function cascadeDeleteUser(userId) {
    const users = DB.getUsers().filter((u) => u.id !== userId);
    DB.saveUsers(users);

    const appts = DB.getAppointments().filter((a) => a.patientId !== userId && a.doctorId !== userId);
    DB.saveAppointments(appts);

    const bills = DB.getBills().filter((b) => b.patientId !== userId && b.doctorId !== userId);
    DB.saveBills(bills);
  }

  function deleteAppointment(apptId) {
    const appts = DB.getAppointments().filter((a) => a.id !== apptId);
    DB.saveAppointments(appts);
    const bills = DB.getBills().filter((b) => b.appointmentId !== apptId);
    DB.saveBills(bills);
  }

  function initAdminPage() {
    const user = requireRole(ROLES.admin);
    if (!user) return;
    setWho(user);
    initTabs();

    const errorEl = document.getElementById("adminMsg");
    const okEl = document.getElementById("adminOk");

    const statDoctors = document.getElementById("statDoctors");
    const statPatients = document.getElementById("statPatients");
    const statAppointments = document.getElementById("statAppointments");

    const doctorsBody = document.getElementById("doctorsTableBody");
    const patientsBody = document.getElementById("patientsTableBody");
    const apptBody = document.getElementById("adminAppointmentsTableBody");

    const addDoctorForm = document.getElementById("adminAddDoctorForm");
    const doctorSearch = document.getElementById("adminDoctorSearch");
    const patientSearch = document.getElementById("adminPatientSearch");
    const doctorCountLabel = document.getElementById("doctorCountLabel");
    const patientCountLabel = document.getElementById("patientCountLabel");

    const adminApptDate = document.getElementById("adminApptDate");
    const adminApptStatus = document.getElementById("adminApptStatus");
    const adminClearApptFilters = document.getElementById("adminClearApptFilters");

    function renderStats() {
      const users = DB.getUsers();
      const appts = DB.getAppointments();
      const doctors = users.filter((u) => u.role === ROLES.doctor);
      const patients = users.filter((u) => u.role === ROLES.patient);
      if (statDoctors) statDoctors.textContent = String(doctors.length);
      if (statPatients) statPatients.textContent = String(patients.length);
      if (statAppointments) statAppointments.textContent = String(appts.length);
    }

    function renderDoctors() {
      if (!doctorsBody) return;
      const q = String(doctorSearch?.value || "").trim().toLowerCase();
      const users = DB.getUsers();
      const doctors = users
        .filter((u) => u.role === ROLES.doctor)
        .filter((d) => {
          if (!q) return true;
          return (
            String(d.name || "").toLowerCase().includes(q) ||
            String(d.specialization || "").toLowerCase().includes(q)
          );
        })
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));

      if (doctorCountLabel) doctorCountLabel.textContent = `${doctors.length} doctors`;

      doctorsBody.innerHTML = doctors
        .map(
          (d) => `
          <tr>
            <td>${safeText(d.name)}</td>
            <td>${safeText(d.specialization || "")}</td>
            <td>₹${safeText(d.fee ?? 0)}</td>
            <td>${safeText(d.username)}</td>
            <td>${safeText(d.email)}</td>
            <td class="actions">
              <button class="btn btn-sm btn-danger" type="button" data-del-doctor="${safeText(d.id)}">Delete</button>
            </td>
          </tr>
        `
        )
        .join("");
    }

    function renderPatients() {
      if (!patientsBody) return;
      const q = String(patientSearch?.value || "").trim().toLowerCase();
      const users = DB.getUsers();
      const patients = users
        .filter((u) => u.role === ROLES.patient)
        .filter((p) => {
          if (!q) return true;
          return (
            String(p.name || "").toLowerCase().includes(q) ||
            String(p.username || "").toLowerCase().includes(q)
          );
        })
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));

      if (patientCountLabel) patientCountLabel.textContent = `${patients.length} patients`;

      patientsBody.innerHTML = patients
        .map(
          (p) => `
          <tr>
            <td>${safeText(p.name)}</td>
            <td>${safeText(p.username)}</td>
            <td>${safeText(p.email)}</td>
            <td>${safeText(p.phone || "")}</td>
            <td class="actions">
              <button class="btn btn-sm btn-danger" type="button" data-del-patient="${safeText(p.id)}">Delete</button>
            </td>
          </tr>
        `
        )
        .join("");
    }

    function renderAppointments() {
      if (!apptBody) return;
      const date = String(adminApptDate?.value || "");
      const status = String(adminApptStatus?.value || "all");
      const appts = DB.getAppointments()
        .filter((a) => matchesDate(a.datetimeLocal, date))
        .filter((a) => (status === "all" ? true : a.status === status))
        .sort((a, b) => String(a.datetimeLocal).localeCompare(String(b.datetimeLocal)));

      apptBody.innerHTML = appts
        .map(
          (a) => `
          <tr>
            <td>${safeText(a.patientName)}</td>
            <td>${safeText(a.doctorName)}</td>
            <td>${safeText(a.datetimeLocal)}</td>
            <td><span class="status ${statusClass(a.status)}">${safeText(a.status)}</span></td>
            <td>${safeText(a.diagnosis || "")}</td>
            <td>${safeText(a.prescription || "")}</td>
            <td class="actions">
              <button class="btn btn-sm btn-danger" type="button" data-del-appt="${safeText(a.id)}">Delete</button>
            </td>
          </tr>
        `
        )
        .join("");
    }

    function refreshAll() {
      renderStats();
      renderDoctors();
      renderPatients();
      renderAppointments();
    }

    if (addDoctorForm) {
      addDoctorForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const name = String(document.getElementById("docName")?.value || "").trim();
        const specialization = String(document.getElementById("docSpecialization")?.value || "").trim();
        const fee = parseMoney(document.getElementById("docFee")?.value);
        const username = normalizeUsername(document.getElementById("docUsername")?.value);
        const email = String(document.getElementById("docEmail")?.value || "").trim();
        const password = String(document.getElementById("docPassword")?.value || "");

        if (!name || !specialization || !username || !email || !password) {
          showBanner({ errorEl, okEl }, "error", "Please fill all doctor fields.");
          return;
        }
        if (!validateEmail(email)) {
          showBanner({ errorEl, okEl }, "error", "Please enter a valid email address.");
          return;
        }
        if (!validateUsername(username)) {
          showBanner({ errorEl, okEl }, "error", "Username must be 3-20 chars (letters/numbers/_).");
          return;
        }
        if (!validatePassword(password)) {
          showBanner({ errorEl, okEl }, "error", "Password must be at least 6 characters.");
          return;
        }

        const users = DB.getUsers();
        if (users.some((u) => normalizeUsername(u.username) === username)) {
          showBanner({ errorEl, okEl }, "error", "Username already exists.");
          return;
        }
        if (users.some((u) => String(u.email || "").toLowerCase() === email.toLowerCase())) {
          showBanner({ errorEl, okEl }, "error", "Email already exists.");
          return;
        }

        users.push({
          id: uid("usr"),
          role: ROLES.doctor,
          name,
          specialization,
          fee,
          username,
          email,
          password,
          phone: "",
          createdAt: nowIso(),
        });
        DB.saveUsers(users);
        addDoctorForm.reset();
        showBanner({ errorEl, okEl }, "ok", "Doctor added successfully.");
        refreshAll();
      });
    }

    if (doctorSearch) doctorSearch.addEventListener("input", renderDoctors);
    if (patientSearch) patientSearch.addEventListener("input", renderPatients);
    if (adminApptDate) adminApptDate.addEventListener("change", renderAppointments);
    if (adminApptStatus) adminApptStatus.addEventListener("change", renderAppointments);
    if (adminClearApptFilters) {
      adminClearApptFilters.addEventListener("click", () => {
        if (adminApptDate) adminApptDate.value = "";
        if (adminApptStatus) adminApptStatus.value = "all";
        renderAppointments();
      });
    }

    document.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;
      const delDoctor = t.getAttribute("data-del-doctor");
      const delPatient = t.getAttribute("data-del-patient");
      const delAppt = t.getAttribute("data-del-appt");
      if (delDoctor) {
        cascadeDeleteUser(delDoctor);
        showBanner({ errorEl, okEl }, "ok", "Doctor deleted (related appointments removed).");
        refreshAll();
      } else if (delPatient) {
        cascadeDeleteUser(delPatient);
        showBanner({ errorEl, okEl }, "ok", "Patient deleted (related appointments removed).");
        refreshAll();
      } else if (delAppt) {
        deleteAppointment(delAppt);
        showBanner({ errorEl, okEl }, "ok", "Appointment deleted.");
        refreshAll();
      }
    });

    refreshAll();
  }

  // -----------------------------
  // Doctor
  // -----------------------------
  function upsertAppointment(apptId, patch) {
    const appts = DB.getAppointments();
    const idx = appts.findIndex((a) => a.id === apptId);
    if (idx === -1) return;
    appts[idx] = { ...appts[idx], ...patch, updatedAt: nowIso() };
    DB.saveAppointments(appts);
  }

  function ensureBillForAppointment(appt, medicineCharges) {
    const bills = DB.getBills();
    const exists = bills.some((b) => b.appointmentId === appt.id);
    if (exists) return;

    const users = DB.getUsers();
    const doc = users.find((u) => u.id === appt.doctorId);
    const consult = parseMoney(doc?.fee ?? 0);
    const med = parseMoney(medicineCharges);
    bills.push({
      id: uid("bill"),
      appointmentId: appt.id,
      patientId: appt.patientId,
      doctorId: appt.doctorId,
      patientName: appt.patientName,
      doctorName: appt.doctorName,
      datetimeLocal: appt.datetimeLocal,
      consultationFee: consult,
      medicineCharges: med,
      total: parseMoney(consult + med),
      createdAt: nowIso(),
    });
    DB.saveBills(bills);
  }

  function initDoctorPage() {
    const user = requireRole(ROLES.doctor);
    if (!user) return;
    setWho(user);
    initTabs();

    const errorEl = document.getElementById("doctorMsg");
    const okEl = document.getElementById("doctorOk");

    const list = document.getElementById("doctorAppointmentsList");
    const dateFilter = document.getElementById("doctorApptDate");
    const statusFilter = document.getElementById("doctorApptStatus");
    const clearBtn = document.getElementById("doctorClearApptFilters");

    const historySelect = document.getElementById("historyPatientSelect");
    const historyBody = document.getElementById("historyTableBody");
    const historyCountLabel = document.getElementById("historyCountLabel");

    function getMyAppointments() {
      const d = String(dateFilter?.value || "");
      const s = String(statusFilter?.value || "all");
      return DB.getAppointments()
        .filter((a) => a.doctorId === user.id)
        .filter((a) => matchesDate(a.datetimeLocal, d))
        .filter((a) => (s === "all" ? true : a.status === s))
        .sort((a, b) => String(a.datetimeLocal).localeCompare(String(b.datetimeLocal)));
    }

    function renderAppointments() {
      if (!list) return;
      const appts = getMyAppointments();
      if (!appts.length) {
        list.innerHTML = `<div class="muted">No appointments found for the current filters.</div>`;
        return;
      }
      list.innerHTML = appts
        .map((a) => {
          const readonly = a.status !== "Booked";
          return `
          <div class="panel" style="margin-bottom:12px; box-shadow:none">
            <div class="row">
              <div class="chip"><strong>${safeText(a.patientName)}</strong><span class="muted">• ${safeText(a.datetimeLocal)}</span></div>
              <span class="chip ${a.status === "Completed" ? "good" : a.status === "Cancelled" ? "bad" : "warn"}">
                <span class="status ${statusClass(a.status)}">${safeText(a.status)}</span>
              </span>
              <span class="spacer"></span>
              <span class="pill">Consultation fee ₹${safeText(user.fee ?? 0)}</span>
            </div>
            <div style="height:10px"></div>
            <div class="grid-2">
              <div class="field">
                <label>Diagnosis</label>
                <textarea ${readonly ? "readonly" : ""} data-appt-diagnosis="${safeText(a.id)}" placeholder="Enter diagnosis...">${safeText(a.diagnosis || "")}</textarea>
              </div>
              <div class="field">
                <label>Prescription</label>
                <textarea ${readonly ? "readonly" : ""} data-appt-prescription="${safeText(a.id)}" placeholder="Enter prescription...">${safeText(a.prescription || "")}</textarea>
              </div>
            </div>
            <div style="height:10px"></div>
            <div class="row">
              <div class="field" style="min-width:220px">
                <label>Medicine charges</label>
                <input ${readonly ? "disabled" : ""} data-appt-meds="${safeText(a.id)}" type="number" min="0" step="0.01" placeholder="e.g. 250" />
              </div>
              <span class="spacer"></span>
              <button class="btn btn-sm" type="button" ${readonly ? "disabled" : ""} data-appt-save="${safeText(a.id)}">Save</button>
              <button class="btn btn-sm btn-primary" type="button" ${readonly ? "disabled" : ""} data-appt-complete="${safeText(a.id)}">Mark completed &amp; generate bill</button>
              <button class="btn btn-sm btn-danger" type="button" ${readonly ? "disabled" : ""} data-appt-cancel="${safeText(a.id)}">Cancel</button>
            </div>
          </div>
        `;
        })
        .join("");
    }

    function renderHistoryPatientOptions() {
      if (!historySelect) return;
      const appts = DB.getAppointments().filter((a) => a.doctorId === user.id);
      const unique = new Map();
      appts.forEach((a) => {
        if (!unique.has(a.patientId)) unique.set(a.patientId, a.patientName);
      });

      const entries = Array.from(unique.entries()).sort((a, b) => String(a[1]).localeCompare(String(b[1])));
      historySelect.innerHTML = entries
        .map(([pid, pname]) => `<option value="${safeText(pid)}">${safeText(pname)}</option>`)
        .join("");

      if (!entries.length) {
        historySelect.innerHTML = `<option value="">No patients yet</option>`;
        historySelect.disabled = true;
      } else {
        historySelect.disabled = false;
      }
    }

    function renderHistory() {
      if (!historyBody || !historySelect) return;
      const patientId = historySelect.value;
      const appts = DB.getAppointments()
        .filter((a) => a.doctorId === user.id && a.patientId === patientId)
        .sort((a, b) => String(b.datetimeLocal).localeCompare(String(a.datetimeLocal)));

      if (historyCountLabel) historyCountLabel.textContent = `${appts.length} records`;
      historyBody.innerHTML = appts
        .map(
          (a) => `
          <tr>
            <td>${safeText(a.datetimeLocal)}</td>
            <td><span class="status ${statusClass(a.status)}">${safeText(a.status)}</span></td>
            <td>${safeText(a.diagnosis || "")}</td>
            <td>${safeText(a.prescription || "")}</td>
          </tr>
        `
        )
        .join("");
    }

    if (dateFilter) dateFilter.addEventListener("change", renderAppointments);
    if (statusFilter) statusFilter.addEventListener("change", renderAppointments);
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (dateFilter) dateFilter.value = "";
        if (statusFilter) statusFilter.value = "all";
        renderAppointments();
      });
    }

    if (historySelect) historySelect.addEventListener("change", renderHistory);

    document.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;

      const apptSave = t.getAttribute("data-appt-save");
      const apptComplete = t.getAttribute("data-appt-complete");
      const apptCancel = t.getAttribute("data-appt-cancel");
      const apptId = apptSave || apptComplete || apptCancel;
      if (!apptId) return;

      const appts = DB.getAppointments();
      const appt = appts.find((a) => a.id === apptId && a.doctorId === user.id);
      if (!appt) return;
      if (appt.status !== "Booked") return;

      const key = cssEscape(apptId);
      const diag = (document.querySelector(`[data-appt-diagnosis="${key}"]`)?.value || "").trim();
      const pres = (document.querySelector(`[data-appt-prescription="${key}"]`)?.value || "").trim();
      const meds = parseMoney(document.querySelector(`[data-appt-meds="${key}"]`)?.value);

      if (apptSave) {
        upsertAppointment(apptId, { diagnosis: diag, prescription: pres });
        showBanner({ errorEl, okEl }, "ok", "Saved diagnosis and prescription.");
        renderAppointments();
        renderHistoryPatientOptions();
        renderHistory();
        return;
      }

      if (apptCancel) {
        upsertAppointment(apptId, { status: "Cancelled", diagnosis: diag, prescription: pres, cancelledAt: nowIso() });
        showBanner({ errorEl, okEl }, "ok", "Appointment cancelled.");
        renderAppointments();
        renderHistoryPatientOptions();
        renderHistory();
        return;
      }

      if (apptComplete) {
        if (!diag && !pres) {
          showBanner({ errorEl, okEl }, "error", "Add diagnosis and/or prescription before completing.");
          return;
        }
        upsertAppointment(apptId, { status: "Completed", diagnosis: diag, prescription: pres, completedAt: nowIso() });
        ensureBillForAppointment({ ...appt, diagnosis: diag, prescription: pres, status: "Completed" }, meds);
        showBanner({ errorEl, okEl }, "ok", "Appointment completed. Bill generated for the patient.");
        renderAppointments();
        renderHistoryPatientOptions();
        renderHistory();
      }
    });

    renderAppointments();
    renderHistoryPatientOptions();
    renderHistory();
  }

  // -----------------------------
  // Patient
  // -----------------------------
  function createAppointment({ patient, doctor, datetimeLocal }) {
    const appts = DB.getAppointments();

    const doubleBooked = appts.some(
      (a) => a.doctorId === doctor.id && a.datetimeLocal === datetimeLocal && a.status !== "Cancelled"
    );
    if (doubleBooked) {
      return { ok: false, message: "This doctor is already booked for that date & time." };
    }

    const patientClash = appts.some(
      (a) => a.patientId === patient.id && a.datetimeLocal === datetimeLocal && a.status !== "Cancelled"
    );
    if (patientClash) {
      return { ok: false, message: "You already have an appointment at that date & time." };
    }

    appts.push({
      id: uid("appt"),
      patientId: patient.id,
      doctorId: doctor.id,
      patientName: patient.name,
      doctorName: doctor.name,
      datetimeLocal,
      status: "Booked",
      diagnosis: "",
      prescription: "",
      createdAt: nowIso(),
      updatedAt: nowIso(),
    });
    DB.saveAppointments(appts);
    return { ok: true, message: "Appointment booked successfully." };
  }

  function cancelAppointmentAsPatient(apptId, patientId) {
    const appts = DB.getAppointments();
    const idx = appts.findIndex((a) => a.id === apptId && a.patientId === patientId);
    if (idx === -1) return false;
    if (appts[idx].status !== "Booked") return false;
    appts[idx] = { ...appts[idx], status: "Cancelled", cancelledAt: nowIso(), updatedAt: nowIso() };
    DB.saveAppointments(appts);
    return true;
  }

  function initPatientPage() {
    const user = requireRole(ROLES.patient);
    if (!user) return;
    setWho(user);
    initTabs();

    const errorEl = document.getElementById("patientMsg");
    const okEl = document.getElementById("patientOk");

    const doctorSearch = document.getElementById("patientDoctorSearch");
    const doctorsBody = document.getElementById("patientDoctorsTableBody");
    const doctorCountLabel = document.getElementById("availableDoctorCountLabel");
    const doctorSelect = document.getElementById("bookDoctorSelect");
    const dtInput = document.getElementById("bookDatetime");
    const bookForm = document.getElementById("patientBookForm");

    const apptDate = document.getElementById("patientApptDate");
    const apptStatus = document.getElementById("patientApptStatus");
    const apptClear = document.getElementById("patientClearApptFilters");
    const apptBody = document.getElementById("patientAppointmentsTableBody");

    const presBody = document.getElementById("patientPrescriptionsTableBody");
    const billsBody = document.getElementById("patientBillsTableBody");

    function getDoctorsFiltered() {
      const q = String(doctorSearch?.value || "").trim().toLowerCase();
      const users = DB.getUsers();
      return users
        .filter((u) => u.role === ROLES.doctor)
        .filter((d) => {
          if (!q) return true;
          return (
            String(d.name || "").toLowerCase().includes(q) ||
            String(d.specialization || "").toLowerCase().includes(q)
          );
        })
        .sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }

    function renderDoctorList() {
      const doctors = getDoctorsFiltered();
      if (doctorCountLabel) doctorCountLabel.textContent = `${doctors.length} doctors`;
      if (doctorsBody) {
        doctorsBody.innerHTML = doctors
          .map(
            (d) => `
            <tr>
              <td>${safeText(d.name)}</td>
              <td>${safeText(d.specialization || "")}</td>
              <td>₹${safeText(d.fee ?? 0)}</td>
              <td class="actions">
                <button class="btn btn-sm btn-primary" type="button" data-book-with="${safeText(d.id)}">Book</button>
              </td>
            </tr>
          `
          )
          .join("");
      }

      if (doctorSelect) {
        const allDoctors = DB.getUsers()
          .filter((u) => u.role === ROLES.doctor)
          .sort((a, b) => String(a.name).localeCompare(String(b.name)));
        doctorSelect.innerHTML = allDoctors
          .map((d) => `<option value="${safeText(d.id)}">${safeText(d.name)} (${safeText(d.specialization || "General")})</option>`)
          .join("");
        doctorSelect.disabled = allDoctors.length === 0;
      }
    }

    function getMyAppointments() {
      const d = String(apptDate?.value || "");
      const s = String(apptStatus?.value || "all");
      return DB.getAppointments()
        .filter((a) => a.patientId === user.id)
        .filter((a) => matchesDate(a.datetimeLocal, d))
        .filter((a) => (s === "all" ? true : a.status === s))
        .sort((a, b) => String(b.datetimeLocal).localeCompare(String(a.datetimeLocal)));
    }

    function renderAppointments() {
      if (!apptBody) return;
      const appts = getMyAppointments();
      apptBody.innerHTML = appts
        .map((a) => {
          const canCancel = a.status === "Booked";
          return `
          <tr>
            <td>${safeText(a.doctorName)}</td>
            <td>${safeText(a.datetimeLocal)}</td>
            <td><span class="status ${statusClass(a.status)}">${safeText(a.status)}</span></td>
            <td class="actions">
              <button class="btn btn-sm btn-danger" type="button" ${canCancel ? "" : "disabled"} data-p-cancel="${safeText(a.id)}">Cancel</button>
            </td>
          </tr>
        `;
        })
        .join("");
    }

    function renderPrescriptions() {
      if (!presBody) return;
      const appts = DB.getAppointments()
        .filter((a) => a.patientId === user.id && a.status === "Completed")
        .sort((a, b) => String(b.datetimeLocal).localeCompare(String(a.datetimeLocal)));

      presBody.innerHTML = appts
        .map(
          (a) => `
          <tr>
            <td>${safeText(a.datetimeLocal)}</td>
            <td>${safeText(a.doctorName)}</td>
            <td>${safeText(a.diagnosis || "")}</td>
            <td>${safeText(a.prescription || "")}</td>
          </tr>
        `
        )
        .join("");
    }

    function renderBills() {
      if (!billsBody) return;
      const bills = DB.getBills()
        .filter((b) => b.patientId === user.id)
        .sort((a, b) => String(b.datetimeLocal).localeCompare(String(a.datetimeLocal)));

      billsBody.innerHTML = bills
        .map(
          (b) => `
          <tr>
            <td>${safeText(b.datetimeLocal)}</td>
            <td>${safeText(b.doctorName)}</td>
            <td>₹${safeText(money(b.consultationFee))}</td>
            <td>₹${safeText(money(b.medicineCharges))}</td>
            <td><strong>₹${safeText(money(b.total))}</strong></td>
          </tr>
        `
        )
        .join("");
    }

    function refreshAll() {
      renderDoctorList();
      renderAppointments();
      renderPrescriptions();
      renderBills();
    }

    if (doctorSearch) doctorSearch.addEventListener("input", renderDoctorList);
    if (apptDate) apptDate.addEventListener("change", renderAppointments);
    if (apptStatus) apptStatus.addEventListener("change", renderAppointments);
    if (apptClear) {
      apptClear.addEventListener("click", () => {
        if (apptDate) apptDate.value = "";
        if (apptStatus) apptStatus.value = "all";
        renderAppointments();
      });
    }

    if (bookForm) {
      bookForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const docId = String(doctorSelect?.value || "");
        const datetimeLocal = String(dtInput?.value || "");
        if (!docId || !datetimeLocal) {
          showBanner({ errorEl, okEl }, "error", "Please choose a doctor and a date/time.");
          return;
        }
        const doctor = DB.getUsers().find((u) => u.id === docId && u.role === ROLES.doctor);
        if (!doctor) {
          showBanner({ errorEl, okEl }, "error", "Selected doctor not found.");
          return;
        }
        const res = createAppointment({ patient: user, doctor, datetimeLocal });
        if (!res.ok) {
          showBanner({ errorEl, okEl }, "error", res.message);
          return;
        }
        showBanner({ errorEl, okEl }, "ok", res.message);
        if (dtInput) dtInput.value = "";
        refreshAll();
      });
    }

    document.addEventListener("click", (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement)) return;

      const bookWith = t.getAttribute("data-book-with");
      if (bookWith && doctorSelect) {
        doctorSelect.value = bookWith;
        showBanner({ errorEl, okEl }, "ok", "Doctor selected. Choose date/time and confirm booking.");
        return;
      }

      const cancelId = t.getAttribute("data-p-cancel");
      if (cancelId) {
        const ok = cancelAppointmentAsPatient(cancelId, user.id);
        if (!ok) {
          showBanner({ errorEl, okEl }, "error", "Unable to cancel this appointment.");
          return;
        }
        showBanner({ errorEl, okEl }, "ok", "Appointment cancelled.");
        refreshAll();
      }
    });

    refreshAll();
  }

  // -----------------------------
  // Boot
  // -----------------------------
  function boot() {
    ensureSeed();
    initThemeToggle();
    initLogout();

    const page = document.body?.dataset?.page || "";
    if (page === "login") initLoginPage();
    else if (page === "register") initRegisterPage();
    else if (page === "admin") initAdminPage();
    else if (page === "doctor") initDoctorPage();
    else if (page === "patient") initPatientPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
