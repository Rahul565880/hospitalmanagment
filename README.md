# Advanced Hospital Management System (Frontend + LocalStorage)

This is a **pure frontend** Hospital Management System built with **HTML + CSS + Vanilla JavaScript** and LocalStorage as a file-based DB simulation.

## File structure

- `index.html` (Login)
- `register.html`
- `admin.html`
- `doctor.html`
- `patient.html`
- `css/style.css`
- `js/script.js`

## Default demo credentials

- **Admin**
  - Username: `admin`
  - Password: `admin123`
- **Demo Doctors** (seeded on first load)
  - Username: `drsharma` / Password: `dr12345`
  - Username: `driyer` / Password: `dr12345`

Patients can be created from `register.html`.

## Run (recommended)

LocalStorage works best when served over `http://localhost`.

### Option A: Python (if installed)

```bash
python -m http.server 5500
```

Open: `http://localhost:5500`

### Option B: Node (if installed)

```bash
npx serve -l 5500
```

Open: `http://localhost:5500`

### Option C: Open directly

Open `index.html` in your browser (LocalStorage still works in most browsers).

## Reset data

To reset everything, clear your browser site data (LocalStorage) for the page.

## Quick test cases (manual)

1. **Registration (Patient)**
   - Steps: `register.html` → choose Patient → fill valid details → submit.
   - Expected: success message + redirect to login; login works with new credentials.

2. **Registration (Doctor)**
   - Steps: `register.html` → choose Doctor → fill specialization + fee → submit.
   - Expected: doctor account created; doctor can login and see dashboard.

3. **Login validation**
   - Steps: `index.html` → wrong password.
   - Expected: “Invalid username or password…” error.

4. **Role-based redirect**
   - Steps: login as Admin / Doctor / Patient.
   - Expected: redirects to `admin.html` / `doctor.html` / `patient.html`.

5. **Route protection**
   - Steps: logout → manually open `doctor.html`.
   - Expected: redirected to `index.html`.

6. **Admin: Add doctor**
   - Steps: login as Admin → Doctors → add doctor.
   - Expected: doctor appears in list; stats update.

7. **Patient: Book appointment**
   - Steps: login as Patient → Book appointment → choose doctor + datetime → confirm.
   - Expected: appointment created with status **Booked**.

8. **Double booking prevention**
   - Steps: as another patient (or same) try booking same doctor + same datetime again.
   - Expected: booking blocked with message “already booked”.

9. **Doctor: Complete appointment + bill**
   - Steps: login as Doctor → Appointments → add diagnosis/prescription → set medicine charges → Mark completed.
   - Expected: appointment becomes **Completed** and a bill is generated.

10. **Patient: View prescriptions and bills**
   - Steps: Patient dashboard → Prescriptions + Billing tabs.
   - Expected: completed appointment appears with diagnosis/prescription + bill totals.

11. **Admin: Delete doctor/patient**
   - Steps: Admin → Doctors/Patients → Delete.
   - Expected: user removed and related appointments/bills removed.

12. **Dark mode**
   - Steps: toggle theme on any page → refresh.
   - Expected: theme persists across pages.

