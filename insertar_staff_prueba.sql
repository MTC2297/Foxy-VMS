-- Script para insertar datos de prueba en la tabla staff
-- Ejecuta este script en Supabase SQL Editor si no tienes veterinarios en la tabla

-- Insertar veterinarios de prueba
INSERT INTO staff (name, role, specialty, email, status)
VALUES 
    ('Dr. Alejandro Soto', 'Veterinario', 'Cirugía General', 'a.soto@foxy.com', 'Activo'),
    ('Dra. Elena Rivas', 'Veterinario', 'Dermatología', 'e.rivas@foxy.com', 'Activo'),
    ('Dr. Carlos Mendoza', 'Veterinario', 'Medicina Interna', 'c.mendoza@foxy.com', 'Activo'),
    ('Dra. María González', 'Veterinario', 'Cardiología', 'm.gonzalez@foxy.com', 'Activo')
ON CONFLICT (email) DO NOTHING;

-- Verificar que se insertaron correctamente
SELECT id, name, role, specialty, email, status 
FROM staff 
WHERE role = 'Veterinario'
ORDER BY name;
