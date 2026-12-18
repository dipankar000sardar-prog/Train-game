import React from 'react';
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Coins,
  Home,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  Sunrise,
  Ticket,
  TrainFront,
  X,
} from 'lucide-react';
import { CITIES, TRAIN_SPECS } from '../game/worldData';
import { CityId, GameHUDState, TrainId } from '../game/types';

interface ConfrontationModalProps {
  hud: GameHUDState;
  ticketBoothCity: CityId | null;
  helpOpen: boolean;
  onResolveConfrontation: (choice: 'pay-fine' | 'evade') => void;
  onBuyTicket: (trainId: TrainId | 'all') => boolean;
  onCloseTicketBooth: () => void;
  onCloseHelp: () => void;
  onSelectNPCOption: (idx: number) => void;
  onCloseNPCDialogue: () => void;
  onHouseAction: (action: 'rest' | 'lay-low' | 'allowance' | 'spawn-bike') => void;
  onCloseHouse: () => void;
}

export const ConfrontationModal: React.FC<ConfrontationModalProps> = ({
  hud,
  ticketBoothCity,
  helpOpen,
  onResolveConfrontation,
  onBuyTicket,
  onCloseTicketBooth,
  onCloseHelp,
  onSelectNPCOption,
  onCloseNPCDialogue,
  onHouseAction,
  onCloseHouse,
}) => {
  const conf = hud.confrontation;
  const boothCityInfo = ticketBoothCity ? CITIES.find((c) => c.id === ticketBoothCity) : null;
  const dlg = hud.npcDialogue;

  return (
    <>
      {/* 1. ACTIVE TTE INSPECTION OVERLAY (Inside Running Train) */}
      {conf && conf.active && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-40 w-[min(460px,92vw)] bg-slate-950/95 border border-white/15 rounded-2xl p-5 shadow-2xl">
          <div className="flex items-start gap-3">
            {conf.tteStatus === 'verified' ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            ) : conf.tteStatus === 'chasing' ? (
              <ShieldAlert className="w-6 h-6 text-red-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="font-display font-bold text-base text-white">
                {conf.tteStatus === 'verified'
                  ? 'টিটিই টিকিট যাচাই সম্পূর্ণ'
                  : conf.tteStatus === 'chasing'
                  ? 'ট্রেনের ভেতর আরপিএফ ধাওয়া চলছে!'
                  : 'ভ্রাম্যমাণ টিকিট পরীক্ষক (টিটিই)'}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                {conf.trainName} · চলন্ত ট্রেনে টিকিট পরীক্ষা
              </div>
              <p className="text-sm text-slate-200 mt-2 leading-relaxed">{conf.message}</p>

              {conf.tteStatus === 'caught' && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onResolveConfrontation('pay-fine')}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
                  >
                    জরিমানা দিন (₹{conf.fineAmount})
                  </button>
                  <button
                    onClick={() => onBuyTicket(conf.trainId)}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap"
                  >
                    এখনই ই-টিকিট কাটুন
                  </button>
                  <button
                    onClick={() => onResolveConfrontation('evade')}
                    className="bg-red-600 hover:bg-red-500 text-white font-semibold text-xs px-4 py-2 rounded-lg transition-colors whitespace-nowrap"
                  >
                    অস্বীকার ও দৌড় (আরপিএফ ধাওয়া)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. STATION TICKET COUNTER MODAL */}
      {boothCityInfo && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-[min(520px,95vw)] bg-slate-950 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-amber-500 text-slate-950 px-5 py-3.5 flex items-center justify-between">
              <div>
                <h2 className="font-display font-bold text-lg leading-tight">
                  {boothCityInfo.stationName} ({boothCityInfo.stationCode})
                </h2>
                <div className="text-xs font-semibold text-slate-900/80">
                  ভারতীয় রেলওয়ে সংরক্ষণ কাউন্টার · ব্যালেন্স ₹{hud.cash.toLocaleString('en-IN')}
                </div>
              </div>
              <button
                onClick={onCloseTicketBooth}
                aria-label="টিকিট কাউন্টার বন্ধ করুন"
                className="p-1.5 rounded-lg hover:bg-slate-950/15 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3 max-h-[70vh] overflow-y-auto">
              <button
                onClick={() => onBuyTicket('all')}
                className="w-full bg-slate-900 hover:bg-slate-800 border border-amber-400/40 rounded-xl p-3.5 flex items-center justify-between transition-colors text-left"
              >
                <div>
                  <div className="font-display font-bold text-sm text-amber-400 flex items-center gap-2">
                    <Ticket className="w-4 h-4" />
                    <span>অল-ইন্ডিয়া রেল পাস (সীমাহীন)</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    বন্দে ভারত, রাজধানী, লোকাল, মালগাড়ি ও হেরিটেজ সব ট্রেনেই চলবে
                  </div>
                </div>
                <span className="font-mono-num font-bold text-sm text-white bg-amber-500/20 border border-amber-400/40 px-3 py-1.5 rounded-lg">
                  ₹500
                </span>
              </button>

              <div className="grid grid-cols-1 gap-2">
                {(Object.keys(TRAIN_SPECS) as TrainId[]).map((tid) => {
                  const sp = TRAIN_SPECS[tid];
                  const owned = hud.tickets.some((t) => t.trainId === 'all' || t.trainId === tid);
                  return (
                    <div
                      key={tid}
                      className="bg-slate-900/80 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white flex items-center gap-2">
                          <TrainFront className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>{sp.name}</span>
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 truncate">
                          {sp.routeCities.join(' → ')}
                        </div>
                      </div>
                      <button
                        onClick={() => onBuyTicket(tid)}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                          owned
                            ? 'bg-emerald-900/70 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        {owned ? 'টিকিট আছে' : `কিনুন ₹${sp.ticketPrice}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. NPC CONVERSATION DIALOGUE PANEL */}
      {dlg && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-40 w-[min(520px,94vw)] bg-slate-950/96 border border-amber-400/35 rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-slate-900 px-5 py-3 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-4 h-4 text-amber-400" />
              <div>
                <div className="font-display font-bold text-sm text-white leading-tight">{dlg.name}</div>
                <div className="text-[11px] text-slate-400">
                  {dlg.role} · {dlg.city}
                </div>
              </div>
            </div>
            <button
              onClick={onCloseNPCDialogue}
              aria-label="কথা বলা বন্ধ করুন"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 flex flex-col gap-3">
            <p className="text-sm text-slate-100 leading-relaxed">
              &ldquo;{dlg.replyText ?? dlg.greeting}&rdquo;
            </p>

            <div className="flex flex-col gap-1.5">
              {dlg.options.map((opt, idx) => (
                <button
                  key={idx}
                  onClick={() => onSelectNPCOption(idx)}
                  className="w-full text-left px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-amber-500 hover:text-slate-950 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. PLAYER'S OWN HOUSE (আপন ঘর) MODAL */}
      {hud.houseOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-[min(480px,95vw)] bg-slate-950 border border-orange-400/35 rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-orange-500 text-slate-950 px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Home className="w-5 h-5" />
                <div>
                  <h2 className="font-display font-bold text-lg leading-tight">
                    আপন ঘর — আপনার বাড়ি
                  </h2>
                  <div className="text-xs font-semibold text-slate-950/80">
                    মহানগর আবাসিক বাংলো · ওয়ালেট ₹{hud.cash.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>
              <button
                onClick={onCloseHouse}
                aria-label="বাড়ির মেনু বন্ধ করুন"
                className="p-1.5 rounded-lg hover:bg-slate-950/15 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 gap-2.5">
              <button
                onClick={() => onHouseAction('rest')}
                className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl p-3.5 flex items-center gap-3 text-left transition-colors"
              >
                <Sunrise className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">সকাল পর্যন্ত বিশ্রাম নিন (০৭:০০)</div>
                  <div className="text-xs text-slate-400">রাত পার করুন এবং দৈনিক হাতখরচ রিসেট করুন</div>
                </div>
              </button>

              <button
                onClick={() => onHouseAction('allowance')}
                className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl p-3.5 flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Coins className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-white">দৈনিক হাতখরচ সংগ্রহ করুন</div>
                    <div className="text-xs text-slate-400">পড়ার টেবিল থেকে ₹২৫০ নিন</div>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold px-2.5 py-1 rounded-md ${
                    hud.houseAllowanceReady
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {hud.houseAllowanceReady ? '₹২৫০ নিন' : 'নেওয়া হয়েছে'}
                </span>
              </button>

              <button
                onClick={() => onHouseAction('lay-low')}
                className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl p-3.5 flex items-center gap-3 text-left transition-colors"
              >
                <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">বাড়ির ভেতর লুকিয়ে থাকুন</div>
                  <div className="text-xs text-slate-400">
                    {hud.wantedLevel > 0 ? 'সকল আরপিএফ ওয়ান্টেড স্টার মুছে ফেলুন' : 'নিরাপদ স্থান — কোনো আরপিএফ তাড়া নেই'}
                  </div>
                </div>
              </button>

              <button
                onClick={() => onHouseAction('spawn-bike')}
                className="bg-slate-900 hover:bg-slate-800 border border-white/10 rounded-xl p-3.5 flex items-center gap-3 text-left transition-colors"
              >
                <Bike className="w-5 h-5 text-orange-400 shrink-0" />
                <div>
                  <div className="text-sm font-bold text-white">বাইরে রয়্যাল বুলেট ৩৫০ পার্ক করুন</div>
                  <div className="text-xs text-slate-400">আপনার নিজস্ব ক্রুজার বাইক ড্রাইভওয়েতে আনুন</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. CONTROLS GUIDE MODAL */}
      {helpOpen && (
        <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-[min(540px,95vw)] bg-slate-950 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-display font-bold text-lg text-white">
                ভারত রেল ও স্ট্রিটস — নিয়ন্ত্রণ নির্দেশিকা
              </h2>
              <button
                onClick={onCloseHelp}
                aria-label="নির্দেশিকা বন্ধ করুন"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
              <div className="bg-slate-900 border border-white/8 rounded-xl p-3">
                <div className="font-bold text-amber-400 mb-1.5">হাঁটা, এনপিসি ও বাড়ি</div>
                <p>WASD / তীর বোতাম / ডি-প্যাড — হাঁটা</p>
                <p className="mt-1">Shift / দৌড় বাটন — জোরে দৌড়ানো</p>
                <p className="mt-1">Space — লাফ দেওয়া</p>
                <p className="mt-1">T — স্থানীয় মানুষ ও দোকানির সাথে কথা বলা</p>
                <p className="mt-1">E — টিকিট কাউন্টার বা আপন ঘর খোলা</p>
                <p className="mt-1">F — ট্রেনে বা গাড়ি/বাইকে ওঠা ও নামা</p>
              </div>
              <div className="bg-slate-900 border border-white/8 rounded-xl p-3">
                <div className="font-bold text-sky-400 mb-1.5">গাড়ি, ট্রেন ও ফোন</div>
                <p>G — ট্রেনের লোকোমোটিভ ইঞ্জিন চালানো</p>
                <p className="mt-1">W / S / ডি-প্যাড — গতি বাড়ানো ও থামানো</p>
                <p className="mt-1">Space / ব্রেক বাটন — কড়া ব্রেক · H — হর্ন</p>
                <p className="mt-1">P — চিট ফোন ও ভারতমানচিত্র খোলা</p>
                <p className="mt-1">C — ক্যামেরা পরিবর্তন (৩য় / ১ম / ওয়াইড)</p>
              </div>
            </div>
            <div className="px-5 pb-4 text-xs text-slate-400">
              টিপস: প্রতিটি ট্রেন স্টেশনে প্ল্যাটফর্মে ৮ সেকেন্ড থামে! নিজে ট্রেন চালালে Space বা ব্রেক বাটন চেপে সহজেই থামাতে পারবেন।
            </div>
          </div>
        </div>
      )}
    </>
  );
};
