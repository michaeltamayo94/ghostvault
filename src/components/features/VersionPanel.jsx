import { useState, useEffect } from 'react';
import { X, Clock, RotateCcw, Download, AlertTriangle, RefreshCw } from 'lucide-react';
import { fetchVersions, restoreVersion } from '../../services/api.js';

/* ── stubs gardés pour compatibilité des imports dans VaultPage ── */
export function initFileVersion() {}
export function addFileVersion()  {}
export function getVersions()     { return []; }

/* ── helpers ── */
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}
function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024)        return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

/* ══ PANEL ══ */
export default function VersionPanel({ file, onClose, toast }) {
  const [versions,  setVersions]  = useState([]);
  const [total,     setTotal]     = useState(0);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [restoring, setRestoring] = useState(null);   // version_id en cours
  const [downloading, setDownloading] = useState(null);

  /* ── charger les versions depuis l'API ── */
  useEffect(() => {
    if (!file.fileId) {
      setError("ID de fichier manquant.");
      setLoading(false);
      return;
    }
    load();
  }, [file.fileId]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const data = await fetchVersions(file.fileId);
      // tri du plus récent au plus ancien
      const sorted = [...(data.versions ?? [])].sort(
        (a, b) => new Date(b.last_modified) - new Date(a.last_modified)
      );
      setVersions(sorted);
      setTotal(data.total ?? sorted.length);
    } catch (e) {
      setError('Impossible de charger les versions : ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  /* ── restaurer une version ── */
  async function handleRestore(v) {
    setRestoring(v.version_id);
    try {
      const data = await restoreVersion(file.fileId, v.version_id);
      const url  = data.download_url ?? data.url ?? null;
      if (url) {
        // Ouvrir dans nouvel onglet = téléchargement de la version restaurée
        const a    = document.createElement('a');
        a.href     = url;
        a.download = file.name;
        a.click();
        toast(`Version du ${formatDate(v.last_modified)} restaurée ✓`, 'success');
      } else {
        throw new Error('URL de restauration introuvable.');
      }
    } catch (e) {
      toast('Erreur de restauration : ' + e.message, 'error');
    } finally {
      setRestoring(null);
    }
  }

  /* ── télécharger une version spécifique ── */
  async function handleDownload(v) {
    setDownloading(v.version_id);
    try {
      const data = await restoreVersion(file.fileId, v.version_id);
      const url  = data.download_url ?? data.url ?? null;
      if (url) {
        const a    = document.createElement('a');
        a.href     = url;
        a.download = file.name;
        a.click();
      } else {
        throw new Error('URL introuvable.');
      }
    } catch (e) {
      toast('Erreur de téléchargement : ' + e.message, 'error');
    } finally {
      setDownloading(null);
    }
  }

  /* ── version number affiché (1 = le plus ancien) ── */
  function versionNumber(index) {
    return total - index;
  }

  return (
    <div style={{
      position: 'fixed', right: 0, top: 0, bottom: 0, width: 400,
      background: '#0e0e1c',
      borderLeft: '1px solid rgba(255,255,255,0.07)',
      display: 'flex', flexDirection: 'column', zIndex: 60,
      boxShadow: '-8px 0 32px rgba(0,0,0,0.6)',
      animation: 'slideIn .25s ease',
    }}>

      {/* ── Header ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '16px 20px',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        flexShrink: 0,
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: 'rgba(167,139,250,0.12)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <Clock size={15} color="#a78bfa"/>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: '#ededff' }}>
            Historique des versions
          </div>
          <div style={{
            fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 1,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {file.name}
          </div>
        </div>
        <button
          onClick={load}
          style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.35)', cursor: 'pointer', padding: 6, borderRadius: 6, display: 'flex' }}
          title="Actualiser"
        >
          <RefreshCw size={14}/>
        </button>
        <button className="btn-icon" onClick={onClose}><X size={18}/></button>
      </div>

      {/* ── Body ── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>

        {/* Loading */}
        {loading && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: 48, color: 'rgba(255,255,255,0.3)' }}>
            <div className="spinner"/>
            <span style={{ fontSize: 13 }}>Chargement des versions...</span>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 8, padding: '12px 14px', fontSize: 13, color: '#f87171',
            display: 'flex', gap: 8, alignItems: 'flex-start',
          }}>
            <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 1 }}/>
            {error}
          </div>
        )}

        {/* Empty */}
        {!loading && !error && versions.length === 0 && (
          <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.3)', padding: 48, fontSize: 14 }}>
            <Clock size={40} style={{ opacity: 0.3, display: 'block', margin: '0 auto 12px' }}/>
            Aucune version disponible.
          </div>
        )}

        {/* Version list */}
        {!loading && !error && versions.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {versions.map((v, i) => {
              const isLatest   = v.is_latest;
              const isRestoring  = restoring   === v.version_id;
              const isDownloading = downloading === v.version_id;
              const vNum       = versionNumber(i);

              return (
                <div key={v.version_id} style={{
                  background: isLatest ? 'rgba(124,58,237,0.1)' : '#14142a',
                  border: `1px solid ${isLatest ? 'rgba(124,58,237,0.45)' : 'rgba(255,255,255,0.07)'}`,
                  borderRadius: 10, padding: '12px 14px',
                  transition: 'border-color .15s',
                }}>
                  {/* Top row : numéro + badge + date */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    {/* Version number pill */}
                    <div style={{
                      width: 30, height: 30, borderRadius: 7, flexShrink: 0,
                      background: isLatest ? 'rgba(167,139,250,0.2)' : '#1c1c36',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 11, fontWeight: 700,
                      color: isLatest ? '#a78bfa' : 'rgba(255,255,255,0.35)',
                    }}>
                      v{vNum}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* Badge Actuelle */}
                      {isLatest && (
                        <span style={{
                          display: 'inline-block', fontSize: 10, fontWeight: 700,
                          background: 'rgba(167,139,250,0.18)', color: '#a78bfa',
                          padding: '1px 7px', borderRadius: 99, marginBottom: 3,
                          letterSpacing: '.04em', textTransform: 'uppercase',
                        }}>
                          Actuelle
                        </span>
                      )}
                      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.55)', whiteSpace: 'nowrap' }}>
                        {formatDate(v.last_modified)}
                      </div>
                    </div>

                    {/* Size */}
                    <div style={{
                      fontSize: 11, fontWeight: 600,
                      color: isLatest ? '#a78bfa' : 'rgba(255,255,255,0.35)',
                      background: isLatest ? 'rgba(124,58,237,0.12)' : '#1c1c36',
                      padding: '3px 8px', borderRadius: 6, flexShrink: 0,
                    }}>
                      {formatSize(v.size_bytes)}
                    </div>
                  </div>

                  {/* ETag (identifiant technique tronqué) */}
                  <div style={{
                    fontSize: 10, color: 'rgba(255,255,255,0.2)',
                    fontFamily: 'monospace', marginBottom: 10,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                    {v.etag}
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 6 }}>
                    {/* Restaurer — seulement sur les anciennes versions */}
                    {!isLatest && (
                      <button
                        disabled={isRestoring || isDownloading}
                        onClick={() => handleRestore(v)}
                        style={{
                          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                          padding: '7px 12px', borderRadius: 7, border: '1px solid rgba(167,139,250,0.3)',
                          background: 'rgba(124,58,237,0.1)', color: '#a78bfa',
                          fontSize: 12, fontWeight: 600, cursor: isRestoring ? 'not-allowed' : 'pointer',
                          opacity: isRestoring ? 0.6 : 1, transition: 'all .15s',
                        }}
                        onMouseEnter={e => { if (!isRestoring) e.currentTarget.style.background = 'rgba(124,58,237,0.2)'; }}
                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(124,58,237,0.1)'}
                      >
                        {isRestoring
                          ? <><div className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }}/>Restauration...</>
                          : <><RotateCcw size={12}/>Restaurer</>
                        }
                      </button>
                    )}

                    {/* Télécharger cette version */}
                    <button
                      disabled={isRestoring || isDownloading}
                      onClick={() => handleDownload(v)}
                      style={{
                        flex: isLatest ? 1 : 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                        padding: '7px 12px', borderRadius: 7,
                        border: '1px solid rgba(255,255,255,0.07)',
                        background: '#1c1c36', color: 'rgba(255,255,255,0.55)',
                        fontSize: 12, fontWeight: 600, cursor: isDownloading ? 'not-allowed' : 'pointer',
                        opacity: isDownloading ? 0.6 : 1, transition: 'all .15s',
                        whiteSpace: 'nowrap',
                      }}
                      onMouseEnter={e => { if (!isDownloading) { e.currentTarget.style.background = '#22223e'; e.currentTarget.style.color = '#ededff'; } }}
                      onMouseLeave={e => { e.currentTarget.style.background = '#1c1c36'; e.currentTarget.style.color = 'rgba(255,255,255,0.55)'; }}
                    >
                      {isDownloading
                        ? <><div className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }}/>...</>
                        : <><Download size={12}/>Télécharger</>
                      }
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Footer ── */}
      {!loading && !error && versions.length > 0 && (
        <div style={{
          padding: '10px 16px', borderTop: '1px solid rgba(255,255,255,0.07)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>
            {total} version{total > 1 ? 's' : ''} au total
          </span>
          <span style={{
            fontSize: 11, color: 'rgba(167,139,250,0.6)',
            background: 'rgba(124,58,237,0.08)', padding: '2px 8px', borderRadius: 99,
          }}>
            AWS S3 Versioning
          </span>
        </div>
      )}
    </div>
  );
}
