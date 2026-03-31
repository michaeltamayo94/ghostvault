import { useState } from 'react';
import {
  signIn, signUp, confirmSignUp, confirmSignIn,
  resetPassword, confirmResetPassword,
} from 'aws-amplify/auth';
import {
  Shield, Lock, Eye, EyeOff, Mail, User, Key,
  ArrowLeft, AlertCircle, CheckCircle, Fingerprint,
} from 'lucide-react';

const MODES = {
  LOGIN:          'login',
  REGISTER:       'register',
  CONFIRM:        'confirm',
  MFA:            'mfa',
  FORGOT:         'forgot',
  RESET:          'reset',
};

const FOLDER_COLORS = ['#7c3aed','#2563eb','#059669','#d97706','#dc2626','#db2777'];

/* ── helpers ── */
function validateEmail(e) { return /\S+@\S+\.\S+/.test(e); }
function validatePassword(p) {
  return p.length >= 8 && /[A-Z]/.test(p) && /[0-9]/.test(p);
}

function PasswordInput({ value, onChange, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field-input-wrap">
      <input
        type={show ? 'text' : 'password'}
        className="with-icon"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete="current-password"
      />
      <span className="field-icon" onClick={() => setShow(s => !s)}>
        {show ? <EyeOff size={16}/> : <Eye size={16}/>}
      </span>
    </div>
  );
}

function CodeInputs({ length = 6, value, onChange }) {
  const chars = value.split('');
  while (chars.length < length) chars.push('');

  const handleKey = (i, e) => {
    const val = e.target.value.replace(/\D/g, '').slice(-1);
    const next = [...chars];
    next[i] = val;
    onChange(next.join(''));
    if (val && i < length - 1) {
      document.getElementById(`code-${i + 1}`)?.focus();
    }
  };
  const handleKeyDown = (i, e) => {
    if (e.key === 'Backspace' && !chars[i] && i > 0) {
      document.getElementById(`code-${i - 1}`)?.focus();
    }
  };
  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g,'').slice(0, length);
    onChange(pasted.padEnd(length, '').slice(0, length));
    e.preventDefault();
  };

  return (
    <div className="code-inputs">
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          id={`code-${i}`}
          className="code-input"
          maxLength={1}
          value={chars[i] || ''}
          onChange={e => handleKey(i, e)}
          onKeyDown={e => handleKeyDown(i, e)}
          onPaste={handlePaste}
          inputMode="numeric"
        />
      ))}
    </div>
  );
}

export default function AuthPage({ onAuth }) {
  const [mode, setMode]       = useState(MODES.LOGIN);
  const [email, setEmail]     = useState('');
  const [password, setPass]   = useState('');
  const [confirm, setConfirm] = useState('');
  const [name, setName]       = useState('');
  const [code, setCode]       = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState('');
  const [signInRef, setSignInRef] = useState(null); // for MFA

  const reset = (m) => { setError(''); setSuccess(''); setCode(''); setMode(m); };
  const err   = (msg) => { setError(msg); setLoading(false); };

  /* ── LOGIN ── */
  async function handleLogin(e) {
    e.preventDefault();
    if (!email || !password) return err('Veuillez remplir tous les champs.');
    setLoading(true); setError('');
    try {
      const result = await signIn({ username: email, password });
      if (result.nextStep?.signInStep === 'CONFIRM_SIGN_IN_WITH_TOTP_CODE' ||
          result.nextStep?.signInStep === 'CONFIRM_SIGN_IN_WITH_SMS_CODE' ||
          result.nextStep?.signInStep === 'CONFIRM_SIGN_IN_WITH_SOFTWARE_TOKEN_MFA_CODE') {
        setSignInRef(result);
        setLoading(false);
        setMode(MODES.MFA);
      } else if (result.isSignedIn) {
        onAuth();
      } else {
        err('Étape de connexion inconnue.');
      }
    } catch (e) {
      const msg = e.message || '';
      if (msg.includes('UserNotConfirmedException')) { setMode(MODES.CONFIRM); setLoading(false); }
      else err(mapError(e));
    }
  }

  /* ── REGISTER ── */
  async function handleRegister(e) {
    e.preventDefault();
    if (!name || !email || !password || !confirm) return err('Veuillez remplir tous les champs.');
    if (!validateEmail(email)) return err('Adresse email invalide.');
    if (!validatePassword(password)) return err('Le mot de passe doit contenir au moins 8 caractères, une majuscule et un chiffre.');
    if (password !== confirm) return err('Les mots de passe ne correspondent pas.');
    setLoading(true); setError('');
    try {
      await signUp({ username: email, password, options: { userAttributes: { email, name } } });
      setLoading(false);
      setSuccess('Un code de confirmation a été envoyé à ' + email);
      setMode(MODES.CONFIRM);
    } catch (e) { err(mapError(e)); }
  }

  /* ── CONFIRM EMAIL ── */
  async function handleConfirm(e) {
    e.preventDefault();
    if (code.length < 6) return err('Veuillez entrer le code à 6 chiffres.');
    setLoading(true); setError('');
    try {
      await confirmSignUp({ username: email, confirmationCode: code });
      setLoading(false);
      setSuccess('Email confirmé ! Vous pouvez maintenant vous connecter.');
      setTimeout(() => reset(MODES.LOGIN), 1500);
    } catch (e) { err(mapError(e)); }
  }

  /* ── MFA ── */
  async function handleMFA(e) {
    e.preventDefault();
    if (code.length < 6) return err('Veuillez entrer le code à 6 chiffres.');
    setLoading(true); setError('');
    try {
      await confirmSignIn({ challengeResponse: code });
      onAuth();
    } catch (e) { err(mapError(e)); }
  }

  /* ── FORGOT PASSWORD ── */
  async function handleForgot(e) {
    e.preventDefault();
    if (!validateEmail(email)) return err('Adresse email invalide.');
    setLoading(true); setError('');
    try {
      await resetPassword({ username: email });
      setLoading(false);
      setSuccess('Code de réinitialisation envoyé à ' + email);
      setMode(MODES.RESET);
    } catch (e) { err(mapError(e)); }
  }

  /* ── RESET PASSWORD ── */
  async function handleReset(e) {
    e.preventDefault();
    if (code.length < 6) return err('Code invalide.');
    if (!validatePassword(password)) return err('Le mot de passe doit contenir au moins 8 caractères, une majuscule et un chiffre.');
    if (password !== confirm) return err('Les mots de passe ne correspondent pas.');
    setLoading(true); setError('');
    try {
      await confirmResetPassword({ username: email, confirmationCode: code, newPassword: password });
      setLoading(false);
      setSuccess('Mot de passe réinitialisé avec succès !');
      setTimeout(() => { setPass(''); setConfirm(''); reset(MODES.LOGIN); }, 1500);
    } catch (e) { err(mapError(e)); }
  }

  function mapError(e) {
    const m = e.message || e.code || '';
    if (m.includes('UserNotFoundException'))      return 'Aucun compte trouvé avec cet email.';
    if (m.includes('NotAuthorizedException'))     return 'Email ou mot de passe incorrect.';
    if (m.includes('UsernameExistsException'))    return 'Un compte existe déjà avec cet email.';
    if (m.includes('CodeMismatchException'))      return 'Code incorrect. Vérifiez et réessayez.';
    if (m.includes('ExpiredCodeException'))       return 'Code expiré. Veuillez en demander un nouveau.';
    if (m.includes('LimitExceededException'))     return 'Trop de tentatives. Réessayez plus tard.';
    if (m.includes('InvalidPasswordException'))   return 'Le mot de passe ne respecte pas les critères requis.';
    return m || 'Une erreur est survenue. Réessayez.';
  }

  /* ── BRAND PANEL ── */
  const Brand = () => (
    <div className="auth-brand">
      <div className="brand-logo">
        <div className="brand-icon"><Shield size={22} color="#fff"/></div>
        <div className="brand-name">Ghost<span>Vault</span></div>
      </div>
      <div className="brand-tagline">Votre coffre-fort<br/>numérique sécurisé</div>
      <div className="brand-sub">
        Stockez, chiffrez et partagez vos fichiers sensibles en toute confiance,
        protégés par AWS avec chiffrement zero-trust.
      </div>
      <div className="brand-features">
        {[
          [<Shield size={14}/>, 'Chiffrement AES-256 de bout en bout'],
          [<Fingerprint size={14}/>, 'Authentification multi-facteurs'],
          [<Lock size={14}/>, 'Architecture Zero Trust AWS'],
          [<Key size={14}/>, 'Analyse antivirus en temps réel'],
        ].map(([icon, txt], i) => (
          <div key={i} className="brand-feature">
            <div className="brand-feature-dot">{icon}</div>
            <span>{txt}</span>
          </div>
        ))}
      </div>
    </div>
  );

  /* ── RENDER FORMS ── */
  const renderForm = () => {
    if (mode === MODES.LOGIN) return (
      <form onSubmit={handleLogin}>
        <div className="auth-title">Connexion</div>
        <div className="auth-subtitle">Accédez à votre coffre-fort sécurisé</div>
        {error && <div className="error-banner"><AlertCircle size={14}/>{error}</div>}
        <div className="field">
          <label>Adresse email</label>
          <div className="field-input-wrap">
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" autoComplete="email"/>
          </div>
        </div>
        <div className="field">
          <label>Mot de passe</label>
          <PasswordInput value={password} onChange={e=>setPass(e.target.value)} placeholder="Votre mot de passe"/>
        </div>
        <div style={{textAlign:'right',marginBottom:16,marginTop:-8}}>
          <button type="button" className="auth-link" style={{display:'inline',marginTop:0}}
            onClick={()=>reset(MODES.FORGOT)}>
            <button type="button" style={{background:'none',border:'none',color:'var(--accent-lt)',cursor:'pointer',fontSize:13,fontWeight:500}}>
              Mot de passe oublié ?
            </button>
          </button>
        </div>
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" style={{width:16,height:16,borderWidth:2}}/> Connexion...</> : 'Se connecter'}
        </button>
        <div className="auth-link">
          Pas encore de compte ?{' '}
          <button type="button" onClick={()=>reset(MODES.REGISTER)}>Créer un compte</button>
        </div>
      </form>
    );

    if (mode === MODES.REGISTER) return (
      <form onSubmit={handleRegister}>
        <div className="auth-title">Créer un compte</div>
        <div className="auth-subtitle">Rejoignez GhostVault et sécurisez vos fichiers</div>
        {error && <div className="error-banner"><AlertCircle size={14}/>{error}</div>}
        <div className="field">
          <label>Nom complet</label>
          <div className="field-input-wrap">
            <input value={name} onChange={e=>setName(e.target.value)} placeholder="Jean Dupont"/>
          </div>
        </div>
        <div className="field">
          <label>Adresse email</label>
          <div className="field-input-wrap">
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com"/>
          </div>
        </div>
        <div className="field">
          <label>Mot de passe</label>
          <PasswordInput value={password} onChange={e=>setPass(e.target.value)} placeholder="Min. 8 car., 1 maj., 1 chiffre"/>
        </div>
        <div className="field">
          <label>Confirmer le mot de passe</label>
          <PasswordInput value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Répétez le mot de passe"/>
        </div>
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" style={{width:16,height:16,borderWidth:2}}/> Création...</> : 'Créer mon compte'}
        </button>
        <div className="auth-link">
          Déjà un compte ?{' '}<button type="button" onClick={()=>reset(MODES.LOGIN)}>Se connecter</button>
        </div>
      </form>
    );

    if (mode === MODES.CONFIRM) return (
      <form onSubmit={handleConfirm}>
        <button type="button" className="btn-icon" style={{marginBottom:16}} onClick={()=>reset(MODES.LOGIN)}>
          <ArrowLeft size={18}/>
        </button>
        <div className="auth-title">Vérifier votre email</div>
        <div className="auth-subtitle">Entrez le code à 6 chiffres envoyé à <strong>{email}</strong></div>
        {error   && <div className="error-banner"><AlertCircle size={14}/>{error}</div>}
        {success && <div className="success-banner"><CheckCircle size={14}/>{success}</div>}
        <CodeInputs length={6} value={code} onChange={setCode}/>
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" style={{width:16,height:16,borderWidth:2}}/> Vérification...</> : 'Confirmer mon email'}
        </button>
        <div className="auth-link">
          Code non reçu ?{' '}
          <button type="button" onClick={async()=>{
            try { const {resendSignUpCode} = await import('aws-amplify/auth'); await resendSignUpCode({username:email}); setSuccess('Nouveau code envoyé !'); } catch(e) { setError(mapError(e)); }
          }}>Renvoyer</button>
        </div>
      </form>
    );

    if (mode === MODES.MFA) return (
      <form onSubmit={handleMFA}>
        <div className="auth-title">Vérification MFA</div>
        <div className="auth-subtitle">Entrez le code de votre application d'authentification</div>
        {error && <div className="error-banner"><AlertCircle size={14}/>{error}</div>}
        <CodeInputs length={6} value={code} onChange={setCode}/>
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" style={{width:16,height:16,borderWidth:2}}/> Vérification...</> : 'Valider le code MFA'}
        </button>
        <div className="auth-link">
          <button type="button" onClick={()=>reset(MODES.LOGIN)}>← Retour à la connexion</button>
        </div>
      </form>
    );

    if (mode === MODES.FORGOT) return (
      <form onSubmit={handleForgot}>
        <button type="button" className="btn-icon" style={{marginBottom:16}} onClick={()=>reset(MODES.LOGIN)}>
          <ArrowLeft size={18}/>
        </button>
        <div className="auth-title">Mot de passe oublié</div>
        <div className="auth-subtitle">Entrez votre email pour recevoir un code de réinitialisation</div>
        {error   && <div className="error-banner"><AlertCircle size={14}/>{error}</div>}
        {success && <div className="success-banner"><CheckCircle size={14}/>{success}</div>}
        <div className="field">
          <label>Adresse email</label>
          <div className="field-input-wrap">
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com"/>
          </div>
        </div>
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" style={{width:16,height:16,borderWidth:2}}/> Envoi...</> : 'Envoyer le code de réinitialisation'}
        </button>
        <div className="auth-link">
          <button type="button" onClick={()=>reset(MODES.LOGIN)}>← Retour à la connexion</button>
        </div>
      </form>
    );

    if (mode === MODES.RESET) return (
      <form onSubmit={handleReset}>
        <button type="button" className="btn-icon" style={{marginBottom:16}} onClick={()=>reset(MODES.FORGOT)}>
          <ArrowLeft size={18}/>
        </button>
        <div className="auth-title">Nouveau mot de passe</div>
        <div className="auth-subtitle">Entrez le code reçu et votre nouveau mot de passe</div>
        {error   && <div className="error-banner"><AlertCircle size={14}/>{error}</div>}
        {success && <div className="success-banner"><CheckCircle size={14}/>{success}</div>}
        <div className="field">
          <label>Code de vérification</label>
          <CodeInputs length={6} value={code} onChange={setCode}/>
        </div>
        <div className="field">
          <label>Nouveau mot de passe</label>
          <PasswordInput value={password} onChange={e=>setPass(e.target.value)} placeholder="Min. 8 car., 1 maj., 1 chiffre"/>
        </div>
        <div className="field">
          <label>Confirmer le nouveau mot de passe</label>
          <PasswordInput value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Répétez le mot de passe"/>
        </div>
        <button className="btn btn-primary" disabled={loading}>
          {loading ? <><span className="spinner" style={{width:16,height:16,borderWidth:2}}/> Réinitialisation...</> : 'Réinitialiser le mot de passe'}
        </button>
      </form>
    );
  };

  return (
    <div className="auth-root">
      <Brand/>
      <div className="auth-panel">
        <div className="auth-form-wrap">{renderForm()}</div>
      </div>
    </div>
  );
}
