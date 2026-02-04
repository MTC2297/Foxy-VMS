import React, { useState } from 'react';
import { useToast } from '../contexts/ToastContext';
import './Support.css';

const Support = () => {
    const { showSuccess } = useToast();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
    });
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        
        // Aquí puedes integrar con tu sistema de tickets o email
        // Por ahora, solo mostramos un mensaje
        setTimeout(() => {
            showSuccess('¡Mensaje enviado! Nos pondremos en contacto contigo pronto.');
            setFormData({
                name: '',
                email: '',
                phone: '',
                subject: '',
                message: ''
            });
            setSubmitting(false);
        }, 1000);
    };

    return (
        <div className="support-page">
            <div className="support-header">
                <div className="support-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="100" height="100" fill="currentColor">
                        <path d="m17,17H7c-2.206,0-4,1.794-4,4v3h1v-3c0-1.654,1.346-3,3-3h.066l2.934,4.401,2-3,2,3,2.935-4.401h.065c1.654,0,3,1.346,3,3v3h1v-3c0-2.206-1.794-4-4-4Zm-8.732,1h3.465l-1.732,2.599-1.732-2.599Zm5.732,2.599l-1.732-2.599h3.465l-1.733,2.599ZM6.677,3.028c1.725-1.538,3.95-2.239,6.27-1.974,3.55.406,6.483,3.264,6.974,6.795.192,1.387.031,2.792-.467,4.063-.488,1.248-1.776,2.087-3.205,2.087h-2.526c.172-.295.278-.634.278-1,0-1.103-.897-2-2-2s-2,.897-2,2,.897,2,2,2h4.248c1.836,0,3.499-1.094,4.137-2.722.56-1.432.741-3.01.525-4.565C20.358,3.736,17.057.519,13.06.061c-2.569-.289-5.136.517-7.048,2.221-1.914,1.708-3.011,4.156-3.011,6.719h1c0-2.277.976-4.454,2.677-5.972Zm4.323,9.972c0-.552.449-1,1-1s1,.448,1,1-.449,1-1,1-1-.448-1-1Zm-4-4c0,1.177.426,2.247,1.11,3.102-.067.29-.11.588-.11.898,0,.173.03.338.051.506-1.254-1.1-2.051-2.71-2.051-4.506,0-3.309,2.691-6,6-6s6,2.691,6,6c0,1.094-.299,2.117-.814,3h-1.227c.639-.839,1.04-1.867,1.04-3,0-2.757-2.243-5-5-5s-5,2.243-5,5Z"/>
                    </svg>
                </div>
                <h1>Centro de Soporte</h1>
                <p>Estamos aquí para ayudarte. Contáctanos y te responderemos lo antes posible.</p>
            </div>

            <div className="support-content">
                <div className="support-info">
                    <div className="info-card">
                        <div className="info-icon">
                            <i className="fi fi-ts-envelope"></i>
                        </div>
                        <h3>Email</h3>
                        <p>soporte@foxyvms.com</p>
                    </div>
                    <div className="info-card">
                        <div className="info-icon">
                            <i className="fi fi-ts-phone"></i>
                        </div>
                        <h3>Teléfono</h3>
                        <p>+506 2222-2222</p>
                    </div>
                    <div className="info-card">
                        <div className="info-icon">
                            <i className="fi fi-ts-clock"></i>
                        </div>
                        <h3>Horario de Atención</h3>
                        <p>Lunes - Viernes<br />8:00 AM - 6:00 PM</p>
                    </div>
                </div>

                <div className="support-form-container">
                    <h2>Envíanos un Mensaje</h2>
                    <form onSubmit={handleSubmit} className="support-form">
                        <div className="form-row">
                            <div className="form-group">
                                <label>Nombre Completo *</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Tu nombre"
                                />
                            </div>
                            <div className="form-group">
                                <label>Email *</label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder="tu@email.com"
                                />
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Teléfono</label>
                            <input
                                type="tel"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                placeholder="+506 2222-2222"
                            />
                        </div>
                        <div className="form-group">
                            <label>Asunto *</label>
                            <select
                                required
                                value={formData.subject}
                                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                            >
                                <option value="">Seleccionar asunto...</option>
                                <option value="technical">Problema Técnico</option>
                                <option value="billing">Facturación</option>
                                <option value="feature">Solicitud de Funcionalidad</option>
                                <option value="training">Capacitación</option>
                                <option value="other">Otro</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label>Mensaje *</label>
                            <textarea
                                required
                                rows="6"
                                value={formData.message}
                                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                                placeholder="Describe tu consulta o problema..."
                            ></textarea>
                        </div>
                        <button type="submit" className="btn-submit" disabled={submitting}>
                            {submitting ? (
                                <>
                                    <i className="fi fi-ts-spinner"></i> Enviando...
                                </>
                            ) : (
                                <>
                                    <i className="fi fi-ts-paper-plane"></i> Enviar Mensaje
                                </>
                            )}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Support;
