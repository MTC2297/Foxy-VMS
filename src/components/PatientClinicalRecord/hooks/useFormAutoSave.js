import { useState, useEffect } from 'react';
import { logger } from '../../../lib/logger';

/**
 * Hook personalizado para debounce de valores
 */
export const useDebounce = (value, delay) => {
    const [debouncedValue, setDebouncedValue] = useState(value);
    
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);
        
        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);
    
    return debouncedValue;
};

/**
 * Funciones helper para guardar/cargar formularios en localStorage
 */
export const saveFormData = (formKey, data, patientId) => {
    if (!patientId) return;
    
    // Solo guardar si hay datos reales en el formulario
    if (!hasFormData(formKey, data)) {
        // Si no hay datos, eliminar cualquier sesión guardada previa
        const key = `foxy_form_${formKey}_${patientId}`;
        const existing = localStorage.getItem(key);
        if (existing) {
            localStorage.removeItem(key);
            window.dispatchEvent(new Event('foxy:form-saved'));
        }
        return;
    }
    
    try {
        const key = `foxy_form_${formKey}_${patientId}`;
        localStorage.setItem(key, JSON.stringify({
            data,
            timestamp: Date.now()
        }));
        // Disparar evento para que el banner se actualice
        window.dispatchEvent(new Event('foxy:form-saved'));
    } catch (error) {
        logger.warn('Error guardando formulario en localStorage:', error);
    }
};

export const loadFormData = (formKey, patientId) => {
    if (!patientId) return null;
    try {
        const key = `foxy_form_${formKey}_${patientId}`;
        const saved = localStorage.getItem(key);
        if (saved) {
            const parsed = JSON.parse(saved);
            // Verificar que no tenga más de 7 días de antigüedad
            const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 días
            if (Date.now() - parsed.timestamp < maxAge) {
                return parsed.data;
            } else {
                localStorage.removeItem(key);
            }
        }
    } catch (error) {
        logger.warn('Error cargando formulario de localStorage:', error);
    }
    return null;
};

export const clearFormData = (formKey, patientId) => {
    if (!patientId) return;
    try {
        const key = `foxy_form_${formKey}_${patientId}`;
        localStorage.removeItem(key);
    } catch (error) {
        logger.warn('Error limpiando formulario de localStorage:', error);
    }
};

/**
 * Función para validar si hay datos reales en el formulario
 */
export const hasFormData = (formKey, data) => {
    if (!data) return false;
    
    switch (formKey) {
        case 'soap':
            return !!(data.subjective || data.objective || data.analysis || data.plan || 
                     data.consultation_reason || data.symptom_onset || data.current_symptoms);
        case 'vaccine':
            return !!(data.vaccine_name?.trim() || 
                     data.vaccine_type?.trim() || 
                     data.batch_number?.trim() ||
                     data.dose_number?.trim() ||
                     data.administration_site?.trim() ||
                     data.notes?.trim() ||
                     data.price?.trim());
        case 'deworming':
            return !!(data.product_name?.trim() || 
                     data.active_ingredient?.trim() || 
                     data.batch_number?.trim() ||
                     data.dose?.trim() ||
                     data.weight_at_time?.trim() ||
                     data.notes?.trim() ||
                     data.price?.trim());
        case 'test':
            return !!(data.test_name?.trim() || 
                     data.reason?.trim() ||
                     data.results_text?.trim() ||
                     data.interpretation?.trim() ||
                     data.laboratory_name?.trim() ||
                     data.performed_by?.trim() ||
                     data.notes?.trim() ||
                     data.price?.trim());
        case 'surgery': {
            const today = new Date().toISOString().split('T')[0];
            const hasNonDefaultSurgeryType = data.procedure_type && data.procedure_type !== 'elective';
            const hasNonDefaultSurgeryDate = data.procedure_date && data.procedure_date !== today;
            return !!(data.procedure_name?.trim() || 
                     hasNonDefaultSurgeryType ||
                     data.procedure_time?.trim() ||
                     data.duration_minutes?.trim() ||
                     data.anesthetic_protocol?.trim() ||
                     data.pre_anesthetic_medication?.trim() ||
                     data.induction_agent?.trim() ||
                     data.maintenance_agent?.trim() ||
                     data.anesthetic_duration_minutes?.trim() ||
                     data.monitoring_notes?.trim() ||
                     data.surgical_findings?.trim() ||
                     data.complications?.trim() ||
                     data.blood_loss_ml?.trim() ||
                     data.post_op_medication?.trim() ||
                     data.post_op_instructions?.trim() ||
                     data.recovery_time_minutes?.trim() ||
                     data.surgeon_id?.trim() ||
                     data.surgeon_license?.trim() ||
                     data.assistant_id?.trim() ||
                     data.anesthetist_id?.trim() ||
                     hasNonDefaultSurgeryDate ||
                     data.follow_up_date?.trim() ||
                     data.follow_up_notes?.trim() ||
                     data.notes?.trim() ||
                     data.price?.trim());
        }
        case 'consent': {
            const hasNonDefaultConsentType = data.consent_type && data.consent_type !== 'surgery';
            return !!(data.procedure_name?.trim() || 
                     hasNonDefaultConsentType ||
                     data.procedure_description?.trim() ||
                     data.risks?.trim() ||
                     data.benefits?.trim() ||
                     data.alternatives?.trim() ||
                     data.owner_name?.trim() ||
                     data.owner_id_number?.trim() ||
                     data.owner_phone?.trim() ||
                     data.owner_email?.trim() ||
                     data.owner_signature ||
                     data.veterinarian_id?.trim() ||
                     data.veterinarian_license?.trim() ||
                     data.veterinarian_signature ||
                     data.witness1_name?.trim() ||
                     data.witness2_name?.trim() ||
                     data.expiration_date?.trim() ||
                     data.notes?.trim());
        }
        case 'medical-history':
            return !!(data.description?.trim() || 
                     data.custom_type?.trim() || 
                     data.medication_name?.trim() || 
                     data.adverse_reaction_details?.trim() ||
                     data.notes?.trim());
        default:
            return false;
    }
};

/**
 * Hook para guardado automático de formularios
 */
export const useFormAutoSave = (formKey, formData, patientId, isActive = true) => {
    const debouncedData = useDebounce(formData, 1000);
    
    useEffect(() => {
        if (isActive && patientId) {
            if (hasFormData(formKey, debouncedData)) {
                saveFormData(formKey, debouncedData, patientId);
            } else {
                clearFormData(formKey, patientId);
            }
        }
    }, [debouncedData, formKey, patientId, isActive]);
};
