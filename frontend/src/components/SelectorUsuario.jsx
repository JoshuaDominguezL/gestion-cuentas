import React, { useState, useEffect } from 'react';
import { usuariosAPI } from '../api.js';
import { Btn, Spinner, Alert, Modal, Input, useIsMobile } from './UI.jsx';

export default function SelectorUsuario({ onSelect }) {
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(null);
  const isMobile = useIsMobile();

  useEffect(() => { cargar(); }, []);

  async function cargar() {
    setLoading(true);
    setError('');
    try {
      const res = await usuariosAPI.getAll();
      setUsuarios(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleRenamed(u) {
    setUsuarios(prev => prev.map(x => (x.id === u.id ? { ...x, ...u } : x)));
    setEditando(null);
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '32px 20px' }}>
      <div style={{ textAlign: 'center', marginBottom: isMobile ? 32 : 44 }}>
        <h1 style={{ fontFamily: 'var(--font-head)', fontSize: isMobile ? 26 : 34, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.5px', marginBottom: 10 }}>
          Cuentas del Negocio
        </h1>
        <p style={{ color: 'var(--text2)', fontSize: 15 }}>¿Quién va a usar la aplicación?</p>
      </div>

      {error && <div style={{ marginBottom: 20, width: '100%', maxWidth: 400 }}><Alert msg={error} onClose={() => setError('')} /></div>}

      {loading ? (
        <Spinner size={36} />
      ) : (
        <div style={{ display: 'flex', gap: isMobile ? 20 : 32, flexWrap: 'wrap', justifyContent: 'center' }}>
          {usuarios.map(u => (
            <PerfilCard key={u.id} usuario={u} onSelect={() => onSelect(u)} onEdit={() => setEditando(u)} isMobile={isMobile} />
          ))}
        </div>
      )}

      <RenombrarModal usuario={editando} onClose={() => setEditando(null)} onSaved={handleRenamed} />
    </div>
  );
}

function PerfilCard({ usuario, onSelect, onEdit, isMobile }) {
  const size = isMobile ? 116 : 148;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
      <button
        onClick={onSelect}
        style={{
          width: size, height: size, borderRadius: 24, border: '1px solid var(--border2)',
          background: 'var(--bg2)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: 'var(--font-head)', fontWeight: 800, fontSize: Math.round(size * 0.42), color: 'var(--accent)',
          transition: 'transform 0.15s, border-color 0.15s, background 0.15s',
        }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--bg3)'; e.currentTarget.style.transform = 'translateY(-3px)'; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border2)'; e.currentTarget.style.background = 'var(--bg2)'; e.currentTarget.style.transform = 'translateY(0)'; }}
      >
        {usuario.nombre.charAt(0).toUpperCase()}
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)' }}>{usuario.nombre}</span>
        <button onClick={onEdit} title="Renombrar" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text3)', fontSize: 13, padding: 4 }}>✏️</button>
      </div>
    </div>
  );
}

function RenombrarModal({ usuario, onClose, onSaved }) {
  const [nombre, setNombre] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (usuario) { setNombre(usuario.nombre); setError(''); }
  }, [usuario]);

  async function guardar() {
    if (!nombre.trim()) { setError('El nombre es requerido'); return; }
    setLoading(true);
    setError('');
    try {
      const res = await usuariosAPI.update(usuario.id, { nombre: nombre.trim() });
      onSaved(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={!!usuario} onClose={onClose} title="Renombrar usuario">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Input label="NOMBRE" value={nombre} onChange={e => setNombre(e.target.value)} error={error}
          onKeyDown={e => { if (e.key === 'Enter') guardar(); }} autoFocus />
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
          <Btn onClick={guardar} loading={loading}>Guardar</Btn>
        </div>
      </div>
    </Modal>
  );
}
