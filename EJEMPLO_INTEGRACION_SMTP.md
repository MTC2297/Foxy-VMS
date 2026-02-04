# Ejemplo de Integración - Configuración SMTP en AdminDashboard

Este documento muestra cómo integrar el componente de configuración SMTP en tu `AdminDashboard.jsx`.

**Nota:** El envío de correos se hace vía **backend Node.js** (no Edge Function). Configura `VITE_EMAIL_API_URL` y `VITE_EMAIL_API_KEY` en el frontend para que `emailService.js` llame a `POST /api/send-email`. El formulario de SMTP está simplificado: la veterinaria solo ingresa correo y contraseña/App Password; el servidor y puerto se detectan automáticamente (Gmail, Outlook, Yahoo, etc.). Para correo corporativo se puede usar la sección "Configuración avanzada".

---

## Paso 1: Importar el Componente

Agrega el import al inicio de `AdminDashboard.jsx`:

```jsx
import SMTPConfig from './SMTPConfig';
import SendEmailModal from './SendEmailModal';
```

---

## Paso 2: Agregar el Tab en el Sidebar

En la sección donde se renderizan los botones del sidebar (alrededor de la línea 759), agrega:

**Para veterinarias normales (dentro del bloque `else`):**

```jsx
{(!currentTenant?.settings?.enabled_services || currentTenant.settings.enabled_services.email !== false) && (
    <button className={activeTab === 'smtp_config' ? 'active' : ''} onClick={() => handleTabChange('smtp_config')}>
        <span className="nav-icon"><i className="fi fi-ts-envelope"></i></span> 
        {!isSidebarCollapsed && "Configuración de Correo"}
    </button>
)}
```

**Opcional: También para MotherVet (dentro del bloque `if (isMotherVet)`):**

```jsx
<button className={activeTab === 'smtp_config' ? 'active' : ''} onClick={() => handleTabChange('smtp_config')}>
    <span className="nav-icon"><i className="fi fi-ts-envelope"></i></span> 
    {!isSidebarCollapsed && "Configuración de Correo"}
</button>
```

---

## Paso 3: Agregar el Título en el Header

En la sección del header donde se muestran los títulos (alrededor de la línea 850), agrega:

```jsx
{activeTab === 'smtp_config' && 'Configuración de Correo'}
```

---

## Paso 4: Agregar el Case en renderContent

En la función `renderContent()` (alrededor de la línea 583), agrega:

```jsx
case 'smtp_config':
    return <SMTPConfig />;
```

---

## Paso 5: Ejemplo Completo de Integración

Aquí está un ejemplo completo de cómo quedaría la función `renderContent()`:

```jsx
const renderContent = () => {
    switch (activeTab) {
        case 'patients':
            return <Patients />;
        case 'appointments':
            return <Appointments />;
        case 'staff':
            return <Staff />;
        case 'inventory':
            return <Inventory />;
        case 'services':
            return <Services />;
        case 'cash_closing':
            return <CashClosing />;
        case 'reports':
            return (
                <Suspense fallback={<ModuleLoader />}>
                    <Reports />
                </Suspense>
            );
        case 'prescriptions':
            return (
                <Suspense fallback={<ModuleLoader />}>
                    <Prescriptions />
                </Suspense>
            );
        case 'smtp_config':
            return <SMTPConfig />;
        case 'mothervet':
            return (
                <Suspense fallback={<ModuleLoader />}>
                    <MotherVetManagement />
                </Suspense>
            );
        case 'support':
            return <Support />;
        default:
            return (
                <div className="dashboard-overview">
                    {/* Contenido del dashboard */}
                </div>
            );
    }
};
```

---

## Paso 6: Usar SendEmailModal en Otros Componentes

### Ejemplo: Enviar correo desde la lista de pacientes

En `Patients.jsx` o cualquier componente donde quieras permitir enviar correos:

```jsx
import { useState } from 'react';
import SendEmailModal from './SendEmailModal';

// En tu componente:
const [showEmailModal, setShowEmailModal] = useState(false);
const [selectedOwner, setSelectedOwner] = useState(null);

// Botón para abrir el modal:
<button onClick={() => {
    setSelectedOwner(owner);
    setShowEmailModal(true);
}}>
    <i className="fi fi-ts-envelope"></i> Enviar Correo
</button>

// El modal:
<SendEmailModal
    isOpen={showEmailModal}
    onClose={() => setShowEmailModal(false)}
    ownerId={selectedOwner?.id}
/>
```

### Ejemplo: Enviar recordatorio de cita

En `Appointments.jsx`:

```jsx
import { sendAppointmentReminder } from '../lib/emailService';
import { useTenant } from '../contexts/TenantContext';

// En tu componente:
const { tenantId } = useTenant();

const handleSendReminder = async (appointment) => {
    // Cargar datos del dueño y paciente
    const { data: owner } = await supabase
        .from('owners')
        .select('*')
        .eq('name', appointment.owner_name)
        .single();
    
    const { data: patient } = await supabase
        .from('patients')
        .select('*')
        .eq('name', appointment.pet_name)
        .single();
    
    if (!owner?.email) {
        alert('El cliente no tiene email registrado');
        return;
    }
    
    const result = await sendAppointmentReminder({
        tenant_id: tenantId,
        appointment,
        owner,
        patient,
    });
    
    if (result.success) {
        alert('Recordatorio enviado exitosamente');
    } else {
        alert('Error: ' + result.error);
    }
};

// Botón en la lista de citas:
<button onClick={() => handleSendReminder(appointment)}>
    <i className="fi fi-ts-envelope"></i> Enviar Recordatorio
</button>
```

---

## Paso 7: Agregar Botón de Envío Rápido en el Dashboard

Si quieres agregar un botón rápido para enviar correos desde el dashboard:

```jsx
// En el header-actions del dashboard:
<button
    className="btn-send-email"
    onClick={() => setShowEmailModal(true)}
    title="Enviar Correo"
>
    <i className="fi fi-ts-envelope"></i>
    Enviar Correo
</button>

// Y el modal:
<SendEmailModal
    isOpen={showEmailModal}
    onClose={() => setShowEmailModal(false)}
/>
```

---

## Notas Importantes

1. **Permisos:** Considera agregar permisos para que solo ciertos roles puedan configurar SMTP
2. **Validación:** El componente `SMTPConfig` ya valida los campos requeridos
3. **Seguridad:** Las credenciales SMTP se almacenan en la base de datos y solo la Edge Function las usa
4. **Testing:** Siempre prueba la configuración SMTP antes de usarla en producción

---

## Estilos Opcionales

Si quieres personalizar los estilos del botón en el sidebar, puedes agregar en `AdminDashboard.css`:

```css
.sidebar button.active[data-tab="smtp_config"] {
    background-color: rgba(76, 175, 80, 0.1);
    border-left: 3px solid #4CAF50;
}
```

---

¡Listo! Ahora tienes la configuración SMTP integrada en tu dashboard. 🎉
