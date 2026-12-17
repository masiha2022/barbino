import { MapPin, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { IRAN_CITIES } from '../utils/cities';

interface CityPickerProps {
  value: string;
  onChange: (city: string) => void;
  onSelectComplete?: () => void;
  placeholder?: string;
  dark?: boolean;
  compact?: boolean;
  dropUp?: boolean;
  borderless?: boolean;
}

const TOP_CITIES = ['تهران', 'مشهد', 'اصفهان', 'شیراز', 'تبریز', 'کرج'];

export function CityPicker({
  value,
  onChange,
  onSelectComplete,
  placeholder = 'نام شهر (الزامی)',
  dark = false,
  compact = false,
  dropUp = false,
  borderless = false,
}: CityPickerProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = value.trim();
    if (!q) return TOP_CITIES;
    const filtered = IRAN_CITIES.filter((c) => c.includes(q));
    return filtered.slice(0, 8);
  }, [value]);

  const handleSelectCity = (city: string) => {
    onChange(city);
    setOpen(false);
    onSelectComplete?.();
  };

  return (
    <div ref={wrapperRef} className="relative w-full">
      <div
        className={`flex items-center transition-colors ${
          borderless
            ? 'px-2'
            : `${compact ? 'px-2' : 'px-2.5'} rounded-xl border ${
                dark
                  ? 'bg-white/10 border-white/15 focus-within:border-[#7CE8C6]'
                  : 'bg-white border-[#0F1B18]/10 focus-within:border-[#0A6650]'
              }`
        }`}
      >
        <MapPin
          className={`shrink-0 ${
            compact ? 'w-3.5 h-3.5 ml-1.5' : 'w-3.5 h-3.5 ml-1.5'
          } ${dark ? 'text-[#7CE8C6]' : 'text-[#0A6650]'}`}
        />
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          placeholder={placeholder}
          maxLength={40}
          aria-label="نام شهر"
          className={`w-full bg-transparent font-medium focus:outline-none ${
            compact ? 'min-h-[28px] sm:min-h-[36px] text-[11px] sm:text-[12px]' : 'min-h-[38px] text-[12px]'
          } ${
            dark
              ? 'text-white placeholder:text-white/45'
              : 'text-[#0F1B18] placeholder:text-[#647570]'
          }`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="پاک کردن شهر"
            className={`p-1 rounded-md cursor-pointer ${
              dark ? 'text-white/50 hover:text-white' : 'text-[#647570] hover:text-[#0F1B18]'
            }`}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {open && suggestions.length > 0 && (
        <div
          className={`absolute left-0 right-0 z-30 rounded-xl border shadow-lg p-1.5 max-h-[168px] overflow-y-auto no-scrollbar ${
            dropUp ? 'bottom-full mb-1' : 'top-full mt-1'
          } ${
            dark
              ? 'bg-[#19221F] border-white/15 text-white'
              : 'bg-white border-[#0F1B18]/12 text-[#0F1B18]'
          }`}
        >
          <div className="flex flex-wrap gap-1">
            {suggestions.map((city) => {
              const selected = value.trim() === city;
              return (
                <button
                  key={city}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelectCity(city)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0A6650] text-white'
                      : dark
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : 'bg-[#F2F6F4] hover:bg-[#E4F3EE] text-[#0F1B18]'
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
