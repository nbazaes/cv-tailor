# Textos listos para Chrome Web Store y Firefox Add-ons (AMO)

## Metadatos generales

- **Nombre**: `Sastre laboral — CVs a medida`
- **Categoría**: Productividad (`Productivity`)
- **Idiomas**: Español (`es`), Inglés (`en`)
- **Sitio web**: `https://sastre.bazaes.cl`
- **Política de privacidad**: `https://sastre.bazaes.cl/privacidad` (EN: `https://sastre.bazaes.cl/en/privacy`)
- **Correo de soporte**: `contacto@bazaes.cl`
- **Licencia (AMO)**: `AGPL-3.0-only`

---

## Descripción corta (máx. 132 caracteres)

**Español:**
> Confecciona tu CV a medida en PDF y Word directamente desde cualquier oferta laboral que estés viendo en tu navegador.

**English:**
> Tailor your resume in PDF and Word directly from any job posting open in your browser.

---

## Descripción larga

**Español:**
> Con la extensión oficial de Sastre laboral puedes adaptar tu currículum a cada oferta laboral sin salir de la pestaña donde estás postulando.
>
> Cómo funciona:
> 1. Abre cualquier oferta laboral (LinkedIn, Indeed, Get on Board, Chiletrabajos, Trabajando.cl, Computrabajo, Greenhouse, Lever, Workday y otros portales).
> 2. Abre el panel lateral de Sastre laboral y pulsa «Leer oferta de esta pestaña» para capturar cargo, empresa y descripción en un clic (también funciona con texto seleccionado).
> 3. Confecciona tu CV a medida usando tu Perfil Maestro real — sin inventar habilidades — y elige si quieres ajustarlo estrictamente a 1 página.
> 4. Revisa tu coincidencia con la oferta, las palabras clave encontradas y faltantes, y descarga de inmediato tu PDF o Word (.docx) de una sola columna listo para postular.
>
> Privacidad y control:
> - Solo lee la pestaña activa cuando pulsas explícitamente «Leer oferta de esta pestaña».
> - No monitorea tu navegación en segundo plano ni lee cookies o contraseñas de otros sitios.
> - Utiliza un token personal revocable que puedes desconectar en cualquier momento desde el panel lateral.
>
> Requiere una cuenta gratuita en https://sastre.bazaes.cl con tu Perfil Maestro cargado.

**English:**
> With the official Sastre laboral extension, you can tailor your resume to any job posting without leaving the tab where you are applying.
>
> How it works:
> 1. Open any job posting (LinkedIn, Indeed, Get on Board, Greenhouse, Lever, Workday, and more).
> 2. Open the Sastre laboral Side Panel and click "Read job from this tab" to capture role, company, and description in one click (also supports highlighted text).
> 3. Tailor your resume from your verified Master Profile — never fabricating skills — with an optional strict 1-page fit.
> 4. Review your job match score, matched and missing keywords, and download your single-column PDF or Word (.docx) file immediately.
>
> Privacy first:
> - Reads the active tab strictly on demand when you explicitly click "Read job from this tab".
> - Never tracks browsing history in the background or reads cookies/passwords from other sites.
> - Uses a scoped, revocable personal token you can disconnect anytime from the Side Panel.
>
> Requires a free account at https://sastre.bazaes.cl with your Master Profile completed.

---

## Chrome Web Store — Pestaña de Privacidad (copiar y pegar)

### Propósito único (Single Purpose)
> Read the job posting from the user's active tab on demand and generate a tailored PDF/DOCX resume using their Sastre laboral account.

### Justificación de permisos

- **`sidePanel`**: Displays the Sastre laboral Side Panel next to job postings so users can review extracted job details, track tailoring progress, and download PDF/DOCX files without losing state.
- **`activeTab`**: Allows on-demand access to the currently active job posting tab when the user clicks the extension.
- **`tabs`**: Reads the active tab's URL to verify whether it is a regular HTTP(S) page and determine its origin before requesting per-site read permission, and opens the authorization or resume preview pages on `sastre.bazaes.cl`.
- **`scripting`**: Injects a self-contained, read-only DOM extractor (`extractJobFromDocument`) into the active tab strictly when the user clicks "Read job from this tab".
- **`storage`**: Stores the user's revocable Sastre laboral API token (`chrome.storage.local`), short-lived OAuth state nonce (`chrome.storage.session`), and language/theme preferences.
- **`host_permissions` (`https://sastre.bazaes.cl/*`)**: Communicates with the Sastre laboral API (`/api/extension/me`, `/api/tailor/generate`, `/api/tailor/[id]/download`, `/api/extension/tokens/current`).
- **`optional_host_permissions` (`https://*/*`, `http://*/*`)**: Requested on demand per domain only when the user explicitly clicks "Read job from this tab" on a job board, avoiding broad host permissions at install time.

### Uso de datos (Data Usage checkboxes)
- **Authentication information**: Checked (stores revocable bearer token for `sastre.bazaes.cl`).
- **Website content**: Checked (reads job posting text from the active tab solely when the user clicks "Read job from this tab" and sends it to `sastre.bazaes.cl` to tailor their resume).
- All other categories (browsing history, location, financial, health, personal communications, etc.): **Unchecked**.
- Certifications (no selling data, no unrelated use, no creditworthiness): **Check all 3**.

---

## Notas para el revisor (Chrome Web Store y Mozilla AMO)

> 1. Click the Sastre laboral toolbar icon to open the Side Panel / Sidebar.
> 2. Click "Connect with Sastre laboral" to open `https://sastre.bazaes.cl/extension/connect`.
> 3. Sign in with a free account (or use the test credentials provided below), complete the Master Profile if prompted, and click "Authorize".
> 4. Navigate to any public job posting (for example, on Get on Board, LinkedIn, Greenhouse, or Lever) and click "Read job from this tab".
> 5. Accept the one-time per-domain permission prompt; the role, company, and job description will populate automatically.
> 6. Click "Tailor Resume" to generate the tailored CV and test downloading PDF or DOCX.
>
> *(For Mozilla AMO source review: build instructions are in `extension/README.md` inside the uploaded source archive. Run `pnpm --dir extension install --ignore-workspace` followed by `TARGET_BROWSER=firefox VITE_API_ORIGIN=https://sastre.bazaes.cl pnpm --dir extension build:firefox`; output is in `extension/dist-firefox/`.)*
