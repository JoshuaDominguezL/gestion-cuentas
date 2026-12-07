import React, { useState, useEffect } from 'react';
import { Modal, Btn, Input, Textarea, Alert } from './UI.jsx';
import { clientesAPI } from '../api.js';

export default function ClienteForm({ open, onClose, cliente, usuarioId, onSaved }) {
  const [form, setForm] = useState({ nombre: '', descripcion: '', monto: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(cliente ? { nombre: cliente.nombre, descripcion: '', monto: '' } : { nombre: '', descripcion: '', monto: '' });
      setErrors({});
      setApiError('');
    }
  }, [open, cliente]);

  function validate() {
    const e = {};
    if (!form.nombre.trim()) e.nombre = 'El nombre es requerido';
    if (!cliente) {
      if (!form.descripcion.trim()) e.descripcion = 'La descripción del producto es requerida';
      if (!form.monto || isNaN(form.monto) || Number(form.monto) <= 0) e.monto = 'Monto inválido';
    }
    setErrors(e);
    return !Object.keys(e).length;
  }

  async function handleSubmit() {
    if (!validate()) return;
    setLoading(true);
    setApiError('');
    try {
      const data = await (cliente ? clientesAPI.update(cliente.id, { nombre: form.nombre }) : clientesAPI.create({ ...form, usuario_id: usuarioId }));
      onSaved(data.data);
      onClose();
    } catch (err) {
      setApiError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={cliente ? 'Editar cliente' : 'Nuevo cliente y cargo'}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {apiError && <Alert msg={apiError} onClose={() => setApiError('')} />}
        
        <Input label="NOMBRE DEL CLIENTE *" placeholder="Ej: Juan Pérez" value={form.nombre}
          onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} error={errors.nombre} />
        
        {!cliente && (
          <>
            <div style={{ padding: '12px', background: 'var(--bg)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border2)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 12 }}>Primer Cargo (Deuda Inicial)</div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Input label="PRODUCTO / DESCRIPCIÓN *" placeholder="Ej: Café, Pan, etc." value={form.descripcion}
                  onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} error={errors.descripcion} />
                
                <Input label="MONTO ($) *" type="number" placeholder="0" value={form.monto}
                  onChange={e => setForm(f => ({ ...f, monto: e.target.value }))} error={errors.monto} />
              </div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', paddingTop: 4 }}>
          <Btn variant="ghost" onClick={onClose}>Cancelar</Btn>
          <Btn onClick={handleSubmit} loading={loading}>{cliente ? 'Guardar cambios' : '+ Crear cliente y cargo'}</Btn>
        </div>
      </div>
    </Modal>
  );
}
