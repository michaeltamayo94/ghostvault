import { useState, useEffect, useRef, useCallback } from 'react';
import { signOut } from 'aws-amplify/auth';
import {
  Shield, Search, Upload, Grid, List, Folder, FolderPlus,
  File, FileText, FileImage, FileVideo, FileAudio, FileCode,
  Download, Trash2, MoreVertical, X, CheckCircle,
  AlertTriangle, Clock, Home, Star, Archive, Settings,
  LogOut, ChevronRight, Plus, RefreshCw, Eye,
  Users, Activity, Lock, Flame, History, Share2,
} from 'lucide-react';
import { uploadFile, downloadFile, pollScanStatus } from '../services/api.js';
import PreviewModal                from './features/PreviewModal.jsx';
import VersionPanel, { initFileVersion, addFileVersion, getVersions } from './features/VersionPanel.jsx';
import ShareModal                  from './features/ShareModal.jsx';
import AuditTrail, { AuditModal, logAudit } from './features/AuditTrail.jsx';
import SecureVault                 from './features/SecureVault.jsx';
import TeamsPage                   from './teams/TeamsPage.jsx';

/* ── constants ── */
const FOLDER_COLORS = ['#7c3aed','#2563eb','#059669','#d97706','#dc2626','#db2777','#0891b2'];

const FILE_ICONS = {
  'image':      { icon: <FileImage size={20}/>, bg:'#1e1b4b', color:'#a78bfa' },
  'video':      { icon: <FileVideo size={20}/>, bg:'#1a1a2e', color:'#818cf8' },
  'audio':      { icon: <FileAudio size={20}/>, bg:'#0f2027', color:'#34d399' },
  'text':       { icon: <FileText  size={20}/>, bg:'#1e293b', color:'#60a5fa' },
  'pdf':        { icon: <FileText  size={20}/>, bg:'#2d1515', color:'#f87171' },
  'code':       { icon: <FileCode  size={20}/>, bg:'#1a2e1a', color:'#4ade80' },
  'default':    { icon: <File      size={20}/>, bg:'#1e1b2e', color:'#c084fc' },
};

function getFileType(name = '') {
  const ext = name.split('.').pop()?.toLowerCase();
  if (['jpg','jpeg','png','gif','webp','svg','bmp'].includes(ext)) return 'image';
  if (['mp4','mov','avi','mkv','webm'].includes(ext)) return 'video';
  if (['mp3','wav','flac','ogg','aac'].includes(ext)) return 'audio';
  if (['txt','md','rtf','csv'].includes(ext)) return 'text';
  if (ext === 'pdf') return 'pdf';
  if (['js','jsx','ts','tsx','py','java','c','cpp','go','rs','json','html','css'].includes(ext)) return 'code';
  return 'default';
}

function getFileEmoji(name = '') {
  const t = getFileType(name);
  const map = { image:'🖼️', video:'🎬', audio:'🎵', text:'📄', pdf:'📕', code:'💻', default:'📁' };
  return map[t];
}

function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024*1024) return (bytes/1024).toFixed(1) + ' KB';
  return (bytes/1024/1024).toFixed(2) + ' MB';
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' });
}

function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

/* ── Toast ── */
function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((msg, type='info') => {
    const id = uid();
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);
  return { toasts, add };
}

function ToastContainer({ toasts }) {
  const icons = { success:<CheckCircle size={16} color="var(--green)"/>, error:<AlertTriangle size={16} color="var(--red)"/>, info:<Shield size={16} color="var(--blue)"/> };
  return (
    <div className="toast-container">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span>{icons[t.type]}</span>
          <span>{t.msg}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Upload Modal ── */
function UploadModal({ onClose, onUploaded, folderId, folders, toast }) {
  const [file, setFile]         = useState(null);
  const [drag, setDrag]         = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [selFolder, setSelFolder] = useState(folderId || '');
  const inputRef = useRef();

  const selectFile = (f) => { if(f) setFile(f); };

  async function doUpload() {
    if (!file) return;
    setUploading(true);
    setProgress(20);
    setStatusMsg('Chiffrement et envoi...');
    try {
      const data = await uploadFile(file);
      setProgress(60);
      setStatusMsg('Analyse antivirus en cours...');

      // Log pour debug — voir dans F12 > Console
      console.log('[GhostVault] Réponse upload API:', data);

      // Extraire le fileId — on essaie tous les champs possibles
      const fileId = data.file_id ?? data.fileId ?? data.id ?? data.key ?? data.s3_key ?? null;
      console.log('[GhostVault] fileId extrait:', fileId);

      // Si l'API retourne déjà un statut dans la réponse upload
      const initialStatus = data.status ?? data.scan_status ?? 'scanning';

      const fileRecord = {
        id: uid(),
        fileId,
        name: file.name,
        size: file.size,
        type: getFileType(file.name),
        status: initialStatus === 'safe' || initialStatus === 'clean' ? 'safe' : 'scanning',
        folderId: selFolder || null,
        uploadedAt: new Date().toISOString(),
      };
      onUploaded(fileRecord);

      // Si déjà sain d'après la réponse upload, pas besoin de poller
      if (fileRecord.status === 'safe') {
        toast(`${file.name} — Upload réussi ✓`, 'success');
        onClose();
        return;
      }

      toast('Fichier uploadé, analyse en cours...', 'info');
      onClose();

      // Polling en arrière-plan
      pollScanStatus(fileId, (status) => {
        onUploaded({ ...fileRecord, status });
        if (status === 'safe')    toast(`${file.name} — Fichier sûr ✓`, 'success');
        if (status === 'blocked') toast(`${file.name} — Fichier bloqué (menace détectée)`, 'error');
      });
    } catch(e) {
      toast('Erreur lors de l\'upload : ' + (e.message || 'inconnue'), 'error');
      setUploading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <span className="modal-title">Uploader un fichier</span>
          <button className="btn-icon" onClick={onClose}><X size={18}/></button>
        </div>
        <div className="modal-body">
          {!file ? (
            <div
              className={`drop-zone${drag?' dragover':''}`}
              onDragOver={e=>{e.preventDefault();setDrag(true)}}
              onDragLeave={()=>setDrag(false)}
              onDrop={e=>{e.preventDefault();setDrag(false);selectFile(e.dataTransfer.files[0])}}
              onClick={()=>inputRef.current?.click()}
            >
              <input ref={inputRef} type="file" style={{display:'none'}} onChange={e=>selectFile(e.target.files[0])}/>
              <div className="drop-icon"><Upload size={40}/></div>
              <div className="drop-text">Glissez-déposez votre fichier ici</div>
              <div className="drop-sub">ou cliquez pour parcourir vos fichiers</div>
              <div className="drop-sub" style={{marginTop:8,fontSize:12}}>Taille max : 100 MB • Tous formats acceptés</div>
            </div>
          ) : (
            <div>
              <div style={{display:'flex',alignItems:'center',gap:12,padding:'12px 16px',background:'var(--bg-overlay)',borderRadius:'var(--radius)',border:'1px solid var(--border)',marginBottom:16}}>
                <span style={{fontSize:28}}>{getFileEmoji(file.name)}</span>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontWeight:600,fontSize:14,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{file.name}</div>
                  <div style={{fontSize:12,color:'var(--text-muted)'}}>{formatSize(file.size)}</div>
                </div>
                {!uploading && <button className="btn-icon" onClick={()=>setFile(null)}><X size={16}/></button>}
              </div>
              {folders.length > 0 && !uploading && (
                <div className="field">
                  <label>Dossier de destination</label>
                  <select
                    value={selFolder}
                    onChange={e=>setSelFolder(e.target.value)}
                    style={{width:'100%',padding:'10px 14px',background:'var(--bg-overlay)',border:'1px solid var(--border)',borderRadius:'var(--radius)',color:'var(--text)',fontSize:14,outline:'none'}}
                  >
                    <option value="">— Racine —</option>
                    {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
              )}
              {uploading && (
                <div className="upload-progress">
                  <div className="upload-file-name">{file.name}</div>
                  <div className="progress-bar"><div className="progress-fill" style={{width:`${progress}%`}}/></div>
                  <div className="upload-status">{statusMsg}</div>
                </div>
              )}
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Annuler</button>
          {file && !uploading && (
            <button className="btn btn-primary btn-sm" style={{width:'auto'}} onClick={doUpload}>
              <Upload size={14}/>Uploader
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── New Folder Modal ── */
function FolderModal({ onClose, onCreated }) {
  const [name, setName]   = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal modal-sm">
        <div className="modal-header">
          <span className="modal-title">Nouveau dossier</span>
          <button className="btn-icon" onClick={onClose}><X size={18}/></button>
        </div>
        <div className="modal-body">
          <div className="field">
            <label>Nom du dossier</label>
            <input
              className="field-input-wrap"
              style={{width:'100%',padding:'11px 14px',background:'var(--bg-overlay)',border:'1px solid var(--border)',borderRadius:'var(--radius)',color:'var(--text)',fontSize:14,outline:'none'}}
              value={name} onChange={e=>setName(e.target.value)}
              placeholder="Ex: Documents, Projets..."
              autoFocus
              onKeyDown={e=>e.key==='Enter'&&name&&onCreated({id:uid(),name,color,createdAt:new Date().toISOString()})}
            />
          </div>
          <div className="field">
            <label>Couleur</label>
            <div className="color-picker">
              {FOLDER_COLORS.map(c => (
                <div key={c} className={`color-opt${color===c?' selected':''}`} style={{background:c}} onClick={()=>setColor(c)}/>
              ))}
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary btn-sm" style={{width:'auto'}} disabled={!name}
            onClick={()=>onCreated({id:uid(),name,color,createdAt:new Date().toISOString()})}>
            <FolderPlus size={14}/>Créer
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── File Actions Dropdown ── */
function FileMenu({ file, onDownload, onDelete, onMove, onPreview, onVersions, onDestructLink, onAudit, folders }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  useEffect(() => {
    const handler = e => { if(ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="dropdown-wrap" ref={ref} onClick={e=>e.stopPropagation()}>
      <button className="btn-icon" onClick={()=>setOpen(o=>!o)}><MoreVertical size={15}/></button>
      {open && (
        <div className="dropdown-menu">
          <button className="dropdown-item" disabled={file.status!=='safe'} onClick={()=>{onPreview(file);setOpen(false);}}>
            <Eye size={14}/>Prévisualiser
          </button>
          <button className="dropdown-item" disabled={file.status!=='safe'} onClick={()=>{onDownload(file);setOpen(false);}}>
            <Download size={14}/>Télécharger
          </button>
          <div className="dropdown-divider"/>
          <button className="dropdown-item" onClick={()=>{onVersions(file);setOpen(false);}}>
            <History size={14}/>Versions
          </button>
          <button className="dropdown-item" disabled={file.status!=='safe'} onClick={()=>{onDestructLink(file);setOpen(false);}}>
            <Share2 size={14}/>Partager (lien sécurisé)
          </button>
          <button className="dropdown-item" onClick={()=>{onMove(file);setOpen(false);}}>
            <Folder size={14}/>Déplacer vers...
          </button>
          <button className="dropdown-item" onClick={()=>{onAudit(file);setOpen(false);}}>
            <Activity size={14}/>Audit du fichier
          </button>
          <div className="dropdown-divider"/>
          <button className="dropdown-item danger" onClick={()=>{onDelete(file.id);setOpen(false);}}>
            <Trash2 size={14}/>Supprimer
          </button>
        </div>
      )}
    </div>
  );
}

/* ── Move File Modal ── */
function MoveModal({ file, folders, onClose, onMoved }) {
  const [sel, setSel] = useState(file.folderId || '');
  return (
    <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal modal-sm">
        <div className="modal-header">
          <span className="modal-title">Déplacer « {file.name} »</span>
          <button className="btn-icon" onClick={onClose}><X size={18}/></button>
        </div>
        <div className="modal-body">
          <div style={{display:'flex',flexDirection:'column',gap:6}}>
            <button className={`folder-item${sel===''?' active':''}`} onClick={()=>setSel('')}>
              <Home size={14}/>Racine
            </button>
            {folders.map(f => (
              <button key={f.id} className={`folder-item${sel===f.id?' active':''}`} onClick={()=>setSel(f.id)}>
                <div className="folder-dot" style={{background:f.color}}/>
                {f.name}
              </button>
            ))}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary btn-sm" style={{width:'auto'}} onClick={()=>onMoved(file.id,sel)}>
            Déplacer ici
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════
   MAIN VAULT PAGE
═══════════════════════════════════════ */
export default function VaultPage({ user, onSignOut }) {
  const userId     = user.username || user.userId || user.userId;
  const userEmail  = user.signInDetails?.loginId || user.username || '';
  const storageKey = `gv_files_${userId}`;
  const folderKey  = `gv_folders_${userId}`;

  const [files,    setFiles]    = useState(() => JSON.parse(localStorage.getItem(storageKey)||'[]'));
  const [folders,  setFolders]  = useState(() => JSON.parse(localStorage.getItem(folderKey)||'[]'));
  const [view,     setView]     = useState('grid');
  const [search,   setSearch]   = useState('');
  const [navMode,  setNavMode]  = useState('all');    // all | starred | trash | audit | team | vault
  const [activeFolder, setActiveFolder] = useState(null);
  const [showUpload, setShowUpload]     = useState(false);
  const [showFolder, setShowFolder]     = useState(false);
  const [moveTarget, setMoveTarget]     = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);

  /* Feature states */
  const [previewFile,  setPreviewFile]  = useState(null);
  const [versionFile,  setVersionFile]  = useState(null);
  const [destructFile, setDestructFile] = useState(null);
  const [auditFile,    setAuditFile]    = useState(null);

  const userMenuRef = useRef();
  const { toasts, add: toast } = useToast();

  /* persist */
  useEffect(() => { localStorage.setItem(storageKey, JSON.stringify(files)); }, [files]);
  useEffect(() => { localStorage.setItem(folderKey,  JSON.stringify(folders)); }, [folders]);

  /* close user menu on outside click */
  useEffect(() => {
    const h = e => { if(userMenuRef.current && !userMenuRef.current.contains(e.target)) setShowUserMenu(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  /* computed */
  const displayName = user.signInDetails?.loginId || user.username || 'Utilisateur';
  const initials    = displayName.slice(0,2).toUpperCase();
  const totalSize   = files.reduce((s,f)=>s+(f.size||0),0);
  const MAX_STORAGE = 1*1024*1024*1024; // 1 GB display cap
  const storagePct  = Math.min((totalSize/MAX_STORAGE)*100, 100);

  /* filter */
  const filtered = files.filter(f => {
    if (search && !f.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (navMode === 'trash') return !!f.deleted;
    if (f.deleted) return false;
    if (navMode === 'starred') return !!f.starred;
    if (activeFolder !== null) return f.folderId === activeFolder;
    return true;
  });

  /* actions */
  function handleUploaded(rec) {
    setFiles(prev => {
      const idx = prev.findIndex(f => f.id === rec.id);
      if (idx >= 0) { const next=[...prev]; next[idx]=rec; return next; }
      return [rec, ...prev];
    });
  }

  async function handleDownload(file) {
    if (file.status !== 'safe') return toast('Impossible de télécharger un fichier bloqué.','error');
    try {
      toast('Préparation du téléchargement...', 'info');
      const data = await downloadFile(file.fileId);
      const url  = data.download_url ?? data.url ?? null;
      if (url) {
        const a = document.createElement('a');
        a.href = url; a.download = file.name; a.click();
        toast(`${file.name} téléchargé.`, 'success');
        logAudit(userId, 'DOWNLOAD', file.name);
      }
    } catch(e) {
      toast('Erreur de téléchargement : ' + (e.message||''), 'error');
      logAudit(userId, 'DOWNLOAD', file.name, { status:'error' });
    }
  }

  function handlePreview(file) {
    if (file.status !== 'safe') return toast('Le fichier doit être analysé avant prévisualisation.','error');
    setPreviewFile(file);
    logAudit(userId, 'PREVIEW', file.name);
  }

  function handleDelete(id) {
    setFiles(prev => prev.map(f => f.id===id ? {...f, deleted:true, deletedAt:new Date().toISOString()} : f));
    toast('Fichier déplacé dans la corbeille.', 'info');
  }

  function handleRestore(id) {
    setFiles(prev => prev.map(f => f.id===id ? {...f, deleted:false, deletedAt:null} : f));
    toast('Fichier restauré.', 'success');
  }

  function handlePermanentDelete(id) {
    setFiles(prev => prev.filter(f => f.id !== id));
    toast('Fichier supprimé définitivement.', 'info');
  }

  function handleStar(id) {
    setFiles(prev => prev.map(f => f.id===id ? {...f, starred:!f.starred} : f));
  }

  function handleMove(fileId, folderId) {
    setFiles(prev => prev.map(f => f.id===fileId ? {...f, folderId:folderId||null} : f));
    setMoveTarget(null);
    toast('Fichier déplacé.', 'success');
  }

  function createFolder(folder) {
    setFolders(prev => [...prev, folder]);
    setShowFolder(false);
    toast(`Dossier « ${folder.name} » créé.`, 'success');
  }

  function deleteFolder(id) {
    setFolders(prev => prev.filter(f => f.id !== id));
    setFiles(prev => prev.map(f => f.folderId===id ? {...f, folderId:null} : f));
    if (activeFolder===id) setActiveFolder(null);
    toast('Dossier supprimé.', 'info');
  }

  async function handleSignOut() {
    await signOut();
    onSignOut();
  }

  /* file count per folder */
  const folderCount = (fid) => files.filter(f=>!f.deleted&&f.folderId===fid).length;

  const menuProps = { onDownload:handleDownload, onDelete:handleDelete, onMove:setMoveTarget, onPreview:handlePreview, onVersions:setVersionFile, onDestructLink:setDestructFile, onAudit:setAuditFile, folders };

  /* ── FILE CARD ── */
  function FileCard({ file }) {
    const ft = FILE_ICONS[file.type] || FILE_ICONS.default;
    const hasVersions = getVersions(userId, file.name).length > 1;
    return (
      <div className="file-card" onDoubleClick={()=>file.status==='safe'&&handlePreview(file)}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:4}}>
          <div className="file-card-icon" style={{background:ft.bg, color:ft.color}}>{ft.icon}</div>
          <FileMenu file={file} {...menuProps}/>
        </div>
        <div className="file-card-name" title={file.name}>{file.name}</div>
        <div className="file-card-meta">{formatSize(file.size)} · {formatDate(file.uploadedAt)}</div>
        <div className="file-card-footer">
          {file.status==='scanning' && <span className="badge badge-scanning"><span className="badge-dot"/>Analyse...</span>}
          {file.status==='safe'     && <span className="badge badge-safe"><span className="badge-dot"/>Sûr</span>}
          {file.status==='blocked'  && <span className="badge badge-blocked"><span className="badge-dot"/>Bloqué</span>}
          <div style={{display:'flex',gap:4,marginLeft:'auto'}}>
            {hasVersions && <button className="btn-icon" title="Versions" onClick={()=>setVersionFile(file)}><History size={13}/></button>}
            {file.status==='safe' && <button className="btn-icon" onClick={()=>handlePreview(file)} title="Prévisualiser"><Eye size={14}/></button>}
            {file.status==='safe' && <button className="btn-icon" onClick={()=>handleDownload(file)} title="Télécharger"><Download size={14}/></button>}
          </div>
        </div>
      </div>
    );
  }

  /* ── FILE ROW ── */
  function FileRow({ file }) {
    const ft = FILE_ICONS[file.type] || FILE_ICONS.default;
    const folder = folders.find(f => f.id === file.folderId);
    return (
      <div className="file-row" onDoubleClick={()=>file.status==='safe'&&handlePreview(file)}>
        <div className="file-row-icon" style={{background:ft.bg, color:ft.color}}>{ft.icon}</div>
        <div className="file-row-name" title={file.name}>{file.name}</div>
        <div className="file-row-folder">
          {folder ? <span style={{display:'flex',alignItems:'center',gap:4}}><div className="folder-dot" style={{background:folder.color,flexShrink:0}}/>{folder.name}</span> : <span style={{color:'var(--text-muted)'}}>—</span>}
        </div>
        {file.status==='scanning' && <span className="badge badge-scanning"><span className="badge-dot"/>Analyse</span>}
        {file.status==='safe'     && <span className="badge badge-safe"><span className="badge-dot"/>Sûr</span>}
        {file.status==='blocked'  && <span className="badge badge-blocked"><span className="badge-dot"/>Bloqué</span>}
        <div className="file-row-size">{formatSize(file.size)}</div>
        <div className="file-row-date">{formatDate(file.uploadedAt)}</div>
        <div className="file-row-actions">
          {file.status==='safe' && <button className="btn-icon" onClick={()=>handlePreview(file)}><Eye size={14}/></button>}
          {file.status==='safe' && <button className="btn-icon" onClick={()=>handleDownload(file)}><Download size={14}/></button>}
          <FileMenu file={file} {...menuProps}/>
        </div>
      </div>
    );
  }

  /* ── SIDEBAR ── */
  const Sidebar = () => (
    <div className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon"><Shield size={18} color="#fff"/></div>
        <div className="logo-text">Ghost<span>Vault</span></div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section-label">Mes fichiers</div>
        {[
          { id:'all',     label:'Tous les fichiers', icon:<Home size={15}/>,    count: files.filter(f=>!f.deleted).length },
          { id:'starred', label:'Favoris',           icon:<Star size={15}/>,    count: files.filter(f=>!f.deleted&&f.starred).length },
          { id:'trash',   label:'Corbeille',         icon:<Archive size={15}/>, count: files.filter(f=>f.deleted).length },
        ].map(item => (
          <button key={item.id}
            className={`nav-item${navMode===item.id&&!activeFolder?' active':''}`}
            onClick={()=>{setNavMode(item.id);setActiveFolder(null);}}>
            {item.icon}{item.label}
            {item.count > 0 && <span className="nav-count">{item.count}</span>}
          </button>
        ))}

        <div className="nav-section-label" style={{marginTop:20}}>Sécurité & Collaboration</div>
        {[
          { id:'vault', label:'Chambre forte',  icon:<Lock     size={15}/> },
          { id:'team',  label:'Mes équipes',     icon:<Users    size={15}/> },
          { id:'audit', label:'Audit Trail',    icon:<Activity size={15}/> },
        ].map(item => (
          <button key={item.id}
            className={`nav-item${navMode===item.id&&!activeFolder?' active':''}`}
            onClick={()=>{setNavMode(item.id);setActiveFolder(null);}}>
            {item.icon}{item.label}
          </button>
        ))}

        <div className="folder-section-header">
          <span className="folder-section-label">Mes dossiers</span>
          <button className="folder-add-btn" onClick={()=>setShowFolder(true)} title="Nouveau dossier">
            <Plus size={14}/>
          </button>
        </div>

        {folders.length === 0 && (
          <div style={{padding:'8px 10px',fontSize:12,color:'var(--text-muted)'}}>
            Aucun dossier
          </div>
        )}

        {folders.map(f => (
          <button key={f.id}
            className={`folder-item${activeFolder===f.id?' active':''}`}
            onClick={()=>{setActiveFolder(f.id);setNavMode('all');}}>
            <div className="folder-dot" style={{background:f.color}}/>
            <span style={{flex:1,textAlign:'left',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{f.name}</span>
            <span style={{fontSize:11,color:'var(--text-muted)',marginLeft:4}}>{folderCount(f.id)}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="storage-label">
          <span>Stockage utilisé</span>
          <span>{formatSize(totalSize)}</span>
        </div>
        <div className="storage-bar">
          <div className="storage-fill" style={{width:`${storagePct}%`}}/>
        </div>
        <div className="dropdown-wrap" ref={userMenuRef}>
          <div className="user-pill" onClick={()=>setShowUserMenu(o=>!o)}>
            <div className="user-avatar">{initials}</div>
            <div className="user-info">
              <div className="user-name">{displayName}</div>
              <div className="user-role">Compte sécurisé</div>
            </div>
            <Settings size={14} color="var(--text-muted)"/>
          </div>
          {showUserMenu && (
            <div className="dropdown-menu" style={{bottom:'calc(100% + 8px)',top:'auto'}}>
              <div style={{padding:'10px 14px',borderBottom:'1px solid var(--border)'}}>
                <div style={{fontSize:13,fontWeight:600}}>{displayName}</div>
                <div style={{fontSize:11,color:'var(--text-muted)',marginTop:2}}>Plan Gratuit · {files.filter(f=>!f.deleted).length} fichiers</div>
              </div>
              <button className="dropdown-item danger" onClick={handleSignOut}>
                <LogOut size={14}/>Déconnexion
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  /* ── TOPBAR ── */
  const Topbar = () => (
    <div className="topbar">
      <div className="search-wrap">
        <Search size={15}/>
        <input
          value={search}
          onChange={e=>setSearch(e.target.value)}
          placeholder="Rechercher un fichier..."
        />
        {search && <button className="btn-icon" style={{padding:4}} onClick={()=>setSearch('')}><X size={14}/></button>}
      </div>
      <div className="topbar-actions">
        <div className="view-toggle">
          <button className={`view-btn${view==='grid'?' active':''}`} onClick={()=>setView('grid')} title="Grille"><Grid size={15}/></button>
          <button className={`view-btn${view==='list'?' active':''}`} onClick={()=>setView('list')} title="Liste"><List size={15}/></button>
        </div>
        <button className="btn-upload" onClick={()=>setShowUpload(true)}>
          <Upload size={15}/>Uploader
        </button>
      </div>
    </div>
  );

  /* ── CONTENT ── */
  const currentFolderName = folders.find(f=>f.id===activeFolder)?.name;
  const pageTitle =
    navMode==='starred' ? 'Favoris'        :
    navMode==='trash'   ? 'Corbeille'      :
    navMode==='audit'   ? 'Audit Trail'    :
    navMode==='team'    ? 'Mes équipes'    :
    navMode==='vault'   ? 'Chambre Forte'  :
    activeFolder        ? currentFolderName :
    'Tous les fichiers';

  const isFeaturePage = ['audit','team','vault'].includes(navMode);

  return (
    <div className="app-root">
      <Sidebar/>

      <div className="main">
        <Topbar/>

        <div className="content">
          {/* Pages spéciales */}
          {navMode === 'audit' && (
            <AuditTrail userId={userId} userEmail={userEmail}/>
          )}
          {navMode === 'team' && (
            <TeamsPage userId={userId} toast={toast}/>
          )}
          {navMode === 'vault' && (
            <SecureVault
              userId={userId} userEmail={userEmail}
              allFiles={files}
              onViewFile={f=>{setPreviewFile(f);logAudit(userId,'VAULT_ACCESS',f.name);}}
              toast={toast}
            />
          )}

          {!isFeaturePage && (<>
          {/* Breadcrumb */}
          <div className="content-header">
            <div className="breadcrumb">
              <span className="breadcrumb-item" onClick={()=>{setNavMode('all');setActiveFolder(null);}}>
                <Home size={13}/>
              </span>
              {activeFolder && (
                <>
                  <ChevronRight size={13} className="breadcrumb-sep"/>
                  <span className="breadcrumb-current">{currentFolderName}</span>
                </>
              )}
              {navMode !== 'all' && !activeFolder && (
                <>
                  <ChevronRight size={13} className="breadcrumb-sep"/>
                  <span className="breadcrumb-current">{pageTitle}</span>
                </>
              )}
            </div>
            <div className="content-stats">
              {filtered.length} fichier{filtered.length!==1?'s':''}
              {search && ` · "${search}"`}
            </div>
          </div>

          {/* Folders chips (only in "all" mode, no active folder) */}
          {navMode==='all' && !activeFolder && folders.length>0 && (
            <div style={{marginBottom:24}}>
              <div className="section-title">Dossiers</div>
              <div className="folders-grid">
                {folders.map(f => (
                  <div key={f.id} className="folder-card" onClick={()=>setActiveFolder(f.id)}>
                    <Folder size={18} color={f.color}/>
                    <span>{f.name}</span>
                    <span className="folder-count">({folderCount(f.id)})</span>
                  </div>
                ))}
                <div className="folder-card" style={{borderStyle:'dashed',color:'var(--text-muted)'}} onClick={()=>setShowFolder(true)}>
                  <FolderPlus size={18}/>
                  <span>Nouveau dossier</span>
                </div>
              </div>
            </div>
          )}

          {/* Files section title */}
          {(navMode==='all' && !activeFolder && folders.length>0) && (
            <div className="section-title" style={{marginBottom:12}}>Fichiers</div>
          )}

          {/* List header for list view */}
          {view==='list' && filtered.length>0 && (
            <div className="list-header">
              <span style={{width:36}}/>
              <span className="lh-name">Nom</span>
              <span className="lh-folder">Dossier</span>
              <span style={{width:80,textAlign:'right'}}>Statut</span>
              <span className="lh-size">Taille</span>
              <span className="lh-date">Date</span>
              <span className="lh-actions"/>
            </div>
          )}

          {/* Empty state */}
          {filtered.length === 0 && (
            <div className="empty-state">
              <div className="empty-icon">
                {navMode==='trash' ? <Archive size={64}/> : navMode==='starred' ? <Star size={64}/> : <Shield size={64}/>}
              </div>
              <div className="empty-title">
                {navMode==='trash'   ? 'Corbeille vide'    :
                 navMode==='starred' ? 'Aucun favori'      :
                 search              ? 'Aucun résultat'    :
                 activeFolder        ? 'Dossier vide'      :
                 'Votre coffre-fort est vide'}
              </div>
              <div className="empty-sub">
                {navMode==='trash'   ? 'Les fichiers supprimés apparaîtront ici.' :
                 navMode==='starred' ? 'Marquez des fichiers comme favoris.' :
                 search              ? `Aucun fichier ne correspond à "${search}"` :
                 'Uploadez votre premier fichier pour commencer.'}
              </div>
              {navMode==='all' && !search && (
                <button className="btn-upload" onClick={()=>setShowUpload(true)}>
                  <Upload size={15}/>Uploader un fichier
                </button>
              )}
            </div>
          )}

          {/* File grid or list */}
          {filtered.length > 0 && navMode !== 'trash' && (
            view==='grid'
              ? <div className="files-grid">{filtered.map(f=><FileCard key={f.id} file={f}/>)}</div>
              : <div className="files-list">{filtered.map(f=><FileRow key={f.id} file={f}/>)}</div>
          )}

          {/* Trash view */}
          {navMode === 'trash' && filtered.length > 0 && (
            <div>
              <div style={{background:'var(--amber-bg)',border:'1px solid rgba(245,158,11,.2)',borderRadius:'var(--radius)',padding:'10px 14px',fontSize:13,color:'var(--amber)',marginBottom:16,display:'flex',alignItems:'center',gap:8}}>
                <AlertTriangle size={14}/>
                Les fichiers dans la corbeille peuvent être restaurés ou supprimés définitivement.
              </div>
              <div className="files-list">
                {filtered.map(f => (
                  <div key={f.id} className="file-row">
                    <div className="file-row-icon" style={{background:'var(--bg-elevated)',color:'var(--text-muted)'}}>
                      {FILE_ICONS[f.type]?.icon || <File size={18}/>}
                    </div>
                    <div className="file-row-name" style={{color:'var(--text-muted)'}}>{f.name}</div>
                    <div className="file-row-size">{formatSize(f.size)}</div>
                    <div className="file-row-date">{formatDate(f.deletedAt)}</div>
                    <div className="file-row-actions">
                      <button className="btn-icon" onClick={()=>handleRestore(f.id)} title="Restaurer"><RefreshCw size={14}/></button>
                      <button className="btn-icon" style={{color:'var(--red)'}} onClick={()=>handlePermanentDelete(f.id)} title="Supprimer définitivement"><Trash2 size={14}/></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          </>)}
        </div>
      </div>

      {/* ── Modals & Panels ── */}
      {showUpload && (
        <UploadModal onClose={()=>setShowUpload(false)} onUploaded={handleUploaded}
          folderId={activeFolder} folders={folders} toast={toast}/>
      )}
      {showFolder && (
        <FolderModal onClose={()=>setShowFolder(false)} onCreated={createFolder}/>
      )}
      {moveTarget && (
        <MoveModal file={moveTarget} folders={folders}
          onClose={()=>setMoveTarget(null)} onMoved={handleMove}/>
      )}
      {previewFile && (
        <PreviewModal file={previewFile} onClose={()=>setPreviewFile(null)} watermark={false}/>
      )}
      {versionFile && (
        <VersionPanel
          file={versionFile} userId={userId}
          onClose={()=>setVersionFile(null)}
          onRestore={f => { setFiles(prev => prev.map(p => p.id===f.id ? {...p,...f} : p)); }}
          toast={toast}
        />
      )}
      {destructFile && (
        <ShareModal file={destructFile}
          onClose={()=>setDestructFile(null)} toast={toast}/>
      )}
      {auditFile && (
        <AuditModal file={auditFile}
          onClose={()=>setAuditFile(null)} toast={toast}/>
      )}

      <ToastContainer toasts={toasts}/>
    </div>
  );
}
