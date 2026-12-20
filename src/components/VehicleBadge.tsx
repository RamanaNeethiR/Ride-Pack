import React from 'react';
import { Bike, Car, Truck } from 'lucide-react';
import type { VehicleType } from '../types';

export const VEHICLE_META: Record<
  VehicleType,
  {
    label: string;
    color: string;
    bgSoft: string;
    textColor: string;
    ringColor: string;
  }
> = {
  bike: {
    label: 'Bike',
    color: '#F97316',
    bgSoft: 'bg-orange-500/12 dark:bg-orange-500/20',
    textColor: 'text-orange-600 dark:text-orange-400',
    ringColor: 'ring-orange-500/40',
  },
  car: {
    label: 'Car',
    color: '#2563EB',
    bgSoft: 'bg-blue-500/12 dark:bg-blue-500/20',
    textColor: 'text-blue-600 dark:text-blue-400',
    ringColor: 'ring-blue-500/40',
  },
  suv: {
    label: 'SUV',
    color: '#0D9488',
    bgSoft: 'bg-teal-500/12 dark:bg-teal-500/20',
    textColor: 'text-teal-600 dark:text-teal-400',
    ringColor: 'ring-teal-500/40',
  },
};

export const VehicleIcon: React.FC<{ type: VehicleType; className?: string }> = ({ type, className = 'w-5 h-5' }) => {
  if (type === 'bike') return <Bike className={className} />;
  if (type === 'suv') return <Truck className={className} />;
  return <Car className={className} />;
};
