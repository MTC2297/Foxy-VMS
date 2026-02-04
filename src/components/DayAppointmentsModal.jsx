import React from 'react';
import { createPortal } from 'react-dom';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import './DayAppointmentsModal.css';

const DayAppointmentsModal = ({ isOpen, onClose, date, appointments, onEdit, onAdd, onViewInList }) => {
    if (!isOpen) return null;

    const formattedDate = formatDateDDMMYYYY(date);

    const modalContent = (
        <div className="modal-overlay day-details-overlay" onClick={onClose}>
            <div className="modal-content foxy-glass day-details-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <div>
                        <h2><i className="fi fi-ts-calendar-star"></i> Resumen del Día</h2>
                        <p className="subtitle">{formattedDate}</p>
                    </div>
                    <button className="close-btn" onClick={onClose}>&times;</button>
                </div>

                <div className="day-appointments-list">
                    {appointments.map(apt => (
                        <div
                            key={apt.id}
                            className="day-apt-card foxy-glass"
                            onClick={() => onViewInList && onViewInList(apt.id)}
                            style={{ cursor: 'pointer' }}
                            title="Click para ver en la lista"
                        >
                            <div className="apt-time-badge">{apt.time}</div>
                            <div className="apt-main-info">
                                <strong>{apt.pet_name}</strong>
                                <span><i className="fi fi-ts-stethoscope"></i> Procedimiento: {apt.type}</span>
                            </div>
                            <div className="apt-owner-info">
                                <i className="fi fi-ts-user"></i> {apt.owner_name}
                            </div>
                            <button
                                className="btn-edit-mini"
                                onClick={(e) => {
                                    e.stopPropagation(); // Prevent card click
                                    onEdit(apt);
                                }}
                            >
                                <i className="fi fi-ts-pencil-field"></i>
                            </button>
                        </div>
                    ))}
                </div>

                <div className="modal-footer">
                    <button className="btn-secondary" onClick={onAdd}><i className="fi fi-ts-calendar-plus"></i> Agendar otra cita</button>
                    <button className="btn-cancel" onClick={onClose}>Cerrar</button>
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};

export default DayAppointmentsModal;
