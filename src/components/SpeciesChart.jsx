import React, { useRef, useEffect, useState } from 'react';
import {
    Chart as ChartJS,
    ArcElement,
    Tooltip,
    Legend
} from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';
import './SpeciesChart.css';

ChartJS.register(
    ArcElement,
    Tooltip,
    Legend
);

const SpeciesChart = ({ speciesData = { dogs: 0, cats: 0, others: 0 } }) => {
    const chartRef = useRef(null);
    const [chartData, setChartData] = useState({
        datasets: [],
    });
    const [isVisible, containerRef] = useIntersectionObserver({ threshold: 0.1, rootMargin: '50px' });

    useEffect(() => {
        if (!isVisible) return;
        
        const total = speciesData.dogs + speciesData.cats + speciesData.others;
        
        // Calcular porcentajes
        const dogPercentage = total > 0 ? (speciesData.dogs / total) * 100 : 0;
        const catPercentage = total > 0 ? (speciesData.cats / total) * 100 : 0;
        const otherPercentage = total > 0 ? (speciesData.others / total) * 100 : 0;

        // Colores sólidos de la marca para la leyenda y el gráfico
        const solidColors = [
            '#2C6E91', // Azul primario para Perros
            '#FF6F00', // Naranja secundario para Gatos
            '#9E9E9E'  // Gris para Otros
        ];

        setChartData({
            labels: ['Perros', 'Gatos', 'Otros'],
            datasets: [
                {
                    label: 'Pacientes',
                    data: [dogPercentage, catPercentage, otherPercentage],
                    backgroundColor: (context) => {
                        const chart = context.chart;
                        const { ctx, chartArea } = chart;
                        const index = context.dataIndex;
                        
                        // Si no hay chartArea, usar color sólido
                        if (!chartArea || !ctx) {
                            return solidColors[index] || '#2C6E91';
                        }

                        const centerX = (chartArea.left + chartArea.right) / 2;
                        const centerY = (chartArea.top + chartArea.bottom) / 2;
                        const radius = Math.min(chartArea.right - chartArea.left, chartArea.bottom - chartArea.top) / 2;

                        // Crear gradiente radial basado en el índice
                        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);

                        if (index === 0) {
                            // Azul primario con variaciones fluidas para Perros
                            gradient.addColorStop(0, '#2C6E91');      // Azul primario
                            gradient.addColorStop(0.3, '#3D8BB3');   // Azul más claro
                            gradient.addColorStop(0.6, '#2C6E91');   // Azul primario
                            gradient.addColorStop(1, '#1A4D6B');      // Azul oscuro
                        } else if (index === 1) {
                            // Naranja secundario con variaciones fluidas para Gatos
                            gradient.addColorStop(0, '#FF6F00');     // Naranja secundario
                            gradient.addColorStop(0.3, '#FF8A33');   // Naranja más claro
                            gradient.addColorStop(0.6, '#FF6F00');   // Naranja secundario
                            gradient.addColorStop(1, '#CC5900');     // Naranja oscuro
                        } else {
                            // Gris para Otros
                            gradient.addColorStop(0, '#9E9E9E');      // Gris medio
                            gradient.addColorStop(0.5, '#BDBDBD');   // Gris claro
                            gradient.addColorStop(1, '#757575');      // Gris oscuro
                        }

                        return gradient;
                    },
                    borderColor: 'transparent',
                    borderWidth: 0,
                    hoverOffset: 15,
                    borderRadius: 12, // Bordes más redondeados para fluidez
                    spacing: 8, // Más espacio entre segmentos
                },
            ],
        });
    }, [speciesData]);

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%', // Anillo más delgado para diseño moderno
        animation: {
            animateScale: true,
            animateRotate: true,
            duration: 2500,
            easing: 'easeOutQuart',
            delay: (context) => {
                return context.dataIndex * 300; // Animación escalonada
            },
        },
        plugins: {
            legend: {
                position: 'bottom',
                labels: {
                    usePointStyle: true,
                    pointStyle: 'circle',
                    padding: 18,
                    font: {
                        family: "'Inter', sans-serif",
                        size: 13,
                        weight: '600'
                    },
                    color: (context) => {
                        // Detectar modo oscuro desde el DOM
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? '#ffffff' : 'var(--text-color)';
                    },
                    generateLabels: (chart) => {
                        const data = chart.data;
                        // Colores sólidos de la marca para la leyenda
                        const legendColors = [
                            '#2C6E91', // Azul primario para Perros
                            '#FF6F00', // Naranja secundario para Gatos
                            '#9E9E9E'  // Gris para Otros
                        ];
                        
                        if (data.labels.length && data.datasets.length) {
                            return data.labels.map((label, i) => {
                                const value = data.datasets[0].data[i];
                                const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                
                                return {
                                    text: `${label}: ${percentage}%`,
                                    fillStyle: legendColors[i] || '#2C6E91', // Usar color sólido directamente
                                    hidden: false,
                                    index: i
                                };
                            });
                        }
                        return [];
                    }
                }
            },
            tooltip: {
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                bodyColor: '#666',
                titleColor: '#333',
                borderColor: 'rgba(0,0,0,0.1)',
                borderWidth: 1,
                padding: 14,
                cornerRadius: 12,
                displayColors: true,
                usePointStyle: true,
                callbacks: {
                    label: (context) => {
                        const total = context.dataset.data.reduce((a, b) => a + b, 0);
                        const percentage = total > 0 ? ((context.parsed / total) * 100).toFixed(1) : 0;
                        const count = context.label === 'Perros' ? speciesData.dogs :
                                     context.label === 'Gatos' ? speciesData.cats :
                                     speciesData.others;
                        return [
                            `${context.label}: ${percentage}%`,
                            `Cantidad: ${count} ${count === 1 ? 'mascota' : 'mascotas'}`
                        ];
                    },
                }
            },
        },
    };

    if (speciesData.dogs === 0 && speciesData.cats === 0 && speciesData.others === 0) {
        return (
            <div className="species-chart-empty">
                <p>No hay datos de especies disponibles</p>
            </div>
        );
    }

    return (
        <div ref={containerRef} className={`species-chart-wrapper ${isVisible ? 'visible' : ''}`}>
            {isVisible && <Doughnut ref={chartRef} data={chartData} options={options} />}
        </div>
    );
};

export default SpeciesChart;
