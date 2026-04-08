
import React from 'react';

interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ title, children, className }) => {
  return (
    <div className={`bg-base-200 rounded-lg shadow-lg p-6 ${className}`}>
      {title && <h3 className="text-xl font-semibold text-base-content mb-4">{title}</h3>}
      {children}
    </div>
  );
};

export default Card;
