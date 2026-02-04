import React, { useState } from 'react';
import { useTenant } from '../contexts/TenantContext';
import { useToast } from '../contexts/ToastContext';
import { supabase } from '../lib/supabaseClient';
import FoxySelect from './ui/FoxySelect';
import './SetupWizard.css';

const SetupWizard = ({ onComplete }) => {
    const { currentTenant, updateTenant } = useTenant();
    const { showError } = useToast();
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    
    const [formData, setFormData] = useState({
        name: currentTenant?.name || '',
        business_name: currentTenant?.business_name || '',
        tax_id: currentTenant?.tax_id || '',
        email: currentTenant?.email || '',
        phone: currentTenant?.phone || '',
        address: currentTenant?.address || '',
        province: currentTenant?.province || '',
        logo_url: currentTenant?.logo_url || ''
    });

    const totalSteps = 4;

    const handleNext = () => {
        if (currentStep < totalSteps) {
            setCurrentStep(currentStep + 1);
        }
    };

    const handleBack = () => {
        if (currentStep > 1) {
            setCurrentStep(currentStep - 1);
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        try {
            // Normalizar province: si está vacío, enviar null
            const normalizedFormData = {
                ...formData,
                province: formData.province && formData.province.trim() !== '' ? formData.province : null,
                logo_url: formData.logo_url && formData.logo_url.trim() !== '' ? formData.logo_url : null
            };
            
            const { error } = await updateTenant(currentTenant.id, normalizedFormData);
            if (error) throw error;
            
            // Marcar que el setup está completo
            await updateTenant(currentTenant.id, {
                settings: {
                    ...(currentTenant.settings || {}),
                    setup_completed: true,
                    setup_completed_at: new Date().toISOString()
                }
            });
            
            onComplete();
        } catch (error) {
            showError('Error al guardar configuración: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const renderStep = () => {
        switch (currentStep) {
            case 1:
                return (
                    <div className="setup-step">
                        <div className="setup-step-icon">
                            <i className="fi fi-ts-building"></i>
                        </div>
                        <h2>Información de la Veterinaria</h2>
                        <p className="setup-step-description">
                            Configura los datos básicos de tu veterinaria. Esta información aparecerá en reportes y facturas.
                        </p>
                        
                        <div className="setup-form">
                            <div className="form-group">
                                <label><i className="fi fi-ts-building"></i> Nombre de la Veterinaria *</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Ej: Clínica Veterinaria San José"
                                />
                            </div>
                            
                            <div className="form-group">
                                <label><i className="fi fi-ts-file-invoice"></i> Razón Social</label>
                                <input
                                    type="text"
                                    value={formData.business_name}
                                    onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
                                    placeholder="Ej: Clínica Veterinaria San José S.A."
                                />
                                <small>Opcional - Nombre legal de la empresa</small>
                            </div>
                            
                            <div className="form-group">
                                <label><i className="fi fi-ts-id-card"></i> Cédula Jurídica / Número Fiscal</label>
                                <input
                                    type="text"
                                    value={formData.tax_id}
                                    onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                                    placeholder="Ej: 3-101-123456"
                                />
                                <small>Opcional - Para facturación</small>
                            </div>
                        </div>
                    </div>
                );
            
            case 2:
                return (
                    <div className="setup-step">
                        <div className="setup-step-icon">
                            <i className="fi fi-ts-image"></i>
                        </div>
                        <h2>Logo de la Veterinaria</h2>
                        <p className="setup-step-description">
                            Sube el logo de tu veterinaria. Este logo se utilizará en las facturas y prescripciones que se envíen por correo, en las descargas y en todo momento que se genere un PDF.
                        </p>
                        <div className="setup-form setup-logo-step">
                            <div className="setup-logo-upload-area">
                                <div className="setup-logo-preview">
                                    {formData.logo_url ? (
                                        <img src={formData.logo_url} alt="Logo" className="setup-logo-preview-img" />
                                    ) : (
                                        <div className="setup-logo-placeholder">
                                            <i className="fi fi-ts-image"></i>
                                            <span>Sin logo</span>
                                        </div>
                                    )}
                                </div>
                                <label className="setup-logo-upload-btn">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        style={{ display: 'none' }}
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                                const reader = new FileReader();
                                                reader.onloadend = () => setFormData({ ...formData, logo_url: reader.result });
                                                reader.readAsDataURL(file);
                                            }
                                        }}
                                    />
                                    <i className="fi fi-ts-camera"></i> {formData.logo_url ? 'Cambiar logo' : 'Subir logo'}
                                </label>
                                <p className="setup-logo-hint">
                                    Se usará en facturas, prescripciones enviadas por correo, descargas y en todos los PDF generados.
                                </p>
                            </div>
                        </div>
                    </div>
                );
            
            case 3:
                return (
                    <div className="setup-step">
                        <div className="setup-step-icon">
                            <i className="fi fi-ts-map-marker"></i>
                        </div>
                        <h2>Ubicación y Contacto</h2>
                        <p className="setup-step-description">
                            Proporciona la información de contacto y ubicación de tu veterinaria.
                        </p>
                        
                        <div className="setup-form">
                            <div className="form-group">
                                <label><i className="fi fi-ts-map-marker"></i> Provincia *</label>
                                <FoxySelect
                                    value={formData.province || ''}
                                    onChange={(val) => setFormData({ ...formData, province: val || '' })}
                                    options={[
                                        { value: '', label: 'Seleccionar...' },
                                        { value: '1', label: '1. SAN JOSÉ' },
                                        { value: '2', label: '2. ALAJUELA' },
                                        { value: '3', label: '3. CARTAGO' },
                                        { value: '4', label: '4. HEREDIA' },
                                        { value: '5', label: '5. GUANACASTE' },
                                        { value: '6', label: '6. PUNTARENAS' },
                                        { value: '7', label: '7. LIMÓN' }
                                    ]}
                                    placeholder="Seleccionar provincia"
                                />
                                <small>Determina el formato de los números de expediente</small>
                            </div>
                            
                            <div className="form-group">
                                <label><i className="fi fi-ts-map"></i> Dirección</label>
                                <textarea
                                    value={formData.address || ''}
                                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                    placeholder="Dirección completa de la veterinaria"
                                    rows="3"
                                />
                            </div>
                            
                            <div className="form-row">
                                <div className="form-group">
                                    <label><i className="fi fi-ts-envelope"></i> Correo Electrónico</label>
                                    <input
                                        type="email"
                                        value={formData.email || ''}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="contacto@veterinaria.com"
                                    />
                                </div>
                                
                                <div className="form-group">
                                    <label><i className="fi fi-ts-phone"></i> Teléfono</label>
                                    <input
                                        type="tel"
                                        value={formData.phone || ''}
                                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                        placeholder="+506 2222-2222"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                );
            
            case 4:
                return (
                    <div className="setup-step">
                        <div className="setup-step-icon">
                            <i className="fi fi-ts-rocket"></i>
                        </div>
                        <h2>¡Todo Listo!</h2>
                        <p className="setup-step-description">
                            Revisa la información y completa la configuración. Podrás modificarla más tarde desde la configuración.
                        </p>
                        
                        <div className="setup-review">
                            <div className="review-section">
                                <h3><i className="fi fi-ts-building"></i> Información de la Veterinaria</h3>
                                <div className="review-item">
                                    <strong>Nombre:</strong> {formData.name || 'No especificado'}
                                </div>
                                {formData.business_name && (
                                    <div className="review-item">
                                        <strong>Razón Social:</strong> {formData.business_name}
                                    </div>
                                )}
                                {formData.tax_id && (
                                    <div className="review-item">
                                        <strong>Cédula Jurídica:</strong> {formData.tax_id}
                                    </div>
                                )}
                            </div>
                            
                            {formData.logo_url && (
                                <div className="review-section">
                                    <h3><i className="fi fi-ts-image"></i> Logo</h3>
                                    <div className="review-item review-item-logo">
                                        <img src={formData.logo_url} alt="Logo" className="review-logo-preview" />
                                    </div>
                                </div>
                            )}
                            
                            <div className="review-section">
                                <h3><i className="fi fi-ts-map-marker"></i> Ubicación y Contacto</h3>
                                {formData.province && (
                                    <div className="review-item">
                                        <strong>Provincia:</strong> {
                                            formData.province === '1' ? 'SAN JOSÉ' :
                                            formData.province === '2' ? 'ALAJUELA' :
                                            formData.province === '3' ? 'CARTAGO' :
                                            formData.province === '4' ? 'HEREDIA' :
                                            formData.province === '5' ? 'GUANACASTE' :
                                            formData.province === '6' ? 'PUNTARENAS' :
                                            formData.province === '7' ? 'LIMÓN' : formData.province
                                        }
                                    </div>
                                )}
                                {formData.address && (
                                    <div className="review-item">
                                        <strong>Dirección:</strong> {formData.address}
                                    </div>
                                )}
                                {formData.email && (
                                    <div className="review-item">
                                        <strong>Email:</strong> {formData.email}
                                    </div>
                                )}
                                {formData.phone && (
                                    <div className="review-item">
                                        <strong>Teléfono:</strong> {formData.phone}
                                    </div>
                                )}
                            </div>
                        </div>
                        
                        <div className="setup-tips">
                            <h3><i className="fi fi-ts-lightbulb"></i> Próximos Pasos</h3>
                            <ul>
                                <li><i className="fi fi-ts-user-md"></i> Agregar personal clínico (Staff)</li>
                                <li>
                                    <svg className="setup-tips-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="m19.705,19.228c.282.491.387,1.071.297,1.634l-.167,1.035c-.196,1.218-1.234,2.103-2.468,2.103h-4.867c-.276,0-.5-.224-.5-.5s.224-.5.5-.5h4.867c.741,0,1.363-.531,1.481-1.262l.167-1.035c.054-.337-.008-.685-.177-.978-.876-1.526-.922-1.893-.939-2.031-.16-1.263-.806-2.117-2.033-2.685-.461-.233-1.659-.837-2.45-.974-.24-.041-.416-.249-.416-.493v-2.304c0-.106-.063-.167-.101-.194-.037-.026-.112-.066-.213-.032-1.008.347-1.686,1.298-1.686,2.365v.965c0,.171-.088.331-.232.422-2.584,1.636-5.575,4.11-5.768,8.756-.011.269-.232.479-.499.479-.007,0-.014,0-.021,0-.276-.011-.49-.244-.479-.521.208-5.012,3.457-7.763,6-9.41v-.691c0-1.494.949-2.825,2.361-3.311.375-.13.794-.068,1.119.164.326.232.52.609.52,1.008v1.903c.819.218,1.854.742,2.286.96,1.548.717,2.4,1.852,2.604,3.467.001.013.049.324.814,1.658Zm-3.705-1.228c0-.552-.448-1-1-1s-1,.448-1,1,.448,1,1,1,1-.448,1-1Zm5.772-12c-.978,0-1.897-.431-2.523-1.182l-.229-.276c-.817-.98-2.017-1.542-3.292-1.542h-.727v-1.761c0-.399-.194-.775-.52-1.008-.325-.232-.745-.293-1.119-.164-1.412.486-2.361,1.816-2.361,3.311v1.514l-2.404,3.273c-.844,1.149-2.2,1.835-3.626,1.835H.5c-.276,0-.5.224-.5.5s.224.5.5.5h4.469c1.743,0,3.4-.839,4.432-2.244l2.501-3.405c.063-.085.097-.189.097-.296v-1.678c0-1.067.678-2.018,1.686-2.365.099-.033.176.006.213.032.038.027.101.088.101.194v2.261c0,.276.224.5.5.5h1.227c.978,0,1.898.431,2.524,1.182l.229.276c.817.979,2.017,1.542,3.292,1.542.677,0,1.228.551,1.228,1.228v1.272c0,1.93-1.57,3.5-3.5,3.5-.276,0-.5.224-.5.5s.224.5.5.5c2.481,0,4.5-2.019,4.5-4.5v-1.272c0-1.228-1-2.228-2.228-2.228Zm-4.772,2c.552,0,1-.448,1-1s-.448-1-1-1-1,.448-1,1,.448,1,1,1Z"/>
                                    </svg>
                                    Registrar tus primeros pacientes
                                </li>
                                <li><i className="fi fi-ts-boxes"></i> Configurar inventario y productos</li>
                                <li><i className="fi fi-ts-clipboard-list"></i> Crear servicios veterinarios</li>
                                <li><i className="fi fi-ts-calendar-clock"></i> Agendar citas</li>
                            </ul>
                        </div>
                    </div>
                );
            
            default:
                return null;
        }
    };

    return (
        <div className="setup-wizard-overlay">
            <div className="setup-wizard">
            <div className="setup-wizard-header">
                <div className="setup-wizard-logo-container">
                    <img src="/logo.png" alt="FOXY VMS" className="setup-wizard-logo" loading="lazy" />
                </div>
                <h1>Bienvenidos a FOXY VMS</h1>
                <p>Configura tu veterinaria en 3 sencillos pasos</p>
            </div>

                <div className="setup-wizard-progress">
                    <div className="progress-bar">
                        <div 
                            className="progress-fill" 
                            style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                        ></div>
                    </div>
                    <div className="progress-steps">
                        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((step) => (
                            <div
                                key={step}
                                className={`progress-step ${step <= currentStep ? 'active' : ''} ${step === currentStep ? 'current' : ''}`}
                            >
                                <div className="progress-step-number">{step}</div>
                                <div className="progress-step-label">
                                    {step === 1 && 'Información'}
                                    {step === 2 && 'Logo'}
                                    {step === 3 && 'Contacto'}
                                    {step === 4 && 'Revisión'}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="setup-wizard-content">
                    {renderStep()}
                </div>

                <div className="setup-wizard-footer">
                    {currentStep > 1 && (
                        <button
                            className="setup-btn setup-btn-back"
                            onClick={handleBack}
                            disabled={loading}
                        >
                            <i className="fi fi-ts-arrow-left"></i> Anterior
                        </button>
                    )}
                    <div className="setup-wizard-footer-spacer"></div>
                    {currentStep < totalSteps ? (
                        <button
                            className="setup-btn setup-btn-next"
                            onClick={handleNext}
                            disabled={loading || (currentStep === 1 && !formData.name)}
                        >
                            Siguiente <i className="fi fi-ts-arrow-right"></i>
                        </button>
                    ) : (
                        <button
                            className="setup-btn setup-btn-complete"
                            onClick={handleSubmit}
                            disabled={loading || !formData.name}
                        >
                            {loading ? (
                                <>
                                    <i className="fi fi-ts-spinner"></i> Guardando...
                                </>
                            ) : (
                                <>
                                    <i className="fi fi-ts-check"></i> Completar Configuración
                                </>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SetupWizard;
