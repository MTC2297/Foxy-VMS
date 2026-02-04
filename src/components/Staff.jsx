import { useState, useEffect, useMemo } from 'react';
import AddStaffModal from './AddStaffModal';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery, deleteWithTenant, insertWithTenant, updateWithTenant, supabase } from '../lib/supabaseClient';
import { logger } from '../lib/logger';
import { isTableOrRelationNotFound } from '../lib/errorHandler';
import { useToast } from '../contexts/ToastContext';
import './Staff.css';

const Staff = () => {
    const { tenantId } = useTenant();
    const { showSuccess, showError } = useToast();
    const [staffMembers, setStaffMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState('add'); // 'add', 'edit', 'permissions'
    const [selectedMember, setSelectedMember] = useState(null);

    useEffect(() => {
        if (tenantId) {
            fetchStaffMembers();
        }
    }, [tenantId]);

    const fetchStaffMembers = async () => {
        if (!tenantId) return;
        
        try {
            setLoading(true);
            let selectColumns = 'id, name, role, specialty, email, status, photo_url, permissions, cedula, license_number, license, created_at';
            let { data, error } = await getTenantQuery('staff', tenantId)
                .select(selectColumns)
                .order('created_at', { ascending: false });

            // Si falla por columnas inexistentes (cedula, license_number, license), reintentar sin ellas
            if (error && (error.message?.includes('cedula') || error.message?.includes('license_number') || error.message?.includes('license'))) {
                selectColumns = 'id, name, role, specialty, email, status, photo_url, permissions, created_at';
                const retry = await getTenantQuery('staff', tenantId)
                    .select(selectColumns)
                    .order('created_at', { ascending: false });
                data = retry.data;
                error = retry.error;
            }

            if (error) {
                logger.error('Error cargando staff:', error);
                // Si la tabla no existe, usar datos por defecto
                if (isTableOrRelationNotFound(error)) {
                    logger.warn('Tabla staff no existe, usando datos por defecto');
                    setStaffMembers([
                        { id: '1', name: 'Dr. Alejandro Soto', role: 'Veterinario', specialty: 'Cirugía General', email: 'a.soto@foxy.com', status: 'Activo', photo_url: '', permissions: { agenda: true, facturacion: false, pacientes_dueños: true, staff_clinico: false, inventario: false, servicios: false, finanzas: false, cierre_caja: false } },
                        { id: '2', name: 'Dra. Elena Rivas', role: 'Veterinario', specialty: 'Dermatología', email: 'e.rivas@foxy.com', status: 'Activo', photo_url: '', permissions: { agenda: true, facturacion: false, pacientes_dueños: true, staff_clinico: false, inventario: false, servicios: false, finanzas: false, cierre_caja: false } },
                    ]);
                }
                return;
            }

            // Procesar datos y convertir permissions si es string JSON
            const processedData = (data || []).map(member => ({
                ...member,
                permissions: typeof member.permissions === 'string' 
                    ? JSON.parse(member.permissions) 
                    : (member.permissions || {
                        agenda: true,
                        facturacion: false,
                        pacientes_dueños: true,
                        staff_clinico: false,
                        inventario: false,
                        servicios: false,
                        finanzas: false,
                        cierre_caja: false
                    })
            }));

            setStaffMembers(processedData);
        } catch (error) {
            logger.error('Error inesperado cargando staff:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenModal = (mode, member = null) => {
        setModalMode(mode);
        setSelectedMember(member);
        setIsModalOpen(true);
    };

    const handleSuccess = async (updatedData) => {
        try {
            // Preparar payload para Supabase
            const payload = {
                name: updatedData.name,
                role: updatedData.role,
                specialty: updatedData.specialty || null,
                cedula: updatedData.cedula?.trim() || null,
                license_number: updatedData.license_number?.trim() || null,
                license: updatedData.license?.trim() || null,
                email: updatedData.email,
                status: updatedData.status || 'Activo',
                photo_url: updatedData.photo_url || null,
                permissions: typeof updatedData.permissions === 'object' 
                    ? JSON.stringify(updatedData.permissions) 
                    : updatedData.permissions
            };

            if (modalMode === 'add') {
                const { data, error } = await insertWithTenant('staff', payload, tenantId);

                if (error) {
                    // Si falta la columna photo_url o permissions, intentar sin ellas
                    if (error.message.includes('photo_url') || error.message.includes('permissions')) {
                        logger.warn('Columnas faltantes, intentando guardar sin ellas...');
                        const fallbackPayload = {
                            name: payload.name,
                            role: payload.role,
                            specialty: payload.specialty,
                            cedula: payload.cedula,
                            license_number: payload.license_number,
                            license: payload.license,
                            email: payload.email,
                            status: payload.status
                        };
                        const { data: fallbackData, error: fallbackError } = await insertWithTenant('staff', fallbackPayload, tenantId);
                        
                        if (fallbackError) throw fallbackError;
                        
                        // Actualizar con photo_url y permissions si es posible
                        if (payload.photo_url || payload.permissions) {
                            const updatePayload = {};
                            if (payload.photo_url) updatePayload.photo_url = payload.photo_url;
                            if (payload.permissions) updatePayload.permissions = payload.permissions;
                            
                            await updateWithTenant('staff', fallbackData.id, updatePayload, tenantId);
                        }
                        
                        alert('⚠️ Staff guardado. Algunas columnas pueden faltar en la base de datos.\n\nEjecuta el script SQL para agregar photo_url y permissions si es necesario.');
                        await fetchStaffMembers();
                        setIsModalOpen(false);
                        return;
                    }
                    throw error;
                }

                // Procesar datos recibidos
                const newMember = {
                    ...data,
                    permissions: typeof data.permissions === 'string' 
                        ? JSON.parse(data.permissions) 
                        : data.permissions
                };
                setStaffMembers([newMember, ...staffMembers]);
                showSuccess('Staff agregado correctamente');
                setIsModalOpen(false);
            } else {
                const { error } = await updateWithTenant('staff', selectedMember.id, payload, tenantId);

                if (error) {
                    // Si falta alguna columna, intentar actualizar solo las que existen
                    if (error.message.includes('photo_url') || error.message.includes('permissions')) {
                        const fallbackPayload = {
                            name: payload.name,
                            role: payload.role,
                            specialty: payload.specialty,
                            email: payload.email,
                            status: payload.status
                        };
                        await updateWithTenant('staff', selectedMember.id, fallbackPayload, tenantId);
                        
                        showSuccess('Cambios guardados correctamente');
                    } else {
                        throw error;
                    }
                }
                
                await fetchStaffMembers();
                setIsModalOpen(false);
            }
        } catch (error) {
            logger.error('Error guardando staff:', error);
            showError('Error al guardar: ' + error.message);
        }
    };

    const handlePhotoChange = async (id, e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = async () => {
                const photoUrl = reader.result;
                // Actualizar en la base de datos
                try {
                    const { error } = await updateWithTenant('staff', id, { photo_url: photoUrl }, tenantId);
                    
                    if (error) {
                        // Si la columna no existe, solo actualizar el estado local
                        if (error.message.includes('photo_url')) {
                            logger.warn('Columna photo_url no existe en la base de datos');
                            setStaffMembers(staffMembers.map(m => m.id === id ? { ...m, photo_url: photoUrl } : m));
                        } else {
                            throw error;
                        }
                    } else {
                        // Recargar desde la base de datos
                        await fetchStaffMembers();
                    }
                } catch (error) {
                    logger.error('Error actualizando foto:', error);
                    // Actualizar estado local como fallback
                    setStaffMembers(staffMembers.map(m => m.id === id ? { ...m, photo_url: photoUrl } : m));
                }
            };
            reader.readAsDataURL(file);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Estás seguro de que deseas eliminar este miembro del staff? Esta acción no se puede deshacer.')) {
            try {
                const { error } = await deleteWithTenant('staff', id, tenantId);
                
                if (error) throw error;
                showSuccess('Staff eliminado correctamente');
                setStaffMembers(staffMembers.filter(m => m.id !== id));
            } catch (error) {
                logger.error('Error eliminando staff:', error);
                showError('Error al eliminar: ' + error.message);
            }
        }
    };

    return (
        <div className="staff-container">
            <header className="module-header">
                <div className="header-info">
                    <h1>Staff Clínico</h1>
                    <p>Gestiona los roles, especialidades y accesos del personal de Foxy.</p>
                </div>
                <button 
                    className="btn-secondary" 
                    onClick={() => handleOpenModal('add')}
                    title="Agregar Staff"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                        <circle cx="9" cy="7" r="4"></circle>
                        <line x1="19" y1="8" x2="19" y2="14"></line>
                        <line x1="22" y1="11" x2="16" y2="11"></line>
                    </svg>
                </button>
            </header>

            {loading ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                    <p>Cargando staff...</p>
                </div>
            ) : (
                <div className="staff-grid">
                    {staffMembers.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '2rem', gridColumn: '1 / -1' }}>
                            <p>No hay miembros del staff registrados.</p>
                        </div>
                    ) : (
                        staffMembers.map(member => (
                            <div key={member.id} className="staff-card foxy-glass">
                                <button
                                    className="delete-btn-corner"
                                    onClick={() => handleDelete(member.id)}
                                    title="Eliminar miembro del staff"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="3 6 5 6 21 6"></polyline>
                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                        <line x1="10" y1="11" x2="10" y2="17"></line>
                                        <line x1="14" y1="11" x2="14" y2="17"></line>
                                    </svg>
                                </button>
                                <div className="staff-header">
                                    <div className="staff-avatar-container">
                                        <div className="staff-avatar">
                                            {member.photo_url ? (
                                                <img src={member.photo_url} alt={member.name} className="staff-img" />
                                            ) : (
                                                member.name.split(' ').map(n => n[0]).join('')
                                            )}
                                        </div>
                                        <label className="edit-photo-badge">
                                            <i className="fi fi-ts-camera"></i>
                                            <input type="file" hidden accept="image/*" onChange={(e) => handlePhotoChange(member.id, e)} />
                                        </label>
                                    </div>
                                    <div className={`status-indicator ${member.status.toLowerCase()}`}></div>
                                </div>
                                <div className="staff-info">
                                    <h3>{member.name}</h3>
                                    <p className="role-tag">{member.role}</p>
                                    {member.cedula && <p className="staff-cedula"><strong><i className="fi fi-ts-id-badge"></i> Cédula:</strong> {member.cedula}</p>}
                                    {member.license_number && <p className="staff-license"><strong><i className="fi fi-ts-certificate"></i> Cód. colegiado:</strong> {member.license_number}</p>}
                                    <p className="specialty"><strong><i className="fi fi-ts-stethoscope"></i> Especialidad:</strong> {member.specialty || '—'}</p>
                                    <p className="email"><i className="fi fi-ts-envelope"></i> {member.email}</p>
                                </div>
                                <div className="staff-actions">
                                    <button 
                                        className="edit-btn" 
                                        onClick={() => handleOpenModal('edit', member)}
                                        title="Editar Perfil"
                                    >
                                        <i className="fi fi-ts-user-pen"></i>
                                    </button>
                                    <button 
                                        className="perm-btn" 
                                        onClick={() => handleOpenModal('permissions', member)}
                                    >
                                        <i className="fi fi-ts-shield-check"></i> Permisos
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            <AddStaffModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={handleSuccess}
                initialData={selectedMember}
                mode={modalMode}
            />
        </div>
    );
};

export default Staff;
