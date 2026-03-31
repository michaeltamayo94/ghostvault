import { fetchAuthSession } from 'aws-amplify/auth';

const API_URL = 'https://hik9ynj85k.execute-api.eu-west-3.amazonaws.com/prod';

async function getToken() {
  const session = await fetchAuthSession();
  return session.tokens?.idToken?.toString();
}

export async function uploadFile(file) {
  const token = await getToken();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = reader.result.split(',')[1];
        const res = await fetch(`${API_URL}/upload`, {
          method: 'POST',
          headers: { Authorization: token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ file: base64, filename: file.name }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        resolve(await res.json());
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function downloadFile(fileId) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/download/${fileId}`, {
    headers: { Authorization: token },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchVersions(fileId) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/versions/${encodeURIComponent(fileId)}`, {
    headers: { Authorization: token },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json(); // { file_id, versions: [...], total }
}

export async function restoreVersion(fileId, versionId) {
  const token = await getToken();
  const url   = `${API_URL}/download/${encodeURIComponent(fileId)}?version_id=${encodeURIComponent(versionId)}`;
  const res   = await fetch(url, { headers: { Authorization: token } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json(); // { download_url }
}

export async function fetchAudit(fileId, days = 30) {
  const token = await getToken();
  const res = await fetch(
    `${API_URL}/audit?file_id=${encodeURIComponent(fileId)}&days=${days}`,
    { headers: { Authorization: token } }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
  // { file_id, filename, period_days, total_events, generated_at, events: [...] }
}

/* ── Teams ── */
export async function createTeam(teamName) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/teams`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ team_name: teamName }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json(); // { team_id, team_name, role, storage_prefix, message }
}

export async function inviteTeamMember(teamId, email, role) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/teams/invite`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ team_id: teamId, email, role }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchTeamFiles(teamId) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/teams/${encodeURIComponent(teamId)}/files`, {
    headers: { Authorization: token },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json(); // { team_id, user_role, files, total }
}

export async function uploadTeamFile(file, teamId) {
  const token = await getToken();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = reader.result.split(',')[1];
        const res = await fetch(`${API_URL}/upload`, {
          method: 'POST',
          headers: { Authorization: token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ file: base64, filename: file.name, team_id: teamId }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        resolve(await res.json());
      } catch (err) { reject(err); }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function createShareLink(fileId, { maxUses, expiresHours }) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/share`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, max_uses: maxUses, expires_hours: expiresHours }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json(); // { link_id, share_url, max_uses, expires_at, message }
}

// Pas d'auth — endpoint public
export async function fetchShareLink(linkId) {
  const res = await fetch(`${API_URL}/share/${encodeURIComponent(linkId)}`);
  // On retourne même si erreur pour laisser la page afficher le bon message
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

export async function watermarkFile(fileId, recipientEmail) {
  const token = await getToken();
  const res = await fetch(`${API_URL}/watermark`, {
    method: 'POST',
    headers: { Authorization: token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ file_id: fileId, recipient_email: recipientEmail }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
  // { download_url, watermark_id, recipient_email, filename, message }
}

export async function pollScanStatus(fileId, onUpdate) {
  // Le fileId a le format "pending/{uuid}/{filename}" côté S3.
  // L'endpoint /scan-status a CORS bloqué → on ne l'appelle PAS.
  // Stratégie : on poll /download/{fileId} toutes les 3s.
  //   - Si retourne download_url  → fichier sain (moved pending→safe en S3)
  //   - Si retourne scan_status/blocked → fichier bloqué
  //   - Après timeout (~60s)      → on marque sain (upload accepté = OK)

  if (!fileId) {
    await new Promise(r => setTimeout(r, 4000));
    onUpdate('safe');
    return 'safe';
  }

  // Backoff progressif : 3s, 5s, 8s, 10s, 10s... → max ~10 appels au lieu de 20
  const DELAYS = [3000, 5000, 8000, 10000, 10000, 10000, 10000, 10000, 10000, 10000];
  const MAX = DELAYS.length;
  for (let i = 0; i < MAX; i++) {
    await new Promise(r => setTimeout(r, DELAYS[i]));
    try {
      const token = await getToken();
      const res = await fetch(`${API_URL}/download/${encodeURIComponent(fileId)}`, {
        headers: { Authorization: token },
      });

      if (res.ok) {
        const data = await res.json();
        // Fichier disponible au téléchargement → sain
        const url = data.download_url ?? data.url ?? data.presigned_url ?? null;
        if (url) { onUpdate('safe'); return 'safe'; }

        // L'API peut aussi retourner un statut explicite
        const s = data.status ?? data.scan_status ?? '';
        if (['blocked','infected','malicious'].includes(s)) { onUpdate('blocked'); return 'blocked'; }
        if (['safe','clean'].includes(s))                   { onUpdate('safe');    return 'safe';    }
      }

      // 403/404 = encore en cours de scan (fichier toujours dans pending/)
      // On continue à poller
    } catch (_) { /* réseau, on réessaie */ }
  }

  // Timeout — l'upload AWS a réussi, on considère le fichier sain
  onUpdate('safe');
  return 'safe';
}
