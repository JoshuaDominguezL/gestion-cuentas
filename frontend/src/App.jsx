import React, { useState, useEffect, useCallback } from 'react';
import { clientesAPI } from './api.js';
import { Btn, Spinner, Empty, Alert, Badge, formatCurrency, formatDate, useIsMobile } from './components/UI.jsx';
import ClienteForm from './components/ClienteForm.jsx';
import ClienteDetalle from './components/ClienteDetalle.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import SelectorUsuario from './components/SelectorUsuario.jsx';

function leerUsuarioGuardado() {
  try { return JSON.parse(localStorage.getItem('usuarioActivo')) || null; }
  catch { return null; }
}

// Dirección por defecto al elegir cada campo de orden
const DIR_DEFECTO = { nombre: 'asc', fecha: 'desc', deuda: 'desc' };

// Etiqueta que describe la dirección actual según el campo
const ETIQUETA_DIR = {
  nombre: { asc: 'A → Z', desc: 'Z → A' },
  fecha: { desc: 'Recientes primero', asc: 'Antiguas primero' },
  deuda: { desc: 'Mayor deuda', asc: 'Menor deuda' },
};

// Estilos compartidos de los controles de filtro/orden
const SELECT_STYLE = {
  appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
  background: 'var(--bg2)', border: '1px solid var(--border2)', color: 'var(--text)',
  borderRadius: 'var(--radius-sm)', padding: '8px 30px 8px 12px', fontSize: 14,
  fontFamily: 'var(--font-body)', cursor: 'pointer', outline: 'none',
};
const FLECHA_STYLE = {
  position: 'absolute', right: 11, top: '50%', transform: 'translateY(-50%)',
  pointerEvents: 'none', color: 'var(--text3)', fontSize: 10,
};
const DATE_INPUT_STYLE = {
  background: 'var(--bg2)', border: '1px solid var(--border2)', color: 'var(--text)',
  borderRadius: 'var(--radius-sm)', padding: '7px 10px', fontSize: 16,
  fontFamily: 'var(--font-body)', outline: 'none', colorScheme: 'dark', cursor: 'pointer',
};

export default function App() {
  const isMobile = useIsMobile();
  const [usuario, setUsuario] = useState(leerUsuarioGuardado);
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState(() => localStorage.getItem('ordenCampo') || 'nombre');
  const [sortDir, setSortDir] = useState(() => localStorage.getItem('ordenDir') || 'asc');
  const [dateMode, setDateMode] = useState('todas'); // 'todas' | 'mes' | 'rango'
  const [mesFiltro, setMesFiltro] = useState('');     // 'YYYY-MM'
  const [desde, setDesde] = useState('');             // 'YYYY-MM-DD'
  const [hasta, setHasta] = useState('');             // 'YYYY-MM-DD'
  const [formOpen, setFormOpen] = useState(false);
  const [editCliente, setEditCliente] = useState(null);
  const [viendoCliente, setViendoCliente] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [delLoading, setDelLoading] = useState(false);
  const [toast, setToast] = useState('');

  const cargar = useCallback(async () => {
    if (!usuario) return;
    setLoading(true);
    setError('');
    try {
      const res = await clientesAPI.getAll(usuario.id);
      setClientes(res.data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [usuario]);

  useEffect(() => { cargar(); }, [cargar]);

  function seleccionarUsuario(u) {
    setUsuario(u);
    localStorage.setItem('usuarioActivo', JSON.stringify(u));
  }

  function cambiarUsuario() {
    setUsuario(null);
    localStorage.removeItem('usuarioActivo');
    setViendoCliente(null);
    setClientes([]);
  }

  function cambiarCampoOrden(campo) {
    const dir = DIR_DEFECTO[campo];
    setSortBy(campo);
    setSortDir(dir);
    localStorage.setItem('ordenCampo', campo);
    localStorage.setItem('ordenDir', dir);
  }

  function invertirOrden() {
    setSortDir(prev => {
      const nueva = prev === 'asc' ? 'desc' : 'asc';
      localStorage.setItem('ordenDir', nueva);
      return nueva;
    });
  }

  function limpiarFiltroFecha() {
    setDateMode('todas');
    setMesFiltro('');
    setDesde('');
    setHasta('');
  }

  function showToast(msg) { setToast(msg); setTimeout(() => setToast(''), 3000); }

  function handleSaved(cliente) {
    setClientes(prev => {
      const idx = prev.findIndex(c => c.id === cliente.id);
      if (idx >= 0) { const a = [...prev]; a[idx] = { ...a[idx], ...cliente }; return a; }
      return [{ ...cliente, total_pendiente: 0, items_pendientes: 0 }, ...prev];
    });
    showToast('Cliente guardado');
  }

  async function eliminar() {
    setDelLoading(true);
    try {
      await clientesAPI.delete(confirmDel.id);
      setClientes(prev => prev.filter(c => c.id !== confirmDel.id));
      setConfirmDel(null);
      showToast('Cliente eliminado');
    } catch (e) { setError(e.message); }
    finally { setDelLoading(false); }
  }

  function enRangoFecha(creadoEn) {
    if (dateMode === 'todas') return true;
    const d = new Date(creadoEn);
    if (isNaN(d)) return true;
    if (dateMode === 'mes') {
      if (!mesFiltro) return true;
      const [y, m] = mesFiltro.split('-').map(Number);
      return d.getFullYear() === y && d.getMonth() + 1 === m;
    }
    // rango
    if (desde && d < new Date(desde + 'T00:00:00')) return false;
    if (hasta && d > new Date(hasta + 'T23:59:59')) return false;
    return true;
  }

  const hayFiltro = !!search || dateMode !== 'todas';

  const filtered = clientes.filter(c =>
    (!search || c.nombre.toLowerCase().includes(search.toLowerCase())) &&
    enRangoFecha(c.creado_en)
  );

  const ordenados = [...filtered].sort((a, b) => {
    let cmp;
    if (sortBy === 'fecha') cmp = new Date(a.creado_en) - new Date(b.creado_en);
    else if (sortBy === 'deuda') cmp = Number(a.total_pendiente || 0) - Number(b.total_pendiente || 0);
    else cmp = a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' });
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const totalGlobal = clientes.reduce((s, c) => s + Number(c.total_pendiente || 0), 0);
  const conDeuda = clientes.filter(c => Number(c.total_pendiente) > 0).length;

  // Si no hay usuario activo, mostrar la selección de perfil
  if (!usuario) {
    return <SelectorUsuario onSelect={seleccionarUsuario} />;
  }

  // Si hay un cliente seleccionado, mostrar detalle
  if (viendoCliente) {
    const clienteActual = clientes.find(c => c.id === viendoCliente.id) || viendoCliente;
    return (
      <div style={{ maxWidth: 860, margin: '0 auto', padding: isMobile ? '20px 14px' : '32px 20px' }}>
        <Header isMobile={isMobile} usuario={usuario} onCambiar={cambiarUsuario} />
        <ClienteDetalle
          cliente={clienteActual}
          onBack={() => setViendoCliente(null)}
          onClienteUpdated={cargar}
        />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 860, margin: '0 auto', padding: isMobile ? '20px 14px' : '32px 20px' }}>
      <Header isMobile={isMobile} usuario={usuario} onCambiar={cambiarUsuario} />

      {/* Stats globales */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: isMobile ? 10 : 14, marginBottom: isMobile ? 24 : 32
      }}>
        <GlobalStat label="Deuda total pendiente" value={formatCurrency(totalGlobal)} color="var(--accent)" span={isMobile} compact={isMobile} />
        <GlobalStat label="Clientes con deuda" value={conDeuda} color="var(--red)" compact={isMobile} />
        <GlobalStat label="Total clientes" value={clientes.length} color="var(--blue)" compact={isMobile} />
      </div>

      {/* Barra de acciones */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: isMobile ? '100%' : 200 }}>
          <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)', fontSize: 14 }}>🔍</span>
          <input
            placeholder="Buscar cliente..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              width: '100%', padding: '11px 12px 11px 34px',
              background: 'var(--bg2)', border: '1px solid var(--border2)',
              borderRadius: 'var(--radius-sm)', color: 'var(--text)', fontSize: 16,
              fontFamily: 'var(--font-body)', outline: 'none'
            }}
          />
        </div>
        <Btn onClick={() => { setEditCliente(null); setFormOpen(true); }} size="lg"
          style={isMobile ? { flex: 1, justifyContent: 'center' } : undefined}>+ Nuevo cliente</Btn>
      </div>

      {/* Controles de orden */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: 'var(--text3)', flexShrink: 0 }}>Ordenar por</span>
        <div style={{ position: 'relative' }}>
          <select
            value={sortBy}
            onChange={e => cambiarCampoOrden(e.target.value)}
            style={{
              appearance: 'none', WebkitAppearance: 'none', MozAppearance: 'none',
              background: 'var(--bg2)', border: '1px solid var(--border2)', color: 'var(--text)',
              borderRadius: 'var(--radius-sm)', padding: '8px 30px 8px 12px', fontSize: 14,
              fontFamily: 'var(--font-body)', cursor: 'pointer', outline: 'none'
            }}
          >
            <option value="nombre">Nombre</option>
            <option value="fecha">Fecha</option>
            <option value="deuda">Deuda</option>
          </select>
          <span style={{ position: 'absolute', right: 11, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', color: 'var(--text3)', fontSize: 10 }}>▼</span>
        </div>
        <Btn variant="ghost" size="sm" onClick={invertirOrden} title="Invertir orden"
          style={{ padding: '8px 12px', fontSize: 13 }}>
          {sortDir === 'asc' ? '↑' : '↓'} {ETIQUETA_DIR[sortBy][sortDir]}
        </Btn>
      </div>

      {/* Filtro por fecha de creación */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 13, color: 'var(--text3)', flexShrink: 0 }}>Filtrar por fecha</span>
        <div style={{ position: 'relative' }}>
          <select value={dateMode} onChange={e => setDateMode(e.target.value)} style={SELECT_STYLE}>
            <option value="todas">Todas</option>
            <option value="mes">Por mes</option>
            <option value="rango">Por rango</option>
          </select>
          <span style={FLECHA_STYLE}>▼</span>
        </div>

        {dateMode === 'mes' && (
          <input type="month" value={mesFiltro} onChange={e => setMesFiltro(e.target.value)} style={DATE_INPUT_STYLE} />
        )}

        {dateMode === 'rango' && (
          <>
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>Desde</span>
            <input type="date" value={desde} onChange={e => setDesde(e.target.value)} max={hasta || undefined} style={DATE_INPUT_STYLE} />
            <span style={{ fontSize: 12, color: 'var(--text3)' }}>Hasta</span>
            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} min={desde || undefined} style={DATE_INPUT_STYLE} />
          </>
        )}

        {dateMode !== 'todas' && (
          <Btn variant="ghost" size="sm" onClick={limpiarFiltroFecha} title="Quitar filtro de fecha"
            style={{ padding: '8px 12px', fontSize: 13 }}>✕ Limpiar</Btn>
        )}
      </div>

      {error && <Alert msg={error} onClose={() => setError('')} style={{ marginBottom: 16 }} />}

      {/* Lista de clientes */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 64 }}><Spinner size={36} /></div>
      ) : ordenados.length === 0 ? (
        hayFiltro
          ? <Empty title="Sin resultados" desc="Ningún cliente coincide con los filtros aplicados" />
          : <Empty title="Sin clientes aún" desc='Haz clic en "+ Nuevo cliente" para comenzar' />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {ordenados.map((c, i) => (
            <ClienteCard
              key={c.id}
              cliente={c}
              delay={i * 30}
              isMobile={isMobile}
              onVer={() => setViendoCliente(c)}
              onEdit={e => { e.stopPropagation(); setEditCliente(c); setFormOpen(true); }}
              onDelete={e => { e.stopPropagation(); setConfirmDel(c); }}
            />
          ))}
        </div>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 24, right: 24, background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--radius-sm)', padding: '10px 18px', fontSize: 13, color: 'var(--green)', zIndex: 999, animation: 'slideIn 0.2s ease' }}>
          {toast}
        </div>
      )}

      <ClienteForm open={formOpen} onClose={() => { setFormOpen(false); setEditCliente(null); }}
        cliente={editCliente} usuarioId={usuario.id} onSaved={handleSaved} />

      <ConfirmDialog open={!!confirmDel} onClose={() => setConfirmDel(null)} onConfirm={eliminar}
        loading={delLoading} title="Eliminar cliente"
        message={`¿Eliminar a "${confirmDel?.nombre}" y todos sus cargos? Esta acción no se puede deshacer.`} />
    </div>
  );
}

function Header({ isMobile, usuario, onCambiar }) {
  return (
    <div style={{ marginBottom: isMobile ? 24 : 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h1 style={{ fontFamily: 'var(--font-head)', fontSize: isMobile ? 23 : 28, fontWeight: 800, color: 'var(--text)', letterSpacing: '-0.5px' }}>
          Cuentas del Negocio
        </h1>
        {usuario && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'var(--bg2)', border: '1px solid var(--border2)', borderRadius: 999, padding: '5px 6px 5px 12px' }}>
            <span style={{ fontSize: 13, color: 'var(--text2)' }}>
              👤 <strong style={{ color: 'var(--text)', fontWeight: 600 }}>{usuario.nombre}</strong>
            </span>
            <Btn variant="ghost" size="sm" onClick={onCambiar} title="Cambiar de usuario">Cambiar</Btn>
          </div>
        )}
      </div>
    </div>
  );
}

function GlobalStat({ label, value, icon, color, span, compact }) {
  return (
    <div style={{
      gridColumn: span ? '1 / -1' : 'auto',
      background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
      padding: compact ? '12px 16px' : '16px 20px', display: 'flex', alignItems: 'center', gap: 14
    }}>
      {icon && <div style={{ fontSize: 28 }}>{icon}</div>}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: compact ? 19 : 22, fontWeight: 800, fontFamily: 'var(--font-head)', color }}>{value}</div>
      </div>
    </div>
  );
}

function ClienteCard({ cliente, delay, onVer, onEdit, onDelete, isMobile }) {
  const pendiente = Number(cliente.total_pendiente || 0);
  const items = Number(cliente.items_pendientes || 0);
  const btnStyle = isMobile ? { padding: '8px 16px', fontSize: 14 } : undefined;

  const avatar = (
    <div style={{
      width: 42, height: 42, borderRadius: '50%', flexShrink: 0,
      background: pendiente > 0 ? 'var(--accent-dim)' : 'rgba(139,146,168,0.08)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'var(--font-head)', fontWeight: 800, fontSize: 16,
      color: pendiente > 0 ? 'var(--accent)' : 'var(--text3)',
      border: `1px solid ${pendiente > 0 ? 'rgba(245,200,66,0.2)' : 'var(--border)'}`,
    }}>
      {cliente.nombre.charAt(0).toUpperCase()}
    </div>
  );

  const info = (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontWeight: 600, fontSize: 15, color: 'var(--text)', marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cliente.nombre}</div>
      <div style={{ fontSize: 12, color: 'var(--text3)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <span>🗓 Desde {formatDate(cliente.creado_en)}</span>
        {items > 0 && <span style={{ color: 'var(--accent)' }}>• {items} cargo{items > 1 ? 's' : ''} pendiente{items > 1 ? 's' : ''}</span>}
      </div>
    </div>
  );

  const monto = (
    <div style={{ textAlign: 'right', flexShrink: 0 }}>
      <div style={{ fontFamily: 'var(--font-head)', fontSize: 18, fontWeight: 800, color: pendiente > 0 ? 'var(--accent)' : 'var(--text3)' }}>
        {formatCurrency(pendiente)}
      </div>
      <Badge color={pendiente > 0 ? 'red' : 'green'}>{pendiente > 0 ? 'Debe' : 'Al día'}</Badge>
    </div>
  );

  const acciones = (
    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
      <Btn variant="ghost" size="sm" onClick={onEdit} title="Editar" style={btnStyle}>✏️</Btn>
      <Btn variant="danger" size="sm" onClick={onDelete} title="Eliminar" style={btnStyle}>🗑️</Btn>
    </div>
  );

  return (
    <div
      onClick={onVer}
      style={{
        background: 'var(--bg2)', border: `1px solid ${pendiente > 0 ? 'var(--border2)' : 'var(--border)'}`,
        borderRadius: 'var(--radius)', padding: '14px 16px', cursor: 'pointer',
        display: 'flex', flexDirection: 'column', gap: isMobile ? 12 : 0,
        transition: 'border-color 0.15s, background 0.15s',
        animation: `fadeIn 0.2s ease ${delay}ms both`,
        borderLeft: pendiente > 0 ? '3px solid var(--accent)' : '3px solid transparent',
      }}
      onMouseEnter={e => e.currentTarget.style.background = 'var(--bg3)'}
      onMouseLeave={e => e.currentTarget.style.background = 'var(--bg2)'}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 12 : 16, width: '100%' }}>
        {avatar}
        {info}
        {monto}
        {!isMobile && acciones}
      </div>
      {isMobile && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
          {acciones}
        </div>
      )}
    </div>
  );
}
