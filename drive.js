/* ACAD//OS v1.3 · drive.js · sincronización opcional con Google Drive (carpeta appdata)
   Usa Google Identity Services (token model) y la API REST de Drive v3.
   Solo accede al archivo que crea la propia app; no toca tus carpetas personales. */

// ====== CONFIGURACIÓN: pega aquí tu Client ID de Google Cloud (OAuth 2.0, tipo "Aplicación web") ======
const CLIENT_ID = "59339615549-ci0angsnm0k14d157bggvat8msrsl7ug.apps.googleusercontent.com";
// =========================================================================================================

const SCOPE = "https://www.googleapis.com/auth/drive.appdata";
const FILE_NAME = "akad_os_data.json";
const DRIVE_API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";
const KEY_ON = "akad_drive_on";

(function () {
  let tokenClient = null;
  let token = null;
  let tokenExp = 0;
  let pending = null;
  let fileId = null;
  let pushTimer = null;
  let syncing = false;
  let dirty = false;

  const on = () => localStorage.getItem(KEY_ON) === "1";
  const setOn = v => (v ? localStorage.setItem(KEY_ON, "1") : localStorage.removeItem(KEY_ON));
  const app = () => window.AKAD;
  const st = t => { if (app()) app().setStatus(t); };
  const hora = () => new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const configured = () => CLIENT_ID && !CLIENT_ID.startsWith("TU_CLIENT_ID");

  function waitGis() {
    return new Promise((res, rej) => {
      if (window.google && google.accounts && google.accounts.oauth2) return res();
      let n = 0;
      const t = setInterval(() => {
        if (window.google && google.accounts && google.accounts.oauth2) { clearInterval(t); res(); }
        else if (++n > 100) { clearInterval(t); rej(new Error("no se pudo cargar Google (¿sin conexión?)")); }
      }, 100);
    });
  }

  function ensureClient() {
    if (tokenClient) return;
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: r => {
        const p = pending; pending = null;
        if (!p) return;
        if (r.error) return p.rej(new Error(r.error));
        token = r.access_token;
        tokenExp = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
        p.res(token);
      },
      error_callback: e => {
        const p = pending; pending = null;
        if (p) p.rej(new Error((e && (e.type || e.message)) || "autorización cancelada"));
      }
    });
  }

  function requestToken(interactive) {
    return waitGis().then(() => {
      ensureClient();
      return new Promise((res, rej) => {
        pending = { res, rej };
        tokenClient.requestAccessToken({ prompt: interactive ? "consent" : "" });
      });
    });
  }

  async function getToken(interactive) {
    if (token && Date.now() < tokenExp) return token;
    return requestToken(interactive);
  }

  async function api(url, opts = {}) {
    const t = await getToken(false);
    const headers = Object.assign({ Authorization: "Bearer " + t }, opts.headers || {});
    const r = await fetch(url, Object.assign({}, opts, { headers }));
    if (r.status === 401) { token = null; throw new Error("sesión caducada, vuelve a sincronizar"); }
    if (!r.ok) throw new Error("Drive HTTP " + r.status);
    return r;
  }

  async function findFile() {
    const q = encodeURIComponent("name='" + FILE_NAME + "' and trashed=false");
    const r = await api(DRIVE_API + "?spaces=appDataFolder&q=" + q + "&fields=files(id,name)&pageSize=5");
    const j = await r.json();
    fileId = j.files && j.files[0] ? j.files[0].id : null;
    return fileId;
  }

  async function download(id) {
    const r = await api(DRIVE_API + "/" + id + "?alt=media");
    return r.text();
  }

  async function upload(text) {
    if (!fileId) {
      const boundary = "akados" + Math.random().toString(36).slice(2);
      const meta = JSON.stringify({ name: FILE_NAME, parents: ["appDataFolder"], mimeType: "application/json" });
      const body = "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + meta +
        "\r\n--" + boundary + "\r\nContent-Type: application/json\r\n\r\n" + text + "\r\n--" + boundary + "--";
      const r = await api(UPLOAD_API + "?uploadType=multipart&fields=id", {
        method: "POST",
        headers: { "Content-Type": "multipart/related; boundary=" + boundary },
        body
      });
      fileId = (await r.json()).id;
    } else {
      await api(UPLOAD_API + "/" + fileId + "?uploadType=media&fields=id", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: text
      });
    }
  }

  // Descarga o sube según la marca temporal: gana la versión más reciente.
  async function syncNow(manual) {
    if (!on()) { if (manual) return connect(); return; }
    if (syncing) { dirty = true; return; }
    if (!configured()) { st("✖ PON TU CLIENT_ID EN drive.js"); return; }
    syncing = true;
    st("◌ SINCRONIZANDO…");
    try {
      await findFile();
      let txt = null, remote = null;
      if (fileId) { txt = await download(fileId); remote = JSON.parse(txt); }
      if (remote && remote.enc && !app().isUnlocked()) { st("✖ DESBLOQUEA EL CIFRADO"); return; }
      if (remote && (remote.at || 0) > app().localUpdatedAt()) {
        await app().importText(txt);
        st("● DESCARGADO " + hora());
      } else {
        await upload(await app().exportText());
        st("● SUBIDO " + hora());
      }
    } catch (e) {
      st("✖ ERROR · " + e.message);
    } finally {
      syncing = false;
      if (dirty) { dirty = false; schedulePush(); }
    }
  }

  function schedulePush() {
    if (!on()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => syncNow(false), 2500);
  }

  async function connect() {
    if (!configured()) { st("✖ PON TU CLIENT_ID EN drive.js"); return; }
    try {
      st("◌ ABRIENDO GOOGLE…");
      await requestToken(true);
      setOn(true);
      await syncNow(true);
    } catch (e) {
      st("✖ " + e.message);
    }
  }

  function disconnect() {
    setOn(false);
    const t = token;
    token = null; fileId = null;
    clearTimeout(pushTimer);
    try { if (t && window.google) google.accounts.oauth2.revoke(t, () => {}); } catch (_) {}
    st("○ DESCONECTADO");
  }

  async function init() {
    if (!on()) { st("○ DESCONECTADO"); return; }
    if (!configured()) { st("✖ PON TU CLIENT_ID EN drive.js"); return; }
    st("◌ RECONECTANDO…");
    try {
      await requestToken(false);
      await syncNow(false);
    } catch (e) {
      st("○ REQUIERE RECONECTAR");
    }
  }

  function toggle() { return on() ? syncNow(true) : connect(); }

  window.addEventListener("online", () => { if (on()) schedulePush(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && on()) syncNow(false); });

  window.AkadDrive = { init, connect, disconnect, syncNow, schedulePush, toggle };
})();
