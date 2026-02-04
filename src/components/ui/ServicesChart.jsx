import React, { useRef, useEffect, useState, useMemo } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { useIntersectionObserver } from '../../hooks/useIntersectionObserver';
import './ServicesChart.css';

ChartJS.register(
    CategoryScale,
    LinearScale,
    BarElement,
    Title,
    Tooltip,
    Legend
);

const ServicesChart = ({ data = [] }) => {
    const chartRef = useRef(null);
    const [chartData, setChartData] = useState({ datasets: [] });
    const [isVisible, containerRef] = useIntersectionObserver({ threshold: 0.1, rootMargin: '50px' });

    // Ordenar y tomar exactamente los top 5 servicios - memoizado para evitar re-renders
    const sortedData = useMemo(() => {
        return [...data]
            .sort((a, b) => b.count - a.count)
            .slice(0, 5); // Exactamente 5 servicios
    }, [data]);

    useEffect(() => {
        if (!isVisible) return;
        
        if (sortedData.length === 0) {
            setChartData({ datasets: [] });
            return;
        }

        // Paleta de colores con degradados fluidos inspirados en la imagen
        // Degradados horizontales que transicionan suavemente (naranja-rosa-morado-azul)
        const colorPalette = [
            { start: '#FF6F00', mid: '#FF8A65', end: '#FF6F9F' }, // Naranja → Rosa
            { start: '#FF6F9F', mid: '#BA68C8', end: '#9C27B0' }, // Rosa → Morado
            { start: '#9C27B0', mid: '#7B1FA2', end: '#5E35B1' }, // Morado → Morado oscuro
            { start: '#5E35B1', mid: '#3949AB', end: '#2196F3' }, // Morado → Azul
            { start: '#2196F3', mid: '#42A5F5', end: '#64B5F6' }, // Azul → Azul claro
        ];

        setChartData({
            labels: sortedData.map(item => item.name),
            datasets: [
                {
                    label: 'Ventas',
                    data: sortedData.map(item => item.count),
                    backgroundColor: (context) => {
                        const chart = context.chart;
                        const { ctx, chartArea } = chart;
                        
                        const index = context.dataIndex;
                        const color = colorPalette[index % colorPalette.length];
                        
                        if (!chartArea || !ctx) {
                            // Fallback a color sólido si el chartArea no está disponible
                            return color.start;
                        }
                        
                        // Degradado horizontal a lo largo de cada barra
                        // Para barras horizontales, el gradiente va de izquierda a derecha
                        // Usamos el ancho completo del área del gráfico para el gradiente
                        const gradient = ctx.createLinearGradient(
                            chartArea.left, 
                            0, 
                            chartArea.right, 
                            0
                        );
                        
                        // Crear transición fluida con múltiples stops para suavidad
                        // Similar a los degradados de la imagen (naranja-rosa-morado-azul)
                        // Cada barra tiene su propio gradiente único basado en su posición en la paleta
                        gradient.addColorStop(0, color.start);
                        gradient.addColorStop(0.3, color.mid || color.start);
                        gradient.addColorStop(0.5, color.mid || color.start);
                        gradient.addColorStop(0.7, color.mid || color.end);
                        gradient.addColorStop(1, color.end);
                        
                        return gradient;
                    },
                    borderColor: 'transparent',
                    borderWidth: 0,
                    borderRadius: {
                        topLeft: 16,
                        topRight: 16,
                        bottomLeft: 16,
                        bottomRight: 16,
                    },
                    borderSkipped: false,
                },
            ],
        });
    }, [sortedData]);

    const options = useMemo(() => ({
        indexAxis: 'y', // Barras horizontales
        responsive: true,
        maintainAspectRatio: false,
        layout: {
            padding: {
                left: 0,
                right: 30,
                top: 20,
                bottom: 20,
            },
        },
        // Espaciado generoso entre barras para aprovechar todo el espacio
        datasets: {
            bar: {
                categoryPercentage: 0.85, // 85% del espacio disponible para las categorías
                barPercentage: 0.7, // 70% del espacio de categoría para cada barra (30% de espacio entre barras)
            },
        },
        animation: {
            duration: 600,
            easing: 'easeOutQuart',
            delay: (context) => {
                let delay = 0;
                if (context.type === 'data' && context.mode === 'default') {
                    delay = context.dataIndex * 50; // Delay escalonado muy rápido
                }
                return delay;
            },
        },
        transitions: {
            show: {
                animations: {
                    x: {
                        from: -150,
                        duration: 500,
                        easing: 'easeOutQuart',
                    },
                    y: {
                        from: 0,
                        duration: 500,
                        easing: 'easeOutQuart',
                    },
                },
            },
        },
        plugins: {
            legend: {
                display: false,
            },
            tooltip: {
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                titleColor: '#333',
                bodyColor: '#666',
                borderColor: 'rgba(0,0,0,0.1)',
                borderWidth: 1,
                padding: 12,
                cornerRadius: 12,
                displayColors: true,
                usePointStyle: true,
                callbacks: {
                    title: (context) => context[0].label,
                    label: (context) => {
                        const item = sortedData[context.dataIndex];
                        if (!item) return [];
                        return [
                            `Ventas: ${item.count}`,
                            `Porcentaje: ${item.percentage.toFixed(1)}%`
                        ];
                    },
                },
            },
        },
        scales: {
            x: {
                beginAtZero: true,
                grid: {
                    display: false,
                },
                ticks: {
                    color: (context) => {
                        // Detectar modo oscuro desde el DOM
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? '#ffffff' : '#888';
                    },
                    font: {
                        family: "'Inter', sans-serif",
                        size: 11,
                    },
                    callback: (value) => value,
                },
                border: {
                    display: false,
                },
            },
            y: {
                grid: {
                    display: false,
                },
                ticks: {
                    color: (context) => {
                        // Detectar modo oscuro desde el DOM
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? '#ffffff' : 'var(--text-color)';
                    },
                    font: {
                        family: "'Inter', sans-serif",
                        size: 13,
                        weight: '600',
                    },
                    padding: 16, // Más espacio entre etiquetas y barras
                    callback: (value, index) => {
                        const label = sortedData[index]?.name || '';
                        // Permitir nombres más largos ya que hay más espacio
                        return label.length > 30 ? label.substring(0, 27) + '...' : label;
                    },
                },
                border: {
                    display: false,
                },
            },
        },
        interaction: {
            mode: 'nearest',
            axis: 'y',
            intersect: false,
        },
    }), [sortedData]);

    if (sortedData.length === 0) {
        return (
            <div className="services-chart-empty">
                <p>No hay datos de servicios disponibles</p>
            </div>
        );
    }

    return (
        <div ref={containerRef} className={`services-chart-bar-wrapper ${isVisible ? 'visible' : ''}`}>
            {isVisible && <Bar ref={chartRef} data={chartData} options={options} />}
        </div>
    );
};

export default ServicesChart;
