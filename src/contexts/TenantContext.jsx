import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { logger } from '../lib/logger';

const TenantContext = createContext(null);

export const useTenant = () => {
    const context = useContext(TenantContext);
    if (!context) {
        throw new Error('useTenant must be used within a TenantProvider');
    }
    return context;
};

// ID fijo para MotherVet (el tenant principal de gestión)
const MOTHERVET_ID = '00000000-0000-0000-0000-000000000001';

export const TenantProvider = ({ children }) => {
    const [currentTenant, setCurrentTenant] = useState(null);
    const [tenants, setTenants] = useState([]);
    const [loading, setLoading] = useState(true);
    
    // Detectar si el tenant actual es MotherVet
    const isMotherVet = currentTenant?.id === MOTHERVET_ID || currentTenant?.name === 'MotherVet';

    // Cargar tenant desde localStorage al iniciar
    useEffect(() => {
        const loadTenant = async () => {
            try {
                // Verificar si hay sesión activa
                const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
                const savedTenantId = localStorage.getItem('currentTenantId');

                // Si no hay sesión activa, no cargar tenant
                if (!isLoggedIn) {
                    setLoading(false);
                    return;
                }

                // Cargar lista de tenants activos (columnas explícitas, sin credenciales)
                const { data: tenantsData, error: tenantsError } = await supabase
                    .from('tenants')
                    .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                    .eq('is_active', true)
                    .order('name', { ascending: true });

                if (tenantsError) {
                    logger.error('Error cargando tenants:', tenantsError);
                    setLoading(false);
                    return;
                }

                setTenants(tenantsData || []);

                // Intentar cargar tenant guardado en localStorage
                if (savedTenantId && tenantsData) {
                    const savedTenant = tenantsData.find(t => t.id === savedTenantId);
                    if (savedTenant) {
                        setCurrentTenant(savedTenant);
                    }
                }
            } catch (error) {
                logger.error('Error inicializando tenant:', error);
            } finally {
                setLoading(false);
            }
        };

        loadTenant();
    }, []);

    const changeTenant = (tenant) => {
        if (tenant) {
            setCurrentTenant(tenant);
            localStorage.setItem('currentTenantId', tenant.id);
        }
    };

    const createTenant = async (tenantData) => {
        try {
            const insertData = {
                name: tenantData.name,
                business_name: tenantData.business_name || tenantData.name,
                tax_id: tenantData.tax_id || null,
                email: tenantData.email || null,
                phone: tenantData.phone || null,
                address: tenantData.address || null,
                province: tenantData.province || null,
                logo_url: tenantData.logo_url || null,
                login_email: tenantData.login_email || null,
                password_hash: tenantData.password_hash || null,
                password_plain: tenantData.password_plain || null, // Almacenar contraseña en texto plano
                password_changed_at: tenantData.password_changed_at || null,
                settings: tenantData.settings || {},
                is_active: true
            };

            const { data, error } = await supabase
                .from('tenants')
                .insert([insertData])
                .select()
                .single();

            if (error) throw error;

            // Actualizar lista de tenants
            const { data: updatedTenants } = await supabase
                .from('tenants')
                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                .eq('is_active', true)
                .order('name', { ascending: true });

            setTenants(updatedTenants || []);

            return { data, error: null };
        } catch (error) {
            logger.error('Error creando tenant:', error);
            return { data: null, error };
        }
    };

    const updateTenant = async (tenantId, updates) => {
        try {
            // Preparar payload solo con campos que existen
            const payload = {
                ...updates,
                updated_at: new Date().toISOString()
            };
            
            // Intentar actualizar
            const { data, error } = await supabase
                .from('tenants')
                .update(payload)
                .eq('id', tenantId)
                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                .single();

            if (error) {
                // Si falla, intentar sin updated_at
                if (error.message?.includes('updated_at') || error.message?.includes('column')) {
                    const fallbackPayload = { ...updates };
                    delete fallbackPayload.updated_at;
                    
                    const { data: fallbackData, error: fallbackError } = await supabase
                        .from('tenants')
                        .update(fallbackPayload)
                        .eq('id', tenantId)
                        .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at')
                        .single();
                    
                    if (fallbackError) throw fallbackError;
                    
                    // Actualizar lista
                    const { data: updatedTenants } = await supabase
                        .from('tenants')
                        .select('id, name, business_name, email, phone, address, province, tax_id, login_email, is_active, created_at')
                        .eq('is_active', true)
                        .order('name', { ascending: true });
                    
                    setTenants(updatedTenants || []);
                    if (currentTenant && currentTenant.id === tenantId) {
                        setCurrentTenant(fallbackData);
                    }
                    return { data: fallbackData, error: null };
                }
                throw error;
            }

            // Actualizar lista de tenants
            const { data: updatedTenants } = await supabase
                .from('tenants')
                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, logo_url, is_active, settings, created_at, updated_at')
                .eq('is_active', true)
                .order('name', { ascending: true });

            setTenants(updatedTenants || []);

            // Si es el tenant actual, actualizarlo también
            if (currentTenant && currentTenant.id === tenantId) {
                setCurrentTenant(data);
            }

            return { data, error: null };
        } catch (error) {
            logger.error('Error actualizando tenant:', error);
            return { data: null, error };
        }
    };

    // Función para obtener todos los tenants (solo para MotherVet)
    const getAllTenants = async () => {
        if (!isMotherVet) {
            return { data: tenants, error: null };
        }
        
        try {
            // Especificar columnas explícitamente para evitar errores
            const { data, error } = await supabase
                .from('tenants')
                .select('id, name, business_name, email, phone, address, province, tax_id, login_email, password_plain, is_active, settings, created_at, updated_at')
                .order('name', { ascending: true });
            
            if (error) throw error;
            return { data, error: null };
        } catch (error) {
            logger.error('Error cargando todos los tenants:', error);
            return { data: null, error };
        }
    };

    const value = {
        currentTenant,
        tenants,
        loading,
        changeTenant,
        createTenant,
        updateTenant,
        getAllTenants,
        tenantId: currentTenant?.id || null,
        isMotherVet,
        motherVetId: MOTHERVET_ID
    };

    return (
        <TenantContext.Provider value={value}>
            {children}
        </TenantContext.Provider>
    );
};
