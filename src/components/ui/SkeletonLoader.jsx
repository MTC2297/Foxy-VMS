import React from 'react';
import './SkeletonLoader.css';

const SkeletonLoader = ({ type = 'card', count = 1, className = '' }) => {
    const skeletons = Array.from({ length: count }, (_, i) => (
        <div key={i} className={`skeleton-loader skeleton-${type} ${className}`}>
            {type === 'card' && (
                <>
                    <div className="skeleton-avatar"></div>
                    <div className="skeleton-content">
                        <div className="skeleton-line skeleton-title"></div>
                        <div className="skeleton-line skeleton-text"></div>
                        <div className="skeleton-line skeleton-text short"></div>
                    </div>
                </>
            )}
            {type === 'table-row' && (
                <>
                    <div className="skeleton-line"></div>
                    <div className="skeleton-line"></div>
                    <div className="skeleton-line"></div>
                    <div className="skeleton-line"></div>
                </>
            )}
            {type === 'list-item' && (
                <>
                    <div className="skeleton-avatar small"></div>
                    <div className="skeleton-content">
                        <div className="skeleton-line skeleton-title"></div>
                        <div className="skeleton-line skeleton-text"></div>
                    </div>
                </>
            )}
        </div>
    ));

    return <>{skeletons}</>;
};

export default SkeletonLoader;
