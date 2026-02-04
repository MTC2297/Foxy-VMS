import foxyLogo from "figma:asset/63b6d0e85c21eccd921dcc33b35bb0ebce895ee6.png";

export function VetTemplate() {
  // Datos que pueden ser editados por Cursor IA
  const vetInfo = {
    expediente: "EXP X-XXXX-XXXX",
    fecha: "2 de Febrero, 2026",
    mascota: "Nombre de la Mascota",
    propietario: "Nombre del Propietario",
    correo: "propietario@email.com"
  };

  return (
    <div className="bg-white">
      {/* Página 1: Evaluación SOAP */}
      <div className="page">
        <Header vetInfo={vetInfo} />
        <InfoSection vetInfo={vetInfo} />
        <div className="content-section">
          <h2 className="page-title">Evaluación SOAP</h2>
          
          {/* Fecha de evaluación */}
          <div className="mb-6">
            <p className="text-gray-700">
              <span className="font-semibold">Fecha de evaluación:</span> 
              <span className="ml-2 text-gray-600">_____________________</span>
            </p>
          </div>
          
          <div className="space-y-6">
            {/* Subjetivo */}
            <div>
              <h3 className="section-subtitle">S - Subjetivo</h3>
              <div className="field-box">
                <p className="placeholder-text">Motivo de consulta y anamnesis...</p>
              </div>
            </div>

            {/* Objetivo */}
            <div>
              <h3 className="section-subtitle">O - Objetivo</h3>
              <div className="field-box">
                <p className="placeholder-text">Signos clínicos, examen físico...</p>
              </div>
            </div>

            {/* Análisis */}
            <div>
              <h3 className="section-subtitle">A - Análisis</h3>
              <div className="field-box">
                <p className="placeholder-text">Diagnóstico diferencial...</p>
              </div>
            </div>

            {/* Plan */}
            <div>
              <h3 className="section-subtitle">P - Plan</h3>
              <div className="field-box">
                <p className="placeholder-text">Tratamiento y seguimiento...</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Página 2: Vacunas y Desparacitación */}
      <div className="page">
        <Header vetInfo={vetInfo} />
        <InfoSection vetInfo={vetInfo} />
        <div className="content-section">
          <h2 className="page-title">Vacunas y Desparacitación</h2>
          
          <div className="space-y-8">
            {/* Tabla de Vacunas */}
            <div>
              <h3 className="section-subtitle">Vacunas</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Vacuna</th>
                    <th>Lote</th>
                    <th>Próxima Dosis</th>
                    <th>Veterinario</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6].map((row) => (
                    <tr key={row}>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Tabla de Desparacitación */}
            <div>
              <h3 className="section-subtitle">Desparacitación</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Producto</th>
                    <th>Dosis</th>
                    <th>Próxima Dosis</th>
                    <th>Veterinario</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5, 6].map((row) => (
                    <tr key={row}>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Página 3: Procedimientos Quirúrgicos */}
      <div className="page">
        <Header vetInfo={vetInfo} />
        <InfoSection vetInfo={vetInfo} />
        <div className="content-section">
          <h2 className="page-title">Procedimientos Quirúrgicos</h2>
          
          <div className="space-y-6">
            {/* Tabla de Procedimientos */}
            <div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Procedimiento</th>
                    <th>Anestesia</th>
                    <th>Cirujano</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((row) => (
                    <tr key={row}>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Notas Quirúrgicas */}
            <div>
              <h3 className="section-subtitle">Notas Quirúrgicas</h3>
              <div className="field-box large">
                <p className="placeholder-text">
                  Descripción del procedimiento, observaciones durante la cirugía, 
                  complicaciones, cuidados postoperatorios...
                </p>
              </div>
            </div>

            {/* Medicación Postoperatoria */}
            <div>
              <h3 className="section-subtitle">Medicación Postoperatoria</h3>
              <div className="field-box">
                <p className="placeholder-text">
                  Analgésicos, antibióticos, instrucciones para el propietario...
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Página 4: Exámenes Complementarios */}
      <div className="page">
        <Header vetInfo={vetInfo} />
        <InfoSection vetInfo={vetInfo} />
        <div className="content-section">
          <h2 className="page-title">Exámenes Complementarios</h2>
          
          <div className="space-y-8">
            {/* Laboratorio */}
            <div>
              <h3 className="section-subtitle">Exámenes de Laboratorio</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo de Examen</th>
                    <th>Resultados</th>
                    <th>Observaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4].map((row) => (
                    <tr key={row}>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Imagenología */}
            <div>
              <h3 className="section-subtitle">Estudios de Imagenología</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo de Estudio</th>
                    <th>Área</th>
                    <th>Hallazgos</th>
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4].map((row) => (
                    <tr key={row}>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                      <td>&nbsp;</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Interpretación */}
            <div>
              <h3 className="section-subtitle">Interpretación y Conclusiones</h3>
              <div className="field-box large">
                <p className="placeholder-text">
                  Interpretación de resultados, diagnóstico basado en exámenes complementarios...
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Componente Header
function Header({ vetInfo }: { vetInfo: any }) {
  return (
    <header className="page-header">
      <div className="header-content">
        {/* Logo del lado izquierdo */}
        <div className="flex items-center">
          <img src={foxyLogo} alt="Foxy VMS" className="logo" />
        </div>
        
        {/* Número de expediente del lado derecho */}
        <div className="text-right">
          <h1 className="vet-name">{vetInfo.expediente}</h1>
        </div>
      </div>
    </header>
  );
}

// Componente InfoSection
function InfoSection({ vetInfo }: { vetInfo: any }) {
  return (
    <div className="info-section">
      <div className="info-content">
        {/* Lado izquierdo: Fecha y nombre de la mascota */}
        <div className="info-left">
          <p>
            <span className="info-label">Fecha:</span> {vetInfo.fecha}
          </p>
          <p>
            <span className="info-label">Mascota:</span> {vetInfo.mascota}
          </p>
        </div>
        
        {/* Lado derecho: Nombre del propietario y correo */}
        <div className="info-right">
          <p>
            <span className="info-label">Propietario:</span> {vetInfo.propietario}
          </p>
          <p>
            <span className="info-label">Correo:</span> {vetInfo.correo}
          </p>
        </div>
      </div>
    </div>
  );
}