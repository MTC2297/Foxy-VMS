import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../../lib/supabaseClient';
import { getTenantQuery } from '../../../lib/supabaseClient';
import { logger } from '../../../lib/logger';
import { isTableOrRelationNotFound, isMissingTableOrColumnOrRls } from '../../../lib/errorHandler';

/**
 * Hook personalizado para centralizar todas las llamadas a BD relacionadas con datos del paciente
 */
export const usePatientData = (patient, tenantId) => {
    const [vaccines, setVaccines] = useState([]);
    const [deworming, setDeworming] = useState([]);
    const [tests, setTests] = useState([]);
    const [surgeries, setSurgeries] = useState([]);
    const [consents, setConsents] = useState([]);
    const [history, setHistory] = useState([]);
    const [medicalHistory, setMedicalHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchVaccines = useCallback(async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar vacunas');
            setVaccines([]);
            return;
        }
        
        try {
            // Optimizado: solo campos necesarios
            const { data, error } = await supabase
                .from('vaccinations')
                .select('id, patient_id, vaccine_name, vaccine_type, batch_number, dose_number, administration_date, administration_route, administration_site, next_due_date, veterinarian_id, veterinarian_license, digital_signature, notes, created_at')
                .eq('patient_id', patient.id)
                .order('administration_date', { ascending: false });
            
            if (error) {
                if (isTableOrRelationNotFound(error)) {
                    logger.warn('⚠️ Tabla vaccinations no encontrada. Verifica que ejecutaste el script SQL.');
                    setVaccines([]);
                    return;
                }
                throw error;
            }
            
            setVaccines(data || []);
        } catch (error) {
            logger.error('❌ Error cargando vacunas:', error.message, error);
            setVaccines([]);
        }
    }, [patient]);

    const fetchDeworming = useCallback(async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar desparasitaciones');
            setDeworming([]);
            return;
        }
        
        try {
            // Optimizado: solo campos necesarios
            const { data, error } = await supabase
                .from('deworming')
                .select('id, patient_id, product_name, active_ingredient, batch_number, administration_date, administration_route, dose, weight_at_time, next_due_date, veterinarian_id, veterinarian_license, digital_signature, notes, created_at')
                .eq('patient_id', patient.id)
                .order('administration_date', { ascending: false });
            
            if (error) {
                if (isTableOrRelationNotFound(error)) {
                    logger.warn('⚠️ Tabla deworming no encontrada. Verifica que ejecutaste el script SQL.');
                    setDeworming([]);
                    return;
                }
                throw error;
            }
            
            logger.debug('✅ Desparasitaciones cargadas:', data?.length || 0, 'registros');
            setDeworming(data || []);
        } catch (error) {
            logger.error('❌ Error cargando desparasitaciones:', error.message);
            setDeworming([]);
        }
    }, [patient]);

    const fetchTests = useCallback(async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar exámenes');
            return;
        }

        try {
            // Intentar primero con campos básicos (sin test_time que puede no existir)
            let data = null;
            let error = null;
            
            try {
                // Primera intento: campos básicos sin test_time
                const result = await supabase
                    .from('laboratory_tests')
                    .select('id, patient_id, test_name, test_type, test_date, results, notes, status, created_at')
                    .eq('patient_id', patient.id)
                    .order('test_date', { ascending: false });
                
                if (result.error) throw result.error;
                data = result.data || [];
            } catch (firstError) {
                // Si falla por columnas faltantes, intentar con campos mínimos
                if (firstError.message?.includes('column') && firstError.message?.includes('does not exist')) {
                    try {
                        const fallbackResult = await supabase
                            .from('laboratory_tests')
                            .select('id, patient_id, test_name, test_date, notes, created_at')
                            .eq('patient_id', patient.id)
                            .order('test_date', { ascending: false });
                        
                        if (fallbackResult.error) throw fallbackResult.error;
                        data = fallbackResult.data || [];
                    } catch (fallbackError) {
                        error = fallbackError;
                        if (isTableOrRelationNotFound(fallbackError)) {
                            logger.warn('⚠️ Tabla laboratory_tests no encontrada. Ejecuta el script SQL: supabase_laboratory_tests_schema.sql');
                            setTests([]);
                            return;
                        }
                    }
                } else if (firstError.message.includes('Could not find the table') || 
                          firstError.message.includes('relation') || 
                          firstError.code === 'PGRST116') {
                    logger.warn('⚠️ Tabla laboratory_tests no encontrada. Ejecuta el script SQL: supabase_laboratory_tests_schema.sql');
                    setTests([]);
                    return;
                } else {
                    error = firstError;
                }
            }
            
            if (error) {
                logger.error('❌ Error cargando exámenes complementarios:', error);
                setTests([]);
            } else {
                logger.debug('✅ Exámenes complementarios cargados:', data?.length || 0, 'registros');
                setTests(data || []);
            }
        } catch (error) {
            logger.error('❌ Error cargando exámenes complementarios:', error);
            setTests([]);
        }
    }, [patient]);

    const fetchSurgeries = useCallback(async () => {
        if (!patient || !patient.id || !tenantId) {
            logger.warn('⚠️ No hay paciente disponible para cargar procedimientos quirúrgicos');
            return;
        }

        try {
            const { data, error } = await getTenantQuery('surgical_procedures', tenantId)
                .select('id, patient_id, procedure_name, procedure_type, procedure_date, procedure_time, duration_minutes, surgeon_id, surgeon_license, price, notes, status, created_at')
                .eq('patient_id', patient.id)
                .order('procedure_date', { ascending: false });

            if (error) {
                logger.error('❌ Error detallado en fetchSurgeries:', {
                    message: error.message,
                    details: error.details,
                    hint: error.hint,
                    code: error.code
                });
                
                if (isMissingTableOrColumnOrRls(error)) {
                    logger.warn('⚠️ Error con tabla surgical_procedures. Verifica que ejecutaste los scripts SQL necesarios.');
                    logger.warn('⚠️ Scripts requeridos: supabase_surgical_procedures_schema.sql y supabase_fix_surgical_procedures.sql');
                    setSurgeries([]);
                    return;
                }
                throw error;
            }
            logger.debug('✅ Procedimientos quirúrgicos cargados:', data?.length || 0, 'registros');
            setSurgeries(data || []);
        } catch (error) {
            logger.error('❌ Error cargando procedimientos quirúrgicos:', error);
            setSurgeries([]);
        }
    }, [patient]);

    const fetchConsents = useCallback(async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar consentimientos');
            return;
        }

        try {
            const { data, error } = await supabase
                .from('informed_consents')
                .select('id, patient_id, consent_type, procedure_name, procedure_description, owner_name, owner_signature, veterinarian_id, veterinarian_signature, consent_date, expiration_date, notes, created_at')
                .eq('patient_id', patient.id)
                .order('consent_date', { ascending: false });

            if (error) {
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116') {
                    logger.warn('⚠️ Tabla informed_consents no encontrada. Ejecuta el script SQL: supabase_informed_consents_schema.sql');
                    setConsents([]);
                    return;
                }
                throw error;
            }
            logger.debug('✅ Consentimientos informados cargados:', data?.length || 0, 'registros');
            setConsents(data || []);
        } catch (error) {
            logger.error('❌ Error cargando consentimientos informados:', error);
            setConsents([]);
        }
    }, [patient]);

    const fetchMedicalHistory = useCallback(async () => {
        if (!patient || !patient.id) return;
        
        try {
            // Intentar primero con campos básicos que sabemos que existen según el schema
            let data = null;
            let error = null;
            
            try {
                // Primera intento: campos del schema actual (history_type, description, etc.)
                const result = await supabase
                    .from('patient_medical_history')
                    .select('id, patient_id, history_type, date_occurred, description, medication_name, medication_dose, medication_frequency, adverse_reaction_details, veterinarian_id, notes, created_at')
                    .eq('patient_id', patient.id)
                    .order('date_occurred', { ascending: false });
                
                if (result.error) throw result.error;
                data = result.data || [];
            } catch (firstError) {
                // Si falla, intentar con campos mínimos
                if (firstError.message?.includes('column') && firstError.message?.includes('does not exist')) {
                    try {
                        const fallbackResult = await supabase
                            .from('patient_medical_history')
                            .select('id, patient_id, date_occurred, description, notes, created_at')
                            .eq('patient_id', patient.id)
                            .order('date_occurred', { ascending: false });
                        
                        if (fallbackResult.error) throw fallbackResult.error;
                        data = fallbackResult.data || [];
                    } catch (fallbackError) {
                        error = fallbackError;
                        logger.warn('Error cargando historial médico (fallback):', fallbackError.message);
                    }
                } else {
                    error = firstError;
                }
            }
            
            if (error) {
                logger.error('Error cargando historial médico:', error.message);
                setMedicalHistory([]);
            } else {
                setMedicalHistory(data || []);
            }
        } catch (error) {
            logger.error('Error cargando historial médico:', error.message);
            setMedicalHistory([]);
        }
    }, [patient]);

    const fetchClinicalHistory = useCallback(async () => {
        if (!patient || !patient.id || !tenantId) return;
        
        try {
            // Optimización: Cargar citas y notas clínicas en paralelo
            const [appointmentsResult, notesResult] = await Promise.allSettled([
                getTenantQuery('appointments', tenantId)
                    .select('id, pet_name, date, time, type, status, created_at')
                    .eq('pet_name', patient.name)
                    .order('date', { ascending: false }),
                
                supabase
                    .from('clinical_notes')
                    .select('id, patient_id, subjective, objective, analysis, plan, created_at')
                    .eq('patient_id', patient.id)
                    .order('created_at', { ascending: false })
            ]);

            let appointmentsData = [];
            let notesData = [];

            // Procesar citas
            if (appointmentsResult.status === 'fulfilled') {
                const { data, error } = appointmentsResult.value;
                if (error) {
                    logger.error('Error cargando citas:', error.message);
                } else {
                    appointmentsData = data || [];
                }
            }

            // Procesar notas clínicas
            if (notesResult.status === 'fulfilled') {
                const { data, error } = notesResult.value;
                // Si la tabla no existe aún, no rompemos el flujo
                if (error && !isTableOrRelationNotFound(error)) {
                    logger.warn('Error cargando notas clínicas:', error.message);
                } else {
                    notesData = data || [];
                }
            }

            const mappedNotes = notesData.map((n) => ({
                id: n.id,
                date: n.created_at ? new Date(n.created_at).toISOString().split('T')[0] : '',
                time: n.created_at ? new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
                type: 'Evolución Médica (SOAP)',
                status: 'Completada',
                notes: `S: ${n.subjective || ''}\nO: ${n.objective || ''}\nA: ${n.analysis || ''}\nP: ${n.plan || ''}`,
                fullData: n // Guardar los datos completos para el modal
            }));

            // Unificar historial: notas + citas
            setHistory([...mappedNotes, ...appointmentsData]);
        } catch (error) {
            logger.error('Error fetching clinical history:', error.message);
        }
    }, [patient, tenantId]);

    // Función para recargar todos los datos - Optimizado: todas las consultas en paralelo
    const refetch = useCallback(async () => {
        if (!patient?.id) return;
        
        setLoading(true);
        try {
            await Promise.all([
                fetchVaccines(),
                fetchDeworming(),
                fetchTests(),
                fetchSurgeries(),
                fetchConsents(),
                fetchMedicalHistory(),
                fetchClinicalHistory()
            ]);
        } catch (error) {
            logger.error('Error recargando datos del paciente:', error);
        } finally {
            setLoading(false);
        }
    }, [patient?.id, fetchVaccines, fetchDeworming, fetchTests, fetchSurgeries, fetchConsents, fetchMedicalHistory, fetchClinicalHistory]);

    // Cargar datos iniciales cuando cambia el paciente
    useEffect(() => {
        if (patient?.id) {
            refetch();
        }
    }, [patient?.id, refetch]);

    return {
        vaccines,
        deworming,
        tests,
        surgeries,
        consents,
        history,
        medicalHistory,
        loading,
        refetch,
        // Funciones individuales para recargar datos específicos
        fetchVaccines,
        fetchDeworming,
        fetchTests,
        fetchSurgeries,
        fetchConsents,
        fetchMedicalHistory,
        fetchClinicalHistory,
        // Setters para actualizar estado local después de guardar
        setVaccines,
        setDeworming,
        setTests,
        setSurgeries,
        setConsents,
        setHistory,
        setMedicalHistory
    };
};
