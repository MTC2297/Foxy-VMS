import { useState, useCallback } from 'react';
import { logger } from '../lib/logger';

/**
 * Hook para paginación en servidor
 * @param {Function} fetchFunction - Función que recibe (page, pageSize) y retorna Promise con { data, count }
 * @param {number} initialPageSize - Tamaño inicial de página (default: 50)
 * @returns {Object} - { data, loading, error, currentPage, totalPages, pageSize, goToPage, nextPage, prevPage, setPageSize }
 */
export const useServerPagination = (fetchFunction, initialPageSize = 50) => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [pageSize, setPageSize] = useState(initialPageSize);

    const totalPages = Math.ceil(totalCount / pageSize);

    const loadPage = useCallback(async (page) => {
        setLoading(true);
        setError(null);
        try {
            const result = await fetchFunction(page, pageSize);
            setData(result.data || []);
            setTotalCount(result.count || 0);
            setCurrentPage(page);
        } catch (err) {
            setError(err);
            logger.error('Error en paginación de servidor:', err);
        } finally {
            setLoading(false);
        }
    }, [fetchFunction, pageSize]);

    const goToPage = useCallback((page) => {
        if (page >= 1 && page <= totalPages) {
            loadPage(page);
        }
    }, [loadPage, totalPages]);

    const nextPage = useCallback(() => {
        if (currentPage < totalPages) {
            loadPage(currentPage + 1);
        }
    }, [currentPage, totalPages, loadPage]);

    const prevPage = useCallback(() => {
        if (currentPage > 1) {
            loadPage(currentPage - 1);
        }
    }, [currentPage, loadPage]);

    const changePageSize = useCallback((newSize) => {
        setPageSize(newSize);
        loadPage(1); // Resetear a primera página
    }, [loadPage]);

    return {
        data,
        loading,
        error,
        currentPage,
        totalPages,
        totalCount,
        pageSize,
        goToPage,
        nextPage,
        prevPage,
        setPageSize: changePageSize,
        refresh: () => loadPage(currentPage)
    };
};
