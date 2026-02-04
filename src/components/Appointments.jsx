import React, { useState, useEffect, useMemo } from 'react';
import { List } from 'react-window';
import { useTenant } from '../contexts/TenantContext';
import { getTenantQuery, deleteWithTenant, updateWithTenant } from '../lib/supabaseClient';
import { formatDateDDMMYYYY } from '../lib/dateUtils';
import AddAppointmentModal from './AddAppointmentModal';
import DayAppointmentsModal from './DayAppointmentsModal';
import ReminderModal from './ReminderModal';
import FoxySelect from './ui/FoxySelect';
import { useToast } from '../contexts/ToastContext';
import { logger } from '../lib/logger';
import './Appointments.css';

const Appointments = () => {
  const { tenantId } = useTenant();
  const { showSuccess, showError } = useToast();
  const [view, setView] = useState('calendar');
  const [loading, setLoading] = useState(true);
  const [appointments, setAppointments] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [remindersMap, setRemindersMap] = useState({});
  const [reminderDraft, setReminderDraft] = useState({ appointmentId: null, channel: 'WhatsApp', minutesBefore: 120 });
  const [savingReminder, setSavingReminder] = useState(false);
  const [currentPageList, setCurrentPageList] = useState(1);
  const [currentPageHistory, setCurrentPageHistory] = useState(1);
  const itemsPerPage = 10;
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);
  const [appointmentForReminder, setAppointmentForReminder] = useState(null);

  // Detalle del día
  const [isDayModalOpen, setIsDayModalOpen] = useState(false);
  const [selectedDayInfo, setSelectedDayInfo] = useState({ date: '', appointments: [] });

  // Fecha actual para el calendario
  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    if (tenantId) {
      fetchAppointments();
    }
  }, [tenantId]);

  const handleEdit = (apt) => {
    setEditingAppointment(apt);
    setIsDayModalOpen(false); // Cerrar el de detalles si estaba abierto
    setIsModalOpen(true);
  };

  const handleDayClick = (day) => {
    const month = currentDate.getMonth() + 1;
    const year = currentDate.getFullYear();
    const dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;

    // Filtrar citas de ese día
    const dayApts = activeAppointments.filter(a => a.date === dateStr);

    if (dayApts.length > 0) {
      setSelectedDayInfo({ date: dateStr, appointments: dayApts });
      setIsDayModalOpen(true);
    } else {
      openAddModalForDate(dateStr);
    }
  };

  const openAddModalForDate = (dateStr) => {
    setEditingAppointment({
      date: dateStr,
      pet_name: '',
      owner_name: '',
      time: '09:00',
      type: 'Consulta General',
      status: 'Pendiente'
    });
    setIsDayModalOpen(false);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingAppointment(null);
  };

  const handleAppointmentSuccess = (createdAppointment) => {
    fetchAppointments();
    // Si se creó una nueva cita (no editada), abrir modal de recordatorio
    if (createdAppointment && !editingAppointment) {
      setAppointmentForReminder(createdAppointment);
      setIsReminderModalOpen(true);
    }
  };

  const handleReminderSuccess = (reminderData) => {
    if (reminderData && appointmentForReminder) {
      setRemindersMap((prev) => ({ ...prev, [appointmentForReminder.id]: reminderData }));
    }
    fetchAppointments();
  };

  const handleReminderModalClose = () => {
    setIsReminderModalOpen(false);
    setAppointmentForReminder(null);
  };

  const openReminderModal = (apt) => {
    setAppointmentForReminder(apt);
    setIsReminderModalOpen(true);
  };

  const fetchAppointments = async () => {
    if (!tenantId) return;
    
    try {
      setLoading(true);
      
      // Optimización: Cargar citas y recordatorios en paralelo
      const [appointmentsResult, remindersResult] = await Promise.allSettled([
        // Intentar primero con columnas básicas garantizadas (sin notes)
        getTenantQuery('appointments', tenantId)
          .select('id, pet_name, owner_name, date, time, type, status, created_at')
          .order('date', { ascending: false })
          .order('time', { ascending: false }),
        
        getTenantQuery('appointment_reminders', tenantId)
          .select('id, appointment_id, channel, status, scheduled_at, created_at')
          .order('scheduled_at', { ascending: false })
          .limit(200)
      ]);

      // Procesar citas
      if (appointmentsResult.status === 'fulfilled') {
        const { data, error } = appointmentsResult.value;
        if (error) {
          // Si falla, intentar con menos columnas
          if (error.message?.includes('column') && error.message?.includes('does not exist')) {
            logger.warn('Algunas columnas no existen en appointments, intentando consulta mínima...');
            try {
              const fallbackResult = await getTenantQuery('appointments', tenantId)
                .select('id, pet_name, owner_name, date, time, type, status')
                .order('date', { ascending: false })
                .order('time', { ascending: false });
              
              if (fallbackResult.error) throw fallbackResult.error;
              setAppointments((fallbackResult.data || []).map(apt => ({
                ...apt,
                created_at: apt.created_at || new Date().toISOString()
              })));
            } catch (fallbackError) {
              logger.error('Error en consulta de respaldo:', fallbackError.message);
              setAppointments([]);
            }
          } else {
            throw error;
          }
        } else {
          setAppointments(data || []);
        }
      } else {
        // Si la promesa fue rechazada, intentar consulta mínima
        try {
          const fallbackResult = await getTenantQuery('appointments', tenantId)
            .select('id, pet_name, owner_name, date, time, type, status')
            .order('date', { ascending: false })
            .order('time', { ascending: false });
          
          if (!fallbackResult.error) {
            setAppointments((fallbackResult.data || []).map(apt => ({
              ...apt,
              created_at: apt.created_at || new Date().toISOString()
            })));
          }
        } catch (fallbackError) {
          logger.error('Error cargando citas:', fallbackError.message);
          setAppointments([]);
        }
      }

      // Procesar recordatorios
      if (remindersResult.status === 'fulfilled') {
        const { data: rData, error: rErr } = remindersResult.value;
        if (!rErr && rData) {
          const map = {};
          rData.forEach((r) => {
            map[r.appointment_id] = r;
          });
          setRemindersMap(map);
        }
      }
    } catch (error) {
      logger.error('Error cargando citas:', error.message);
      setAppointments([]);
    } finally {
      setLoading(false);
    }
  };

  const scheduleReminder = async (apt) => {
    const minutes = Number(reminderDraft.minutesBefore) || 0;
    if (minutes < 0) {
      showError('Minutos inválidos.');
      return;
    }
    const scheduledAt = new Date(`${apt.date}T${apt.time || '00:00'}:00`);
    scheduledAt.setMinutes(scheduledAt.getMinutes() - minutes);

    setSavingReminder(true);
    try {
      const { data, error } = await supabase
        .from('appointment_reminders')
        .insert([{
          appointment_id: apt.id,
          channel: reminderDraft.channel,
          scheduled_at: scheduledAt.toISOString(),
          status: 'Pendiente',
          payload: {
            pet_name: apt.pet_name,
            owner_name: apt.owner_name,
            appointment_date: apt.date,
            appointment_time: apt.time,
            type: apt.type
          }
        }])
        .select('id, appointment_id, channel, status, scheduled_at, created_at')
        .single();
      if (error) throw error;

      setRemindersMap((prev) => ({ ...prev, [apt.id]: data }));
      showSuccess('Recordatorio programado (pendiente de envío automático).');
    } catch (error) {
      showError('Error programando recordatorio: ' + error.message);
    } finally {
      setSavingReminder(false);
      setReminderDraft({ appointmentId: null, channel: 'WhatsApp', minutesBefore: 120 });
    }
  };

  const appointmentStatusOptions = [
    { value: 'Pendiente', label: 'Pendiente' },
    { value: 'Confirmada', label: 'Confirmada' },
    { value: 'Completada', label: 'Completada' },
    { value: 'Cancelada', label: 'Cancelada' },
  ];

  const handleStatusUpdate = async (id, newStatus) => {
    try {
      const { error } = await updateWithTenant('appointments', id, { status: newStatus }, tenantId);
      if (error) throw error;
      fetchAppointments();
    } catch (error) {
      alert('Error updating status: ' + error.message);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Estás seguro de que deseas eliminar esta cita?')) {
      try {
        const { error } = await deleteWithTenant('appointments', id, tenantId);
        if (error) throw error;
        fetchAppointments();
      } catch (error) {
        showError('Error eliminando cita: ' + error.message);
      }
    }
  };

  // Lógica de Historial: Mover a historial si está completada/cancelada y pasaron 24h
  const isArchived = (apt) => {
    if (apt.status !== 'Completada' && apt.status !== 'Cancelada') return false;

    const aptDate = new Date(`${apt.date}T${apt.time || '00:00'}`);
    const now = new Date();
    const diffHours = (now - aptDate) / (1000 * 60 * 60);

    return diffHours > 24;
  };

  // Memoizar filtrado para evitar recálculos innecesarios
  const activeAppointments = useMemo(() => 
    appointments.filter(apt => !isArchived(apt)),
    [appointments]
  );
  
  const historyAppointments = useMemo(() => 
    appointments.filter(apt => isArchived(apt)),
    [appointments]
  );

  // Paginación - Memoizar cálculos de paginación
  const currentListPage = currentPageList;
  const currentHistoryPage = currentPageHistory;
  
  const totalPagesList = useMemo(() => 
    Math.ceil(activeAppointments.length / itemsPerPage),
    [activeAppointments.length, itemsPerPage]
  );
  
  const totalPagesHistory = useMemo(() => 
    Math.ceil(historyAppointments.length / itemsPerPage),
    [historyAppointments.length, itemsPerPage]
  );
  
  const paginatedActiveAppointments = useMemo(() => 
    activeAppointments.slice(
      (currentListPage - 1) * itemsPerPage,
      currentListPage * itemsPerPage
    ),
    [activeAppointments, currentListPage, itemsPerPage]
  );
  
  const paginatedHistoryAppointments = useMemo(() => 
    historyAppointments.slice(
      (currentHistoryPage - 1) * itemsPerPage,
      currentHistoryPage * itemsPerPage
    ),
    [historyAppointments, currentHistoryPage, itemsPerPage]
  );

  // Resetear página cuando cambia la vista
  const handleViewChange = (newView) => {
    setView(newView);
    if (newView === 'list') {
      setCurrentPageList(1);
    } else if (newView === 'history') {
      setCurrentPageHistory(1);
    }
  };

  // Componente de fila virtualizada para la tabla (solo desktop)
  // Componente de fila virtualizada para citas (solo desktop)
  const VirtualizedAppointmentRow = React.memo(({ index, style, appointments, remindersMap, appointmentStatusOptions, handleStatusUpdate, handleEdit, handleDelete, openReminderModal }) => {
    const apt = appointments[index];
    
    if (!apt) return null;
    
    return (
      <div style={style} className="virtualized-row-wrapper">
        <table className="appointments-table" style={{ width: '100%', tableLayout: 'fixed' }}>
          <tbody>
            <tr id={`appointment-${apt.id}`}>
              <td><strong>{apt.pet_name}</strong></td>
              <td>{apt.owner_name}</td>
              <td>{formatDateDDMMYYYY(apt.date)}</td>
              <td>{apt.time}</td>
              <td>{apt.type}</td>
              <td><span className={`status-badge ${apt.status.toLowerCase()}`}>{apt.status}</span></td>
              <td>
                {remindersMap[apt.id] ? (
                  <span style={{ fontWeight: 700, opacity: 0.85 }}>
                    {remindersMap[apt.id].channel} · {remindersMap[apt.id].status}
                  </span>
                ) : (
                  <button
                    className="btn-secondary"
                    style={{ padding: '6px 10px', borderRadius: '10px', fontSize: '0.85rem' }}
                    onClick={() => openReminderModal(apt)}
                  >
                    Enviar
                  </button>
                )}
              </td>
              <td>
                <div className="table-actions">
                  <FoxySelect
                    compact
                    value={apt.status}
                    options={appointmentStatusOptions}
                    onChange={(val) => handleStatusUpdate(apt.id, val)}
                  />
                  <button
                    className="icon-btn edit"
                    title="Editar"
                    onClick={() => handleEdit(apt)}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                  </button>
                  <button
                    className="icon-btn delete"
                    title="Eliminar"
                    onClick={() => handleDelete(apt.id)}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      <line x1="10" y1="11" x2="10" y2="17"></line>
                      <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  });

  const daysOfWeek = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  // Calcular días del mes actual y espacios en blanco
  const month = currentDate.getMonth();
  const year = currentDate.getFullYear();
  const monthName = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(currentDate);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const currentMonthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  // Calcular el primer día de la semana (Lunes = 0, Domingo = 6) para el desfase
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const blankDays = Array.from({ length: (firstDayOfMonth + 6) % 7 }, (_, i) => i);

  const hasAptOnDay = (day) => {
    const dateStr = `${year}-${(month + 1).toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    return activeAppointments.some(a => a.date === dateStr);
  };

  return (
    <div className="appointments-container">
      <header className="module-header">
        <div className="header-info">
          <h1>Agenda de Citas</h1>
          <p>Organiza las consultas médicas de Foxy.</p>
        </div>
        <div className="header-actions">
          <div className="unified-nav">
            <button
              className={`nav-tab ${view === 'calendar' ? 'active' : ''}`}
              onClick={() => setView('calendar')}
              data-id="calendar"
              title="Calendario"
            >
              <i className="fi fi-ts-calendar-day"></i>
            </button>

            <button
              className={`nav-tab ${view === 'list' ? 'active' : ''}`}
              onClick={() => setView('list')}
              data-id="list"
              title="Lista"
            >
              <i className="fi fi-ts-ballot"></i>
            </button>

            <button
              className={`nav-tab ${view === 'history' ? 'active' : ''}`}
              onClick={() => setView('history')}
              data-id="history"
              title="Historial"
            >
              <i className="fi fi-ts-clock-three"></i>
            </button>

            <div className="nav-divider"></div>

            <button 
              className="nav-action-btn" 
              onClick={() => setIsModalOpen(true)}
              title="Nueva Cita"
            >
              <i className="fi fi-ts-calendar-plus"></i>
            </button>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="loading-state foxy-glass">Consultando agenda...</div>
      ) : view === 'calendar' ? (
        <div className="calendar-view foxy-glass">
          <div className="calendar-header">
            <h2 style={{ textTransform: 'capitalize' }}>{monthName} {year}</h2>
            <div className="cal-nav">
              <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))}><i className="fi fi-ts-angle-left"></i></button>
              <button onClick={() => setCurrentDate(new Date())}>Hoy</button>
              <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))}><i className="fi fi-ts-angle-right"></i></button>
            </div>
          </div>
          <div className="calendar-grid">
            {daysOfWeek.map(day => <div key={day} className="day-name">{day}</div>)}
            {blankDays.map(blank => <div key={`blank-${blank}`} className="calendar-day empty"></div>)}
            {currentMonthDays.map(day => (
              <div
                key={day}
                className={`calendar-day ${hasAptOnDay(day) ? 'has-appointments' : ''}`}
                onClick={() => handleDayClick(day)}
                style={{ cursor: 'pointer' }}
              >
                <span className="day-number">{day}</span>
                {hasAptOnDay(day) && (
                  <div className="apt-indicators">
                    <span className="dot confirmed"></span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="list-view">
          {/* Vista de tabla para desktop */}
          {(() => {
            const currentAppointments = view === 'list' ? activeAppointments : historyAppointments;
            const paginatedAppointments = view === 'list' ? paginatedActiveAppointments : paginatedHistoryAppointments;
            const useVirtualization = currentAppointments.length > 50 && window.innerWidth > 768;
            const displayAppointments = useVirtualization ? currentAppointments : paginatedAppointments;

            if (displayAppointments.length === 0) {
              return (
                <div className="appointments-table foxy-glass desktop-table">
                  <div className='empty-state-inner' style={{ padding: '2rem', textAlign: 'center' }}>
                    <i className='fi fi-ts-calendar-clock empty-icon-big'></i>
                    <p>{view === 'list' ? 'No hay citas activas.' : 'El historial está vacío.'}</p>
                  </div>
                </div>
              );
            }

            return useVirtualization ? (
              <div className="virtualized-table-wrapper">
                <table className="appointments-table foxy-glass desktop-table">
                  <thead>
                    <tr>
                      <th>Paciente</th>
                      <th>Dueño</th>
                      <th>Fecha</th>
                      <th>Hora</th>
                      <th>Motivo</th>
                      <th>Estado</th>
                      <th>Recordatorio</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                </table>
                <div className="virtualized-table-body" style={{ height: '600px' }}>
                  <List
                    rowCount={currentAppointments.length}
                    rowHeight={70}
                    rowComponent={VirtualizedAppointmentRow}
                    rowProps={{
                      appointments: currentAppointments,
                      remindersMap,
                      appointmentStatusOptions,
                      handleStatusUpdate,
                      handleEdit,
                      handleDelete,
                      openReminderModal
                    }}
                  />
                </div>
              </div>
            ) : (
              <table className="appointments-table foxy-glass desktop-table">
                <thead>
                  <tr>
                    <th>Paciente</th>
                    <th>Dueño</th>
                    <th>Fecha</th>
                    <th>Hora</th>
                    <th>Motivo</th>
                    <th>Estado</th>
                    <th>Recordatorio</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedAppointments.map(apt => (
                    <tr key={apt.id} id={`appointment-${apt.id}`}>
                      <td><strong>{apt.pet_name}</strong></td>
                      <td>{apt.owner_name}</td>
                      <td>{formatDateDDMMYYYY(apt.date)}</td>
                      <td>{apt.time}</td>
                      <td>{apt.type}</td>
                      <td><span className={`status-badge ${apt.status.toLowerCase()}`}>{apt.status}</span></td>
                      <td>
                        {remindersMap[apt.id] ? (
                          <span style={{ fontWeight: 700, opacity: 0.85 }}>
                            {remindersMap[apt.id].channel} · {remindersMap[apt.id].status}
                          </span>
                        ) : (
                          <button
                            className="btn-secondary"
                            style={{ padding: '6px 10px', borderRadius: '10px', fontSize: '0.85rem' }}
                            onClick={() => openReminderModal(apt)}
                          >
                            Enviar
                          </button>
                        )}
                      </td>
                      <td>
                        <div className="table-actions">
                          <FoxySelect
                            compact
                            value={apt.status}
                            options={appointmentStatusOptions}
                            onChange={(val) => handleStatusUpdate(apt.id, val)}
                          />
                          <button
                            className="icon-btn edit"
                            title="Editar"
                            onClick={() => handleEdit(apt)}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                            </svg>
                          </button>
                          <button
                            className="icon-btn delete"
                            title="Eliminar"
                            onClick={() => handleDelete(apt.id)}
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polyline points="3 6 5 6 21 6"></polyline>
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                              <line x1="10" y1="11" x2="10" y2="17"></line>
                              <line x1="14" y1="11" x2="14" y2="17"></line>
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })()}

          {/* Vista de cards para móvil */}
          <div className="appointments-cards mobile-cards">
            {(view === 'list' ? paginatedActiveAppointments : paginatedHistoryAppointments).length > 0 ?
              (view === 'list' ? paginatedActiveAppointments : paginatedHistoryAppointments).map(apt => (
                <div key={apt.id} className="appointment-card foxy-glass" id={`appointment-${apt.id}`}>
                  <div className="appointment-card-header">
                    <div className="appointment-card-title">
                      <h3>{apt.pet_name}</h3>
                      <span className="appointment-owner">{apt.owner_name}</span>
                    </div>
                    <span className={`status-badge ${apt.status.toLowerCase()}`}>{apt.status}</span>
                  </div>
                  <div className="appointment-card-body">
                    <div className="appointment-info-row">
                      <span className="info-label">Fecha:</span>
                      <span className="info-value">{formatDateDDMMYYYY(apt.date)}</span>
                    </div>
                    <div className="appointment-info-row">
                      <span className="info-label">Hora:</span>
                      <span className="info-value">{apt.time}</span>
                    </div>
                    <div className="appointment-info-row">
                      <span className="info-label">Motivo:</span>
                      <span className="info-value">{apt.type}</span>
                    </div>
                    <div className="appointment-info-row">
                      <span className="info-label">Recordatorio:</span>
                      <span className="info-value">
                        {remindersMap[apt.id] ? (
                          <span style={{ fontWeight: 700, opacity: 0.85 }}>
                            {remindersMap[apt.id].channel} · {remindersMap[apt.id].status}
                          </span>
                        ) : (
                          <button
                            className="btn-secondary"
                            style={{ padding: '6px 10px', borderRadius: '10px', fontSize: '0.85rem' }}
                            onClick={() => openReminderModal(apt)}
                          >
                            Enviar
                          </button>
                        )}
                      </span>
                    </div>
                  </div>
                  <div className="appointment-card-actions">
                    <FoxySelect
                      compact
                      value={apt.status}
                      options={appointmentStatusOptions}
                      onChange={(val) => handleStatusUpdate(apt.id, val)}
                    />
                    <button
                      className="icon-btn edit"
                      title="Editar"
                      onClick={() => handleEdit(apt)}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                    </button>
                    <button
                      className="icon-btn delete"
                      title="Eliminar"
                      onClick={() => handleDelete(apt.id)}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        <line x1="10" y1="11" x2="10" y2="17"></line>
                        <line x1="14" y1="11" x2="14" y2="17"></line>
                      </svg>
                    </button>
                  </div>
                </div>
              )) : (
                <div className="empty-state foxy-glass">
                  <div className='empty-state-inner'>
                    <i className='fi fi-ts-calendar-clock empty-icon-big'></i>
                    <p>{view === 'list' ? 'No hay citas activas.' : 'El historial está vacío.'}</p>
                  </div>
                </div>
              )}
          </div>
          
          {/* Controles de paginación */}
          {((view === 'list' && activeAppointments.length > itemsPerPage) || 
            (view === 'history' && historyAppointments.length > itemsPerPage)) && (
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                onClick={() => {
                  if (view === 'list') {
                    setCurrentPageList(prev => Math.max(1, prev - 1));
                  } else {
                    setCurrentPageHistory(prev => Math.max(1, prev - 1));
                  }
                }}
                disabled={view === 'list' ? currentListPage === 1 : currentHistoryPage === 1}
                title="Página anterior"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              
              {Array.from({ length: view === 'list' ? totalPagesList : totalPagesHistory }, (_, i) => i + 1).map(pageNum => {
                const isActive = (view === 'list' ? currentListPage : currentHistoryPage) === pageNum;
                return (
                  <button
                    key={pageNum}
                    className={`pagination-btn ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      if (view === 'list') {
                        setCurrentPageList(pageNum);
                      } else {
                        setCurrentPageHistory(pageNum);
                      }
                    }}
                    title={`Página ${pageNum}`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              
              <button
                className="pagination-btn"
                onClick={() => {
                  if (view === 'list') {
                    setCurrentPageList(prev => Math.min(totalPagesList, prev + 1));
                  } else {
                    setCurrentPageHistory(prev => Math.min(totalPagesHistory, prev + 1));
                  }
                }}
                disabled={view === 'list' ? currentListPage === totalPagesList : currentHistoryPage === totalPagesHistory}
                title="Página siguiente"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
            </div>
          )}
        </div>
      )}

      <AddAppointmentModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSuccess={handleAppointmentSuccess}
        initialData={editingAppointment}
      />

      <ReminderModal
        isOpen={isReminderModalOpen}
        onClose={handleReminderModalClose}
        appointment={appointmentForReminder}
        onSuccess={handleReminderSuccess}
      />

      <DayAppointmentsModal
        isOpen={isDayModalOpen}
        onClose={() => setIsDayModalOpen(false)}
        date={selectedDayInfo.date}
        appointments={selectedDayInfo.appointments}
        onEdit={handleEdit}
        onAdd={() => openAddModalForDate(selectedDayInfo.date)}
        onViewInList={(appointmentId) => {
          setIsDayModalOpen(false);
          setView('list');
          // Scroll to appointment after a brief delay to ensure DOM is ready
          setTimeout(() => {
            const element = document.getElementById(`appointment-${appointmentId}`);
            if (element) {
              element.scrollIntoView({ behavior: 'smooth', block: 'center' });
              element.classList.add('highlight-appointment');
              setTimeout(() => element.classList.remove('highlight-appointment'), 2000);
            }
          }, 100);
        }}
      />
    </div>
  );
};

export default Appointments;
