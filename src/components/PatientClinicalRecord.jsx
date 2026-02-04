import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { List } from 'react-window';
import { supabase } from '../lib/supabaseClient';
import { insertWithTenant, getTenantQuery, deleteWithTenant } from '../lib/supabaseClient';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { uploadPatientFile } from '../lib/storage';
import { logger } from '../lib/logger';
import FoxyCombobox from './ui/FoxyCombobox';
import FoxySelect from './ui/FoxySelect';
import FoxyDatePicker from './ui/FoxyDatePicker';
import FoxyTimePicker from './ui/FoxyTimePicker';
import SavedSessionsBanner from './SavedSessionsBanner';
import './PatientClinicalRecord.css';
import './PatientClinicalRecord/shared.css';

// Importar componentes nuevos
import SummaryTab from './PatientClinicalRecord/Summary';
import SOAPTab from './PatientClinicalRecord/SOAP';
import VaccinesTab from './PatientClinicalRecord/Vaccines';
import DewormingTab from './PatientClinicalRecord/Deworming';

// Lazy loading para tabs menos frecuentes
const TestsTab = lazy(() => import('./PatientClinicalRecord/Tests'));
const SurgeryTab = lazy(() => import('./PatientClinicalRecord/Surgery'));
const ConsentsTab = lazy(() => import('./PatientClinicalRecord/Consents'));
const MedicalHistoryTab = lazy(() => import('./PatientClinicalRecord/MedicalHistory'));

const PatientClinicalRecord = ({ isOpen, onClose, patient, initialFormTab = null }) => {
    const { tenantId } = useTenant();
    const [activeTab, setActiveTab] = useState('summary');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [historySubTab, setHistorySubTab] = useState('clinical'); // 'clinical' o 'medical-history'
    
    // Ocultar botón de minimizar del sidebar principal cuando el modal está abierto
    useEffect(() => {
        if (isOpen) {
            document.body.classList.add('clinical-record-modal-open');
        } else {
            document.body.classList.remove('clinical-record-modal-open');
        }
        return () => {
            document.body.classList.remove('clinical-record-modal-open');
        };
    }, [isOpen]);
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isAddingNote, setIsAddingNote] = useState(false);
    const [soapFiles, setSoapFiles] = useState([]);
    const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
    const [isHistoryDetailModalOpen, setIsHistoryDetailModalOpen] = useState(false);
    const [selectedVaccine, setSelectedVaccine] = useState(null);
    const [isVaccineDetailModalOpen, setIsVaccineDetailModalOpen] = useState(false);
    const [selectedDeworming, setSelectedDeworming] = useState(null);
    const [isDewormingDetailModalOpen, setIsDewormingDetailModalOpen] = useState(false);
    const [selectedTest, setSelectedTest] = useState(null);
    const [isTestDetailModalOpen, setIsTestDetailModalOpen] = useState(false);
    const [selectedSurgery, setSelectedSurgery] = useState(null);
    const [isSurgeryDetailModalOpen, setIsSurgeryDetailModalOpen] = useState(false);
    const [selectedConsent, setSelectedConsent] = useState(null);
    const [isConsentDetailModalOpen, setIsConsentDetailModalOpen] = useState(false);

    // Formulario SOAP
    const [soapData, setSoapData] = useState({
        // Anamnesis estructurada
        subjective: '',
        symptom_onset: '', // Inicio de signos
        symptom_evolution: '', // Evolución del problema
        current_symptoms: '', // Síntomas actuales
        feeding: '', // Alimentación
        water_intake: '', // Consumo de agua
        exercise: '', // Ejercicio
        behavior: '', // Conducta
        environment: '', // Ambiente (interior/exterior)
        travel_history: '', // Antecedentes de viaje
        
        // Examen Físico completo
        objective: '',
        weight: '',
        temp: '',
        heart_rate: '',
        respiratory_rate: '', // Frecuencia respiratoria
        mucous_membranes: '', // Mucosas (color, humedad)
        capillary_refill_time: '', // Tiempo de llenado capilar (TLLC)
        abdominal_palpation: '', // Palpación abdominal
        cardiopulmonary_exam: '', // Exploración cardiopulmonar
        skin_coat: '', // Estado de piel y pelaje
        lymph_nodes: '', // Ganglios linfáticos
        pain_mobility: '', // Dolor y movilidad
        
        // Diagnóstico estructurado
        analysis: '',
        presumptive_diagnosis: '', // Diagnóstico presuntivo
        differential_diagnosis: '', // Diagnóstico diferencial
        definitive_diagnosis: '', // Diagnóstico definitivo
        
        plan: '',
        consultation_reason: '',
        veterinarian_id: '',
        veterinarian_license: '',
        digital_signature: ''
    });

    // Referencias para el canvas de firma digital
    const signatureCanvasRef = useRef(null);
    const [isSigning, setIsSigning] = useState(false);
    const [hasSignature, setHasSignature] = useState(false);

    // Staff (veterinarios)
    const [staffMembers, setStaffMembers] = useState([]);

    // Catálogos de vacunas y medicamentos
    const [vaccinesCatalog, setVaccinesCatalog] = useState([]);
    const [medicationsCatalog, setMedicationsCatalog] = useState([]);
    
    // Estado para controlar si se quiere agregar al catálogo
    const [addVaccineToCatalog, setAddVaccineToCatalog] = useState(false);
    const [addMedicationToCatalog, setAddMedicationToCatalog] = useState(false);

    // Formulario de Vacunación
    const [vaccines, setVaccines] = useState([]);
    const [isAddingVaccine, setIsAddingVaccine] = useState(false);
    const [vaccineSubTab, setVaccineSubTab] = useState('vaccines'); // 'vaccines' o 'deworming'
    const [vaccineData, setVaccineData] = useState({
        vaccine_name: '',
        vaccine_type: '',
        batch_number: '',
        dose_number: '',
        administration_date: new Date().toISOString().split('T')[0],
        administration_route: 'Subcutánea',
        administration_site: '',
        next_due_date: '',
        veterinarian_id: '',
        veterinarian_license: '',
        price: '',
        notes: ''
    });

    // Formulario de Desparasitación
    const [deworming, setDeworming] = useState([]);
    const [isAddingDeworming, setIsAddingDeworming] = useState(false);
    const [dewormingData, setDewormingData] = useState({
        product_name: '',
        active_ingredient: '',
        batch_number: '',
        administration_date: new Date().toISOString().split('T')[0],
        administration_route: 'Oral',
        price: '',
        dose: '',
        weight_at_time: '',
        next_due_date: '',
        veterinarian_id: '',
        veterinarian_license: '',
        notes: ''
    });

    // Exámenes Complementarios
    const [laboratoryTests, setLaboratoryTests] = useState([]);
    const [isAddingTest, setIsAddingTest] = useState(false);
    const [testData, setTestData] = useState({
        test_type: 'hemograma',
        test_name: '',
        test_date: new Date().toISOString().split('T')[0],
        requested_date: new Date().toISOString().split('T')[0],
        reason: '',
        results_text: '',
        interpretation: '',
        laboratory_name: '',
        laboratory_contact: '',
        performed_by: '',
        veterinarian_id: '',
        veterinarian_license: '',
        price: '',
        status: 'completed',
        notes: ''
    });

    // Procedimientos Quirúrgicos
    const [surgicalProcedures, setSurgicalProcedures] = useState([]);
    const [isAddingSurgery, setIsAddingSurgery] = useState(false);
    const [surgeryData, setSurgeryData] = useState({
        procedure_name: '',
        procedure_type: 'elective',
        procedure_date: new Date().toISOString().split('T')[0],
        procedure_time: '',
        duration_minutes: '',
        anesthetic_protocol: '',
        pre_anesthetic_medication: '',
        induction_agent: '',
        maintenance_agent: '',
        anesthetic_duration_minutes: '',
        monitoring_notes: '',
        surgical_findings: '',
        complications: '',
        blood_loss_ml: '',
        post_op_medication: '',
        post_op_instructions: '',
        recovery_time_minutes: '',
        surgeon_id: '',
        surgeon_license: '',
        assistant_id: '',
        anesthetist_id: '',
        consent_signed: false,
        follow_up_date: '',
        follow_up_notes: '',
        price: '',
        notes: ''
    });

    // Consentimientos Informados
    const [informedConsents, setInformedConsents] = useState([]);
    const [isAddingConsent, setIsAddingConsent] = useState(false);
    const [consentData, setConsentData] = useState({
        consent_type: 'surgery',
        procedure_name: '',
        procedure_description: '',
        risks: '',
        benefits: '',
        alternatives: '',
        owner_name: '',
        owner_relationship: 'owner',
        owner_id_number: '',
        owner_phone: '',
        owner_email: '',
        owner_signature: '',
        veterinarian_id: '',
        veterinarian_license: '',
        veterinarian_signature: '',
        witness1_name: '',
        witness2_name: '',
        linked_surgery_id: '',
        expiration_date: '',
        notes: ''
    });
    const [ownerSignatureCanvasRef, setOwnerSignatureCanvasRef] = useState(null);
    const [vetSignatureCanvasRef, setVetSignatureCanvasRef] = useState(null);
    const [isSigningOwner, setIsSigningOwner] = useState(false);
    const [isSigningVet, setIsSigningVet] = useState(false);
    const [hasOwnerSignature, setHasOwnerSignature] = useState(false);
    const [hasVetSignature, setHasVetSignature] = useState(false);

    // Alertas Médicas
    const [medicalAlerts, setMedicalAlerts] = useState([
        'Alérgico a la Penicilina',
        'Cirugía de cadera previa (2023)'
    ]);
    const [isEditingAlerts, setIsEditingAlerts] = useState(false);
    const [newAlert, setNewAlert] = useState('');
    const [editingAlertIndex, setEditingAlertIndex] = useState(null);
    const [editingAlertText, setEditingAlertText] = useState('');

    // Signos Vitales
    const [vitals, setVitals] = useState({
        weight: '12.5',
        temp: '38.2',
        heart_rate: '85'
    });
    const [isEditingVitals, setIsEditingVitals] = useState(false);

    // Antecedentes Médicos
    const [medicalHistory, setMedicalHistory] = useState([]);
    const [isAddingHistory, setIsAddingHistory] = useState(false);
    const [historyData, setHistoryData] = useState({
        history_type: 'previous_illness',
        custom_type: '', // Tipo personalizado cuando se selecciona "otro"
        description: '',
        date_occurred: '',
        medication_name: '',
        medication_dose: '',
        medication_frequency: '',
        adverse_reaction_details: '',
        notes: ''
    });

    // Función para validar si hay datos reales en el formulario
    const hasFormData = (formKey, data) => {
        if (!data) return false;
        
        switch (formKey) {
            case 'soap':
                // Validar si hay al menos un campo importante lleno
                return !!(data.subjective || data.objective || data.analysis || data.plan || 
                         data.consultation_reason || data.symptom_onset || data.current_symptoms);
            case 'vaccine':
                // Validar si hay datos reales ingresados (no valores por defecto)
                return !!(data.vaccine_name?.trim() || 
                         data.vaccine_type?.trim() || 
                         data.batch_number?.trim() ||
                         data.dose_number?.trim() ||
                         data.administration_site?.trim() ||
                         data.notes?.trim() ||
                         data.price?.trim());
            case 'deworming':
                // Validar si hay datos reales ingresados (no valores por defecto)
                return !!(data.product_name?.trim() || 
                         data.active_ingredient?.trim() || 
                         data.batch_number?.trim() ||
                         data.dose?.trim() ||
                         data.weight_at_time?.trim() ||
                         data.notes?.trim() ||
                         data.price?.trim());
            case 'test':
                // Validar si hay datos reales ingresados (no valores por defecto)
                return !!(data.test_name?.trim() || 
                         data.reason?.trim() ||
                         data.results_text?.trim() ||
                         data.interpretation?.trim() ||
                         data.laboratory_name?.trim() ||
                         data.performed_by?.trim() ||
                         data.notes?.trim() ||
                         data.price?.trim());
            case 'surgery': {
                // Validar si hay datos reales ingresados (no valores por defecto)
                // No considerar procedure_type si es 'elective' (valor por defecto)
                // No considerar procedure_date si es la fecha actual (valor por defecto)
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
                // Validar si hay datos reales ingresados (no valores por defecto)
                // No considerar consent_type si es 'surgery' (valor por defecto)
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
                // Validar si hay datos reales (descripción, tipo personalizado, o campos de medicación)
                return !!(data.description?.trim() || 
                         data.custom_type?.trim() || 
                         data.medication_name?.trim() || 
                         data.adverse_reaction_details?.trim() ||
                         data.notes?.trim());
            default:
                return false;
        }
    };

    // Funciones helper para limpiar los formularios
    const resetSoapForm = () => {
        setSoapData({
            subjective: '',
            symptom_onset: '',
            symptom_evolution: '',
            current_symptoms: '',
            feeding: '',
            water_intake: '',
            exercise: '',
            behavior: '',
            environment: '',
            travel_history: '',
            objective: '',
            weight: '',
            temp: '',
            heart_rate: '',
            respiratory_rate: '',
            mucous_membranes: '',
            capillary_refill_time: '',
            abdominal_palpation: '',
            cardiopulmonary_exam: '',
            skin_coat: '',
            lymph_nodes: '',
            pain_mobility: '',
            analysis: '',
            presumptive_diagnosis: '',
            differential_diagnosis: '',
            definitive_diagnosis: '',
            plan: '',
            consultation_reason: '',
            veterinarian_id: '',
            veterinarian_license: '',
            digital_signature: ''
        });
        setSoapFiles([]);
        setHasSignature(false);
        setIsSigning(false);
        // Limpiar canvas de firma
        if (signatureCanvasRef.current) {
            const ctx = signatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, signatureCanvasRef.current.width, signatureCanvasRef.current.height);
        }
    };

    const resetVaccineForm = () => {
        setVaccineData({
            vaccine_name: '',
            vaccine_type: '',
            batch_number: '',
            dose_number: '',
            administration_date: new Date().toISOString().split('T')[0],
            administration_route: 'Subcutánea',
            administration_site: '',
            next_due_date: '',
            veterinarian_id: '',
            veterinarian_license: '',
            price: '',
            notes: ''
        });
        setAddVaccineToCatalog(false);
    };

    const resetDewormingForm = () => {
        setDewormingData({
            product_name: '',
            active_ingredient: '',
            batch_number: '',
            administration_date: new Date().toISOString().split('T')[0],
            administration_route: 'Oral',
            price: '',
            dose: '',
            weight_at_time: '',
            next_due_date: '',
            veterinarian_id: '',
            veterinarian_license: '',
            notes: ''
        });
        setAddMedicationToCatalog(false);
    };

    const resetTestForm = () => {
        setTestData({
            test_type: 'hemograma',
            test_name: '',
            test_date: new Date().toISOString().split('T')[0],
            requested_date: new Date().toISOString().split('T')[0],
            reason: '',
            results_text: '',
            interpretation: '',
            laboratory_name: '',
            laboratory_contact: '',
            performed_by: '',
            veterinarian_id: '',
            veterinarian_license: '',
            price: '',
            status: 'completed',
            notes: ''
        });
    };

    const resetSurgeryForm = () => {
        setSurgeryData({
            procedure_name: '',
            procedure_type: 'elective',
            procedure_date: new Date().toISOString().split('T')[0],
            procedure_time: '',
            duration_minutes: '',
            anesthetic_protocol: '',
            pre_anesthetic_medication: '',
            induction_agent: '',
            maintenance_agent: '',
            anesthetic_duration_minutes: '',
            monitoring_notes: '',
            surgical_findings: '',
            complications: '',
            blood_loss_ml: '',
            post_op_medication: '',
            post_op_instructions: '',
            recovery_time_minutes: '',
            surgeon_id: '',
            surgeon_license: '',
            assistant_id: '',
            anesthetist_id: '',
            consent_signed: false,
            follow_up_date: '',
            follow_up_notes: '',
            price: '',
            notes: ''
        });
    };

    const resetConsentForm = () => {
        setConsentData({
            consent_type: 'surgery',
            procedure_name: '',
            procedure_description: '',
            risks: '',
            benefits: '',
            alternatives: '',
            owner_name: '',
            owner_relationship: 'owner',
            owner_id_number: '',
            owner_phone: '',
            owner_email: '',
            owner_signature: '',
            veterinarian_id: '',
            veterinarian_license: '',
            veterinarian_signature: '',
            witness1_name: '',
            witness2_name: '',
            linked_surgery_id: '',
            expiration_date: '',
            notes: ''
        });
        setHasOwnerSignature(false);
        setHasVetSignature(false);
        setIsSigningOwner(false);
        setIsSigningVet(false);
        // Limpiar canvas de firmas
        if (ownerSignatureCanvasRef.current) {
            const ctx = ownerSignatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, ownerSignatureCanvasRef.current.width, ownerSignatureCanvasRef.current.height);
        }
        if (vetSignatureCanvasRef.current) {
            const ctx = vetSignatureCanvasRef.current.getContext('2d');
            ctx.clearRect(0, 0, vetSignatureCanvasRef.current.width, vetSignatureCanvasRef.current.height);
        }
    };

    // Funciones helper para guardar/cargar formularios en localStorage
    const saveFormData = (formKey, data) => {
        if (!patient?.id) return;
        
        // Solo guardar si hay datos reales en el formulario
        if (!hasFormData(formKey, data)) {
            // Si no hay datos, eliminar cualquier sesión guardada previa
            const key = `foxy_form_${formKey}_${patient.id}`;
            const existing = localStorage.getItem(key);
            if (existing) {
                localStorage.removeItem(key);
                window.dispatchEvent(new Event('foxy:form-saved'));
            }
            return;
        }
        
        try {
            const key = `foxy_form_${formKey}_${patient.id}`;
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

    const loadFormData = (formKey) => {
        if (!patient?.id) return null;
        try {
            const key = `foxy_form_${formKey}_${patient.id}`;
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

    const clearFormData = (formKey) => {
        if (!patient?.id) return;
        try {
            const key = `foxy_form_${formKey}_${patient.id}`;
            localStorage.removeItem(key);
        } catch (error) {
            logger.warn('Error limpiando formulario de localStorage:', error);
        }
    };

    // Hook personalizado para debounce (debe estar dentro del componente)
    const useDebounce = (value, delay) => {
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

    useEffect(() => {
        if (isOpen && patient && patient.id) {
            logger.debug('🔄 Cargando datos del paciente:', patient.id, patient.name);
            logger.debug('📋 Iniciando carga de catálogos...');
            fetchClinicalHistory();
            fetchStaff();
            fetchMedicalHistory();
            fetchVaccines();
            fetchDeworming();
            fetchLaboratoryTests();
            fetchSurgicalProcedures();
            fetchInformedConsents();
            fetchVaccinesCatalog();
            fetchMedicationsCatalog();
            // Resetear sub-tabs cuando se abre el expediente
            setHistorySubTab('clinical');
            setVaccineSubTab('vaccines');
            
            // Si hay una pestaña inicial especificada (desde sesión guardada), abrirla
            if (initialFormTab) {
                logger.debug('📋 Abriendo formulario guardado:', initialFormTab);
                setActiveTab(initialFormTab);
                // Abrir el formulario correspondiente según el tipo
                setTimeout(() => {
                    if (initialFormTab === 'soap') {
                        setIsAddingNote(true);
                    } else if (initialFormTab === 'vaccines') {
                        // Verificar si hay datos guardados de deworming para determinar el subtab
                        const savedDeworming = loadFormData('deworming');
                        const savedVaccine = loadFormData('vaccine');
                        
                        // Si hay datos de deworming pero no de vacuna, abrir deworming
                        if (savedDeworming && savedDeworming.product_name && (!savedVaccine || !savedVaccine.vaccine_name)) {
                            setVaccineSubTab('deworming');
                            setIsAddingDeworming(true);
                        } else {
                            setIsAddingVaccine(true);
                        }
                    } else if (initialFormTab === 'laboratory') {
                        setIsAddingTest(true);
                    } else if (initialFormTab === 'surgery') {
                        setIsAddingSurgery(true);
                    } else if (initialFormTab === 'consents') {
                        setIsAddingConsent(true);
                    }
                }, 500);
            }
        } else {
            // Limpiar datos cuando se cierra el modal
            setVaccines([]);
            setDeworming([]);
        }
    }, [isOpen, patient?.id, initialFormTab]);

    // Manejar continuación de sesión desde el banner
    const handleContinueFromBanner = (session) => {
        logger.debug('🔄 Continuando sesión desde banner:', session);
        
        // Manejar 'medical-history' primero porque necesita cambiar tanto activeTab como historySubTab
        if (session.formType === 'medical-history') {
            setActiveTab('history');
            setHistorySubTab('medical-history');
            setIsAddingHistory(true);
            // Cargar datos guardados inmediatamente
            setTimeout(() => {
                const saved = loadFormData('medical-history');
                if (saved) {
                    logger.debug('📥 Cargando datos guardados de antecedente médico desde banner');
                    setHistoryData(saved);
                }
            }, 300);
            return;
        }
        
        const formTabMap = {
            soap: 'soap',
            vaccine: 'vaccines',
            deworming: 'vaccines',
            test: 'laboratory',
            surgery: 'surgery',
            consent: 'consents'
        };
        
        const tab = formTabMap[session.formType] || null;
        if (tab) {
            setActiveTab(tab);
            // Abrir el formulario correspondiente y cargar datos guardados
            setTimeout(() => {
                if (session.formType === 'soap') {
                    setActiveTab('soap');
                    // Cargar datos guardados inmediatamente
                    const saved = loadFormData('soap');
                    if (saved) {
                        logger.debug('📥 Cargando datos guardados de SOAP desde banner');
                        setSoapData(saved);
                        // Restaurar firma si existe
                        if (saved.digital_signature) {
                            setHasSignature(true);
                            setTimeout(() => {
                                if (signatureCanvasRef.current && saved.digital_signature) {
                                    const img = new Image();
                                    img.onload = () => {
                                        const ctx = signatureCanvasRef.current.getContext('2d');
                                        ctx.clearRect(0, 0, signatureCanvasRef.current.width, signatureCanvasRef.current.height);
                                        ctx.drawImage(img, 0, 0);
                                    };
                                    img.src = saved.digital_signature;
                                }
                            }, 500);
                        }
                    }
                } else if (session.formType === 'vaccine') {
                    setVaccineSubTab('vaccines');
                    setIsAddingVaccine(true);
                    // Cargar datos guardados inmediatamente
                    const saved = loadFormData('vaccine');
                    if (saved) {
                        logger.debug('📥 Cargando datos guardados de vacuna desde banner');
                        setVaccineData(saved);
                    }
                } else if (session.formType === 'deworming') {
                    setVaccineSubTab('deworming');
                    setIsAddingDeworming(true);
                    // Cargar datos guardados inmediatamente
                    const saved = loadFormData('deworming');
                    if (saved) {
                        logger.debug('📥 Cargando datos guardados de desparasitación desde banner');
                        setDewormingData(saved);
                    }
                } else if (session.formType === 'test') {
                    setIsAddingTest(true);
                    // Cargar datos guardados inmediatamente
                    const saved = loadFormData('test');
                    if (saved) {
                        logger.debug('📥 Cargando datos guardados de examen desde banner');
                        setTestData(saved);
                    }
                } else if (session.formType === 'surgery') {
                    setIsAddingSurgery(true);
                    // Cargar datos guardados inmediatamente
                    const saved = loadFormData('surgery');
                    if (saved) {
                        logger.debug('📥 Cargando datos guardados de procedimiento desde banner');
                        setSurgeryData(saved);
                    }
                } else if (session.formType === 'consent') {
                    setIsAddingConsent(true);
                    // Cargar datos guardados inmediatamente
                    const saved = loadFormData('consent');
                    if (saved) {
                        logger.debug('📥 Cargando datos guardados de consentimiento desde banner');
                        setConsentData(saved);
                        // Restaurar firmas si existen
                        if (saved.owner_signature) {
                            setHasOwnerSignature(true);
                        }
                        if (saved.veterinarian_signature) {
                            setHasVetSignature(true);
                        }
                    }
                }
            }, 300);
        }
    };

    // Inicializar canvas de firmas cuando se abre el formulario de consentimiento
    useEffect(() => {
        if (isAddingConsent) {
            // Pequeño delay para asegurar que el DOM esté listo
            setTimeout(() => {
                // Inicializar canvas de firma del propietario
                const ownerCanvas = document.getElementById('owner-signature-canvas');
                if (ownerCanvas) {
                    const ctx = ownerCanvas.getContext('2d');
                    ctx.strokeStyle = '#2C6E91';
                    ctx.lineWidth = 2;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    setOwnerSignatureCanvasRef(ownerCanvas);
                }

                // Inicializar canvas de firma del veterinario
                const vetCanvas = document.getElementById('vet-signature-canvas');
                if (vetCanvas) {
                    const ctx = vetCanvas.getContext('2d');
                    ctx.strokeStyle = '#2C6E91';
                    ctx.lineWidth = 2;
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    setVetSignatureCanvasRef(vetCanvas);
                }
            }, 100);
        }
    }, [isAddingConsent]);

    // Debug: Verificar estado de vacunas y desparasitaciones
    useEffect(() => {
        if (isOpen && patient) {
            logger.debug('📊 Estado actual:', {
                vaccines: vaccines.length,
                deworming: deworming.length,
                patientId: patient.id,
                patientName: patient.name
            });
        }
    }, [vaccines, deworming, isOpen, patient]);

    const fetchVaccinesCatalog = async () => {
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
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116' ||
                    error.code === 'PGRST301' ||
                    error.message.includes('permission denied') ||
                    error.message.includes('new row violates row-level security')) {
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
    };

    const fetchMedicationsCatalog = async () => {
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
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116' ||
                    error.code === 'PGRST301' ||
                    error.message.includes('permission denied') ||
                    error.message.includes('new row violates row-level security')) {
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
    };

    // Opciones para FoxyCombobox de vacunas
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

    // Opciones para FoxyCombobox de medicamentos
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

    // Manejar selección de vacuna del catálogo - Memoizado para evitar recreaciones
    const handleVaccineSelect = useCallback((selectedValue) => {
        if (!selectedValue) {
            setVaccineData({ ...vaccineData, vaccine_name: '' });
            setAddVaccineToCatalog(false);
            return;
        }

        const selectedVaccine = vaccinesCatalog.find(v => v && v.name === selectedValue);
        if (selectedVaccine) {
            // Es del catálogo, auto-completar datos
            setVaccineData({
                ...vaccineData,
                vaccine_name: selectedVaccine.name,
                vaccine_type: selectedVaccine.vaccine_type || '',
                administration_route: selectedVaccine.administration_route || 'Subcutánea',
                typical_dose: selectedVaccine.typical_dose || ''
            });
            setAddVaccineToCatalog(false); // No agregar si ya existe
        } else {
            // Valor personalizado - verificar si no existe en el catálogo
            const valueStr = String(selectedValue || '').trim();
            const existsInCatalog = vaccinesCatalog.some(v => 
                v && v.name && v.name.toLowerCase() === valueStr.toLowerCase()
            );
            setVaccineData({
                ...vaccineData,
                vaccine_name: valueStr
            });
            setAddVaccineToCatalog(!existsInCatalog && valueStr !== ''); // Permitir agregar si no existe
        }
    }, [vaccinesCatalog, vaccineData]);

    // Manejar selección de medicamento del catálogo
    const handleMedicationSelect = useCallback((selectedValue) => {
        if (!selectedValue) {
            setDewormingData({ ...dewormingData, product_name: '' });
            setAddMedicationToCatalog(false);
            return;
        }

        const selectedMedication = medicationsCatalog.find(m => m && m.name === selectedValue);
        if (selectedMedication) {
            // Es del catálogo, auto-completar datos
            setDewormingData({
                ...dewormingData,
                product_name: selectedMedication.name,
                active_ingredient: selectedMedication.active_ingredient || '',
                administration_route: selectedMedication.administration_route || 'Oral',
                dose: selectedMedication.typical_dose || ''
            });
            setAddMedicationToCatalog(false); // No agregar si ya existe
        } else {
            // Valor personalizado - verificar si no existe en el catálogo
            const valueStr = String(selectedValue || '').trim();
            const existsInCatalog = medicationsCatalog.some(m => 
                m && m.name && m.name.toLowerCase() === valueStr.toLowerCase()
            );
            setDewormingData({
                ...dewormingData,
                product_name: valueStr
            });
            setAddMedicationToCatalog(!existsInCatalog && valueStr !== ''); // Permitir agregar si no existe
        }
    }, [medicationsCatalog, dewormingData]);

    // Agregar vacuna al catálogo
    const addVaccineToCatalogFunc = async () => {
        if (!vaccineData.vaccine_name || !vaccineData.vaccine_type) {
            showError('Por favor completa al menos el nombre y tipo de vacuna para agregarla al catálogo.');
            return false;
        }

        try {
            const { data, error } = await supabase
                .from('vaccines_catalog')
                .insert([{
                    name: vaccineData.vaccine_name,
                    vaccine_type: vaccineData.vaccine_type,
                    species: [], // Se puede completar después
                    administration_route: vaccineData.administration_route || 'Subcutánea',
                    typical_dose: vaccineData.typical_dose || null,
                    frequency_days: null,
                    is_active: true
                }])
                .select('*')
                .single();

            if (error) {
                if (error.code === '23505') { // Unique violation
                    alert('Esta vacuna ya existe en el catálogo.');
                } else {
                    throw error;
                }
                return false;
            }

            // Actualizar el catálogo local
            setVaccinesCatalog([...vaccinesCatalog, data]);
            return true;
        } catch (error) {
            showError('Error al agregar vacuna al catálogo: ' + error.message);
            return false;
        }
    };

    // Agregar medicamento al catálogo
    const addMedicationToCatalogFunc = async () => {
        if (!dewormingData.product_name || !dewormingData.active_ingredient) {
            alert('Por favor completa al menos el nombre y principio activo para agregarlo al catálogo.');
            return false;
        }

        try {
            const { data, error } = await supabase
                .from('medications_catalog')
                .insert([{
                    name: dewormingData.product_name,
                    active_ingredient: dewormingData.active_ingredient,
                    active_ingredients: dewormingData.active_ingredient ? [dewormingData.active_ingredient] : [],
                    species: [], // Se puede completar después
                    administration_route: dewormingData.administration_route || 'Oral',
                    typical_dose: dewormingData.dose || null,
                    form: null,
                    is_active: true
                }])
                .select('*')
                .single();

            if (error) {
                if (error.code === '23505') { // Unique violation
                    showError('Este medicamento ya existe en el catálogo.');
                } else {
                    throw error;
                }
                return false;
            }

            // Actualizar el catálogo local
            setMedicationsCatalog([...medicationsCatalog, data]);
            return true;
        } catch (error) {
            alert('Error al agregar medicamento al catálogo: ' + error.message);
            return false;
        }
    };

    const fetchVaccines = async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar vacunas');
            setVaccines([]);
            return;
        }
        
        try {
            const { data, error } = await supabase
                .from('vaccinations')
                .select('*')
                .eq('patient_id', patient.id)
                .order('administration_date', { ascending: false });
            
            if (error) {
                // Si la tabla no existe, no es crítico
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116') {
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
    };

    const fetchDeworming = async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar desparasitaciones');
            setDeworming([]);
            return;
        }
        
        try {
            const { data, error } = await supabase
                .from('deworming')
                .select('*')
                .eq('patient_id', patient.id)
                .order('administration_date', { ascending: false });
            
            if (error) {
                // Si la tabla no existe, no es crítico
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116') {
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
    };

    const fetchMedicalHistory = async () => {
        try {
            const { data, error } = await supabase
                .from('patient_medical_history')
                .select('*')
                .eq('patient_id', patient.id)
                .order('date_occurred', { ascending: false });
            
            if (error) throw error;
            setMedicalHistory(data || []);
        } catch (error) {
            logger.error('Error cargando historial médico:', error.message);
            setMedicalHistory([]);
        }
    };

    const handleSaveMedicalHistory = async (e) => {
        e.preventDefault();
        
        // Validar que si es "otro", se haya especificado el tipo personalizado
        if (historyData.history_type === 'other' && !historyData.custom_type?.trim()) {
            showError('Por favor, especifica el tipo de antecedente cuando seleccionas "Otro".');
            return;
        }
        
        try {
            // Si es "otro", incluir el tipo personalizado en las notas con un formato especial
            let notes = historyData.notes || '';
            if (historyData.history_type === 'other' && historyData.custom_type?.trim()) {
                notes = `[Tipo personalizado: ${historyData.custom_type}]${notes ? '\n\n' + notes : ''}`;
            }
            
            const { data, error } = await supabase
                .from('patient_medical_history')
                .insert([{
                    patient_id: patient.id,
                    history_type: historyData.history_type,
                    description: historyData.description,
                    date_occurred: historyData.date_occurred || null,
                    medication_name: historyData.medication_name || null,
                    medication_dose: historyData.medication_dose || null,
                    medication_frequency: historyData.medication_frequency || null,
                    adverse_reaction_details: historyData.adverse_reaction_details || null,
                    notes: notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            setMedicalHistory([data, ...medicalHistory]);
            setHistoryData({
                history_type: 'previous_illness',
                custom_type: '',
                description: '',
                date_occurred: '',
                medication_name: '',
                medication_dose: '',
                medication_frequency: '',
                adverse_reaction_details: '',
                notes: ''
            });
            setIsAddingHistory(false);
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('medical-history');
            // Disparar evento para actualizar el banner
            window.dispatchEvent(new Event('foxy:form-saved'));
            alert('Antecedente médico guardado correctamente.');
        } catch (error) {
            showError('Error al guardar antecedente médico: ' + error.message);
        }
    };

    // Guardado automático del formulario de Antecedentes Médicos
    const debouncedHistoryData = useDebounce(historyData, 1000);
    useEffect(() => {
        if (isAddingHistory && patient?.id) {
            // Solo guardar si hay datos reales
            if (hasFormData('medical-history', debouncedHistoryData)) {
                saveFormData('medical-history', debouncedHistoryData);
            }
            // NO limpiar datos cuando no hay datos - mantener la sesión guardada hasta que el usuario la complete o elimine
        }
    }, [debouncedHistoryData, isAddingHistory, patient?.id]);

    // Función para iniciar un nuevo antecedente (limpia el formulario)
    const handleStartNewHistory = () => {
        // Limpiar el formulario antes de abrir
        setHistoryData({
            history_type: 'previous_illness',
            custom_type: '',
            description: '',
            date_occurred: '',
            medication_name: '',
            medication_dose: '',
            medication_frequency: '',
            adverse_reaction_details: '',
            notes: ''
        });
        // Limpiar cualquier sesión guardada previa
        clearFormData('medical-history');
        // Abrir el formulario
        setIsAddingHistory(true);
    };

    const fetchStaff = async () => {
        try {
            if (!tenantId) {
                logger.warn('⚠️ No hay tenantId disponible');
                setStaffMembers([]);
                return;
            }
            
            logger.debug('🔍 Iniciando carga de staff para tenant:', tenantId);
            
            // Usar getTenantQuery para filtrar por tenant_id y role
            let { data, error } = await getTenantQuery('staff', tenantId)
                .select('id, name, role, specialty, status, license_number, license')
                .eq('role', 'Veterinario')
                .order('name');
            
            logger.debug('📊 Resultado inicial:', { data, error });
            
            // Si hay error, intentar sin filtro de role para ver qué hay
            if (error) {
                logger.warn('⚠️ Error con filtro de role, intentando sin filtro:', error.message);
                const retry = await getTenantQuery('staff', tenantId)
                    .select('id, name, role, specialty, status, license_number, license')
                    .order('name');
                logger.debug('📊 Resultado sin filtro:', { data: retry.data, error: retry.error });
                
                if (retry.error) {
                    throw retry.error;
                }
                
                // Filtrar manualmente por role (incluyendo "Veterinario / administrador")
                data = retry.data?.filter(s => {
                    const roleLower = s.role?.toLowerCase();
                    return roleLower === 'veterinario' || 
                           roleLower === 'veterinario / administrador' ||
                           roleLower === 'veterinario/administrador';
                }) || [];
                logger.debug('📊 Datos filtrados manualmente:', data);
            }
            
            if (error && !data) throw error;
            
            // Filtrar por status si existe, sino usar todos
            const filteredData = data?.filter(s => {
                if (!s.status) return true;
                const statusLower = s.status.toLowerCase();
                return statusLower === 'activo' || statusLower === 'active';
            }) || data || [];
            
            logger.debug('✅ Staff cargado:', filteredData.length, 'veterinarios para tenant', tenantId, filteredData);
            setStaffMembers(filteredData);
            
            if (filteredData.length === 0) {
                logger.warn('⚠️ No se encontraron veterinarios en la base de datos para este tenant');
            }
        } catch (error) {
            logger.error('❌ Error cargando veterinarios:', error);
            logger.error('❌ Detalles del error:', {
                message: error.message,
                details: error.details,
                hint: error.hint,
                code: error.code
            });
            setStaffMembers([]);
        }
    };

    const fetchClinicalHistory = async () => {
        if (!tenantId) return;
        
        try {
            setLoading(true);
            // 1) Traer citas - Optimizado: solo campos necesarios
            const { data: appointmentsData, error: appointmentsError } = await getTenantQuery('appointments', tenantId)
                .select('id, pet_name, date, time, type, status, created_at')
                .eq('pet_name', patient.name)
                .order('date', { ascending: false });

            if (appointmentsError) throw appointmentsError;

            // 2) Traer notas clínicas (SOAP) por paciente - Optimizado: solo campos necesarios
            const { data: notesData, error: notesError } = await supabase
                .from('clinical_notes')
                .select('id, patient_id, subjective, objective, analysis, plan, created_at')
                .eq('patient_id', patient.id)
                .order('created_at', { ascending: false });

            // Si la tabla no existe aún, no rompemos el flujo (se crea con el script SQL)
            if (notesError && !String(notesError.message || '').includes('Could not find the table')) {
                throw notesError;
            }

            const mappedNotes = (notesData || []).map((n) => ({
                id: n.id,
                date: n.created_at ? new Date(n.created_at).toISOString().split('T')[0] : '',
                time: n.created_at ? new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
                type: 'Evolución Médica (SOAP)',
                status: 'Completada',
                notes: `S: ${n.subjective || ''}\nO: ${n.objective || ''}\nA: ${n.analysis || ''}\nP: ${n.plan || ''}`,
                fullData: n // Guardar los datos completos para el modal
            }));

            // Unificar historial: notas + citas
            setHistory([...(mappedNotes || []), ...(appointmentsData || [])]);
        } catch (error) {
            logger.error('Error fetching clinical history:', error.message);
        } finally {
            setLoading(false);
        }
    };

    // Funciones para manejar la firma digital
    const handleSignatureStart = (e) => {
        e.preventDefault();
        if (!signatureCanvasRef.current) return;
        
        const canvas = signatureCanvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        
        const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
        const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
        
        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsSigning(true);
    };

    const handleSignatureMove = (e) => {
        if (!isSigning || !signatureCanvasRef.current) return;
        e.preventDefault();
        
        const canvas = signatureCanvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const ctx = canvas.getContext('2d');
        
        const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
        const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
        
        ctx.lineTo(x, y);
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    };

    const handleSignatureEnd = () => {
        if (!signatureCanvasRef.current) return;
        setIsSigning(false);
        const dataURL = signatureCanvasRef.current.toDataURL('image/png');
        setSoapData({ ...soapData, digital_signature: dataURL });
        setHasSignature(true);
    };

    const clearSignature = () => {
        if (!signatureCanvasRef.current) return;
        const ctx = signatureCanvasRef.current.getContext('2d');
        ctx.clearRect(0, 0, signatureCanvasRef.current.width, signatureCanvasRef.current.height);
        setSoapData({ ...soapData, digital_signature: '' });
        setHasSignature(false);
    };

    // Inicializar canvas cuando se monta o cuando se abre la pestaña SOAP
    useEffect(() => {
        if (signatureCanvasRef.current && (isAddingNote || activeTab === 'soap')) {
            const canvas = signatureCanvasRef.current;
            const ctx = canvas.getContext('2d');
            ctx.strokeStyle = '#1E293B';
            ctx.lineWidth = 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
        }
    }, [isAddingNote, activeTab, isSigning]);

    const handleSaveNote = async (e) => {
        e.preventDefault();
        try {
            // Guardar en BD (tabla clinical_notes)
            const { data, error } = await supabase
                .from('clinical_notes')
                .insert([{
                    patient_id: patient.id,
                    subjective: soapData.subjective,
                    objective: soapData.objective,
                    analysis: soapData.analysis,
                    plan: soapData.plan,
                    consultation_reason: soapData.consultation_reason || null,
                    veterinarian_id: soapData.veterinarian_id || null,
                    veterinarian_license: soapData.veterinarian_license || null,
                    digital_signature: soapData.digital_signature || null,
                    vitals: {
                        weight: soapData.weight || null,
                        temp: soapData.temp || null,
                        heart_rate: soapData.heart_rate || null,
                        respiratory_rate: soapData.respiratory_rate || null,
                        mucous_membranes: soapData.mucous_membranes || null,
                        capillary_refill_time: soapData.capillary_refill_time || null,
                        abdominal_palpation: soapData.abdominal_palpation || null,
                        cardiopulmonary_exam: soapData.cardiopulmonary_exam || null,
                        skin_coat: soapData.skin_coat || null,
                        lymph_nodes: soapData.lymph_nodes || null,
                        pain_mobility: soapData.pain_mobility || null
                    },
                    anamnesis: {
                        symptom_onset: soapData.symptom_onset || null,
                        symptom_evolution: soapData.symptom_evolution || null,
                        current_symptoms: soapData.current_symptoms || null,
                        feeding: soapData.feeding || null,
                        water_intake: soapData.water_intake || null,
                        exercise: soapData.exercise || null,
                        behavior: soapData.behavior || null,
                        environment: soapData.environment || null,
                        travel_history: soapData.travel_history || null
                    },
                    diagnosis: {
                        presumptive_diagnosis: soapData.presumptive_diagnosis || null,
                        differential_diagnosis: soapData.differential_diagnosis || null,
                        definitive_diagnosis: soapData.definitive_diagnosis || null
                    }
                }])
                .select('*')
                .single();

            if (error) throw error;

            // Subir adjuntos (opcional)
            if (soapFiles.length > 0) {
                for (const file of soapFiles) {
                    const uploaded = await uploadPatientFile({ patientId: patient.id, file, prefix: 'soap' });
                    await supabase.from('media_attachments').insert([{
                        patient_id: patient.id,
                        clinical_note_id: data.id,
                        type: file.type?.startsWith('image/') ? 'image' : 'file',
                        file_path: uploaded.path,
                        file_name: file.name,
                        mime_type: file.type || null
                    }]);
                }
            }

            const newRecord = {
                id: data.id,
                date: data.created_at ? new Date(data.created_at).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
                time: data.created_at ? new Date(data.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                type: 'Evolución Médica (SOAP)',
                status: 'Completada',
                notes: `S: ${soapData.subjective}\nO: ${soapData.objective}\nA: ${soapData.analysis}\nP: ${soapData.plan}`
            };

            setHistory([newRecord, ...history]);
            showSuccess(soapFiles.length > 0 ? 'Nota SOAP y adjuntos guardados.' : 'Nota SOAP guardada en historial.');
        } catch (error) {
            alert('Error al guardar nota SOAP: ' + error.message);
            return;
        }

        // Limpiar formulario tras guardar
        resetSoapForm();
        setIsAddingNote(false);
        setActiveTab('history'); // Ir al historial para ver el cambio
        // Limpiar datos guardados después de guardar exitosamente
        clearFormData('soap');
        // Disparar evento para actualizar el banner
        window.dispatchEvent(new Event('foxy:form-saved'));
    };

    // Guardado automático del formulario SOAP
    const debouncedSoapData = useDebounce(soapData, 1000); // Guardar después de 1 segundo sin cambios
    useEffect(() => {
        // Guardar cuando estás en la pestaña 'soap' o cuando isAddingNote es true
        if ((activeTab === 'soap' || isAddingNote) && patient?.id) {
            // Solo guardar si hay datos reales
            if (hasFormData('soap', debouncedSoapData)) {
                saveFormData('soap', debouncedSoapData);
            } else {
                // Si no hay datos, eliminar sesión guardada
                clearFormData('soap');
            }
        }
    }, [debouncedSoapData, activeTab, isAddingNote, patient?.id]);

    // Limpiar formulario SOAP cuando sales de la pestaña 'soap'
    useEffect(() => {
        if (activeTab !== 'soap' && !isAddingNote) {
            // Limpiar el formulario cuando sales de la pestaña SOAP
            resetSoapForm();
        }
    }, [activeTab, isAddingNote]);

    const handleSaveVaccine = async (e) => {
        e.preventDefault();
        try {
            // Si se marcó para agregar al catálogo, agregarlo primero
            if (addVaccineToCatalog) {
                const added = await addVaccineToCatalogFunc();
                if (added) {
                    showSuccess('Vacuna agregada al catálogo correctamente.');
                }
            }

            const { data, error } = await supabase
                .from('vaccinations')
                .insert([{
                    patient_id: patient.id,
                    vaccine_name: vaccineData.vaccine_name,
                    vaccine_type: vaccineData.vaccine_type || null,
                    batch_number: vaccineData.batch_number || null,
                    dose_number: vaccineData.dose_number ? parseInt(vaccineData.dose_number) : null,
                    administration_date: vaccineData.administration_date,
                    administration_route: vaccineData.administration_route,
                    administration_site: vaccineData.administration_site || null,
                    next_due_date: vaccineData.next_due_date || null,
                    veterinarian_id: vaccineData.veterinarian_id || null,
                    veterinarian_license: vaccineData.veterinarian_license || null,
                    notes: vaccineData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            // Recargar todas las vacunas desde la BD para asegurar consistencia
            await fetchVaccines();
            
            // Si hay precio, guardar en items pendientes de facturación
            if (vaccineData.price && parseFloat(vaccineData.price) > 0) {
                try {
                    await supabase
                        .from('pending_invoice_items')
                        .insert([{
                            patient_id: patient.id,
                            item_category: 'service',
                            source_table: 'vaccinations',
                            source_id: data.id,
                            item_name: `Vacunación: ${vaccineData.vaccine_name}${vaccineData.vaccine_type ? ` (${vaccineData.vaccine_type})` : ''}`,
                            item_description: `Vacuna administrada${vaccineData.batch_number ? ` - Lote: ${vaccineData.batch_number}` : ''}`,
                            quantity: 1,
                            unit_price: parseFloat(vaccineData.price),
                            total_price: parseFloat(vaccineData.price),
                            metadata: {
                                vaccine_name: vaccineData.vaccine_name,
                                vaccine_type: vaccineData.vaccine_type,
                                batch_number: vaccineData.batch_number,
                                administration_date: vaccineData.administration_date
                            },
                            status: 'pending'
                        }]);
                    // Disparar evento para actualizar el módulo de facturación
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                    // No bloqueamos el guardado de la vacuna si falla el item pendiente
                }
            }
            
            showSuccess('Vacuna registrada correctamente.');
            
            setVaccineData({
                vaccine_name: '',
                vaccine_type: '',
                batch_number: '',
                dose_number: '',
                administration_date: new Date().toISOString().split('T')[0],
                administration_route: 'Subcutánea',
                administration_site: '',
                next_due_date: '',
                veterinarian_id: '',
                veterinarian_license: '',
                price: '',
                notes: ''
            });
            setAddVaccineToCatalog(false);
            setIsAddingVaccine(false);
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('vaccine');
            window.dispatchEvent(new Event('foxy:form-saved'));
        } catch (error) {
            alert('Error al guardar vacuna: ' + error.message);
        }
    };

    // Guardado automático del formulario de Vacunas
    const debouncedVaccineData = useDebounce(vaccineData, 1000);
    useEffect(() => {
        if (isAddingVaccine && patient?.id) {
            // Solo guardar si hay datos reales
            if (hasFormData('vaccine', debouncedVaccineData)) {
                saveFormData('vaccine', debouncedVaccineData);
            } else {
                // Si no hay datos, eliminar sesión guardada
                clearFormData('vaccine');
            }
        }
    }, [debouncedVaccineData, isAddingVaccine, patient?.id]);

    // Limpiar formulario de Vacunas cuando se sale del módulo
    const prevIsAddingVaccine = useRef(isAddingVaccine);
    useEffect(() => {
        if (prevIsAddingVaccine.current && !isAddingVaccine && vaccineSubTab === 'vaccines') {
            // Verificar si hay sesión guardada válida antes de resetear
            const saved = loadFormData('vaccine');
            if (saved && !hasFormData('vaccine', saved)) {
                clearFormData('vaccine');
            }
            resetVaccineForm();
        }
        prevIsAddingVaccine.current = isAddingVaccine;
    }, [isAddingVaccine, vaccineSubTab]);

    const handleSaveDeworming = async (e) => {
        e.preventDefault();
        try {
            // Si se marcó para agregar al catálogo, agregarlo primero
            if (addMedicationToCatalog) {
                const added = await addMedicationToCatalogFunc();
                if (added) {
                    showSuccess('Medicamento agregado al catálogo correctamente.');
                }
            }

            const { data, error } = await supabase
                .from('deworming')
                .insert([{
                    patient_id: patient.id,
                    product_name: dewormingData.product_name,
                    active_ingredient: dewormingData.active_ingredient || null,
                    batch_number: dewormingData.batch_number || null,
                    administration_date: dewormingData.administration_date,
                    administration_route: dewormingData.administration_route,
                    dose: dewormingData.dose || null,
                    weight_at_time: dewormingData.weight_at_time ? parseFloat(dewormingData.weight_at_time) : null,
                    next_due_date: dewormingData.next_due_date || null,
                    veterinarian_id: dewormingData.veterinarian_id || null,
                    veterinarian_license: dewormingData.veterinarian_license || null,
                    notes: dewormingData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            // Recargar todas las desparasitaciones desde la BD para asegurar consistencia
            await fetchDeworming();
            
            // Si hay precio, guardar en items pendientes de facturación
            if (dewormingData.price && parseFloat(dewormingData.price) > 0) {
                try {
                    await supabase
                        .from('pending_invoice_items')
                        .insert([{
                            patient_id: patient.id,
                            item_category: 'medication',
                            source_table: 'deworming',
                            source_id: data.id,
                            item_name: `Desparasitación: ${dewormingData.product_name}${dewormingData.active_ingredient ? ` (${dewormingData.active_ingredient})` : ''}`,
                            item_description: `Desparasitación administrada${dewormingData.batch_number ? ` - Lote: ${dewormingData.batch_number}` : ''}`,
                            quantity: 1,
                            unit_price: parseFloat(dewormingData.price),
                            total_price: parseFloat(dewormingData.price),
                            metadata: {
                                product_name: dewormingData.product_name,
                                active_ingredient: dewormingData.active_ingredient,
                                batch_number: dewormingData.batch_number,
                                administration_date: dewormingData.administration_date
                            },
                            status: 'pending'
                        }]);
                    // Disparar evento para actualizar el módulo de facturación
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                    // No bloqueamos el guardado de la desparasitación si falla el item pendiente
                }
            }
            
            alert('Desparasitación registrada correctamente.');
            
            setDewormingData({
                product_name: '',
                active_ingredient: '',
                batch_number: '',
                administration_date: new Date().toISOString().split('T')[0],
                administration_route: 'Oral',
                dose: '',
                weight_at_time: '',
                next_due_date: '',
                veterinarian_id: '',
                veterinarian_license: '',
                notes: ''
            });
            setAddMedicationToCatalog(false);
            setIsAddingDeworming(false);
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('deworming');
            window.dispatchEvent(new Event('foxy:form-saved'));
        } catch (error) {
            showError('Error al guardar desparasitación: ' + error.message);
        }
    };

    // Guardado automático del formulario de Desparasitación
    const debouncedDewormingData = useDebounce(dewormingData, 1000);
    useEffect(() => {
        if (isAddingDeworming && patient?.id) {
            // Solo guardar si hay datos reales
            if (hasFormData('deworming', debouncedDewormingData)) {
                saveFormData('deworming', debouncedDewormingData);
            } else {
                // Si no hay datos, eliminar sesión guardada
                clearFormData('deworming');
            }
        }
    }, [debouncedDewormingData, isAddingDeworming, patient?.id]);

    // Limpiar formulario de Desparasitación cuando se sale del módulo
    const prevIsAddingDeworming = useRef(isAddingDeworming);
    useEffect(() => {
        if (prevIsAddingDeworming.current && !isAddingDeworming && vaccineSubTab === 'deworming') {
            // Verificar si hay sesión guardada válida antes de resetear
            const saved = loadFormData('deworming');
            if (saved && !hasFormData('deworming', saved)) {
                clearFormData('deworming');
            }
            resetDewormingForm();
        }
        prevIsAddingDeworming.current = isAddingDeworming;
    }, [isAddingDeworming, vaccineSubTab]);

    // Función auxiliar para obtener etiquetas de tipos de examen
    const getTestTypeLabel = (type) => {
        const labels = {
            'hemograma': 'Hemograma Completo',
            'quimica_sanguinea': 'Química Sanguínea',
            'urinálisis': 'Urinálisis',
            'coproparasitoscopico': 'Coproparasitoscópico',
            'radiografia': 'Radiografía',
            'ultrasonido': 'Ultrasonido',
            'serologia': 'Serología',
            'endoscopia': 'Endoscopía',
            'otro': 'Otro Examen'
        };
        return labels[type] || 'Examen Complementario';
    };

    // Cargar exámenes complementarios
    const fetchLaboratoryTests = async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar exámenes');
            return;
        }

        try {
            const { data, error } = await supabase
                .from('laboratory_tests')
                .select('*')
                .eq('patient_id', patient.id)
                .order('test_date', { ascending: false });

            if (error) {
                // Si la tabla no existe, mostrar mensaje útil
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116') {
                    logger.warn('⚠️ Tabla laboratory_tests no encontrada. Ejecuta el script SQL: supabase_laboratory_tests_schema.sql');
                    setLaboratoryTests([]);
                    return;
                }
                throw error;
            }
            logger.debug('✅ Exámenes complementarios cargados:', data?.length || 0, 'registros');
            setLaboratoryTests(data || []);
        } catch (error) {
            logger.error('❌ Error cargando exámenes complementarios:', error);
            setLaboratoryTests([]);
        }
    };

    // Guardar examen complementario
    const handleSaveTest = async (e) => {
        e.preventDefault();
        try {
            const { data, error } = await supabase
                .from('laboratory_tests')
                .insert([{
                    patient_id: patient.id,
                    test_type: testData.test_type,
                    test_name: testData.test_name || getTestTypeLabel(testData.test_type),
                    test_date: testData.test_date,
                    requested_date: testData.requested_date || testData.test_date,
                    reason: testData.reason || null,
                    results_text: testData.results_text || null,
                    interpretation: testData.interpretation || null,
                    laboratory_name: testData.laboratory_name || null,
                    laboratory_contact: testData.laboratory_contact || null,
                    performed_by: testData.performed_by || null,
                    veterinarian_id: testData.veterinarian_id || null,
                    veterinarian_license: testData.veterinarian_license || null,
                    status: testData.status || 'completed',
                    notes: testData.notes || null
                }])
                .select('*')
                .single();

            if (error) throw error;

            await fetchLaboratoryTests();
            
            // Si hay precio, guardar en items pendientes de facturación
            if (testData.price && parseFloat(testData.price) > 0) {
                try {
                    await insertWithTenant('pending_invoice_items', {
                        patient_id: patient.id,
                        item_category: 'laboratory_test',
                        source_table: 'laboratory_tests',
                        source_id: data.id,
                        item_name: `Examen: ${testData.test_name || getTestTypeLabel(testData.test_type)}`,
                        item_description: `Examen complementario${testData.laboratory_name ? ` - Laboratorio: ${testData.laboratory_name}` : ''}`,
                        quantity: 1,
                        unit_price: parseFloat(testData.price),
                        total_price: parseFloat(testData.price),
                        metadata: {
                            test_type: testData.test_type,
                            test_name: testData.test_name,
                            test_date: testData.test_date,
                            laboratory_name: testData.laboratory_name
                        },
                        status: 'pending'
                    }, tenantId);
                    // Disparar evento para actualizar el módulo de facturación
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                    // No bloqueamos el guardado del examen si falla el item pendiente
                }
            }
            
            showSuccess('Examen complementario registrado correctamente.');
            
            setTestData({
                test_type: 'hemograma',
                test_name: '',
                test_date: new Date().toISOString().split('T')[0],
                requested_date: new Date().toISOString().split('T')[0],
                reason: '',
                results_text: '',
                interpretation: '',
                laboratory_name: '',
                laboratory_contact: '',
                performed_by: '',
                veterinarian_id: '',
                veterinarian_license: '',
                price: '',
                status: 'completed',
                notes: ''
            });
            setIsAddingTest(false);
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('test');
            window.dispatchEvent(new Event('foxy:form-saved'));
        } catch (error) {
            showError('Error al guardar examen complementario: ' + error.message);
        }
    };

    // Guardado automático del formulario de Exámenes
    const debouncedTestData = useDebounce(testData, 1000);
    useEffect(() => {
        if (patient?.id) {
            if (isAddingTest) {
                // Solo guardar si hay datos reales
                if (hasFormData('test', debouncedTestData)) {
                    saveFormData('test', debouncedTestData);
                } else {
                    // Si no hay datos, eliminar sesión guardada
                    clearFormData('test');
                }
            } else {
                // Cuando se cierra el formulario, verificar si hay datos antes de limpiar
                if (!hasFormData('test', debouncedTestData)) {
                    clearFormData('test');
                }
            }
        }
    }, [debouncedTestData, isAddingTest, patient?.id]);

    // Limpiar formulario de Exámenes cuando se sale del módulo
    const prevIsAddingTest = useRef(isAddingTest);
    useEffect(() => {
        if (prevIsAddingTest.current && !isAddingTest) {
            // Verificar si hay sesión guardada válida antes de resetear
            const saved = loadFormData('test');
            if (saved && !hasFormData('test', saved)) {
                clearFormData('test');
            }
            resetTestForm();
        }
        prevIsAddingTest.current = isAddingTest;
    }, [isAddingTest]);

    // Cargar procedimientos quirúrgicos
    const fetchSurgicalProcedures = async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar procedimientos quirúrgicos');
            return;
        }

        if (!tenantId) return;
        
        try {
            // Optimizado: solo campos necesarios para mostrar procedimientos
            const { data, error } = await getTenantQuery('surgical_procedures', tenantId)
                .select('id, patient_id, procedure_name, procedure_type, procedure_date, procedure_time, duration_minutes, surgeon_id, surgeon_license, price, notes, status, created_at')
                .eq('patient_id', patient.id)
                .order('procedure_date', { ascending: false });

            if (error) {
                if (error.message.includes('Could not find the table') || 
                    error.message.includes('relation') || 
                    error.message.includes('does not exist') ||
                    error.message.includes('schema cache') ||
                    error.code === 'PGRST116') {
                    logger.warn('⚠️ Tabla surgical_procedures no encontrada. Ejecuta el script SQL: supabase_surgical_procedures_schema.sql');
                    setSurgicalProcedures([]);
                    return;
                }
                throw error;
            }
            logger.debug('✅ Procedimientos quirúrgicos cargados:', data?.length || 0, 'registros');
            setSurgicalProcedures(data || []);
        } catch (error) {
            logger.error('❌ Error cargando procedimientos quirúrgicos:', error);
            setSurgicalProcedures([]);
        }
    };

    // Guardar procedimiento quirúrgico
    const handleSaveSurgery = async (e) => {
        e.preventDefault();
        try {
            const { data, error } = await supabase
                .from('surgical_procedures')
                .insert([{
                    patient_id: patient.id,
                    procedure_name: surgeryData.procedure_name,
                    procedure_type: surgeryData.procedure_type,
                    procedure_date: surgeryData.procedure_date,
                    procedure_time: surgeryData.procedure_time || null,
                    duration_minutes: surgeryData.duration_minutes ? parseInt(surgeryData.duration_minutes) : null,
                    anesthetic_protocol: surgeryData.anesthetic_protocol || null,
                    pre_anesthetic_medication: surgeryData.pre_anesthetic_medication || null,
                    induction_agent: surgeryData.induction_agent || null,
                    maintenance_agent: surgeryData.maintenance_agent || null,
                    anesthetic_duration_minutes: surgeryData.anesthetic_duration_minutes ? parseInt(surgeryData.anesthetic_duration_minutes) : null,
                    monitoring_notes: surgeryData.monitoring_notes || null,
                    surgical_findings: surgeryData.surgical_findings || null,
                    complications: surgeryData.complications || null,
                    blood_loss_ml: surgeryData.blood_loss_ml ? parseInt(surgeryData.blood_loss_ml) : null,
                    post_op_medication: surgeryData.post_op_medication || null,
                    post_op_instructions: surgeryData.post_op_instructions || null,
                    recovery_time_minutes: surgeryData.recovery_time_minutes ? parseInt(surgeryData.recovery_time_minutes) : null,
                    surgeon_id: surgeryData.surgeon_id || null,
                    surgeon_license: surgeryData.surgeon_license || null,
                    assistant_id: surgeryData.assistant_id || null,
                    anesthetist_id: surgeryData.anesthetist_id || null,
                    consent_signed: surgeryData.consent_signed || false,
                    follow_up_date: surgeryData.follow_up_date || null,
                    follow_up_notes: surgeryData.follow_up_notes || null,
                    notes: surgeryData.notes || null,
                    status: 'completed'
                }])
                .select('id, patient_id, procedure_name, procedure_type, procedure_date, procedure_time, duration_minutes, price, created_at')
                .single();

            if (error) throw error;

            await fetchSurgicalProcedures();
            
            // Si hay precio, guardar en items pendientes de facturación
            if (surgeryData.price && parseFloat(surgeryData.price) > 0) {
                try {
                    const getProcedureTypeLabel = (type) => {
                        const labels = {
                            'elective': 'Electivo',
                            'emergency': 'Emergencia',
                            'diagnostic': 'Diagnóstico',
                            'therapeutic': 'Terapéutico',
                            'other': 'Otro'
                        };
                        return labels[type] || 'Procedimiento';
                    };
                    
                    await insertWithTenant('pending_invoice_items', {
                        patient_id: patient.id,
                        item_category: 'surgical_procedure',
                        source_table: 'surgical_procedures',
                        source_id: data.id,
                        item_name: `Procedimiento Quirúrgico: ${surgeryData.procedure_name} (${getProcedureTypeLabel(surgeryData.procedure_type)})`,
                        item_description: `Procedimiento quirúrgico${surgeryData.duration_minutes ? ` - Duración: ${surgeryData.duration_minutes} min` : ''}`,
                        quantity: 1,
                        unit_price: parseFloat(surgeryData.price),
                        total_price: parseFloat(surgeryData.price),
                        metadata: {
                            procedure_name: surgeryData.procedure_name,
                            procedure_type: surgeryData.procedure_type,
                            procedure_date: surgeryData.procedure_date,
                            duration_minutes: surgeryData.duration_minutes
                        },
                        status: 'pending'
                    }, tenantId);
                    // Disparar evento para actualizar el módulo de facturación
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-added'));
                } catch (pendingError) {
                    logger.error('Error guardando item pendiente de facturación:', pendingError);
                    // No bloqueamos el guardado del procedimiento si falla el item pendiente
                }
            }
            
            showSuccess('Procedimiento quirúrgico registrado correctamente.');
            
            setSurgeryData({
                procedure_name: '',
                procedure_type: 'elective',
                procedure_date: new Date().toISOString().split('T')[0],
                procedure_time: '',
                duration_minutes: '',
                anesthetic_protocol: '',
                pre_anesthetic_medication: '',
                induction_agent: '',
                maintenance_agent: '',
                anesthetic_duration_minutes: '',
                monitoring_notes: '',
                surgical_findings: '',
                complications: '',
                blood_loss_ml: '',
                post_op_medication: '',
                post_op_instructions: '',
                recovery_time_minutes: '',
                surgeon_id: '',
                surgeon_license: '',
                assistant_id: '',
                anesthetist_id: '',
                consent_signed: false,
                follow_up_date: '',
                follow_up_notes: '',
                price: '',
                notes: ''
            });
            setIsAddingSurgery(false);
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('surgery');
            window.dispatchEvent(new Event('foxy:form-saved'));
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('surgery');
            window.dispatchEvent(new Event('foxy:form-saved'));
        } catch (error) {
            showError('Error al guardar procedimiento quirúrgico: ' + error.message);
        }
    };

    // Guardado automático del formulario de Procedimientos Quirúrgicos
    const debouncedSurgeryData = useDebounce(surgeryData, 1000);
    useEffect(() => {
        if (isAddingSurgery && patient?.id) {
            // Solo guardar si hay datos reales
            if (hasFormData('surgery', debouncedSurgeryData)) {
                saveFormData('surgery', debouncedSurgeryData);
            } else {
                // Si no hay datos, eliminar sesión guardada
                clearFormData('surgery');
            }
        }
    }, [debouncedSurgeryData, isAddingSurgery, patient?.id]);

    // Limpiar formulario de Procedimientos Quirúrgicos cuando se sale del módulo
    const prevIsAddingSurgery = useRef(isAddingSurgery);
    useEffect(() => {
        if (prevIsAddingSurgery.current && !isAddingSurgery) {
            // Verificar si hay sesión guardada válida antes de resetear
            const saved = loadFormData('surgery');
            if (saved && !hasFormData('surgery', saved)) {
                clearFormData('surgery');
            }
            resetSurgeryForm();
        }
        prevIsAddingSurgery.current = isAddingSurgery;
    }, [isAddingSurgery]);

    // Cargar consentimientos informados
    const fetchInformedConsents = async () => {
        if (!patient || !patient.id) {
            logger.warn('⚠️ No hay paciente disponible para cargar consentimientos');
            return;
        }

        try {
            // Optimizado: solo campos necesarios para mostrar consentimientos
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
                    setInformedConsents([]);
                    return;
                }
                throw error;
            }
            logger.debug('✅ Consentimientos informados cargados:', data?.length || 0, 'registros');
            setInformedConsents(data || []);
        } catch (error) {
            logger.error('❌ Error cargando consentimientos informados:', error);
            setInformedConsents([]);
        }
    };

    // Función auxiliar para obtener etiquetas de tipos de consentimiento
    const getConsentTypeLabel = (type) => {
        const labels = {
            'surgery': 'Cirugía',
            'anesthesia': 'Anestesia',
            'euthanasia': 'Eutanasia',
            'risky_procedure': 'Procedimiento de Riesgo',
            'other': 'Otro'
        };
        return labels[type] || 'Consentimiento';
    };

    // Función auxiliar para obtener coordenadas del evento (mouse o touch)
    const getEventCoordinates = (e, canvas) => {
        const rect = canvas.getBoundingClientRect();
        if (e.touches && e.touches.length > 0) {
            return {
                x: e.touches[0].clientX - rect.left,
                y: e.touches[0].clientY - rect.top
            };
        }
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    };

    // Manejar firma del propietario
    const handleOwnerSignatureStart = (e) => {
        e.preventDefault();
        setIsSigningOwner(true);
        const canvas = ownerSignatureCanvasRef;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const coords = getEventCoordinates(e, canvas);
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
    };

    const handleOwnerSignatureMove = (e) => {
        e.preventDefault();
        if (!isSigningOwner || !ownerSignatureCanvasRef) return;
        const canvas = ownerSignatureCanvasRef;
        const ctx = canvas.getContext('2d');
        const coords = getEventCoordinates(e, canvas);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
    };

    const handleOwnerSignatureEnd = (e) => {
        e.preventDefault();
        setIsSigningOwner(false);
        if (ownerSignatureCanvasRef) {
            const canvas = ownerSignatureCanvasRef;
            const ctx = canvas.getContext('2d');
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const hasContent = !imageData.data.every(channel => channel === 0);
            
            if (hasContent) {
                setHasOwnerSignature(true);
                const signatureData = canvas.toDataURL();
                setConsentData({ ...consentData, owner_signature: signatureData });
            }
        }
    };

    const clearOwnerSignature = () => {
        if (ownerSignatureCanvasRef) {
            const ctx = ownerSignatureCanvasRef.getContext('2d');
            ctx.clearRect(0, 0, ownerSignatureCanvasRef.width, ownerSignatureCanvasRef.height);
            setHasOwnerSignature(false);
            setConsentData({ ...consentData, owner_signature: '' });
        }
    };

    // Manejar firma del veterinario
    const handleVetSignatureStart = (e) => {
        e.preventDefault();
        setIsSigningVet(true);
        const canvas = vetSignatureCanvasRef;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const coords = getEventCoordinates(e, canvas);
        ctx.beginPath();
        ctx.moveTo(coords.x, coords.y);
    };

    const handleVetSignatureMove = (e) => {
        e.preventDefault();
        if (!isSigningVet || !vetSignatureCanvasRef) return;
        const canvas = vetSignatureCanvasRef;
        const ctx = canvas.getContext('2d');
        const coords = getEventCoordinates(e, canvas);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
    };

    const handleVetSignatureEnd = (e) => {
        e.preventDefault();
        setIsSigningVet(false);
        if (vetSignatureCanvasRef) {
            const canvas = vetSignatureCanvasRef;
            const ctx = canvas.getContext('2d');
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const hasContent = !imageData.data.every(channel => channel === 0);
            
            if (hasContent) {
                setHasVetSignature(true);
                const signatureData = canvas.toDataURL();
                setConsentData({ ...consentData, veterinarian_signature: signatureData });
            }
        }
    };

    const clearVetSignature = () => {
        if (vetSignatureCanvasRef) {
            const ctx = vetSignatureCanvasRef.getContext('2d');
            ctx.clearRect(0, 0, vetSignatureCanvasRef.width, vetSignatureCanvasRef.height);
            setHasVetSignature(false);
            setConsentData({ ...consentData, veterinarian_signature: '' });
        }
    };

    // Imprimir consentimiento informado
    const handlePrintConsent = () => {
        const printWindow = window.open('', '_blank');
        const selectedVet = staffMembers.find(s => s.id === consentData.veterinarian_id);
        const vetName = selectedVet ? selectedVet.name : 'No especificado';
        const consentTypeLabels = {
            surgery: 'Cirugía',
            anesthesia: 'Anestesia',
            euthanasia: 'Eutanasia',
            risky_procedure: 'Procedimiento de Riesgo',
            other: 'Otro'
        };
        const relationshipLabels = {
            owner: 'Propietario',
            authorized_person: 'Persona Autorizada',
            guardian: 'Tutor Legal'
        };

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Consentimiento Informado - ${consentData.procedure_name || 'Procedimiento'}</title>
                <style>
                    @media print {
                        @page { margin: 2cm; }
                    }
                    body {
                        font-family: Arial, sans-serif;
                        line-height: 1.6;
                        color: #333;
                        max-width: 800px;
                        margin: 0 auto;
                        padding: 20px;
                    }
                    .header {
                        text-align: center;
                        border-bottom: 3px solid #2C6E91;
                        padding-bottom: 20px;
                        margin-bottom: 30px;
                    }
                    .header h1 {
                        color: #2C6E91;
                        margin: 0;
                        font-size: 24px;
                    }
                    .section {
                        margin-bottom: 25px;
                    }
                    .section h2 {
                        color: #2C6E91;
                        border-bottom: 2px solid #FF6F00;
                        padding-bottom: 5px;
                        font-size: 18px;
                        margin-top: 0;
                    }
                    .info-grid {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 15px;
                        margin-bottom: 15px;
                    }
                    .info-item {
                        margin-bottom: 10px;
                    }
                    .info-label {
                        font-weight: bold;
                        color: #555;
                    }
                    .signature-section {
                        margin-top: 40px;
                        border-top: 2px solid #ddd;
                        padding-top: 20px;
                    }
                    .signature-box {
                        margin-top: 60px;
                        border-top: 1px solid #333;
                        width: 300px;
                        text-align: center;
                        padding-top: 5px;
                    }
                    .signature-image {
                        max-width: 300px;
                        max-height: 100px;
                        margin-bottom: 10px;
                    }
                    .footer {
                        margin-top: 50px;
                        text-align: center;
                        font-size: 12px;
                        color: #666;
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>CONSENTIMIENTO INFORMADO</h1>
                    <p><strong>Clínica Veterinaria</strong></p>
                </div>

                <div class="section">
                    <h2>Información del Paciente</h2>
                    <div class="info-grid">
                        <div class="info-item">
                            <span class="info-label">Nombre:</span> ${patient?.name || 'No especificado'}
                        </div>
                        <div class="info-item">
                            <span class="info-label">Especie:</span> ${patient?.species || 'No especificado'}
                        </div>
                        <div class="info-item">
                            <span class="info-label">Raza:</span> ${patient?.breed || 'No especificado'}
                        </div>
                        <div class="info-item">
                            <span class="info-label">Edad:</span> ${patient?.age || 'No especificado'}
                        </div>
                    </div>
                </div>

                <div class="section">
                    <h2>Información del Procedimiento</h2>
                    <div class="info-item">
                        <span class="info-label">Tipo de Consentimiento:</span> ${consentTypeLabels[consentData.consent_type] || consentData.consent_type}
                    </div>
                    <div class="info-item">
                        <span class="info-label">Nombre del Procedimiento:</span> ${consentData.procedure_name || 'No especificado'}
                    </div>
                    ${consentData.procedure_description ? `
                    <div class="info-item">
                        <span class="info-label">Descripción:</span><br>
                        ${consentData.procedure_description.replace(/\n/g, '<br>')}
                    </div>
                    ` : ''}
                </div>

                ${consentData.risks || consentData.benefits || consentData.alternatives ? `
                <div class="section">
                    <h2>Información Clínica</h2>
                    ${consentData.risks ? `
                    <div class="info-item">
                        <span class="info-label">Riesgos:</span><br>
                        ${consentData.risks.replace(/\n/g, '<br>')}
                    </div>
                    ` : ''}
                    ${consentData.benefits ? `
                    <div class="info-item">
                        <span class="info-label">Beneficios:</span><br>
                        ${consentData.benefits.replace(/\n/g, '<br>')}
                    </div>
                    ` : ''}
                    ${consentData.alternatives ? `
                    <div class="info-item">
                        <span class="info-label">Alternativas:</span><br>
                        ${consentData.alternatives.replace(/\n/g, '<br>')}
                    </div>
                    ` : ''}
                </div>
                ` : ''}

                <div class="section">
                    <h2>Información del Propietario/Tutor</h2>
                    <div class="info-grid">
                        <div class="info-item">
                            <span class="info-label">Nombre:</span> ${consentData.owner_name || 'No especificado'}
                        </div>
                        <div class="info-item">
                            <span class="info-label">Relación:</span> ${relationshipLabels[consentData.owner_relationship] || consentData.owner_relationship}
                        </div>
                        ${consentData.owner_id_number ? `
                        <div class="info-item">
                            <span class="info-label">Identificación:</span> ${consentData.owner_id_number}
                        </div>
                        ` : ''}
                        ${consentData.owner_phone ? `
                        <div class="info-item">
                            <span class="info-label">Teléfono:</span> ${consentData.owner_phone}
                        </div>
                        ` : ''}
                    </div>
                </div>

                ${consentData.witness1_name || consentData.witness2_name ? `
                <div class="section">
                    <h2>Testigos</h2>
                    ${consentData.witness1_name ? `
                    <div class="info-item">
                        <span class="info-label">Testigo 1:</span> ${consentData.witness1_name}
                    </div>
                    ` : ''}
                    ${consentData.witness2_name ? `
                    <div class="info-item">
                        <span class="info-label">Testigo 2:</span> ${consentData.witness2_name}
                    </div>
                    ` : ''}
                </div>
                ` : ''}

                <div class="section">
                    <h2>Información del Veterinario</h2>
                    <div class="info-grid">
                        <div class="info-item">
                            <span class="info-label">Veterinario Responsable:</span> ${vetName}
                        </div>
                        ${consentData.veterinarian_license ? `
                        <div class="info-item">
                            <span class="info-label">Cédula Profesional:</span> ${consentData.veterinarian_license}
                        </div>
                        ` : ''}
                    </div>
                </div>

                <div class="signature-section">
                    <h2>Firmas</h2>
                    <div style="display: flex; justify-content: space-around; margin-top: 30px;">
                        <div>
                            ${consentData.owner_signature ? `
                            <img src="${consentData.owner_signature}" class="signature-image" alt="Firma del Propietario" />
                            ` : '<div class="signature-box">_________________</div>'}
                            <div class="signature-box">
                                <strong>${consentData.owner_name || 'Propietario'}</strong><br>
                                Firma del Propietario/Tutor
                            </div>
                        </div>
                        <div>
                            ${consentData.veterinarian_signature ? `
                            <img src="${consentData.veterinarian_signature}" class="signature-image" alt="Firma del Veterinario" />
                            ` : '<div class="signature-box">_________________</div>'}
                            <div class="signature-box">
                                <strong>${vetName}</strong><br>
                                Firma del Veterinario
                            </div>
                        </div>
                    </div>
                </div>

                ${consentData.notes ? `
                <div class="section">
                    <h2>Notas Adicionales</h2>
                    <p>${consentData.notes.replace(/\n/g, '<br>')}</p>
                </div>
                ` : ''}

                <div class="footer">
                    <p>Fecha: ${formatDateDDMMYYYY(new Date())}</p>
                    ${consentData.expiration_date ? `
                    <p>Fecha de Expiración: ${formatDateDDMMYYYY(consentData.expiration_date)}</p>
                    ` : ''}
                </div>
            </body>
            </html>
        `);
        printWindow.document.close();
        setTimeout(() => {
            printWindow.print();
        }, 250);
    };

    // Guardar consentimiento informado
    const handleSaveConsent = async (e) => {
        e.preventDefault();

        try {
            // Obtener información del propietario del paciente si no está completa
            const ownerName = consentData.owner_name || patient.owner_name || '';
            const ownerPhone = consentData.owner_phone || '';
            const ownerEmail = consentData.owner_email || '';

            const { data, error } = await supabase
                .from('informed_consents')
                .insert([{
                    patient_id: patient.id,
                    consent_type: consentData.consent_type,
                    procedure_name: consentData.procedure_name,
                    procedure_description: consentData.procedure_description || null,
                    risks: consentData.risks || null,
                    benefits: consentData.benefits || null,
                    alternatives: consentData.alternatives || null,
                    owner_name: ownerName,
                    owner_relationship: consentData.owner_relationship || 'owner',
                    owner_id_number: consentData.owner_id_number || null,
                    owner_phone: ownerPhone || null,
                    owner_email: ownerEmail || null,
                    owner_signature: consentData.owner_signature || null,
                    veterinarian_id: consentData.veterinarian_id || null,
                    veterinarian_license: consentData.veterinarian_license || null,
                    veterinarian_signature: consentData.veterinarian_signature || null,
                    witness1_name: consentData.witness1_name || null,
                    witness2_name: consentData.witness2_name || null,
                    linked_surgery_id: consentData.linked_surgery_id || null,
                    expiration_date: consentData.expiration_date || null,
                    notes: consentData.notes || null,
                    status: consentData.owner_signature ? 'signed' : 'pending'
                }])
                .select('*')
                .single();

            if (error) throw error;

            await fetchInformedConsents();
            showSuccess('Consentimiento informado registrado correctamente.');
            
            // Limpiar formulario
            setConsentData({
                consent_type: 'surgery',
                procedure_name: '',
                procedure_description: '',
                risks: '',
                benefits: '',
                alternatives: '',
                owner_name: '',
                owner_relationship: 'owner',
                owner_id_number: '',
                owner_phone: '',
                owner_email: '',
                owner_signature: '',
                veterinarian_id: '',
                veterinarian_license: '',
                veterinarian_signature: '',
                witness1_name: '',
                witness2_name: '',
                linked_surgery_id: '',
                expiration_date: '',
                notes: ''
            });
            clearOwnerSignature();
            clearVetSignature();
            setIsAddingConsent(false);
            // Limpiar datos guardados después de guardar exitosamente
            clearFormData('consent');
            window.dispatchEvent(new Event('foxy:form-saved'));
        } catch (error) {
            showError('Error al guardar consentimiento informado: ' + error.message);
        }
    };

    // Guardado automático del formulario de Consentimientos
    const debouncedConsentData = useDebounce(consentData, 1000);
    useEffect(() => {
        if (isAddingConsent && patient?.id) {
            // Solo guardar si hay datos reales
            if (hasFormData('consent', debouncedConsentData)) {
                saveFormData('consent', debouncedConsentData);
            } else {
                // Si no hay datos, eliminar sesión guardada
                clearFormData('consent');
            }
        }
    }, [debouncedConsentData, isAddingConsent, patient?.id]);

    // Limpiar formulario de Consentimientos cuando se sale del módulo
    const prevIsAddingConsent = useRef(isAddingConsent);
    useEffect(() => {
        if (prevIsAddingConsent.current && !isAddingConsent) {
            resetConsentForm();
        }
        prevIsAddingConsent.current = isAddingConsent;
    }, [isAddingConsent]);

    const handleAddAlert = (e) => {
        e.preventDefault();
        if (newAlert.trim()) {
            setMedicalAlerts([...medicalAlerts, newAlert.trim()]);
            setNewAlert('');
        }
    };

    const startEditingAlert = (index) => {
        setEditingAlertIndex(index);
        setEditingAlertText(medicalAlerts[index]);
    };

    const saveEditedAlert = (e) => {
        e.preventDefault();
        if (editingAlertText.trim() && editingAlertIndex !== null) {
            const updatedAlerts = [...medicalAlerts];
            updatedAlerts[editingAlertIndex] = editingAlertText.trim();
            setMedicalAlerts(updatedAlerts);
            setEditingAlertIndex(null);
            setEditingAlertText('');
        }
    };

    const cancelEditingAlert = () => {
        setEditingAlertIndex(null);
        setEditingAlertText('');
    };

    const removeAlert = (index) => {
        setMedicalAlerts(medicalAlerts.filter((_, i) => i !== index));
        if (editingAlertIndex === index) {
            cancelEditingAlert();
        }
    };

    // Componente de fila virtualizada para historial clínico (solo desktop)
    const VirtualizedHistoryRow = React.memo(({ index, style, history, setSelectedHistoryItem, setIsHistoryDetailModalOpen, deleteHistoryItem }) => {
        const item = history[index];
        
        if (!item) return null;
        
        // Formatear la primera línea sin negrita en "S:"
        const firstLine = item.notes ? item.notes.split('\n')[0] : 'Consulta regular de chequeo.';
        const previewText = firstLine.length > 60 ? firstLine.substring(0, 60) + '...' : firstLine;
        
        return (
            <div style={style} className="timeline-event foxy-glass clickable-event">
                <div 
                    onClick={() => {
                        setSelectedHistoryItem(item);
                        setIsHistoryDetailModalOpen(true);
                    }}
                    title="Haz clic para ver detalles completos"
                    style={{ cursor: 'pointer' }}
                >
                    <div className="event-date">
                        <span>{item.date ? formatDateDDMMYYYY(item.date) : ''}</span>
                        <span className="event-type">{item.type}</span>
                    </div>
                    <div className="event-details">
                        <h4 style={{ fontWeight: 'normal' }}>{previewText.replace(/^S:\s*/, 'Subjetivo: ')}</h4>
                        {item.notes && item.notes.split('\n').length > 1 && (
                            <p className="notes-small">{item.notes.split('\n').slice(1).join(' ').substring(0, 80)}...</p>
                        )}
                        {item.time && <p><strong>Hora:</strong> {item.time}</p>}
                        <span className={`status-pill ${item.status.toLowerCase()}`} style={{ display: 'inline-block', marginTop: '0.25rem', fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>{item.status}</span>
                    </div>
                </div>
                <div className="event-actions">
                    <button
                        className="btn-delete-event"
                        onClick={(e) => {
                            e.stopPropagation();
                            deleteHistoryItem(item.id);
                        }}
                        title="Eliminar registro"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </div>
            </div>
        );
    });

    const deleteHistoryItem = (id) => {
        if (window.confirm('¿Estás seguro de eliminar este registro del historial?')) {
            setHistory(history.filter(item => item.id !== id));
        }
    };

    // Función para eliminar examen complementario
    const deleteTest = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar este examen complementario?')) {
            return;
        }
        try {
            const { error } = await supabase
                .from('laboratory_tests')
                .delete()
                .eq('id', id);

            if (error) throw error;

            // Eliminar también el item pendiente de facturación asociado (para que no siga apareciendo en Facturación)
            try {
                let query = supabase
                    .from('pending_invoice_items')
                    .select('id')
                    .eq('source_table', 'laboratory_tests')
                    .eq('source_id', id);
                if (tenantId) query = query.eq('tenant_id', tenantId);
                const { data: pendingRows } = await query;
                if (pendingRows?.length) {
                    for (const row of pendingRows) {
                        await supabase.from('pending_invoice_items').delete().eq('id', row.id);
                    }
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-removed'));
                }
            } catch (e) {
                logger.warn('No se pudo eliminar item pendiente de facturación:', e);
            }
            
            // Recargar los exámenes
            await fetchLaboratoryTests();
        } catch (error) {
            showError('Error al eliminar examen: ' + error.message);
        }
    };

    // Función para eliminar vacuna
    const deleteVaccine = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar esta vacuna?')) {
            return;
        }
        try {
            const { error } = await supabase
                .from('vaccinations')
                .delete()
                .eq('id', id);

            if (error) throw error;
            
            // Recargar las vacunas
            await fetchVaccines();
        } catch (error) {
            showError('Error al eliminar vacuna: ' + error.message);
        }
    };

    // Función para eliminar desparasitación
    const deleteDeworming = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar esta desparasitación?')) {
            return;
        }
        try {
            const { error } = await supabase
                .from('deworming')
                .delete()
                .eq('id', id);

            if (error) throw error;
            
            // Recargar las desparasitaciones
            await fetchDeworming();
        } catch (error) {
            showError('Error al eliminar desparasitación: ' + error.message);
        }
    };

    // Función para eliminar antecedente médico
    const deleteMedicalHistory = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar este antecedente médico?')) {
            return;
        }
        try {
            const { error } = await supabase
                .from('patient_medical_history')
                .delete()
                .eq('id', id);

            if (error) throw error;
            
            // Recargar los antecedentes médicos
            await fetchMedicalHistory();
        } catch (error) {
            showError('Error al eliminar antecedente médico: ' + error.message);
        }
    };

    // Función para eliminar procedimiento quirúrgico
    const deleteSurgery = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar este procedimiento quirúrgico?')) {
            return;
        }
        if (!tenantId) return;
        
        try {
            const { error } = await deleteWithTenant('surgical_procedures', id, tenantId);

            if (error) throw error;

            // Eliminar también el item pendiente de facturación asociado (para que no siga apareciendo en Facturación)
            try {
                let query = supabase
                    .from('pending_invoice_items')
                    .select('id')
                    .eq('source_table', 'surgical_procedures')
                    .eq('source_id', id);
                if (tenantId) query = query.eq('tenant_id', tenantId);
                const { data: pendingRows } = await query;
                if (pendingRows?.length) {
                    for (const row of pendingRows) {
                        await supabase.from('pending_invoice_items').delete().eq('id', row.id);
                    }
                    window.dispatchEvent(new Event('foxy:pending-invoice-item-removed'));
                }
            } catch (e) {
                logger.warn('No se pudo eliminar item pendiente de facturación:', e);
            }
            
            // Recargar los procedimientos
            await fetchSurgicalProcedures();
        } catch (error) {
            showError('Error al eliminar procedimiento: ' + error.message);
        }
    };

    // Función para eliminar consentimiento informado
    const deleteConsent = async (id) => {
        if (!window.confirm('¿Estás seguro de eliminar este consentimiento informado?')) {
            return;
        }
        try {
            const { error } = await supabase
                .from('informed_consents')
                .delete()
                .eq('id', id);

            if (error) throw error;
            
            // Recargar los consentimientos
            await fetchInformedConsents();
        } catch (error) {
            showError('Error al eliminar consentimiento: ' + error.message);
        }
    };

    if (!isOpen || !patient) return null;

    const modalContent = (
        <div className="modal-overlay clinical-overlay" onClick={onClose}>
            <div className="modal-content clinical-record-container foxy-glass" onClick={(e) => e.stopPropagation()}>
                {/* Botón toggle para móvil */}
                <button 
                    className={`mobile-menu-toggle ${isMobileMenuOpen ? 'menu-open' : ''}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsMobileMenuOpen(!isMobileMenuOpen);
                    }}
                    aria-label="Toggle menu"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="currentColor" className="menu-toggle-icon">
                        <path d="m11.733,23.888l-.707-.707,10.827-10.827c.094-.095.146-.22.146-.354s-.052-.259-.146-.354L11.026.819l.707-.707,10.827,10.827c.283.283.439.66.439,1.061s-.156.777-.439,1.061l-10.827,10.827Zm2.037-11.417c.126-.126.195-.293.195-.471s-.069-.345-.195-.471L2.354.112l-.707.707,11.181,11.181L1.646,23.181l.707.707,11.417-11.417Z"/>
                    </svg>
                </button>

                {/* Overlay para cerrar el menú en móvil */}
                {isMobileMenuOpen && (
                    <div 
                        className="mobile-menu-overlay"
                        onClick={() => setIsMobileMenuOpen(false)}
                    />
                )}

                <div className={`clinical-sidebar ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
                    <div className="patient-profile-mini">
                        <div className="avatar-large">
                            {patient.photo_url ? (
                                <img src={patient.photo_url} alt={patient.name} className="avatar-img-large" />
                            ) : (
                                patient.species === 'Gato' ? <i className="fi fi-ts-cat"></i> : <i className="fi fi-ts-dog"></i>
                            )}
                        </div>
                        <h2>{patient.name}</h2>
                        <span className="breed-tag">{patient.breed}</span>
                        {patient.medical_record_number && (
                            <div className="medical-record-number">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                    <polyline points="14 2 14 8 20 8"></polyline>
                                    <line x1="16" y1="13" x2="8" y2="13"></line>
                                    <line x1="16" y1="17" x2="8" y2="17"></line>
                                    <polyline points="10 9 9 9 8 9"></polyline>
                                </svg>
                                Expediente: {patient.medical_record_number}
                            </div>
                        )}
                        <div className="patient-details-mini">
                            {patient.gender && (
                                <span className="detail-tag">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10"></circle>
                                    </svg>
                                    {patient.gender}
                                </span>
                            )}
                            {patient.birth_date && (() => {
                                const birthDate = new Date(patient.birth_date);
                                const today = new Date();
                                let age = today.getFullYear() - birthDate.getFullYear();
                                const monthDiff = today.getMonth() - birthDate.getMonth();
                                if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                                    age--;
                                }
                                const months = today.getMonth() - birthDate.getMonth() + (12 * (today.getFullYear() - birthDate.getFullYear()));
                                return (
                                    <span className="detail-tag">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <circle cx="12" cy="12" r="10"></circle>
                                            <polyline points="12 6 12 12 16 14"></polyline>
                                        </svg>
                                        {age} años {months % 12 > 0 && `(${months % 12} meses)`}
                                    </span>
                                );
                            })()}
                            {patient.reproductive_status && (
                                <span className="detail-tag">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
                                    </svg>
                                    {patient.reproductive_status}
                                </span>
                            )}
                        </div>
                        {patient.color && (
                            <div className="patient-color">
                                <small>{patient.color}</small>
                            </div>
                        )}
                    </div>

                    <nav className="clinical-nav">
                        <button
                            className={activeTab === 'summary' ? 'active' : ''}
                            onClick={() => {
                                setActiveTab('summary');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="3" width="7" height="7"></rect>
                                <rect x="14" y="3" width="7" height="7"></rect>
                                <rect x="14" y="14" width="7" height="7"></rect>
                                <rect x="3" y="14" width="7" height="7"></rect>
                            </svg>
                            <span>Resumen General</span>
                        </button>
                        <button
                            className={activeTab === 'history' ? 'active' : ''}
                            onClick={() => {
                                setActiveTab('history');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                <line x1="16" y1="2" x2="16" y2="6"></line>
                                <line x1="8" y1="2" x2="8" y2="6"></line>
                                <line x1="3" y1="10" x2="21" y2="10"></line>
                            </svg>
                            <span>Historial Clínico</span>
                        </button>
                        <button
                            className={activeTab === 'soap' ? 'active' : ''}
                            onClick={() => {
                                setActiveTab('soap');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                            <span>Nueva Evaluación (SOAP)</span>
                        </button>
                        <button
                            className={activeTab === 'vaccines' ? 'active' : ''}
                            onClick={() => {
                                setActiveTab('vaccines');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 2v6h6V2"></path>
                                <path d="M12 2v6"></path>
                                <path d="M9 8h6"></path>
                                <path d="M5 12h14"></path>
                                <path d="M5 16h14"></path>
                                <path d="M5 20h14"></path>
                                <path d="M9 12v8"></path>
                                <path d="M15 12v8"></path>
                            </svg>
                            <span>Vacunas y Desparasitación</span>
                        </button>
                        <button
                            className={activeTab === 'laboratory' ? 'active' : ''}
                            onClick={() => {
                                logger.debug('🔬 Click en Exámenes Complementarios');
                                setActiveTab('laboratory');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="12"></line>
                                <line x1="12" y1="16" x2="12.01" y2="16"></line>
                            </svg>
                            <span>Exámenes Complementarios</span>
                        </button>
                        <button
                            className={activeTab === 'surgery' ? 'active' : ''}
                            onClick={() => {
                                logger.debug('🔪 Click en Procedimientos Quirúrgicos');
                                setActiveTab('surgery');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                            </svg>
                            <span>Procedimientos Quirúrgicos</span>
                        </button>
                        <button
                            className={activeTab === 'consents' ? 'active' : ''}
                            onClick={() => {
                                logger.debug('📝 Click en Consentimientos Informados');
                                setActiveTab('consents');
                                setIsMobileMenuOpen(false);
                            }}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                <polyline points="14 2 14 8 20 8"></polyline>
                                <line x1="16" y1="13" x2="8" y2="13"></line>
                                <line x1="16" y1="17" x2="8" y2="17"></line>
                                <polyline points="10 9 9 9 8 9"></polyline>
                            </svg>
                            <span>Consentimientos Informados</span>
                        </button>
                    </nav>
                </div>

                <div className="clinical-main-content">
                    {activeTab === 'summary' && (
                        <SummaryTab
                            patient={patient}
                            vaccines={vaccines}
                            deworming={deworming}
                            laboratoryTests={laboratoryTests}
                            surgicalProcedures={surgicalProcedures}
                            history={history}
                        />
                    )}

                    {activeTab === 'history' && (
                        <div className="tab-pane fadeIn">
                            <div className="section-header-actions">
                                <h3><i className="fi fi-ts-time-past"></i> Historial Clínico</h3>
                            </div>

                            {/* Tabs internos para Historial y Antecedentes */}
                            <div className="history-internal-tabs">
                                <button
                                    className={`history-tab-btn ${historySubTab === 'clinical' ? 'active' : ''}`}
                                    onClick={() => setHistorySubTab('clinical')}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                        <line x1="16" y1="2" x2="16" y2="6"></line>
                                        <line x1="8" y1="2" x2="8" y2="6"></line>
                                        <line x1="3" y1="10" x2="21" y2="10"></line>
                                    </svg>
                                    Historial
                                </button>
                                <button
                                    className={`history-tab-btn ${historySubTab === 'medical-history' ? 'active' : ''}`}
                                    onClick={() => setHistorySubTab('medical-history')}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                        <polyline points="14 2 14 8 20 8"></polyline>
                                        <line x1="16" y1="13" x2="8" y2="13"></line>
                                        <line x1="16" y1="17" x2="8" y2="17"></line>
                                        <polyline points="10 9 9 9 8 9"></polyline>
                                    </svg>
                                    Antecedentes Médicos
                                </button>
                            </div>

                            {historySubTab === 'clinical' && (
                                <>
                                    {/* Banner de sesiones guardadas para Historial Clínico */}
                                    {patient?.id && activeTab === 'history' && (
                                        <SavedSessionsBanner 
                                            onContinueSession={handleContinueFromBanner}
                                            patientId={patient.id}
                                            formType="soap"
                                            isFormOpen={false}
                                        />
                                    )}
                                    
                                    {history.length > 0 ? (
                                        <>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                                <h3 style={{ margin: 0 }}><i className="fi fi-ts-calendar"></i> Historial Clínico</h3>
                                                <button 
                                                    className="btn-action-icon" 
                                                    onClick={() => {
                                                        resetSoapForm();
                                                        setActiveTab('soap');
                                                    }}
                                                    title="Iniciar Historial Clínico"
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        padding: '0',
                                                        cursor: 'pointer',
                                                        transition: 'transform 0.2s ease',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'scale(1.1)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'scale(1)';
                                                    }}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <circle cx="12" cy="12" r="10"></circle>
                                                        <line x1="12" y1="8" x2="12" y2="16"></line>
                                                        <line x1="8" y1="12" x2="16" y2="12"></line>
                                                    </svg>
                                                </button>
                                            </div>
                                            <div className="clinical-timeline">
                                                {(() => {
                                                    const useVirtualization = history.length > 30 && window.innerWidth > 768;
                                                    
                                                    if (useVirtualization) {
                                                        return (
                                                            <div style={{ height: '600px' }}>
                                                                <List
                                                                    rowCount={history.length}
                                                                    rowHeight={120}
                                                                    rowComponent={VirtualizedHistoryRow}
                                                                    rowProps={{
                                                                        history,
                                                                        setSelectedHistoryItem,
                                                                        setIsHistoryDetailModalOpen,
                                                                        deleteHistoryItem
                                                                    }}
                                                                />
                                                            </div>
                                                        );
                                                    }
                                                    
                                                    return history.map(item => {
                                                        // Formatear la primera línea sin negrita en "S:"
                                                        const firstLine = item.notes ? item.notes.split('\n')[0] : 'Consulta regular de chequeo.';
                                                        const previewText = firstLine.length > 60 ? firstLine.substring(0, 60) + '...' : firstLine;
                                                        
                                                        return (
                                                            <div 
                                                                key={item.id} 
                                                                className="timeline-event foxy-glass clickable-event"
                                                                onClick={() => {
                                                                    setSelectedHistoryItem(item);
                                                                    setIsHistoryDetailModalOpen(true);
                                                                }}
                                                                title="Haz clic para ver detalles completos"
                                                            >
                                                                <div className="event-date">
                                                                    <span>{item.date ? formatDateDDMMYYYY(item.date) : ''}</span>
                                                                    <span className="event-type">{item.type}</span>
                                                                </div>
                                                                <div className="event-details">
                                                                    <h4 style={{ fontWeight: 'normal' }}>{previewText.replace(/^S:\s*/, 'Subjetivo: ')}</h4>
                                                                    {item.notes && item.notes.split('\n').length > 1 && (
                                                                        <p className="notes-small">{item.notes.split('\n').slice(1).join(' ').substring(0, 80)}...</p>
                                                                    )}
                                                                    {item.time && <p><strong>Hora:</strong> {item.time}</p>}
                                                                    <span className={`status-pill ${item.status.toLowerCase()}`} style={{ display: 'inline-block', marginTop: '0.25rem', fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>{item.status}</span>
                                                                </div>
                                                                <div className="event-actions">
                                                                    <button
                                                                        className="btn-delete-event"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            deleteHistoryItem(item.id);
                                                                        }}
                                                                        title="Eliminar registro"
                                                                    >
                                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                                                            <polyline points="3 6 5 6 21 6"></polyline>
                                                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                                            <line x1="10" y1="11" x2="10" y2="17"></line>
                                                                            <line x1="14" y1="11" x2="14" y2="17"></line>
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    });
                                                })()}
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                                <h3 style={{ margin: 0 }}><i className="fi fi-ts-calendar"></i> Historial Clínico</h3>
                                                <button 
                                                    className="btn-action-icon" 
                                                    onClick={() => {
                                                        resetSoapForm();
                                                        setActiveTab('soap');
                                                    }}
                                                    title="Comenzar Expediente Ahora"
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        padding: '0',
                                                        cursor: 'pointer',
                                                        transition: 'transform 0.2s ease',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center'
                                                    }}
                                                    onMouseEnter={(e) => {
                                                        e.currentTarget.style.transform = 'scale(1.1)';
                                                    }}
                                                    onMouseLeave={(e) => {
                                                        e.currentTarget.style.transform = 'scale(1)';
                                                    }}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <circle cx="12" cy="12" r="10"></circle>
                                                        <line x1="12" y1="8" x2="12" y2="16"></line>
                                                        <line x1="8" y1="12" x2="16" y2="12"></line>
                                                    </svg>
                                                </button>
                                            </div>
                                            <div className="empty-history-state foxy-glass">
                                                <div className="empty-icon"><i className="fi fi-ts-folder-open"></i></div>
                                                <p>Aún no se ha creado un expediente para esta mascota.</p>
                                                <span>Las notas de sus consultas aparecerán aquí automáticamente.</span>
                                            </div>
                                        </>
                                    )}
                                </>
                            )}

                            {historySubTab === 'medical-history' && (
                                <Suspense fallback={<div>Cargando...</div>}>
                                    <MedicalHistoryTab 
                                        patient={patient} 
                                        tenantId={tenantId}
                                    />
                                </Suspense>
                            )}
                        </div>
                    )}

                    {activeTab === 'vaccines' && (
                        <div className="tab-pane fadeIn">
                            <div className="section-header-actions">
                                <h3>Vacunación y Desparasitación</h3>
                            </div>

                            {/* Tabs internos para Vacunas y Desparasitación */}
                            <div className="history-internal-tabs">
                                <button
                                    className={`history-tab-btn ${vaccineSubTab === 'vaccines' ? 'active' : ''}`}
                                    onClick={() => setVaccineSubTab('vaccines')}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M9 2v6h6V2"></path>
                                        <path d="M12 2v6"></path>
                                        <path d="M9 8h6"></path>
                                        <path d="M5 12h14"></path>
                                        <path d="M5 16h14"></path>
                                        <path d="M5 20h14"></path>
                                        <path d="M9 12v8"></path>
                                        <path d="M15 12v8"></path>
                                    </svg>
                                    Vacunas
                                </button>
                                <button
                                    className={`history-tab-btn ${vaccineSubTab === 'deworming' ? 'active' : ''}`}
                                    onClick={() => setVaccineSubTab('deworming')}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <circle cx="12" cy="12" r="10"></circle>
                                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                                    </svg>
                                    Desparasitación
                                </button>
                            </div>

                            {vaccineSubTab === 'vaccines' && (
                                <VaccinesTab 
                                    patient={patient}
                                    tenantId={tenantId}
                                    staffMembers={staffMembers}
                                    onVaccineViewDetails={(vaccine) => {
                                        setSelectedVaccine(vaccine);
                                        setIsVaccineDetailModalOpen(true);
                                    }}
                                />
                            )}

                            {vaccineSubTab === 'deworming' && (
                                <DewormingTab 
                                    patient={patient}
                                    tenantId={tenantId}
                                    staffMembers={staffMembers}
                                    onDewormingViewDetails={(deworming) => {
                                        setSelectedDeworming(deworming);
                                        setIsDewormingDetailModalOpen(true);
                                    }}
                                />
                            )}
                        </div>
                    )}

                    {/* Código antiguo removido - ahora usando componentes */}

                    {activeTab === 'laboratory' && (
                        <Suspense fallback={<div>Cargando...</div>}>
                            <TestsTab 
                                patient={patient}
                                tenantId={tenantId}
                                staffMembers={staffMembers}
                                onTestViewDetails={(test) => {
                                    setSelectedTest(test);
                                    setIsTestDetailModalOpen(true);
                                }}
                            />
                        </Suspense>
                    )}

                    {/* Código antiguo removido - ahora usando componentes */}
                    {false && activeTab === 'laboratory-old' && (
                        <div className="tab-pane fadeIn">
                            <div className="section-header-actions">
                                <h3><i className="fi fi-ts-microscope"></i> Exámenes Complementarios</h3>
                            </div>

                            {/* Banner de sesiones guardadas para Exámenes Complementarios - Solo mostrar cuando NO se está agregando */}
                            {patient?.id && (
                                <SavedSessionsBanner 
                                    onContinueSession={handleContinueFromBanner}
                                    patientId={patient.id}
                                    formType="test"
                                    isFormOpen={isAddingTest}
                                />
                            )}
                            {!isAddingTest && (
                                <>
                                    {laboratoryTests.length > 0 ? (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                            <h3 style={{ margin: 0 }}><i className="fi fi-ts-microscope"></i> Exámenes Complementarios</h3>
                                            <button 
                                                className="btn-action-icon" 
                                                onClick={() => {
                                                    resetTestForm();
                                                    setIsAddingTest(true);
                                                }}
                                                title="Registrar Examen Complementario"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: '0',
                                                    cursor: 'pointer',
                                                    transition: 'transform 0.2s ease',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1)';
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10"></circle>
                                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                            <h3 style={{ margin: 0 }}><i className="fi fi-ts-microscope"></i> Exámenes Complementarios</h3>
                                            <button 
                                                className="btn-action-icon" 
                                                onClick={() => {
                                                    resetTestForm();
                                                    setIsAddingTest(true);
                                                }}
                                                title="Registrar Primer Examen Complementario"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: '0',
                                                    cursor: 'pointer',
                                                    transition: 'transform 0.2s ease',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1)';
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10"></circle>
                                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {isAddingTest ? (
                                <form className="soap-form vaccine-form foxy-glass" onSubmit={handleSaveTest}>
                                    <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Examen Complementario</h4>
                                        <button 
                                            className="btn-secondary" 
                                            type="button"
                                            onClick={() => {
                                                resetTestForm();
                                                setIsAddingTest(false);
                                            }}
                                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M19 12H5"></path>
                                                <polyline points="12 19 5 12 12 5"></polyline>
                                            </svg>
                                            Volver
                                        </button>
                                    </div>
                                    
                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Examen *</label>
                                            <FoxySelect
                                                value={testData.test_type}
                                                onChange={(val) => {
                                                    setTestData({ ...testData, test_type: val, test_name: getTestTypeLabel(val) });
                                                }}
                                                options={[
                                                    { value: 'hemograma', label: 'Hemograma' },
                                                    { value: 'quimica_sanguinea', label: 'Química Sanguínea' },
                                                    { value: 'urinálisis', label: 'Urinálisis' },
                                                    { value: 'coproparasitoscopico', label: 'Coproparasitoscópico' },
                                                    { value: 'radiografia', label: 'Radiografía' },
                                                    { value: 'ultrasonido', label: 'Ultrasonido' },
                                                    { value: 'serologia', label: 'Serología' },
                                                    { value: 'endoscopia', label: 'Endoscopía' },
                                                    { value: 'otro', label: 'Otro' }
                                                ]}
                                                placeholder="Seleccionar tipo"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-file-medical"></i> Nombre del Examen *</label>
                                            <input
                                                type="text"
                                                placeholder="Ej: Hemograma completo, Radiografía de tórax..."
                                                value={testData.test_name}
                                                onChange={(e) => setTestData({ ...testData, test_name: e.target.value })}
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-calendar-check"></i> Fecha del Examen *</label>
                                            <FoxyDatePicker
                                                value={testData.test_date}
                                                onChange={(val) => setTestData({ ...testData, test_date: val })}
                                                maxDate={new Date().toISOString().split('T')[0]}
                                                label="Seleccionar fecha del examen"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-calendar"></i> Fecha de Solicitud</label>
                                            <FoxyDatePicker
                                                value={testData.requested_date}
                                                onChange={(val) => setTestData({ ...testData, requested_date: val })}
                                                maxDate={new Date().toISOString().split('T')[0]}
                                                label="Seleccionar fecha de solicitud"
                                            />
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label><i className="fi fi-ts-clipboard-question"></i> Motivo del Examen</label>
                                        <input
                                            type="text"
                                            placeholder="Motivo por el cual se solicitó el examen..."
                                            value={testData.reason}
                                            onChange={(e) => setTestData({ ...testData, reason: e.target.value })}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label><i className="fi fi-ts-file-medical-alt"></i> Resultados</label>
                                        <textarea
                                            placeholder="Ingresa los resultados del examen..."
                                            value={testData.results_text}
                                            onChange={(e) => setTestData({ ...testData, results_text: e.target.value })}
                                            rows="4"
                                        ></textarea>
                                    </div>

                                    <div className="form-group">
                                        <label><i className="fi fi-ts-stethoscope"></i> Interpretación</label>
                                        <textarea
                                            placeholder="Interpretación de los resultados por el veterinario..."
                                            value={testData.interpretation}
                                            onChange={(e) => setTestData({ ...testData, interpretation: e.target.value })}
                                            rows="3"
                                        ></textarea>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-building"></i> Laboratorio/Clínica</label>
                                            <input
                                                type="text"
                                                placeholder="Nombre del laboratorio o clínica"
                                                value={testData.laboratory_name}
                                                onChange={(e) => setTestData({ ...testData, laboratory_name: e.target.value })}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-phone-call"></i> Contacto del Laboratorio</label>
                                            <input
                                                type="text"
                                                placeholder="Teléfono o email"
                                                value={testData.laboratory_contact}
                                                onChange={(e) => setTestData({ ...testData, laboratory_contact: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label><i className="fi fi-ts-user-doctor"></i> Realizado por</label>
                                        <input
                                            type="text"
                                            placeholder="Nombre del profesional que realizó el examen"
                                            value={testData.performed_by}
                                            onChange={(e) => setTestData({ ...testData, performed_by: e.target.value })}
                                        />
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Información del Veterinario</h4>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-user-doctor"></i> Veterinario Responsable</label>
                                                <FoxySelect
                                                    value={testData.veterinarian_id}
                                                    onChange={(val) => {
                                                        const selectedVet = staffMembers.find(s => s.id === val);
                                                        setTestData({
                                                            ...testData,
                                                            veterinarian_id: val,
                                                            veterinarian_license: selectedVet?.license_number || selectedVet?.license || ''
                                                        });
                                                    }}
                                                    options={[
                                                        { value: '', label: 'Seleccionar veterinario...' },
                                                        ...(staffMembers && staffMembers.length > 0 
                                                            ? staffMembers.map(staff => ({
                                                                value: staff.id,
                                                                label: `${staff.name}${staff.specialty ? ` - ${staff.specialty}` : ''}`
                                                            }))
                                                            : [{ value: '', label: staffMembers === null || staffMembers === undefined ? 'Cargando...' : 'No hay veterinarios disponibles', disabled: true }]
                                                        )
                                                    ]}
                                                    placeholder="Seleccionar veterinario..."
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-id-card"></i> Cédula Profesional</label>
                                                <input
                                                    type="text"
                                                    placeholder="Cédula profesional"
                                                    value={testData.veterinarian_license}
                                                    onChange={(e) => setTestData({ ...testData, veterinarian_license: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1rem' }}>
                                        <label><i className="fi fi-ts-dollar-sign"></i> Precio (Opcional - para facturación)</label>
                                        <div className="custom-number-input">
                                            <input
                                                type="text"
                                                placeholder="0.00"
                                                value={testData.price}
                                                onChange={(e) => {
                                                    const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? testData.price : e.target.value);
                                                    setTestData({ ...testData, price: val });
                                                }}
                                                className="number-input-field"
                                            />
                                            <div className="number-input-buttons">
                                                <button
                                                    type="button"
                                                    className="number-btn number-btn-up"
                                                    onClick={() => setTestData({ ...testData, price: String((Number(testData.price) || 0) + 0.01).toFixed(2) })}
                                                    title="Aumentar"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="18 15 12 9 6 15"></polyline>
                                                    </svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="number-btn number-btn-down"
                                                    onClick={() => setTestData({ ...testData, price: String(Math.max(0, (Number(testData.price) || 0) - 0.01)).toFixed(2) })}
                                                    disabled={Number(testData.price) <= 0}
                                                    title="Disminuir"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="6 9 12 15 18 9"></polyline>
                                                    </svg>
                                                </button>
                                            </div>
                                        </div>
                                        <small style={{ opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                            Si ingresas un precio, se abrirá automáticamente el módulo de facturación al guardar
                                        </small>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1rem' }}>
                                        <label><i className="fi fi-ts-note"></i> Notas Adicionales</label>
                                        <textarea
                                            placeholder="Observaciones adicionales sobre el examen..."
                                            value={testData.notes}
                                            onChange={(e) => setTestData({ ...testData, notes: e.target.value })}
                                            rows="3"
                                        ></textarea>
                                    </div>

                                    <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                                        <button type="submit" className="btn-save-form">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="20 6 9 17 4 12"></polyline>
                                            </svg>
                                            Guardar
                                        </button>
                                        <button type="button" className="btn-cancel-form" onClick={() => {
                                            setIsAddingTest(false);
                                            clearFormData('test');
                                            setTestData({
                                                test_type: 'hemograma',
                                                test_name: '',
                                                test_date: new Date().toISOString().split('T')[0],
                                                requested_date: new Date().toISOString().split('T')[0],
                                                reason: '',
                                                results_text: '',
                                                interpretation: '',
                                                laboratory_name: '',
                                                laboratory_contact: '',
                                                performed_by: '',
                                                veterinarian_id: '',
                                                veterinarian_license: '',
                                                status: 'completed',
                                                notes: ''
                                            });
                                        }}>
                                            Cancelar
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    {laboratoryTests.length > 0 ? (
                                        <div className="clinical-timeline">
                                            {laboratoryTests.map((test, index) => (
                                                <div 
                                                    key={test.id || `test-${index}`} 
                                                    className="timeline-event foxy-glass clickable-event"
                                                    onClick={() => {
                                                        setSelectedTest(test);
                                                        setIsTestDetailModalOpen(true);
                                                    }}
                                                    title="Haz clic para ver detalles completos"
                                                >
                                                    <div className="event-date">
                                                        <span>{test.test_date ? formatDateDDMMYYYY(test.test_date) : 'Sin fecha'}</span>
                                                        <span className="event-type">{getTestTypeLabel(test.test_type)}</span>
                                                    </div>
                                                    <div className="event-details">
                                                        <h4 style={{ fontWeight: 'normal' }}>{test.test_name || getTestTypeLabel(test.test_type)}</h4>
                                                        {test.reason && (
                                                            <p><strong>Motivo:</strong> {test.reason}</p>
                                                        )}
                                                        {test.results_text && (
                                                            <p className="notes-small">{test.results_text.substring(0, 80)}{test.results_text.length > 80 ? '...' : ''}</p>
                                                        )}
                                                        {test.laboratory_name && (
                                                            <p><strong>Laboratorio:</strong> {test.laboratory_name}</p>
                                                        )}
                                                    </div>
                                                    <div className="event-actions">
                                                        <button
                                                            className="btn-delete-event"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                deleteTest(test.id);
                                                            }}
                                                            title="Eliminar examen"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="empty-state">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
                                                <path d="M9 2v6h6V2"></path>
                                                <path d="M12 2v6"></path>
                                                <path d="M9 8h6"></path>
                                                <path d="M5 12h14"></path>
                                                <path d="M5 16h14"></path>
                                                <path d="M5 20h14"></path>
                                                <circle cx="9" cy="15" r="1"></circle>
                                                <circle cx="15" cy="15" r="1"></circle>
                                            </svg>
                                            <h3>No hay exámenes complementarios registrados</h3>
                                            <p>No hay exámenes complementarios registrados para {patient.name}.</p>
                                            <span>Registra los exámenes de laboratorio, radiografías y otros estudios realizados.</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === 'surgery' && (
                        <Suspense fallback={<div>Cargando...</div>}>
                            <SurgeryTab 
                                patient={patient}
                                tenantId={tenantId}
                                staffMembers={staffMembers}
                                onSurgeryViewDetails={(surgery) => {
                                    setSelectedSurgery(surgery);
                                    setIsSurgeryDetailModalOpen(true);
                                }}
                            />
                        </Suspense>
                    )}

                    {/* Código antiguo removido - ahora usando componentes */}
                    {false && activeTab === 'surgery-old' && (
                        <div className="tab-pane fadeIn">
                            <div className="section-header-actions">
                                <h3><i className="fi fi-ts-scissors"></i> Procedimientos Quirúrgicos</h3>
                            </div>

                            {/* Banner de sesiones guardadas para Procedimientos Quirúrgicos - Solo mostrar cuando NO se está agregando */}
                            {patient?.id && (
                                <SavedSessionsBanner 
                                    onContinueSession={handleContinueFromBanner}
                                    patientId={patient.id}
                                    formType="surgery"
                                    isFormOpen={isAddingSurgery}
                                />
                            )}
                            {!isAddingSurgery && (
                                <>
                                    {surgicalProcedures.length > 0 ? (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                            <h3 style={{ margin: 0 }}><i className="fi fi-ts-scissors"></i> Procedimientos Quirúrgicos</h3>
                                            <button 
                                                className="btn-action-icon" 
                                                onClick={() => {
                                                    resetSurgeryForm();
                                                    setIsAddingSurgery(true);
                                                }}
                                                title="Registrar Procedimiento Quirúrgico"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: '0',
                                                    cursor: 'pointer',
                                                    transition: 'transform 0.2s ease',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1)';
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10"></circle>
                                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                            <h3 style={{ margin: 0 }}><i className="fi fi-ts-scissors"></i> Procedimientos Quirúrgicos</h3>
                                            <button 
                                                className="btn-action-icon" 
                                                onClick={() => {
                                                    resetSurgeryForm();
                                                    setIsAddingSurgery(true);
                                                }}
                                                title="Registrar Primer Procedimiento Quirúrgico"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: '0',
                                                    cursor: 'pointer',
                                                    transition: 'transform 0.2s ease',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1)';
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10"></circle>
                                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {isAddingSurgery ? (
                                <form className="soap-form vaccine-form foxy-glass" onSubmit={handleSaveSurgery}>
                                    <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Procedimiento Quirúrgico</h4>
                                        <button 
                                            className="btn-secondary" 
                                            type="button"
                                            onClick={() => {
                                                resetSurgeryForm();
                                                setIsAddingSurgery(false);
                                            }}
                                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M19 12H5"></path>
                                                <polyline points="12 19 5 12 12 5"></polyline>
                                            </svg>
                                            Volver
                                        </button>
                                    </div>
                                    
                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-scissors"></i> Nombre del Procedimiento *</label>
                                            <input
                                                type="text"
                                                placeholder="Ej: Ovariohisterectomía, Castración, Exploración abdominal..."
                                                value={surgeryData.procedure_name}
                                                onChange={(e) => setSurgeryData({ ...surgeryData, procedure_name: e.target.value })}
                                                required
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Procedimiento *</label>
                                            <FoxySelect
                                                value={surgeryData.procedure_type}
                                                onChange={(val) => setSurgeryData({ ...surgeryData, procedure_type: val })}
                                                options={[
                                                    { value: 'elective', label: 'Electivo' },
                                                    { value: 'emergency', label: 'Emergencia' },
                                                    { value: 'diagnostic', label: 'Diagnóstico' },
                                                    { value: 'therapeutic', label: 'Terapéutico' },
                                                    { value: 'other', label: 'Otro' }
                                                ]}
                                                placeholder="Seleccionar tipo"
                                            />
                                        </div>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-calendar-check"></i> Fecha del Procedimiento *</label>
                                            <FoxyDatePicker
                                                value={surgeryData.procedure_date}
                                                onChange={(val) => setSurgeryData({ ...surgeryData, procedure_date: val })}
                                                maxDate={new Date().toISOString().split('T')[0]}
                                                label="Seleccionar fecha del procedimiento"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-clock"></i> Hora</label>
                                            <FoxyTimePicker
                                                value={surgeryData.procedure_time}
                                                onChange={(val) => setSurgeryData({ ...surgeryData, procedure_time: val })}
                                                start="00:00"
                                                end="23:59"
                                                stepMinutes={15}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-hourglass-end"></i> Duración (minutos)</label>
                                            <input
                                                type="number"
                                                placeholder="Duración en minutos"
                                                value={surgeryData.duration_minutes}
                                                onChange={(e) => setSurgeryData({ ...surgeryData, duration_minutes: e.target.value })}
                                                min="0"
                                            />
                                        </div>
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Protocolo Anestésico</h4>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-file-medical"></i> Protocolo Anestésico</label>
                                                <textarea
                                                    placeholder="Describe el protocolo anestésico utilizado..."
                                                    value={surgeryData.anesthetic_protocol}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, anesthetic_protocol: e.target.value })}
                                                    rows="3"
                                                ></textarea>
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-pills"></i> Medicación Pre-Anestésica</label>
                                                <input
                                                    type="text"
                                                    placeholder="Medicación administrada antes de la anestesia"
                                                    value={surgeryData.pre_anesthetic_medication}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, pre_anesthetic_medication: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-syringe"></i> Agente de Inducción</label>
                                                <input
                                                    type="text"
                                                    placeholder="Ej: Propofol, Ketamina..."
                                                    value={surgeryData.induction_agent}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, induction_agent: e.target.value })}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-syringe"></i> Agente de Mantenimiento</label>
                                                <input
                                                    type="text"
                                                    placeholder="Ej: Isoflurano, Sevoflurano..."
                                                    value={surgeryData.maintenance_agent}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, maintenance_agent: e.target.value })}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-hourglass-end"></i> Duración Anestesia (min)</label>
                                                <div className="custom-number-input">
                                                    <input
                                                        type="text"
                                                        placeholder="Minutos"
                                                        value={surgeryData.anesthetic_duration_minutes}
                                                        onChange={(e) => {
                                                            const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? surgeryData.anesthetic_duration_minutes : e.target.value);
                                                            setSurgeryData({ ...surgeryData, anesthetic_duration_minutes: val });
                                                        }}
                                                        className="number-input-field"
                                                    />
                                                    <div className="number-input-buttons">
                                                        <button
                                                            type="button"
                                                            className="number-btn number-btn-up"
                                                            onClick={() => setSurgeryData({ ...surgeryData, anesthetic_duration_minutes: String((Number(surgeryData.anesthetic_duration_minutes) || 0) + 1) })}
                                                            title="Aumentar"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="18 15 12 9 6 15"></polyline>
                                                            </svg>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="number-btn number-btn-down"
                                                            onClick={() => setSurgeryData({ ...surgeryData, anesthetic_duration_minutes: String(Math.max(0, (Number(surgeryData.anesthetic_duration_minutes) || 0) - 1)) })}
                                                            disabled={Number(surgeryData.anesthetic_duration_minutes) <= 0}
                                                            title="Disminuir"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="6 9 12 15 18 9"></polyline>
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                                        <label><i className="fi fi-ts-heart-rate"></i> Monitoreo Durante Cirugía</label>
                                        <textarea
                                            placeholder="Registra datos de monitoreo: FC, FR, temperatura, presión arterial, saturación de O2, etc."
                                            value={surgeryData.monitoring_notes}
                                            onChange={(e) => setSurgeryData({ ...surgeryData, monitoring_notes: e.target.value })}
                                            rows="3"
                                        ></textarea>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-stethoscope"></i> Hallazgos Quirúrgicos</label>
                                            <textarea
                                                placeholder="Describe los hallazgos durante la cirugía..."
                                                value={surgeryData.surgical_findings}
                                                onChange={(e) => setSurgeryData({ ...surgeryData, surgical_findings: e.target.value })}
                                                rows="4"
                                            ></textarea>
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-exclamation-triangle"></i> Complicaciones</label>
                                            <textarea
                                                placeholder="Describe cualquier complicación durante o después del procedimiento..."
                                                value={surgeryData.complications}
                                                onChange={(e) => setSurgeryData({ ...surgeryData, complications: e.target.value })}
                                                rows="4"
                                            ></textarea>
                                        </div>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-tint"></i> Pérdida de Sangre (ml)</label>
                                            <div className="custom-number-input">
                                                <input
                                                    type="text"
                                                    placeholder="Pérdida estimada en mililitros"
                                                    value={surgeryData.blood_loss_ml}
                                                    onChange={(e) => {
                                                        const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? surgeryData.blood_loss_ml : e.target.value);
                                                        setSurgeryData({ ...surgeryData, blood_loss_ml: val });
                                                    }}
                                                    className="number-input-field"
                                                />
                                                <div className="number-input-buttons">
                                                    <button
                                                        type="button"
                                                        className="number-btn number-btn-up"
                                                        onClick={() => setSurgeryData({ ...surgeryData, blood_loss_ml: String((Number(surgeryData.blood_loss_ml) || 0) + 1) })}
                                                        title="Aumentar"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="18 15 12 9 6 15"></polyline>
                                                        </svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="number-btn number-btn-down"
                                                        onClick={() => setSurgeryData({ ...surgeryData, blood_loss_ml: String(Math.max(0, (Number(surgeryData.blood_loss_ml) || 0) - 1)) })}
                                                        disabled={Number(surgeryData.blood_loss_ml) <= 0}
                                                        title="Disminuir"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="6 9 12 15 18 9"></polyline>
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-hourglass-end"></i> Tiempo de Recuperación (min)</label>
                                            <div className="custom-number-input">
                                                <input
                                                    type="text"
                                                    placeholder="Minutos hasta recuperación completa"
                                                    value={surgeryData.recovery_time_minutes}
                                                    onChange={(e) => {
                                                        const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? surgeryData.recovery_time_minutes : e.target.value);
                                                        setSurgeryData({ ...surgeryData, recovery_time_minutes: val });
                                                    }}
                                                    className="number-input-field"
                                                />
                                                <div className="number-input-buttons">
                                                    <button
                                                        type="button"
                                                        className="number-btn number-btn-up"
                                                        onClick={() => setSurgeryData({ ...surgeryData, recovery_time_minutes: String((Number(surgeryData.recovery_time_minutes) || 0) + 1) })}
                                                        title="Aumentar"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="18 15 12 9 6 15"></polyline>
                                                        </svg>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="number-btn number-btn-down"
                                                        onClick={() => setSurgeryData({ ...surgeryData, recovery_time_minutes: String(Math.max(0, (Number(surgeryData.recovery_time_minutes) || 0) - 1)) })}
                                                        disabled={Number(surgeryData.recovery_time_minutes) <= 0}
                                                        title="Disminuir"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                            <polyline points="6 9 12 15 18 9"></polyline>
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Manejo Postoperatorio</h4>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-pills"></i> Medicación Postoperatoria</label>
                                                <textarea
                                                    placeholder="Medicación administrada después del procedimiento..."
                                                    value={surgeryData.post_op_medication}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, post_op_medication: e.target.value })}
                                                    rows="3"
                                                ></textarea>
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-clipboard-check"></i> Instrucciones Postoperatorias</label>
                                                <textarea
                                                    placeholder="Instrucciones para el propietario sobre el cuidado postoperatorio..."
                                                    value={surgeryData.post_op_instructions}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, post_op_instructions: e.target.value })}
                                                    rows="4"
                                                ></textarea>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Equipo Quirúrgico</h4>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-user-doctor"></i> Cirujano Principal *</label>
                                                <FoxySelect
                                                    value={surgeryData.surgeon_id}
                                                    onChange={(val) => {
                                                        const selectedSurgeon = staffMembers.find(s => s.id === val);
                                                        setSurgeryData({
                                                            ...surgeryData,
                                                            surgeon_id: val,
                                                            surgeon_license: selectedSurgeon?.license_number || selectedSurgeon?.license || ''
                                                        });
                                                    }}
                                                    options={[
                                                        { value: '', label: 'Seleccionar cirujano...' },
                                                        ...(staffMembers && staffMembers.length > 0
                                                            ? staffMembers.map(staff => ({
                                                                value: staff.id,
                                                                label: `${staff.name}${staff.specialty ? ` - ${staff.specialty}` : ''}`
                                                            }))
                                                            : [{
                                                                value: '',
                                                                label: staffMembers === null || staffMembers === undefined 
                                                                    ? 'Cargando...' 
                                                                    : 'No hay personal disponible',
                                                                disabled: true
                                                            }]
                                                        )
                                                    ]}
                                                    placeholder="Seleccionar cirujano"
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-id-card"></i> Cédula Profesional</label>
                                                <input
                                                    type="text"
                                                    placeholder="Cédula profesional del cirujano"
                                                    value={surgeryData.surgeon_license}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, surgeon_license: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-user-doctor"></i> Asistente Quirúrgico</label>
                                                <FoxySelect
                                                    value={surgeryData.assistant_id}
                                                    onChange={(val) => setSurgeryData({ ...surgeryData, assistant_id: val })}
                                                    options={[
                                                        { value: '', label: 'Seleccionar asistente...' },
                                                        ...(staffMembers && staffMembers.length > 0
                                                            ? staffMembers.map(staff => ({
                                                                value: staff.id,
                                                                label: `${staff.name}${staff.specialty ? ` - ${staff.specialty}` : ''}`
                                                            }))
                                                            : [{
                                                                value: '',
                                                                label: staffMembers === null || staffMembers === undefined 
                                                                    ? 'Cargando...' 
                                                                    : 'No hay personal disponible',
                                                                disabled: true
                                                            }]
                                                        )
                                                    ]}
                                                    placeholder="Seleccionar asistente"
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-user-doctor"></i> Anestesiólogo</label>
                                                <FoxySelect
                                                    value={surgeryData.anesthetist_id}
                                                    onChange={(val) => setSurgeryData({ ...surgeryData, anesthetist_id: val })}
                                                    options={[
                                                        { value: '', label: 'Seleccionar anestesiólogo...' },
                                                        ...(staffMembers && staffMembers.length > 0
                                                            ? staffMembers.map(staff => ({
                                                                value: staff.id,
                                                                label: `${staff.name}${staff.specialty ? ` - ${staff.specialty}` : ''}`
                                                            }))
                                                            : [{
                                                                value: '',
                                                                label: staffMembers === null || staffMembers === undefined 
                                                                    ? 'Cargando...' 
                                                                    : 'No hay personal disponible',
                                                                disabled: true
                                                            }]
                                                        )
                                                    ]}
                                                    placeholder="Seleccionar anestesiólogo"
                                                />
                                            </div>
                                        </div>
                                        <div className="form-group" style={{ marginTop: '1rem' }}>
                                            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: '0.5rem' }}>
                                                <span>Consentimiento Informado Firmado</span>
                                                <input
                                                    type="checkbox"
                                                    checked={surgeryData.consent_signed}
                                                    onChange={(e) => setSurgeryData({ ...surgeryData, consent_signed: e.target.checked })}
                                                    style={{ margin: 0 }}
                                                />
                                            </label>
                                        </div>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-calendar-check"></i> Fecha de Seguimiento</label>
                                            <FoxyDatePicker
                                                value={surgeryData.follow_up_date}
                                                onChange={(val) => setSurgeryData({ ...surgeryData, follow_up_date: val })}
                                                minDate={surgeryData.procedure_date}
                                                label="Seleccionar fecha de seguimiento"
                                            />
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1rem' }}>
                                        <label><i className="fi fi-ts-dollar-sign"></i> Precio (Opcional - para facturación)</label>
                                        <div className="custom-number-input">
                                            <input
                                                type="text"
                                                placeholder="0.00"
                                                value={surgeryData.price}
                                                onChange={(e) => {
                                                    const val = e.target.value === '' ? '' : (isNaN(Number(e.target.value)) ? surgeryData.price : e.target.value);
                                                    setSurgeryData({ ...surgeryData, price: val });
                                                }}
                                                className="number-input-field"
                                            />
                                            <div className="number-input-buttons">
                                                <button
                                                    type="button"
                                                    className="number-btn number-btn-up"
                                                    onClick={() => setSurgeryData({ ...surgeryData, price: String((Number(surgeryData.price) || 0) + 0.01) })}
                                                    title="Aumentar"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="18 15 12 9 6 15"></polyline>
                                                    </svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="number-btn number-btn-down"
                                                    onClick={() => setSurgeryData({ ...surgeryData, price: String(Math.max(0, (Number(surgeryData.price) || 0) - 0.01)) })}
                                                    disabled={Number(surgeryData.price) <= 0}
                                                    title="Disminuir"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="6 9 12 15 18 9"></polyline>
                                                    </svg>
                                                </button>
                                            </div>
                                        </div>
                                        <small style={{ opacity: 0.7, fontSize: '0.85rem', marginTop: '0.25rem', display: 'block' }}>
                                            Si ingresas un precio, se abrirá automáticamente el módulo de facturación al guardar
                                        </small>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1rem' }}>
                                        <label><i className="fi fi-ts-note"></i> Notas Adicionales</label>
                                        <textarea
                                            placeholder="Observaciones adicionales sobre el procedimiento..."
                                            value={surgeryData.notes}
                                            onChange={(e) => setSurgeryData({ ...surgeryData, notes: e.target.value })}
                                            rows="3"
                                        ></textarea>
                                    </div>

                                    <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                                        <button type="submit" className="btn-save-form">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="20 6 9 17 4 12"></polyline>
                                            </svg>
                                            Guardar
                                        </button>
                                        <button type="button" className="btn-cancel-form" onClick={() => {
                                            setIsAddingSurgery(false);
                                            clearFormData('surgery');
                                            setSurgeryData({
                                                procedure_name: '',
                                                procedure_type: 'elective',
                                                procedure_date: new Date().toISOString().split('T')[0],
                                                procedure_time: '',
                                                duration_minutes: '',
                                                anesthetic_protocol: '',
                                                pre_anesthetic_medication: '',
                                                induction_agent: '',
                                                maintenance_agent: '',
                                                anesthetic_duration_minutes: '',
                                                monitoring_notes: '',
                                                surgical_findings: '',
                                                complications: '',
                                                blood_loss_ml: '',
                                                post_op_medication: '',
                                                post_op_instructions: '',
                                                recovery_time_minutes: '',
                                                surgeon_id: '',
                                                surgeon_license: '',
                                                assistant_id: '',
                                                anesthetist_id: '',
                                                consent_signed: false,
                                                follow_up_date: '',
                                                follow_up_notes: '',
                                                notes: ''
                                            });
                                        }}>
                                            Cancelar
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    {surgicalProcedures.length > 0 ? (
                                        <div className="clinical-timeline">
                                            {surgicalProcedures.map((surgery, index) => (
                                                <div 
                                                    key={surgery.id || `surgery-${index}`} 
                                                    className="timeline-event foxy-glass clickable-event"
                                                    onClick={() => {
                                                        setSelectedSurgery(surgery);
                                                        setIsSurgeryDetailModalOpen(true);
                                                    }}
                                                    title="Haz clic para ver detalles completos"
                                                >
                                                    <div className="event-date">
                                                        <span>{surgery.procedure_date ? formatDateDDMMYYYY(surgery.procedure_date) : 'Sin fecha'}</span>
                                                        <span className="event-type">Cirugía</span>
                                                    </div>
                                                    <div className="event-details">
                                                        <h4 style={{ fontWeight: 'normal' }}>{surgery.procedure_name}</h4>
                                                        <p><strong>Tipo:</strong> {
                                                            surgery.procedure_type === 'elective' ? 'Electivo' :
                                                            surgery.procedure_type === 'emergency' ? 'Emergencia' :
                                                            surgery.procedure_type === 'diagnostic' ? 'Diagnóstico' :
                                                            surgery.procedure_type === 'therapeutic' ? 'Terapéutico' : 'Otro'
                                                        }</p>
                                                        {surgery.duration_minutes && (
                                                            <p><strong>Duración:</strong> {surgery.duration_minutes} minutos</p>
                                                        )}
                                                        {surgery.notes && (
                                                            <p className="notes-small">{surgery.notes.substring(0, 80)}{surgery.notes.length > 80 ? '...' : ''}</p>
                                                        )}
                                                    </div>
                                                    <div className="event-actions">
                                                        <button
                                                            className="btn-delete-event"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                deleteSurgery(surgery.id);
                                                            }}
                                                            title="Eliminar procedimiento"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#c62828" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'all 0.3s ease' }}>
                                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                                <line x1="10" y1="11" x2="10" y2="17"></line>
                                                                <line x1="14" y1="11" x2="14" y2="17"></line>
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="empty-state">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
                                                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path>
                                            </svg>
                                            <h3>No hay procedimientos quirúrgicos registrados</h3>
                                            <p>No hay procedimientos quirúrgicos registrados para {patient.name}.</p>
                                            <span>Registra las cirugías y procedimientos quirúrgicos realizados.</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === 'consents' && (
                        <Suspense fallback={<div>Cargando...</div>}>
                            <ConsentsTab 
                                patient={patient}
                                tenantId={tenantId}
                                staffMembers={staffMembers}
                                onConsentViewDetails={(consent) => {
                                    setSelectedConsent(consent);
                                    setIsConsentDetailModalOpen(true);
                                }}
                            />
                        </Suspense>
                    )}

                    {/* Código antiguo removido - ahora usando componentes */}
                    {false && activeTab === 'consents-old' && (
                        <div className="tab-pane fadeIn">
                            <div className="section-header-actions">
                                <h3><i className="fi fi-ts-file-contract"></i> Consentimientos Informados</h3>
                            </div>

                            {/* Banner de sesiones guardadas para Consentimientos Informados - Solo mostrar cuando NO se está agregando */}
                            {patient?.id && (
                                <SavedSessionsBanner 
                                    onContinueSession={handleContinueFromBanner}
                                    patientId={patient.id}
                                    formType="consent"
                                    isFormOpen={isAddingConsent}
                                />
                            )}
                            {!isAddingConsent && (
                                <>
                                    {informedConsents.length > 0 ? (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                            <h3 style={{ margin: 0 }}><i className="fi fi-ts-file-contract"></i> Consentimientos Informados</h3>
                                            <button 
                                                className="btn-action-icon" 
                                                onClick={() => {
                                                    setIsAddingConsent(true);
                                                    resetConsentForm();
                                                    if (patient?.owner_name) {
                                                        setTimeout(() => {
                                                            setConsentData(prev => ({ ...prev, owner_name: patient.owner_name }));
                                                        }, 100);
                                                    }
                                                }}
                                                title="Nuevo Consentimiento Informado"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: '0',
                                                    cursor: 'pointer',
                                                    transition: 'transform 0.2s ease',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1)';
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10"></circle>
                                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem', marginBottom: '1rem' }}>
                                            <h3 style={{ margin: 0 }}><i className="fi fi-ts-file-contract"></i> Consentimientos Informados</h3>
                                            <button 
                                                className="btn-action-icon" 
                                                onClick={() => {
                                                    setIsAddingConsent(true);
                                                    resetConsentForm();
                                                    if (patient?.owner_name) {
                                                        setTimeout(() => {
                                                            setConsentData(prev => ({ ...prev, owner_name: patient.owner_name }));
                                                        }, 100);
                                                    }
                                                }}
                                                title="Registrar Primer Consentimiento Informado"
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    padding: '0',
                                                    cursor: 'pointer',
                                                    transition: 'transform 0.2s ease',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center'
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1.1)';
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.transform = 'scale(1)';
                                                }}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2C6E91" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <circle cx="12" cy="12" r="10"></circle>
                                                    <line x1="12" y1="8" x2="12" y2="16"></line>
                                                    <line x1="8" y1="12" x2="16" y2="12"></line>
                                                </svg>
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}

                            {isAddingConsent ? (
                                <form className="soap-form vaccine-form foxy-glass" onSubmit={handleSaveConsent}>
                                    <div className="section-header-actions" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <h4 style={{ margin: 0, color: 'var(--primary-color)' }}>Nuevo Consentimiento Informado</h4>
                                        <button 
                                            className="btn-secondary" 
                                            type="button"
                                            onClick={() => {
                                                resetConsentForm();
                                                setIsAddingConsent(false);
                                            }}
                                            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M19 12H5"></path>
                                                <polyline points="12 19 5 12 12 5"></polyline>
                                            </svg>
                                            Volver
                                        </button>
                                    </div>
                                    
                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-clipboard-list"></i> Tipo de Consentimiento *</label>
                                            <FoxySelect
                                                value={consentData.consent_type}
                                                onChange={(val) => setConsentData({ ...consentData, consent_type: val })}
                                                options={[
                                                    { value: 'surgery', label: 'Cirugía' },
                                                    { value: 'anesthesia', label: 'Anestesia' },
                                                    { value: 'euthanasia', label: 'Eutanasia' },
                                                    { value: 'risky_procedure', label: 'Procedimiento de Riesgo' },
                                                    { value: 'other', label: 'Otro' }
                                                ]}
                                                placeholder="Seleccionar tipo"
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-file-medical"></i> Nombre del Procedimiento *</label>
                                            <input
                                                type="text"
                                                placeholder="Ej: Ovariohisterectomía, Anestesia general..."
                                                value={consentData.procedure_name}
                                                onChange={(e) => setConsentData({ ...consentData, procedure_name: e.target.value })}
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1rem' }}>
                                        <label><i className="fi fi-ts-file-medical-alt"></i> Descripción del Procedimiento</label>
                                        <textarea
                                            placeholder="Describe detalladamente el procedimiento que se realizará..."
                                            value={consentData.procedure_description}
                                            onChange={(e) => setConsentData({ ...consentData, procedure_description: e.target.value })}
                                            rows="4"
                                        ></textarea>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-exclamation-triangle"></i> Riesgos</label>
                                            <textarea
                                                placeholder="Describe los riesgos asociados al procedimiento..."
                                                value={consentData.risks}
                                                onChange={(e) => setConsentData({ ...consentData, risks: e.target.value })}
                                                rows="3"
                                            ></textarea>
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-check-circle"></i> Beneficios</label>
                                            <textarea
                                                placeholder="Describe los beneficios esperados del procedimiento..."
                                                value={consentData.benefits}
                                                onChange={(e) => setConsentData({ ...consentData, benefits: e.target.value })}
                                                rows="3"
                                            ></textarea>
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1rem' }}>
                                        <label><i className="fi fi-ts-clipboard-question"></i> Alternativas</label>
                                        <textarea
                                            placeholder="Describe las alternativas al procedimiento propuesto..."
                                            value={consentData.alternatives}
                                            onChange={(e) => setConsentData({ ...consentData, alternatives: e.target.value })}
                                            rows="3"
                                        ></textarea>
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Información del Propietario/Tutor</h4>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-user"></i> Nombre Completo *</label>
                                                <input
                                                    type="text"
                                                    placeholder="Nombre del propietario que firma"
                                                    value={consentData.owner_name}
                                                    onChange={(e) => setConsentData({ ...consentData, owner_name: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-users"></i> Relación con la Mascota</label>
                                                <FoxySelect
                                                    value={consentData.owner_relationship}
                                                    onChange={(val) => setConsentData({ ...consentData, owner_relationship: val })}
                                                    options={[
                                                        { value: 'owner', label: 'Propietario' },
                                                        { value: 'authorized_person', label: 'Persona Autorizada' },
                                                        { value: 'guardian', label: 'Tutor Legal' }
                                                    ]}
                                                    placeholder="Seleccionar relación"
                                                />
                                            </div>
                                        </div>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-id-card"></i> Número de Identificación</label>
                                                <input
                                                    type="text"
                                                    placeholder="DNI, Cédula, etc."
                                                    value={consentData.owner_id_number}
                                                    onChange={(e) => setConsentData({ ...consentData, owner_id_number: e.target.value })}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-phone-call"></i> Teléfono</label>
                                                <input
                                                    type="tel"
                                                    placeholder="Teléfono de contacto"
                                                    value={consentData.owner_phone}
                                                    onChange={(e) => setConsentData({ ...consentData, owner_phone: e.target.value })}
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-envelope"></i> Email</label>
                                                <input
                                                    type="email"
                                                    placeholder="Email de contacto"
                                                    value={consentData.owner_email}
                                                    onChange={(e) => setConsentData({ ...consentData, owner_email: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Firma del Propietario (Opcional)</h4>
                                        <div style={{ border: '2px dashed var(--glass-border)', borderRadius: '12px', padding: '1rem', background: 'rgba(255, 255, 255, 0.5)' }}>
                                            <canvas
                                                id="owner-signature-canvas"
                                                width="600"
                                                height="150"
                                                style={{ 
                                                    width: '100%', 
                                                    height: '150px', 
                                                    border: '1px solid var(--glass-border)', 
                                                    borderRadius: '8px',
                                                    cursor: 'crosshair',
                                                    background: 'white',
                                                    touchAction: 'none'
                                                }}
                                                onMouseDown={handleOwnerSignatureStart}
                                                onMouseMove={handleOwnerSignatureMove}
                                                onMouseUp={handleOwnerSignatureEnd}
                                                onMouseLeave={handleOwnerSignatureEnd}
                                                onTouchStart={handleOwnerSignatureStart}
                                                onTouchMove={handleOwnerSignatureMove}
                                                onTouchEnd={handleOwnerSignatureEnd}
                                            ></canvas>
                                            <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                                                <button type="button" className="btn-action-small" onClick={clearOwnerSignature}>
                                                    Limpiar Firma
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="soap-legal-section foxy-glass" style={{ marginTop: '1.5rem', padding: '1rem' }}>
                                        <h4 style={{ marginBottom: '1rem', color: 'var(--primary-color)' }}>Información del Veterinario</h4>
                                        <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-user-doctor"></i> Veterinario Responsable</label>
                                                <FoxySelect
                                                    value={consentData.veterinarian_id}
                                                    onChange={(val) => {
                                                        const selectedVet = staffMembers.find(s => s.id === val);
                                                        setConsentData({
                                                            ...consentData,
                                                            veterinarian_id: val,
                                                            veterinarian_license: selectedVet?.license_number || selectedVet?.license || ''
                                                        });
                                                    }}
                                                    options={[
                                                        { value: '', label: 'Seleccionar veterinario...' },
                                                        ...(staffMembers.length > 0
                                                            ? staffMembers.map(staff => ({
                                                                value: staff.id,
                                                                label: `${staff.name}${staff.specialty ? ` - ${staff.specialty}` : ''}`
                                                            }))
                                                            : [{ value: '', label: 'No hay veterinarios disponibles', disabled: true }]
                                                        )
                                                    ]}
                                                    placeholder="Seleccionar veterinario"
                                                />
                                            </div>
                                            <div className="form-group">
                                                <label><i className="fi fi-ts-id-card"></i> Cédula Profesional</label>
                                                <input
                                                    type="text"
                                                    placeholder="Cédula profesional"
                                                    value={consentData.veterinarian_license}
                                                    onChange={(e) => setConsentData({ ...consentData, veterinarian_license: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                        <div style={{ marginTop: '1rem' }}>
                                            <label><i className="fi fi-ts-signature"></i> Firma del Veterinario (Opcional)</label>
                                            <div style={{ border: '2px dashed var(--glass-border)', borderRadius: '12px', padding: '1rem', background: 'rgba(255, 255, 255, 0.5)', marginTop: '0.5rem' }}>
                                                <canvas
                                                    id="vet-signature-canvas"
                                                    width="600"
                                                    height="150"
                                                    style={{ 
                                                        width: '100%', 
                                                        height: '150px', 
                                                        border: '1px solid var(--glass-border)', 
                                                        borderRadius: '8px',
                                                        cursor: 'crosshair',
                                                        background: 'white',
                                                        touchAction: 'none'
                                                    }}
                                                    onMouseDown={handleVetSignatureStart}
                                                    onMouseMove={handleVetSignatureMove}
                                                    onMouseUp={handleVetSignatureEnd}
                                                    onMouseLeave={handleVetSignatureEnd}
                                                    onTouchStart={handleVetSignatureStart}
                                                    onTouchMove={handleVetSignatureMove}
                                                    onTouchEnd={handleVetSignatureEnd}
                                                ></canvas>
                                                <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                                                    <button type="button" className="btn-action-small" onClick={clearVetSignature}>
                                                        Limpiar Firma
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="form-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1.5rem' }}>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-user"></i> Testigo 1 (Opcional)</label>
                                            <input
                                                type="text"
                                                placeholder="Nombre del primer testigo"
                                                value={consentData.witness1_name}
                                                onChange={(e) => setConsentData({ ...consentData, witness1_name: e.target.value })}
                                            />
                                        </div>
                                        <div className="form-group">
                                            <label><i className="fi fi-ts-user"></i> Testigo 2 (Opcional)</label>
                                            <input
                                                type="text"
                                                placeholder="Nombre del segundo testigo"
                                                value={consentData.witness2_name}
                                                onChange={(e) => setConsentData({ ...consentData, witness2_name: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                                        <label><i className="fi fi-ts-calendar-check"></i> Fecha de Expiración (Opcional)</label>
                                        <FoxyDatePicker
                                            value={consentData.expiration_date}
                                            onChange={(val) => setConsentData({ ...consentData, expiration_date: val })}
                                            minDate={new Date().toISOString().split('T')[0]}
                                            label="Seleccionar fecha de expiración"
                                        />
                                    </div>

                                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                                        <label><i className="fi fi-ts-note"></i> Notas Adicionales</label>
                                        <textarea
                                            placeholder="Observaciones adicionales sobre el consentimiento..."
                                            value={consentData.notes}
                                            onChange={(e) => setConsentData({ ...consentData, notes: e.target.value })}
                                            rows="3"
                                        ></textarea>
                                    </div>

                                    <div className="form-actions" style={{ marginTop: '1.5rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
                                        <button type="submit" className="btn-save-form">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="20 6 9 17 4 12"></polyline>
                                            </svg>
                                            Guardar
                                        </button>
                                        <button type="button" className="btn-print-form" onClick={handlePrintConsent}>
                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <polyline points="6 9 6 2 18 2 18 9"></polyline>
                                                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                                                <rect x="6" y="14" width="12" height="8"></rect>
                                            </svg>
                                            Imprimir
                                        </button>
                                        <button type="button" className="btn-cancel-form" onClick={() => {
                                            setIsAddingConsent(false);
                                            clearFormData('consent');
                                            clearOwnerSignature();
                                            clearVetSignature();
                                            setConsentData({
                                                consent_type: 'surgery',
                                                procedure_name: '',
                                                procedure_description: '',
                                                risks: '',
                                                benefits: '',
                                                alternatives: '',
                                                owner_name: '',
                                                owner_relationship: 'owner',
                                                owner_id_number: '',
                                                owner_phone: '',
                                                owner_email: '',
                                                owner_signature: '',
                                                veterinarian_id: '',
                                                veterinarian_license: '',
                                                veterinarian_signature: '',
                                                witness1_name: '',
                                                witness2_name: '',
                                                linked_surgery_id: '',
                                                expiration_date: '',
                                                notes: ''
                                            });
                                        }}>
                                            Cancelar
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <>
                                    {informedConsents.length > 0 ? (
                                        <div className="clinical-timeline">
                                            {informedConsents.map((consent, index) => (
                                                <div 
                                                    key={consent.id || `consent-${index}`} 
                                                    className="timeline-event foxy-glass clickable-event"
                                                    onClick={() => {
                                                        setSelectedConsent(consent);
                                                        setIsConsentDetailModalOpen(true);
                                                    }}
                                                    title="Haz clic para ver detalles completos"
                                                >
                                                    <div className="event-date">
                                                        <span>{consent.consent_date ? formatDateDDMMYYYY(consent.consent_date) : 'Sin fecha'}</span>
                                                        <span className="event-type">{getConsentTypeLabel(consent.consent_type)}</span>
                                                    </div>
                                                    <div className="event-details">
                                                        <h4 style={{ fontWeight: 'normal' }}>{consent.procedure_name}</h4>
                                                        <p><strong>Propietario:</strong> {consent.owner_name}</p>
                                                        {consent.procedure_description && (
                                                            <p className="notes-small">{consent.procedure_description.substring(0, 80)}{consent.procedure_description.length > 80 ? '...' : ''}</p>
                                                        )}
                                                        {consent.status === 'signed' && (
                                                            <p style={{ marginTop: '0.5rem', color: 'var(--primary-color)', fontWeight: 'bold', fontSize: '0.85rem' }}>✓ Firmado</p>
                                                        )}
                                                    </div>
                                                    <div className="event-actions">
                                                        <button
                                                            className="btn-delete-event"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                deleteConsent(consent.id);
                                                            }}
                                                            title="Eliminar consentimiento"
                                                        >
                                                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                                <polyline points="3 6 5 6 21 6"></polyline>
                                                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                            </svg>
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="empty-state">
                                            <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
                                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                                <polyline points="14 2 14 8 20 8"></polyline>
                                                <line x1="16" y1="13" x2="8" y2="13"></line>
                                                <line x1="16" y1="17" x2="8" y2="17"></line>
                                                <polyline points="10 9 9 9 8 9"></polyline>
                                            </svg>
                                            <h3>No hay consentimientos informados registrados</h3>
                                            <p>No hay consentimientos informados registrados para {patient.name}.</p>
                                            <span>Registra los consentimientos informados para procedimientos quirúrgicos, anestesia y otros procedimientos.</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === 'soap' && (
                        <SOAPTab 
                            patient={patient}
                            tenantId={tenantId}
                            onBackToHistory={() => {
                                resetSoapForm();
                                setActiveTab('history');
                                setHistorySubTab('clinical');
                            }}
                            onNoteSaved={(data) => {
                                // Recargar historial después de guardar
                                fetchHistory();
                            }}
                        />
                    )}

                    {/* Código antiguo removido - ahora usando componentes */}
                    {/* El código antiguo de SOAP ha sido movido al componente SOAPTab */}

                </div>
            </div>

            {/* Modal de Detalles del Historial */}
            {isHistoryDetailModalOpen && selectedHistoryItem && createPortal((
                <div className="modal-overlay history-detail-overlay" onClick={() => setIsHistoryDetailModalOpen(false)}>
                    <div className="modal-content history-detail-modal foxy-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles del Registro</h2>
                            <button className="btn-close-modal" onClick={() => setIsHistoryDetailModalOpen(false)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="detail-section">
                                <div className="detail-row">
                                    <strong>Fecha:</strong>
                                    <span>{selectedHistoryItem.date ? formatDateDDMMYYYY(selectedHistoryItem.date) : '—'}</span>
                                </div>
                                {selectedHistoryItem.time && (
                                    <div className="detail-row">
                                        <strong>Hora:</strong>
                                        <span>{selectedHistoryItem.time}</span>
                                    </div>
                                )}
                                <div className="detail-row">
                                    <strong>Tipo:</strong>
                                    <span>{selectedHistoryItem.type}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Estado:</strong>
                                    <span className={`status-pill ${selectedHistoryItem.status.toLowerCase()}`}>{selectedHistoryItem.status}</span>
                                </div>
                            </div>
                            
                            {selectedHistoryItem.notes && (
                                <div className="detail-section">
                                    <h3>Información Completa</h3>
                                    <div className="soap-details">
                                        {selectedHistoryItem.notes.split('\n').map((line, index) => {
                                            if (!line.trim()) return null;
                                            // Formatear cada línea de SOAP
                                            let formattedLine = line;
                                            if (line.startsWith('S:')) {
                                                formattedLine = <><strong style={{ fontWeight: 500 }}>Subjetivo:</strong> {line.substring(2).trim()}</>;
                                            } else if (line.startsWith('O:')) {
                                                formattedLine = <><strong style={{ fontWeight: 500 }}>Objetivo:</strong> {line.substring(2).trim()}</>;
                                            } else if (line.startsWith('A:')) {
                                                formattedLine = <><strong style={{ fontWeight: 500 }}>Análisis:</strong> {line.substring(2).trim()}</>;
                                            } else if (line.startsWith('P:')) {
                                                formattedLine = <><strong style={{ fontWeight: 500 }}>Plan:</strong> {line.substring(2).trim()}</>;
                                            }
                                            return (
                                                <div key={index} className="soap-line">
                                                    {formattedLine}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {selectedHistoryItem.fullData && (
                                <div className="detail-section">
                                    <h3>Datos Adicionales</h3>
                                    {selectedHistoryItem.fullData.consultation_reason && (
                                        <div className="detail-row">
                                            <strong>Motivo de Consulta:</strong>
                                            <span>{selectedHistoryItem.fullData.consultation_reason}</span>
                                        </div>
                                    )}
                                    {selectedHistoryItem.fullData.veterinarian_id && (
                                        <div className="detail-row">
                                            <strong>Veterinario:</strong>
                                            <span>{staffMembers.find(s => s.id === selectedHistoryItem.fullData.veterinarian_id)?.name || 'N/A'}</span>
                                        </div>
                                    )}
                                    {selectedHistoryItem.fullData.veterinarian_license && (
                                        <div className="detail-row">
                                            <strong>Cédula Profesional:</strong>
                                            <span>{selectedHistoryItem.fullData.veterinarian_license}</span>
                                        </div>
                                    )}
                                    {selectedHistoryItem.fullData.digital_signature && (
                                        <div className="detail-row">
                                            <strong>Firma Digital:</strong>
                                            <img src={selectedHistoryItem.fullData.digital_signature} alt="Firma" style={{ maxWidth: '200px', marginTop: '0.5rem', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            ), document.body)}

            {/* Modal de Detalles de Vacuna */}
            {isVaccineDetailModalOpen && selectedVaccine && createPortal((
                <div className="modal-overlay history-detail-overlay" onClick={() => setIsVaccineDetailModalOpen(false)}>
                    <div className="modal-content history-detail-modal foxy-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles de Vacuna</h2>
                            <button className="btn-close-modal" onClick={() => setIsVaccineDetailModalOpen(false)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="detail-section">
                                <div className="detail-row">
                                    <strong>Fecha:</strong>
                                    <span>{selectedVaccine.administration_date ? formatDateDDMMYYYY(selectedVaccine.administration_date) : 'Sin fecha'}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Nombre:</strong>
                                    <span>{selectedVaccine.vaccine_name || 'Sin nombre'}</span>
                                </div>
                                {selectedVaccine.vaccine_type && (
                                    <div className="detail-row">
                                        <strong>Tipo:</strong>
                                        <span>{selectedVaccine.vaccine_type}</span>
                                    </div>
                                )}
                                {selectedVaccine.batch_number && (
                                    <div className="detail-row">
                                        <strong>Lote:</strong>
                                        <span>{selectedVaccine.batch_number}</span>
                                    </div>
                                )}
                                {selectedVaccine.dose_number && (
                                    <div className="detail-row">
                                        <strong>Dosis #:</strong>
                                        <span>{selectedVaccine.dose_number}</span>
                                    </div>
                                )}
                                <div className="detail-row">
                                    <strong>Vía de Administración:</strong>
                                    <span>{selectedVaccine.administration_route || 'No especificada'}</span>
                                </div>
                                {selectedVaccine.administration_site && (
                                    <div className="detail-row">
                                        <strong>Sitio:</strong>
                                        <span>{selectedVaccine.administration_site}</span>
                                    </div>
                                )}
                                {selectedVaccine.next_due_date && (
                                    <div className="detail-row">
                                        <strong>Próxima Dosis:</strong>
                                        <span>{formatDateDDMMYYYY(selectedVaccine.next_due_date)}</span>
                                    </div>
                                )}
                                {selectedVaccine.veterinarian_id && (
                                    <div className="detail-row">
                                        <strong>Veterinario:</strong>
                                        <span>{staffMembers.find(s => s.id === selectedVaccine.veterinarian_id)?.name || 'N/A'}</span>
                                    </div>
                                )}
                                {selectedVaccine.veterinarian_license && (
                                    <div className="detail-row">
                                        <strong>Cédula Profesional:</strong>
                                        <span>{selectedVaccine.veterinarian_license}</span>
                                    </div>
                                )}
                                {selectedVaccine.notes && (
                                    <div className="detail-section">
                                        <h3>Notas</h3>
                                        <div className="soap-details">
                                            <div className="soap-line">{selectedVaccine.notes}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ), document.body)}

            {/* Modal de Detalles de Desparasitación */}
            {isDewormingDetailModalOpen && selectedDeworming && createPortal((
                <div className="modal-overlay history-detail-overlay" onClick={() => setIsDewormingDetailModalOpen(false)}>
                    <div className="modal-content history-detail-modal foxy-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles de Desparasitación</h2>
                            <button className="btn-close-modal" onClick={() => setIsDewormingDetailModalOpen(false)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="detail-section">
                                <div className="detail-row">
                                    <strong>Fecha:</strong>
                                    <span>{selectedDeworming.administration_date ? formatDateDDMMYYYY(selectedDeworming.administration_date) : 'Sin fecha'}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Producto:</strong>
                                    <span>{selectedDeworming.product_name || 'Sin nombre'}</span>
                                </div>
                                {selectedDeworming.active_ingredient && (
                                    <div className="detail-row">
                                        <strong>Principio Activo:</strong>
                                        <span>{selectedDeworming.active_ingredient}</span>
                                    </div>
                                )}
                                {selectedDeworming.batch_number && (
                                    <div className="detail-row">
                                        <strong>Lote:</strong>
                                        <span>{selectedDeworming.batch_number}</span>
                                    </div>
                                )}
                                <div className="detail-row">
                                    <strong>Vía de Administración:</strong>
                                    <span>{selectedDeworming.administration_route || 'No especificada'}</span>
                                </div>
                                {selectedDeworming.dose && (
                                    <div className="detail-row">
                                        <strong>Dosis:</strong>
                                        <span>{selectedDeworming.dose}</span>
                                    </div>
                                )}
                                {selectedDeworming.weight_at_time && (
                                    <div className="detail-row">
                                        <strong>Peso al Momento:</strong>
                                        <span>{selectedDeworming.weight_at_time} kg</span>
                                    </div>
                                )}
                                {selectedDeworming.next_due_date && (
                                    <div className="detail-row">
                                        <strong>Próxima Desparasitación:</strong>
                                        <span>{formatDateDDMMYYYY(selectedDeworming.next_due_date)}</span>
                                    </div>
                                )}
                                {selectedDeworming.veterinarian_id && (
                                    <div className="detail-row">
                                        <strong>Veterinario:</strong>
                                        <span>{staffMembers.find(s => s.id === selectedDeworming.veterinarian_id)?.name || 'N/A'}</span>
                                    </div>
                                )}
                                {selectedDeworming.veterinarian_license && (
                                    <div className="detail-row">
                                        <strong>Cédula Profesional:</strong>
                                        <span>{selectedDeworming.veterinarian_license}</span>
                                    </div>
                                )}
                                {selectedDeworming.notes && (
                                    <div className="detail-section">
                                        <h3>Notas</h3>
                                        <div className="soap-details">
                                            <div className="soap-line">{selectedDeworming.notes}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ), document.body)}

            {/* Modal de Detalles de Examen */}
            {isTestDetailModalOpen && selectedTest && createPortal((
                <div className="modal-overlay history-detail-overlay" onClick={() => setIsTestDetailModalOpen(false)}>
                    <div className="modal-content history-detail-modal foxy-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles de Examen Complementario</h2>
                            <button className="btn-close-modal" onClick={() => setIsTestDetailModalOpen(false)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="detail-section">
                                <div className="detail-row">
                                    <strong>Fecha:</strong>
                                    <span>{selectedTest.test_date ? formatDateDDMMYYYY(selectedTest.test_date) : 'Sin fecha'}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Nombre del Examen:</strong>
                                    <span>{selectedTest.test_name || getTestTypeLabel(selectedTest.test_type)}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Tipo:</strong>
                                    <span>{getTestTypeLabel(selectedTest.test_type)}</span>
                                </div>
                                {selectedTest.reason && (
                                    <div className="detail-row">
                                        <strong>Motivo:</strong>
                                        <span>{selectedTest.reason}</span>
                                    </div>
                                )}
                                {selectedTest.requested_date && (
                                    <div className="detail-row">
                                        <strong>Fecha de Solicitud:</strong>
                                        <span>{formatDateDDMMYYYY(selectedTest.requested_date)}</span>
                                    </div>
                                )}
                                {selectedTest.laboratory_name && (
                                    <div className="detail-row">
                                        <strong>Laboratorio:</strong>
                                        <span>{selectedTest.laboratory_name}</span>
                                    </div>
                                )}
                                {selectedTest.laboratory_contact && (
                                    <div className="detail-row">
                                        <strong>Contacto del Laboratorio:</strong>
                                        <span>{selectedTest.laboratory_contact}</span>
                                    </div>
                                )}
                                {selectedTest.performed_by && (
                                    <div className="detail-row">
                                        <strong>Realizado por:</strong>
                                        <span>{selectedTest.performed_by}</span>
                                    </div>
                                )}
                                {selectedTest.veterinarian_id && (
                                    <div className="detail-row">
                                        <strong>Veterinario:</strong>
                                        <span>{staffMembers.find(s => s.id === selectedTest.veterinarian_id)?.name || 'N/A'}</span>
                                    </div>
                                )}
                                {selectedTest.veterinarian_license && (
                                    <div className="detail-row">
                                        <strong>Cédula Profesional:</strong>
                                        <span>{selectedTest.veterinarian_license}</span>
                                    </div>
                                )}
                                {selectedTest.results_text && (
                                    <div className="detail-section">
                                        <h3>Resultados</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedTest.results_text}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedTest.interpretation && (
                                    <div className="detail-section">
                                        <h3>Interpretación</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedTest.interpretation}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedTest.file_url && (
                                    <div className="detail-row">
                                        <strong>Archivo Adjunto:</strong>
                                        <span><a href={selectedTest.file_url} target="_blank" rel="noopener noreferrer">Ver archivo</a></span>
                                    </div>
                                )}
                                {selectedTest.notes && (
                                    <div className="detail-section">
                                        <h3>Notas</h3>
                                        <div className="soap-details">
                                            <div className="soap-line">{selectedTest.notes}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ), document.body)}

            {/* Modal de Detalles de Procedimiento Quirúrgico */}
            {isSurgeryDetailModalOpen && selectedSurgery && createPortal((
                <div className="modal-overlay history-detail-overlay" onClick={() => setIsSurgeryDetailModalOpen(false)}>
                    <div className="modal-content history-detail-modal foxy-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles de Procedimiento Quirúrgico</h2>
                            <button className="btn-close-modal" onClick={() => setIsSurgeryDetailModalOpen(false)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="detail-section">
                                <div className="detail-row">
                                    <strong>Fecha:</strong>
                                    <span>{selectedSurgery.procedure_date ? formatDateDDMMYYYY(selectedSurgery.procedure_date) : 'Sin fecha'}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Nombre del Procedimiento:</strong>
                                    <span>{selectedSurgery.procedure_name}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Tipo:</strong>
                                    <span>{
                                        selectedSurgery.procedure_type === 'elective' ? 'Electivo' :
                                        selectedSurgery.procedure_type === 'emergency' ? 'Emergencia' :
                                        selectedSurgery.procedure_type === 'diagnostic' ? 'Diagnóstico' :
                                        selectedSurgery.procedure_type === 'therapeutic' ? 'Terapéutico' : 'Otro'
                                    }</span>
                                </div>
                                {selectedSurgery.duration_minutes && (
                                    <div className="detail-row">
                                        <strong>Duración:</strong>
                                        <span>{selectedSurgery.duration_minutes} minutos</span>
                                    </div>
                                )}
                                {selectedSurgery.anesthesia_protocol && (
                                    <div className="detail-section">
                                        <h3>Protocolo Anestésico</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{typeof selectedSurgery.anesthesia_protocol === 'string' ? selectedSurgery.anesthesia_protocol : JSON.stringify(selectedSurgery.anesthesia_protocol, null, 2)}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedSurgery.monitoring_data && (
                                    <div className="detail-section">
                                        <h3>Datos de Monitoreo</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{typeof selectedSurgery.monitoring_data === 'string' ? selectedSurgery.monitoring_data : JSON.stringify(selectedSurgery.monitoring_data, null, 2)}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedSurgery.surgical_findings && (
                                    <div className="detail-section">
                                        <h3>Hallazgos Quirúrgicos</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedSurgery.surgical_findings}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedSurgery.complications && (
                                    <div className="detail-section">
                                        <h3>Complicaciones</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap', color: 'var(--secondary-color)' }}>{selectedSurgery.complications}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedSurgery.post_op_medication && (
                                    <div className="detail-section">
                                        <h3>Medicación Postoperatoria</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedSurgery.post_op_medication}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedSurgery.post_op_instructions && (
                                    <div className="detail-section">
                                        <h3>Instrucciones Postoperatorias</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedSurgery.post_op_instructions}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedSurgery.surgeon_id && (
                                    <div className="detail-row">
                                        <strong>Cirujano:</strong>
                                        <span>{staffMembers.find(s => s.id === selectedSurgery.surgeon_id)?.name || 'N/A'}</span>
                                    </div>
                                )}
                                {selectedSurgery.notes && (
                                    <div className="detail-section">
                                        <h3>Notas</h3>
                                        <div className="soap-details">
                                            <div className="soap-line">{selectedSurgery.notes}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ), document.body)}

            {/* Modal de Detalles de Consentimiento Informado */}
            {isConsentDetailModalOpen && selectedConsent && createPortal((
                <div className="modal-overlay history-detail-overlay" onClick={() => setIsConsentDetailModalOpen(false)}>
                    <div className="modal-content history-detail-modal foxy-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2>Detalles de Consentimiento Informado</h2>
                            <button className="btn-close-modal" onClick={() => setIsConsentDetailModalOpen(false)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>
                        <div className="modal-body">
                            <div className="detail-section">
                                <div className="detail-row">
                                    <strong>Fecha:</strong>
                                    <span>{selectedConsent.consent_date ? formatDateDDMMYYYY(selectedConsent.consent_date) : 'Sin fecha'}</span>
                                </div>
                                <div className="detail-row">
                                    <strong>Tipo:</strong>
                                    <span>{getConsentTypeLabel(selectedConsent.consent_type)}</span>
                                </div>
                                {selectedConsent.procedure_name && (
                                    <div className="detail-row">
                                        <strong>Procedimiento:</strong>
                                        <span>{selectedConsent.procedure_name}</span>
                                    </div>
                                )}
                                <div className="detail-row">
                                    <strong>Propietario:</strong>
                                    <span>{selectedConsent.owner_name}</span>
                                </div>
                                {selectedConsent.owner_identification && (
                                    <div className="detail-row">
                                        <strong>Identificación:</strong>
                                        <span>{selectedConsent.owner_identification}</span>
                                    </div>
                                )}
                                {selectedConsent.procedure_description && (
                                    <div className="detail-section">
                                        <h3>Descripción</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedConsent.procedure_description}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedConsent.risks && (
                                    <div className="detail-section">
                                        <h3>Riesgos</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedConsent.risks}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedConsent.benefits && (
                                    <div className="detail-section">
                                        <h3>Beneficios</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedConsent.benefits}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedConsent.alternatives && (
                                    <div className="detail-section">
                                        <h3>Alternativas</h3>
                                        <div className="soap-details">
                                            <div className="soap-line" style={{ whiteSpace: 'pre-wrap' }}>{selectedConsent.alternatives}</div>
                                        </div>
                                    </div>
                                )}
                                {selectedConsent.veterinarian_id && (
                                    <div className="detail-row">
                                        <strong>Veterinario:</strong>
                                        <span>{staffMembers.find(s => s.id === selectedConsent.veterinarian_id)?.name || 'N/A'}</span>
                                    </div>
                                )}
                                {selectedConsent.veterinarian_license && (
                                    <div className="detail-row">
                                        <strong>Cédula Profesional:</strong>
                                        <span>{selectedConsent.veterinarian_license}</span>
                                    </div>
                                )}
                                {selectedConsent.owner_signature && (
                                    <div className="detail-section">
                                        <h3>Firma del Propietario</h3>
                                        <img src={selectedConsent.owner_signature} alt="Firma" style={{ maxWidth: '300px', marginTop: '0.5rem', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
                                    </div>
                                )}
                                {selectedConsent.veterinarian_signature && (
                                    <div className="detail-section">
                                        <h3>Firma del Veterinario</h3>
                                        <img src={selectedConsent.veterinarian_signature} alt="Firma Veterinario" style={{ maxWidth: '300px', marginTop: '0.5rem', border: '1px solid var(--glass-border)', borderRadius: '8px' }} />
                                    </div>
                                )}
                                {selectedConsent.witness1_name && (
                                    <div className="detail-row">
                                        <strong>Testigo 1:</strong>
                                        <span>{selectedConsent.witness1_name}</span>
                                    </div>
                                )}
                                {selectedConsent.witness2_name && (
                                    <div className="detail-row">
                                        <strong>Testigo 2:</strong>
                                        <span>{selectedConsent.witness2_name}</span>
                                    </div>
                                )}
                                {selectedConsent.notes && (
                                    <div className="detail-section">
                                        <h3>Notas</h3>
                                        <div className="soap-details">
                                            <div className="soap-line">{selectedConsent.notes}</div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ), document.body)}
            
            {/* Botón de cerrar fuera del modal-content pero cerca del modal */}
            <button 
                className="btn-close-expediente-external" 
                onClick={onClose}
                title="Cerrar Expediente"
            >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            </button>
        </div>
    );

    return createPortal(modalContent, document.body);
};

export default PatientClinicalRecord;
