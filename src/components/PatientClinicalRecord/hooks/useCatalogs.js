import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { logger } from '../../../lib/logger';
import { isMissingTableOrColumnOrRls } from '../../../lib/errorHandler';

/**
 * Hook personalizado para gestionar catálogos compartidos (vacunas y medicamentos)
 */
export const useCatalogs = () => {
    const [vaccinesCatalog, setVaccinesCatalog] = useState([]);
    const [medicationsCatalog, setMedicationsCatalog] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchVaccinesCatalog = useCallback(async () => {
        try {
            logger.debug('🔍 Iniciando carga de catálogo de vacunas...');
            
            // Primero intentar sin filtro para diagnosticar - Optimizado: solo campos necesarios
            const { data: allData, error: allError } = await supabase
                .from('vaccines_catalog')
                .select('id, name, vaccine_type, species, administration_route, typical_dose, is_active')
                .order('name');
            
            logger.debug('📊 Todos los registros (sin filtro):', {
                total: allData?.length || 0,
                activos: allData?.filter(v => v.is_active === true).length || 0,
                inactivos: allData?.filter(v => v.is_active === false).length || 0,
                sinValor: allData?.filter(v => v.is_active === null || v.is_active === undefined).length || 0,
                error: allError
            });
            
            // Ahora con filtro - Optimizado: solo campos necesarios
            const { data, error, status, statusText } = await supabase
                .from('vaccines_catalog')
                .select('id, name, vaccine_type, species, administration_route, typical_dose, is_active')
                .eq('is_active', true)
                .order('name');
            
            logger.debug('📊 Respuesta de Supabase:', { 
                dataLength: data?.length || 0, 
                error: error ? {
                    message: error.message,
                    code: error.code,
                    details: error.details,
                    hint: error.hint
                } : null,
                status,
                statusText
            });
            
            if (error) {
                logger.error('❌ Error completo:', error);
                // Si la tabla no existe o hay error de permisos, no es crítico
                if (isMissingTableOrColumnOrRls(error)) {
                    logger.warn('⚠️ Tabla vaccines_catalog no encontrada o sin acceso. Verifica:');
                    logger.warn('1. Que ejecutaste el script SQL supabase_vaccines_catalog_schema.sql');
                    logger.warn('2. Que ejecutaste el script SQL poblar_catalogos.sql');
                    logger.warn('3. Que las políticas RLS permiten acceso público (SELECT USING (true))');
                    logger.warn('4. Error específico:', error.message);
                    setVaccinesCatalog([]);
                    return;
                }
                logger.error('Error inesperado cargando catálogo de vacunas:', error);
                setVaccinesCatalog([]);
                return;
            }
            
            logger.debug('✅ Catálogo de vacunas cargado:', data?.length || 0, 'registros');
            if (data && data.length > 0) {
                logger.debug('📦 Primeras 3 vacunas del catálogo:', data.slice(0, 3));
                setVaccinesCatalog(data);
            } else {
                logger.warn('⚠️ El catálogo filtrado está vacío. Intentando usar todos los registros...');
                // Fallback: usar todos los registros si el filtro no devuelve nada
                if (allData && allData.length > 0) {
                    logger.debug('✅ Usando todos los registros como fallback:', allData.length);
                    // Filtrar manualmente los activos o usar todos si no hay activos
                    const activeData = allData.filter(v => v.is_active !== false) || allData;
                    setVaccinesCatalog(activeData);
                } else {
                    logger.error('❌ No se encontraron registros en la tabla');
                    setVaccinesCatalog([]);
                }
            }
        } catch (error) {
            logger.error('❌ Error cargando catálogo de vacunas:', error);
            setVaccinesCatalog([]);
        }
    }, []);

    const fetchMedicationsCatalog = useCallback(async () => {
        try {
            logger.debug('🔍 Iniciando carga de catálogo de medicamentos...');
            
            // Primero intentar sin filtro para diagnosticar - Optimizado: solo campos necesarios
            const { data: allData, error: allError } = await supabase
                .from('medications_catalog')
                .select('id, name, active_ingredient, form, administration_route, typical_dose, is_active')
                .order('name');
            
            logger.debug('📊 Todos los registros (sin filtro):', {
                total: allData?.length || 0,
                activos: allData?.filter(m => m.is_active === true).length || 0,
                inactivos: allData?.filter(m => m.is_active === false).length || 0,
                sinValor: allData?.filter(m => m.is_active === null || m.is_active === undefined).length || 0,
                error: allError
            });
            
            // Ahora con filtro - Optimizado: solo campos necesarios
            const { data, error, status, statusText } = await supabase
                .from('medications_catalog')
                .select('id, name, active_ingredient, form, administration_route, typical_dose, is_active')
                .eq('is_active', true)
                .order('name');
            
            logger.debug('📊 Respuesta de Supabase:', { 
                dataLength: data?.length || 0, 
                error: error ? {
                    message: error.message,
                    code: error.code,
                    details: error.details,
                    hint: error.hint
                } : null,
                status,
                statusText
            });
            
            if (error) {
                logger.error('❌ Error completo:', error);
                // Si la tabla no existe o hay error de permisos, no es crítico
                if (isMissingTableOrColumnOrRls(error)) {
                    logger.warn('⚠️ Tabla medications_catalog no encontrada o sin acceso. Verifica:');
                    logger.warn('1. Que ejecutaste el script SQL supabase_medications_catalog_schema.sql');
                    logger.warn('2. Que ejecutaste el script SQL poblar_catalogos.sql');
                    logger.warn('3. Que las políticas RLS permiten acceso público (SELECT USING (true))');
                    logger.warn('4. Error específico:', error.message);
                    setMedicationsCatalog([]);
                    return;
                }
                logger.error('Error inesperado cargando catálogo de medicamentos:', error);
                setMedicationsCatalog([]);
                return;
            }
            
            logger.debug('✅ Catálogo de medicamentos cargado:', data?.length || 0, 'registros');
            if (data && data.length > 0) {
                logger.debug('📦 Primeros 3 medicamentos del catálogo:', data.slice(0, 3));
                setMedicationsCatalog(data);
            } else {
                logger.warn('⚠️ El catálogo filtrado está vacío. Intentando usar todos los registros...');
                // Fallback: usar todos los registros si el filtro no devuelve nada
                if (allData && allData.length > 0) {
                    logger.debug('✅ Usando todos los registros como fallback:', allData.length);
                    // Filtrar manualmente los activos o usar todos si no hay activos
                    const activeData = allData.filter(m => m.is_active !== false) || allData;
                    setMedicationsCatalog(activeData);
                } else {
                    logger.error('❌ No se encontraron registros en la tabla');
                    setMedicationsCatalog([]);
                }
            }
        } catch (error) {
            logger.error('❌ Error cargando catálogo de medicamentos:', error);
            setMedicationsCatalog([]);
        }
    }, []);

    // Opciones para FoxyCombobox de vacunas - Memoizadas
    const vaccineOptions = useMemo(() => {
        logger.debug('🔍 Generando vaccineOptions:', { 
            vaccinesCatalogLength: vaccinesCatalog?.length || 0,
            vaccinesCatalog: vaccinesCatalog?.slice(0, 3)
        });
        if (!vaccinesCatalog || vaccinesCatalog.length === 0) {
            logger.warn('⚠️ vaccinesCatalog está vacío o no existe');
            return [];
        }
        const options = vaccinesCatalog
            .filter(v => v && v.name) // Filtrar elementos inválidos
            .map(v => ({
                value: String(v.name || ''),
                label: String(v.name || ''),
                sublabel: `${v.vaccine_type || ''}${v.species && Array.isArray(v.species) && v.species.length > 0 ? ` • ${v.species.join(', ')}` : ''}`,
                meta: v
            }));
        logger.debug('✅ vaccineOptions generadas:', options.length, 'opciones', options.slice(0, 3));
        return options;
    }, [vaccinesCatalog]);

    // Opciones para FoxyCombobox de medicamentos - Memoizadas
    const medicationOptions = useMemo(() => {
        logger.debug('🔍 Generando medicationOptions:', { 
            medicationsCatalogLength: medicationsCatalog?.length || 0,
            medicationsCatalog: medicationsCatalog?.slice(0, 3)
        });
        if (!medicationsCatalog || medicationsCatalog.length === 0) {
            logger.warn('⚠️ medicationsCatalog está vacío o no existe');
            return [];
        }
        const options = medicationsCatalog
            .filter(m => m && m.name) // Filtrar elementos inválidos
            .map(m => ({
                value: String(m.name || ''),
                label: String(m.name || ''),
                sublabel: `${m.active_ingredient || ''}${m.form ? ` • ${m.form}` : ''}`,
                meta: m
            }))
            .filter(opt => opt.value && opt.label); // Filtrar opciones vacías
        logger.debug('✅ medicationOptions generadas:', options.length, 'opciones', options.slice(0, 3));
        return options;
    }, [medicationsCatalog]);

    // Cargar catálogos al montar el componente
    useEffect(() => {
        const loadCatalogs = async () => {
            setLoading(true);
            await Promise.all([
                fetchVaccinesCatalog(),
                fetchMedicationsCatalog()
            ]);
            setLoading(false);
        };
        loadCatalogs();
    }, [fetchVaccinesCatalog, fetchMedicationsCatalog]);

    return {
        vaccinesCatalog,
        medicationsCatalog,
        vaccineOptions,
        medicationOptions,
        loading,
        refetch: async () => {
            await Promise.all([
                fetchVaccinesCatalog(),
                fetchMedicationsCatalog()
            ]);
        },
        setVaccinesCatalog,
        setMedicationsCatalog
    };
};
