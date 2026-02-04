import React, { useRef, useEffect, useState } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Filler,
    Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';
import './FinancialChart.css';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Filler,
    Legend
);

const FinancialChart = ({ labels, series }) => {
    const chartRef = useRef(null);
    const [chartData, setChartData] = useState({ datasets: [] });
    const [isVisible, containerRef] = useIntersectionObserver({ threshold: 0.1, rootMargin: '50px' });

    useEffect(() => {
        if (!isVisible) return;
        const chart = chartRef.current;
        if (!chart) return;

        const createGradient = (ctx, area, colorHex) => {
            // Degradado horizontal fluido (de izquierda a derecha) similar a la imagen
            const gradient = ctx.createLinearGradient(area.left, 0, area.right, 0);
            
            // Convert Hex to RGB for opacity
            const r = parseInt(colorHex.slice(1, 3), 16);
            const g = parseInt(colorHex.slice(3, 5), 16);
            const b = parseInt(colorHex.slice(5, 7), 16);

            // Degradado horizontal con múltiples stops para fluidez
            if (colorHex === '#2C6E91') {
                // Degradado azul primario (naranja-rosa-morado-azul)
                gradient.addColorStop(0, 'rgba(255, 111, 0, 0.1)');   // Naranja claro
                gradient.addColorStop(0.3, 'rgba(255, 138, 101, 0.2)'); // Rosa-naranja
                gradient.addColorStop(0.5, 'rgba(156, 39, 176, 0.3)');  // Morado
                gradient.addColorStop(0.7, 'rgba(44, 110, 145, 0.4)');  // Azul primario
                gradient.addColorStop(1, 'rgba(44, 110, 145, 0.6)');    // Azul primario más intenso
            } else if (colorHex === '#FF6F00') {
                // Degradado naranja secundario
                gradient.addColorStop(0, 'rgba(255, 111, 0, 0.1)');
                gradient.addColorStop(0.4, 'rgba(255, 138, 51, 0.3)');
                gradient.addColorStop(0.7, 'rgba(255, 111, 0, 0.5)');
                gradient.addColorStop(1, 'rgba(255, 111, 0, 0.7)');
            } else {
                // Degradado genérico
                gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.05)`);
                gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.3)`);
                gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.6)`);
            }
            return gradient;
        };

        const createLineGradient = (ctx, area, colorHex) => {
            // Degradado horizontal para la línea misma
            const gradient = ctx.createLinearGradient(area.left, 0, area.right, 0);
            
            if (colorHex === '#2C6E91') {
                // Degradado azul con transición naranja-rosa-morado-azul
                gradient.addColorStop(0, '#FF6F00');      // Naranja
                gradient.addColorStop(0.3, '#FF8A65');     // Rosa-naranja
                gradient.addColorStop(0.5, '#9C27B0');    // Morado
                gradient.addColorStop(0.7, '#5E35B1');   // Morado-azul
                gradient.addColorStop(1, '#2C6E91');     // Azul primario
            } else if (colorHex === '#FF6F00') {
                // Degradado naranja
                gradient.addColorStop(0, '#FF6F00');
                gradient.addColorStop(0.5, '#FF8A33');
                gradient.addColorStop(1, '#FF6F00');
            } else {
                gradient.addColorStop(0, colorHex);
                gradient.addColorStop(1, colorHex);
            }
            return gradient;
        };

        const newDatasets = series.map((s) => ({
            label: s.label,
            data: s.data,
            fill: true,
            backgroundColor: (context) => {
                const chart = context.chart;
                const { ctx, chartArea } = chart;
                if (!chartArea) return null;
                return createGradient(ctx, chartArea, s.color || '#2C6E91');
            },
            borderColor: (context) => {
                const chart = context.chart;
                const { ctx, chartArea } = chart;
                if (!chartArea) return s.color || '#2C6E91';
                return createLineGradient(ctx, chartArea, s.color || '#2C6E91');
            },
            borderWidth: 3,
            tension: 0.5, // Más suave para fluidez
            pointBackgroundColor: '#fff',
            pointBorderColor: s.color || '#2C6E91',
            pointBorderWidth: 2,
            pointRadius: (ctx) => (ctx.hover ? 7 : 0),
            pointHoverRadius: 8,
            pointHoverBorderWidth: 3,
        }));

        setChartData({
            labels: labels,
            datasets: newDatasets,
        });

    }, [labels, series]);

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
            duration: 2000,
            easing: 'easeOutQuart',
        },
        plugins: {
            legend: {
                display: series.length > 1,
                position: 'top',
                align: 'end',
                labels: {
                    usePointStyle: true,
                    boxWidth: 10,
                    padding: 15,
                    font: { 
                        family: "'Inter', sans-serif", 
                        size: 12,
                        weight: '600'
                    },
                    color: (context) => {
                        // Detectar modo oscuro desde el DOM
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? '#ffffff' : 'var(--text-color)';
                    }
                }
            },
            tooltip: {
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                titleColor: '#333',
                bodyColor: '#666',
                borderColor: 'rgba(0,0,0,0.1)',
                borderWidth: 1,
                padding: 12,
                cornerRadius: 12,
                titleFont: { family: "'Inter', sans-serif", size: 13, weight: 'bold' },
                bodyFont: { family: "'Inter', sans-serif", size: 12 },
                displayColors: true,
                usePointStyle: true,
                callbacks: {
                    label: (context) => ` ${context.dataset.label}: $${context.raw.toLocaleString()}`,
                },
            },
        },
        scales: {
            x: {
                grid: { display: false },
                ticks: {
                    color: (context) => {
                        // Detectar modo oscuro desde el DOM
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? '#ffffff' : '#888';
                    },
                    font: { family: "'Inter', sans-serif", size: 11 }
                },
                border: { display: false }
            },
            y: {
                grid: { 
                    color: (context) => {
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)';
                    },
                    drawBorder: false
                },
                ticks: {
                    color: (context) => {
                        // Detectar modo oscuro desde el DOM
                        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
                        return isDark ? '#ffffff' : '#888';
                    },
                    callback: (value) => `$${value}`,
                    font: { family: "'Inter', sans-serif", size: 11 }
                },
                border: { display: false }
            },
        },
        interaction: {
            mode: 'index',
            intersect: false,
        },
    };

    return (
        <div ref={containerRef} className={`financial-chart-wrapper ${isVisible ? 'visible' : ''}`}>
            {isVisible && <Line ref={chartRef} data={chartData} options={options} />}
        </div>
    );
};

export default FinancialChart;
