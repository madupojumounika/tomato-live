import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface SavedAddress {
  id: string;
  label: string;
  city: string;
  address: string;
  lat: number;
  lng: number;
  source: 'PRESET' | 'CUSTOM' | 'DEVICE_GPS';
}

export const INDIA_CITIES = [
  'All India',
  'Hyderabad',
  'Bengaluru',
  'Chennai',
  'Mumbai',
  'Pune',
  'Delhi NCR',
  'Kolkata',
  'Ahmedabad'
] as const;

export const PRESET_AREAS: SavedAddress[] = [
  {
    id: 'area-all-india',
    label: 'All India (Top Kitchens)',
    city: 'All India',
    address: 'Pan-India Curated Demo Network',
    lat: 17.4342,
    lng: 78.3991,
    source: 'PRESET'
  },
  {
    id: 'area-hyderabad',
    label: 'Banjara Hills, Hyderabad',
    city: 'Hyderabad',
    address: 'Road No. 12, Banjara Hills, Hyderabad',
    lat: 17.4126,
    lng: 78.4482,
    source: 'PRESET'
  },
  {
    id: 'area-bengaluru',
    label: 'Indiranagar, Bengaluru',
    city: 'Bengaluru',
    address: '100 Feet Road, Indiranagar, Bengaluru',
    lat: 12.9784,
    lng: 77.6408,
    source: 'PRESET'
  },
  {
    id: 'area-chennai',
    label: 'Adyar, Chennai',
    city: 'Chennai',
    address: '2nd Main Road, Adyar, Chennai',
    lat: 13.0012,
    lng: 80.2565,
    source: 'PRESET'
  },
  {
    id: 'area-mumbai',
    label: 'Bandra West, Mumbai',
    city: 'Mumbai',
    address: 'Hill Road, Bandra West, Mumbai',
    lat: 19.0596,
    lng: 72.8295,
    source: 'PRESET'
  },
  {
    id: 'area-pune',
    label: 'Koregaon Park, Pune',
    city: 'Pune',
    address: 'Lane 7, Koregaon Park, Pune',
    lat: 18.5362,
    lng: 73.894,
    source: 'PRESET'
  },
  {
    id: 'area-delhi',
    label: 'Connaught Place, Delhi NCR',
    city: 'Delhi NCR',
    address: 'Outer Circle, Connaught Place, New Delhi',
    lat: 28.6315,
    lng: 77.2167,
    source: 'PRESET'
  },
  {
    id: 'area-kolkata',
    label: 'Park Street, Kolkata',
    city: 'Kolkata',
    address: 'Park Street, Mullick Bazar, Kolkata',
    lat: 22.5513,
    lng: 88.3526,
    source: 'PRESET'
  },
  {
    id: 'area-ahmedabad',
    label: 'Navrangpura, Ahmedabad',
    city: 'Ahmedabad',
    address: 'Commerce Six Roads, Navrangpura, Ahmedabad',
    lat: 23.037,
    lng: 72.56,
    source: 'PRESET'
  }
];

interface LocationContextValue {
  activeLocation: SavedAddress;
  savedAddresses: SavedAddress[];
  setActiveLocation: (loc: SavedAddress) => void;
  addSavedAddress: (addr: Omit<SavedAddress, 'id'>) => SavedAddress;
  removeSavedAddress: (id: string) => void;
  detectDeviceGps: () => Promise<SavedAddress>;
}

const ACTIVE_KEY = 'tomato_live_active_loc_v2';
const SAVED_KEY = 'tomato_live_saved_addrs_v2';

const LocationContext = createContext<LocationContextValue | undefined>(undefined);

export const LocationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedAddress[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return PRESET_AREAS;
  });

  const [activeLocation, setActiveLocationState] = useState<SavedAddress>(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_KEY);
      if (raw) return JSON.parse(raw) as SavedAddress;
    } catch {
      // ignore
    }
    return PRESET_AREAS[0];
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedAddresses));
    } catch {
      // ignore
    }
  }, [savedAddresses]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_KEY, JSON.stringify(activeLocation));
    } catch {
      // ignore
    }
  }, [activeLocation]);

  const setActiveLocation = useCallback((loc: SavedAddress) => {
    setActiveLocationState(loc);
  }, []);

  const addSavedAddress = useCallback((addr: Omit<SavedAddress, 'id'>) => {
    const created: SavedAddress = { ...addr, id: `addr-${Date.now()}` };
    setSavedAddresses((prev) => [created, ...prev]);
    setActiveLocationState(created);
    return created;
  }, []);

  const removeSavedAddress = useCallback((id: string) => {
    setSavedAddresses((prev) => {
      const next = prev.filter((a) => a.id !== id);
      return next.length > 0 ? next : PRESET_AREAS;
    });
  }, []);

  const detectDeviceGps = useCallback((): Promise<SavedAddress> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Browser geolocation is not supported on this device.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const gpsLoc: SavedAddress = {
            id: 'device-gps',
            label: 'Current Device GPS',
            city: 'All India',
            address: `GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            source: 'DEVICE_GPS'
          };
          setActiveLocationState(gpsLoc);
          resolve(gpsLoc);
        },
        (err) => {
          reject(new Error(err.message || 'Location permission was denied.'));
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    });
  }, []);

  return (
    <LocationContext.Provider
      value={{
        activeLocation,
        savedAddresses,
        setActiveLocation,
        addSavedAddress,
        removeSavedAddress,
        detectDeviceGps
      }}
    >
      {children}
    </LocationContext.Provider>
  );
};

export function useLocationContext(): LocationContextValue {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used inside LocationProvider');
  return ctx;
}
