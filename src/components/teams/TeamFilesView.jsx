import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, UserPlus, Upload, RefreshCw, Download, File, FileText, FileImage, FileVideo, FileCode, AlertTriangle, Users } from 'lucide-react';
import { fetchTeamFiles, uploadTeamFile, downloadFile, pollScanStatus } from '../../services/api.js';
import { RoleBadge, formatSize, formatDate } from './teamUtils.jsx';
import InviteModal from './InviteModal.jsx';

/* ── file type helpers ── */
const TYPE_MAP = {
  image:   { icon: <FileImage size={18}/>, bg: '#1e1b4b', color: '#a78bfa' },
  video:   { icon: <FileVideo size={18}/>, bg: '#1a1a2e', color: '#818cf8' },
  pdf:     { icon: <FileText  size={18}/>, bg: '#2d1515', color: '#f87171' },
  code:    { icon: <FileCode  size={18}/>, bg: '#1a2e1a', color: '#4ade80' },
  default: { icon: <File      size={18}/>, bg: '#1e1b2e', color: '#c084fc' },
};
function fileType(name = '') {
  const e = name.split('.').pop().toLowerCase();
  if (['jpg','jpeg','png','gif','webp','svg'].includes(e)) return 'image';
  if (['mp4','mov','webm'].includes(e)) return 'video';
  if (e === 'pdf') return 'pdf';
  if (['js','ts','py','go','rs','json','html','css'].includes(e)) return 'code';
  return 'default';
}

/* ── upload drag-drop inline ── */
function TeamUpload({ team, onUploaded, toast }) {
  const [file,      setFile]      = useState(null);
  const [drag,      setDrag]      = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress,  setProgress]  = useState(0);
  const inputRef = useRef();

  async function doUpload() {
    if (!file) return;
    setUploading(true); setProgress(20);
    try {
      const data = await uploadTeamFile(file, team.team_id);
      setProgress(70);
      const fileId = data.file_id ?? data.fileId ?? data.id ?? null;
      const rec = {
        file_id:       fileId,
        filename:      file.name,
        size_bytes:    file.size,
        last_modified: new Date().toISOString(),
        can_download:  true,
        can_delete:    team.user_role === 'admin',
        status:        'scanning',
      };
      onUploaded(rec);
      toast('Fichier uploadé, analyse en cours…', 'info');
      setFile(null); setProgress(0);
      // poll scan
      if (fileId) {
        pollScanStatus(fileId, status => {
          onUploaded({ ...rec, status });
          if (status === 'safe') toast(`${file.name} — sûr ✓`, 'success');
        });
      }
    } catch (e) {
      toast('Erreur upload : ' + e.message, 'error');
    } finally {
      setUploading(false);
    }
  }

  if (!file) return (
    <div
      style={{
        border: `2px dashed ${drag ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,0.1)'}`,
        borderRadius: 12, padding: '28px 20px', textAlign: 'center',
        cursor: 'pointer', transition: 'all .2s', marginBottom: 20,
        background: drag ? 'rgba(124,58,237,0.05)' : 'transparent', position: 'relative',
      }}
      onDragOver={e => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) setFile(f); }}
      onClick={() => inputRef.current?.click()}
    >
      <input ref={inputRef} type="file" style={{ display: 'none' }} onChange={e => e.target.files[0] && setFile(e.target.files[0])}/>
      <Upload size={28} color="rgba(167,139,250,0.5)" style={{ marginBottom: 8 }}/>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.5)', marginBottom: 4 }}>
        Glissez un fichier ou cliquez
      </div>
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>Partagé avec toute l'équipe</div>
    </div>
  );

  return (
    <div style={{ background: '#14142a', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10, padding: '14px 16px', marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: uploading ? 10 : 0 }}>
        <span style={{ fontSize: 22 }}>📄</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#ededff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>{formatSize(file.size)}</div>
        </div>
        {!uploading && (
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={() => setFile(null)} style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.3)', cursor: 'pointer', padding: 4, display: 'flex' }}>✕</button>
            <button onClick={doUpload} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 14px', borderRadius: 8, background: 'linear-gradient(135deg,#7c3aed,#6d28d9)', color: '#fff', border: 'none', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              <Upload size={12}/>Envoyer
            </button>
          </div>
        )}
      </div>
      {uploading && (
        <div>
          <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: 'linear-gradient(90deg,#7c3aed,#a78bfa)', borderRadius: 99, transition: 'width .4s ease' }}/>
          </div>
          <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', marginTop: 5 }}>Upload en cours…</div>
        </div>
      )}
    </div>
  );
}

/* ── MAIN VIEW ── */
export default function TeamFilesView({ team, onBack, toast }) {
  const [files,       setFiles]       = useState([]);
  const [userRole,    setUserRole]    = useState(team.role ?? team.user_role ?? 'reader');
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState('');
  const [showInvite,  setShowInvite]  = useState(false);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => { load(); }, [team.team_id]);

  async function load() {
    setLoading(true); setError('');
    try {
      const data = await fetchTeamFiles(team.team_id);
      setFiles(data.files ?? []);
      if (data.user_role) setUserRole(data.user_role);
    } catch (e) {
      setError('Impossible de charger les fichiers : ' + e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleUploaded(rec) {
    setFiles(prev => {
      const idx = prev.findIndex(f => f.file_id === rec.file_id);
      if (idx >= 0) { const n = [...prev]; n[idx] = rec; return n; }
      return [rec, ...prev];
    });
  }

  async function handleDownload(f) {
    if (!f.can_download) return;
    setDownloading(f.file_id);
    try {
      const data = await downloadFile(f.file_id);
      const url  = data.download_url ?? data.url ?? null;
      if (url) { const a = document.createElement('a'); a.href = url; a.download = f.filename; a.click(); }
    } catch (e) {
      toast('Erreur téléchargement : ' + e.message, 'error');
    } finally {
      setDownloading(null);
    }
  }

  const canUpload = userRole === 'admin' || userRole === 'contributor';
  const canInvite = userRole === 'admin';

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <button
          onClick={onBack}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: 13, padding: '6px 10px', borderRadius: 8, transition: 'all .15s' }}
          onMouseEnter={e => { e.currentTarget.style.background = '#14142a'; e.currentTarget.style.color = '#ededff'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = 'rgba(255,255,255,0.4)'; }}
        >
          <ArrowLeft size={15}/>Retour
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#ededff', margin: 0 }}>{team.team_name}</h2>
            <RoleBadge role={userRole}/>
          </div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>
            {files.length} fichier{files.length > 1 ? 's' : ''} partagé{files.length > 1 ? 's' : ''}
          </div>
        </div>

        <button onClick={load} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', borderRadius: 8, background: '#14142a', border: '1px solid rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.4)', fontSize: 12, cursor: 'pointer' }}>
          <RefreshCw size={12}/>
        </button>
        {canInvite && (
          <button onClick={() => setShowInvite(true)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 8, background: 'rgba(59,130,246,0.12)', border: '1px solid rgba(59,130,246,0.25)', color: '#60a5fa', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            <UserPlus size={13}/>Inviter
          </button>
        )}
      </div>

      {/* Upload zone (admin + contributor) */}
      {canUpload && <TeamUpload team={{ ...team, user_role: userRole }} onUploaded={handleUploaded} toast={toast}/>}

      {/* Content */}
      {loading && (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: 'rgba(255,255,255,0.3)' }}>
          <div style={{ width: 20, height: 20, borderRadius: '50%', border: '2px solid rgba(255,255,255,0.1)', borderTopColor: '#a78bfa', animation: 'spin .7s linear infinite' }}/>
          <span style={{ fontSize: 13 }}>Chargement des fichiers…</span>
        </div>
      )}

      {!loading && error && (
        <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '14px 16px', fontSize: 13, color: '#f87171', display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }}/>{error}
        </div>
      )}

      {!loading && !error && files.length === 0 && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'rgba(255,255,255,0.25)', textAlign: 'center' }}>
          <Users size={52} style={{ opacity: .3 }}/>
          <div style={{ fontSize: 16, fontWeight: 700, color: 'rgba(255,255,255,0.4)' }}>Aucun fichier partagé</div>
          <div style={{ fontSize: 13 }}>{canUpload ? 'Uploadez le premier fichier de l\'équipe.' : 'Les administrateurs peuvent uploader des fichiers.'}</div>
        </div>
      )}

      {!loading && !error && files.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {/* List header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 14px', fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.07em', color: 'rgba(255,255,255,0.25)' }}>
            <span style={{ width: 36 }}/>
            <span style={{ flex: 1 }}>Fichier</span>
            <span style={{ width: 80, textAlign: 'right' }}>Taille</span>
            <span style={{ width: 130, textAlign: 'right' }}>Modifié</span>
            <span style={{ width: 36 }}/>
          </div>

          {files.map(f => {
            const t   = TYPE_MAP[fileType(f.filename)] ?? TYPE_MAP.default;
            const busy = downloading === f.file_id;
            return (
              <div key={f.file_id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', background: '#0e0e1c', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 10, transition: 'border-color .15s' }}
                onMouseEnter={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.14)'}
                onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)'}
              >
                <div style={{ width: 36, height: 36, borderRadius: 8, background: t.bg, color: t.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {t.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: '#ededff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.filename}
                  </div>
                  {f.status === 'scanning' && (
                    <span style={{ fontSize: 10, background: 'rgba(245,158,11,0.12)', color: '#f59e0b', padding: '1px 7px', borderRadius: 99, display: 'inline-block', marginTop: 2, animation: 'pulse 1.5s infinite' }}>
                      Analyse…
                    </span>
                  )}
                </div>
                <div style={{ width: 80, textAlign: 'right', fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>{formatSize(f.size_bytes)}</div>
                <div style={{ width: 130, textAlign: 'right', fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>{formatDate(f.last_modified)}</div>
                <button
                  disabled={!f.can_download || busy}
                  onClick={() => handleDownload(f)}
                  style={{ width: 32, height: 32, borderRadius: 7, border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: f.can_download ? 'pointer' : 'not-allowed', background: f.can_download ? 'rgba(167,139,250,0.1)' : 'rgba(255,255,255,0.04)', color: f.can_download ? '#a78bfa' : 'rgba(255,255,255,0.2)', transition: 'all .15s' }}
                  title={f.can_download ? 'Télécharger' : 'Accès refusé'}
                  onMouseEnter={e => { if (f.can_download) e.currentTarget.style.background = 'rgba(167,139,250,0.2)'; }}
                  onMouseLeave={e => { if (f.can_download) e.currentTarget.style.background = 'rgba(167,139,250,0.1)'; }}
                >
                  {busy
                    ? <div style={{ width: 13, height: 13, borderRadius: '50%', border: '2px solid rgba(167,139,250,0.2)', borderTopColor: '#a78bfa', animation: 'spin .7s linear infinite' }}/>
                    : <Download size={14}/>}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {showInvite && (
        <InviteModal
          team={team}
          onClose={() => setShowInvite(false)}
          toast={toast}
        />
      )}
    </div>
  );
}
