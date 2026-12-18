import React, { useState } from 'react';
import {
  CloudRain,
  Compass,
  Delete,
  Hash,
  MapPin,
  Phone,
  Sun,
  Ticket,
  TrainFront,
  X,
} from 'lucide-react';
import { CITIES, TRAIN_SPECS } from '../game/worldData';
import { CHEAT_CODES, CityId, GameHUDState, GraphicsQuality, TrainId, WeatherType } from '../game/types';

interface MobilePhoneProps {
  hud: GameHUDState;
  onClose: () => void;
  onDialCheat: (code: string) => { ok: boolean; message: string };
  onBuyTicket: (trainId: TrainId | 'all') => boolean;
  onFastTravel: (cityId: CityId) => void;
  onSetWeather: (w: WeatherType) => void;
  onSetTime: (hour: number) => void;
  onSetGraphics: (q: GraphicsQuality) => void;
}

type PhoneTab = 'cheats' | 'tickets' | 'map' | 'weather';

export const MobilePhone: React.FC<MobilePhoneProps> = ({
  hud,
  onClose,
  onDialCheat,
  onBuyTicket,
  onFastTravel,
  onSetWeather,
  onSetTime,
  onSetGraphics,
}) => {
  const [tab, setTab] = useState<PhoneTab>('cheats');
  const [dialValue, setDialValue] = useState('');
  const [dialFeedback, setDialFeedback] = useState<string | null>(null);

  const handleDigit = (d: string) => {
    if (dialValue.length < 6) {
      setDialValue((prev) => prev + d);
      setDialFeedback(null);
    }
  };

  const handleCallCheat = (overrideCode?: string) => {
    const code = overrideCode ?? dialValue;
    if (!code) return;
    const res = onDialCheat(code);
    setDialFeedback(res.message);
    if (res.ok) setDialValue('');
  };

  return (
    <div className="fixed right-5 bottom-20 z-30 w-80 bg-slate-950 border-2 border-slate-700 rounded-[28px] shadow-2xl overflow-hidden flex flex-col">
      {/* Smartphone Top Notch Bar */}
      <div className="bg-slate-900 px-4 py-2.5 flex items-center justify-between border-b border-white/10">
        <span className="font-mono-num text-xs text-slate-300 font-semibold">
          ভারত ওএস · ₹{hud.cash.toLocaleString('en-IN')}
        </span>
        <button
          onClick={onClose}
          aria-label="ফোন বন্ধ করুন"
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* App Switcher Tabs */}
      <div className="grid grid-cols-4 bg-slate-900/70 border-b border-white/10 p-1 gap-1">
        <button
          onClick={() => setTab('cheats')}
          className={`flex flex-col items-center py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            tab === 'cheats' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Hash className="w-3.5 h-3.5 mb-0.5" />
          <span>চিট কোড</span>
        </button>
        <button
          onClick={() => setTab('tickets')}
          className={`flex flex-col items-center py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            tab === 'tickets' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Ticket className="w-3.5 h-3.5 mb-0.5" />
          <span>রেলটিকিট</span>
        </button>
        <button
          onClick={() => setTab('map')}
          className={`flex flex-col items-center py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            tab === 'map' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Compass className="w-3.5 h-3.5 mb-0.5" />
          <span>মানচিত্র</span>
        </button>
        <button
          onClick={() => setTab('weather')}
          className={`flex flex-col items-center py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
            tab === 'weather' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Sun className="w-3.5 h-3.5 mb-0.5" />
          <span>আকাশ</span>
        </button>
      </div>

      {/* App Content Body */}
      <div className="p-3.5 h-[360px] overflow-y-auto text-slate-100">
        {tab === 'cheats' && (
          <div className="flex flex-col gap-2.5">
            {/* Dialer Readout */}
            <div className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="font-mono-num text-xl font-bold tracking-widest text-amber-400">
                {dialValue || '----'}
              </span>
              <button
                onClick={() => setDialValue((v) => v.slice(0, -1))}
                aria-label="মুছুন"
                className="text-slate-400 hover:text-white p-1"
              >
                <Delete className="w-4 h-4" />
              </button>
            </div>

            {dialFeedback && (
              <div className="text-xs font-medium text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 rounded-lg px-2.5 py-1.5">
                {dialFeedback}
              </div>
            )}

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => (
                <button
                  key={k}
                  onClick={() => handleDigit(k)}
                  className="bg-slate-900 hover:bg-slate-800 active:bg-slate-700 border border-white/8 rounded-lg py-2 font-mono-num text-sm font-bold transition-colors"
                >
                  {k}
                </button>
              ))}
            </div>

            <button
              onClick={() => handleCallCheat()}
              className="flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs py-2 rounded-lg transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>চিট কোড ডায়াল করুন</span>
            </button>

            {/* Quick Cheat Directory */}
            <div className="pt-2 border-t border-white/10">
              <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                চিট কোড তালিকা (চাপলেই চালু হবে)
              </div>
              <div className="flex flex-col gap-1">
                {CHEAT_CODES.map((c) => (
                  <button
                    key={c.code}
                    onClick={() => handleCallCheat(c.code)}
                    className="flex items-center justify-between text-left bg-slate-900/70 hover:bg-slate-800 border border-white/5 rounded-lg px-2.5 py-1.5 transition-colors"
                  >
                    <div>
                      <div className="text-xs font-semibold text-slate-100">{c.label}</div>
                      <div className="text-[10px] text-slate-400">{c.description}</div>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-amber-400 pl-2">
                      {c.code}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'tickets' && (
          <div className="flex flex-col gap-2.5">
            <div className="text-xs text-slate-300">
              চলন্ত ট্রেনে টিটিই-র জরিমানা এড়াতে তাৎক্ষণিক ই-টিকিট বুক করুন।
            </div>

            <button
              onClick={() => onBuyTicket('all')}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl p-2.5 text-left transition-colors"
            >
              <div className="flex items-center justify-between font-bold text-xs">
                <span>অল-ইন্ডিয়া রেল পাস</span>
                <span className="font-mono-num">₹500</span>
              </div>
              <div className="text-[11px] text-slate-900/80 mt-0.5">
                প্রতিটি শহরের ৫টি ট্রেনেই বৈধ
              </div>
            </button>

            <div className="flex flex-col gap-1.5">
              {(Object.keys(TRAIN_SPECS) as TrainId[]).map((tid) => {
                const sp = TRAIN_SPECS[tid];
                const owned = hud.tickets.some((t) => t.trainId === 'all' || t.trainId === tid);
                return (
                  <div
                    key={tid}
                    className="bg-slate-900 border border-white/8 rounded-xl p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                        <TrainFront className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">{sp.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">
                        #{sp.number} · {sp.subtitle}
                      </div>
                    </div>
                    <button
                      onClick={() => onBuyTicket(tid)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                        owned
                          ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-500/40'
                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                      }`}
                    >
                      {owned ? 'বুক করা' : `₹${sp.ticketPrice}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'map' && (
          <div className="flex flex-col gap-2">
            <div className="text-xs text-slate-300 mb-0.5">
              দ্রুত ভ্রমণের জন্য ৫টি ভারতীয় শহরের যেকোনো একটি নির্বাচন করুন।
            </div>
            {CITIES.map((city) => (
              <div
                key={city.id}
                className="bg-slate-900 border border-white/8 rounded-xl p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: city.accentColor }} />
                    <span className="truncate">{city.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5 truncate">
                    {city.stationName} ({city.stationCode})
                  </div>
                </div>
                <button
                  onClick={() => {
                    onFastTravel(city.id);
                    onClose();
                  }}
                  className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs px-2.5 py-1.5 rounded-lg whitespace-nowrap shrink-0 transition-colors"
                >
                  যান
                </button>
              </div>
            ))}
          </div>
        )}

        {tab === 'weather' && (
          <div className="flex flex-col gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">আবহাওয়া নিয়ন্ত্রণ</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['clear', 'rain', 'fog'] as WeatherType[]).map((w) => (
                  <button
                    key={w}
                    onClick={() => onSetWeather(w)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                      hud.weather === w
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-200 border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {w === 'clear' ? 'পরিষ্কার' : w === 'rain' ? 'বর্ষা' : 'কুয়াশা'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">দিনের সময়</div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { label: 'ভোর (০৬:০০)', hour: 6 },
                  { label: 'দুপুর (১২:৩০)', hour: 12.5 },
                  { label: 'সন্ধ্যা (১৮:০০)', hour: 18 },
                  { label: 'রাত (২২:৩০)', hour: 22.5 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => onSetTime(preset.hour)}
                    className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-lg py-2 px-2 text-xs font-medium text-slate-100 transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">গ্রাফিক্স কোয়ালিটি</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'ultra', label: 'আল্ট্রা হাই' },
                    { id: 'high', label: 'হাই' },
                    { id: 'medium', label: 'মিডিয়াম' },
                  ] as Array<{ id: GraphicsQuality; label: string }>
                ).map((g) => (
                  <button
                    key={g.id}
                    onClick={() => onSetGraphics(g.id)}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                      hud.graphicsQuality === g.id
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-900 text-slate-200 border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-slate-900/70 border border-white/10 rounded-xl p-2.5 text-[11px] text-slate-400 flex items-start gap-2">
              <CloudRain className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                খেলা চলার সাথে সাথে দিন-রাত এবং ভারতীয় বর্ষার আবহাওয়া স্বয়ংক্রিয়ভাবেও পরিবর্তিত হয়।
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
