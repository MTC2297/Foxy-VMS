import { createClient } from '@supabase/supabase-js'
import { logger } from './logger'
import { isMissingTableOrColumnOrRls } from './errorHandler'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Helper function para agregar filtro de tenant automáticamente
// Esta función debe usarse en lugar de supabase.from() directamente
// cuando se necesite filtrar por tenant
// Retorna un objeto que intercepta .select() para aplicar el filtro de tenant automáticamente
export const getTenantQuery = (tableName, tenantId) => {
    const baseQuery = supabase.from(tableName);
    
    if (!tenantId) {
        logger.warn(`⚠️ Intento de consulta sin tenant_id en tabla: ${tableName}`);
        // Retornar query que no devolverá resultados si no hay tenant
        return {
            select: (...args) => baseQuery.select(...args).eq('id', '00000000-0000-0000-0000-000000000000'),
            insert: baseQuery.insert.bind(baseQuery),
            update: baseQuery.update.bind(baseQuery),
            delete: baseQuery.delete.bind(baseQuery),
            upsert: baseQuery.upsert.bind(baseQuery)
        };
    }
    
    // Retornar un objeto que intercepta .select() para aplicar el filtro de tenant
    // Después de .select(), el objeto retornado tiene todos los métodos del PostgrestFilterBuilder
    return {
        select: (...args) => {
            // Aplicar el filtro de tenant después de select
            return baseQuery.select(...args).eq('tenant_id', tenantId);
        },
        insert: baseQuery.insert.bind(baseQuery),
        update: baseQuery.update.bind(baseQuery),
        delete: baseQuery.delete.bind(baseQuery),
        upsert: baseQuery.upsert.bind(baseQuery)
    };
};

// Helper para insertar con tenant_id automático
export const insertWithTenant = async (tableName, data, tenantId) => {
    if (!tenantId) {
        throw new Error(`tenant_id es requerido para insertar en ${tableName}`);
    }
    return supabase
        .from(tableName)
        .insert([{ ...data, tenant_id: tenantId }])
        .select()
        .single();
};

// Helper para actualizar con verificación de tenant
export const updateWithTenant = async (tableName, id, data, tenantId) => {
    if (!tenantId) {
        throw new Error(`tenant_id es requerido para actualizar en ${tableName}`);
    }
    return supabase
        .from(tableName)
        .update(data)
        .eq('id', id)
        .eq('tenant_id', tenantId)
        .select()
        .single(); // Asegurar que solo se actualice si pertenece al tenant
};

// Helper para eliminar con verificación de tenant
export const deleteWithTenant = async (tableName, id, tenantId) => {
    if (!tenantId) {
        throw new Error(`tenant_id es requerido para eliminar en ${tableName}`);
    }
    return supabase
        .from(tableName)
        .delete()
        .eq('id', id)
        .eq('tenant_id', tenantId); // Asegurar que solo se elimine si pertenece al tenant
};

/**
 * Normaliza el resultado de una query Supabase: si el error es "tabla/columna no existe" o RLS,
 * devuelve { data: fallbackData, error: null } para permitir fallback sin alertar.
 * @param {{ data: any, error: Error | null }} result - Resultado de .select() (o similar)
 * @param {any} fallbackData - Valor por defecto para data cuando el error es no crítico (ej: [])
 * @returns {{ data: any, error: Error | null }}
 */
export function normalizeSupabaseResult(result, fallbackData = []) {
    if (!result?.error) return result;
    if (isMissingTableOrColumnOrRls(result.error)) {
        logger.warn('Supabase: tabla/columna no encontrada o RLS, usando fallback:', result.error?.message);
        return { data: fallbackData, error: null };
    }
    return result;
}

// Helper para upsert con tenant (insertar o actualizar)
// Para cash_closings, el constraint único es (closing_date, tenant_id)
export const upsertWithTenant = async (tableName, data, conflictColumn, tenantId) => {
    if (!tenantId) {
        throw new Error(`tenant_id es requerido para upsert en ${tableName}`);
    }
    const dataWithTenant = { ...data, tenant_id: tenantId };
    
    // Primero verificar si existe
    if (tableName === 'cash_closings' && data.closing_date) {
        const query = getTenantQuery(tableName, tenantId);
        const { data: existing } = await query
            .select('id')
            .eq('closing_date', data.closing_date)
            .maybeSingle();
        
        if (existing) {
            // Actualizar existente
            return updateWithTenant(tableName, existing.id, dataWithTenant, tenantId);
        } else {
            // Insertar nuevo
            return insertWithTenant(tableName, dataWithTenant, tenantId);
        }
    }
    
    // Para otras tablas, usar upsert normal
    return supabase
        .from(tableName)
        .upsert([dataWithTenant], { onConflict: conflictColumn })
        .select()
        .single();
};
