import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Coffee,
  HelpCircle,
  Home,
  MapPin,
  MessageSquare,
  OctagonX,
  Smartphone,
  Sparkles,
  Star,
  Ticket,
  TrainFront,
  Volume2,
  VolumeX,
  Wind,
  CloudRain,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import { GameHUDState } from '../game/types';

interface GameHUDProps {
  hud: GameHUDState;
  phoneOpen: boolean;
  onTogglePhone: () => void;
  onCycleCamera: () => void;
  onCycleGraphics: () => void;
  onToggleMute: () => void;
  onHorn: () => void;
  onInteract: () => void;
  onDriveTrain: () => void;
  onOpenHelp: () => void;
  onVirtualMove: (x: number, z: number) => void;
  onVirtualSprint: (active: boolean) => void;
  onVirtualBrake: (active: boolean) => void;
  onJump: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  phoneOpen,
  onTogglePhone,
  onCycleCamera,
  onCycleGraphics,
  onToggleMute,
  onHorn,
  onInteract,
  onDriveTrain,
  onOpenHelp,
  onVirtualMove,
  onVirtualSprint,
  onVirtualBrake,
  onJump,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [sprintActive, setSprintActive] = useState(false);

  const isNight = hud.timeOfDay < 6 || hud.timeOfDay > 18.8;
  const hasAnyTicket = hud.tickets.length > 0;
  const isDrivingVehicleOrTrain = hud.mode === 'train-driver' || hud.mode === 'vehicle';

  const toggleSprint = () => {
    const next = !sprintActive;
    setSprintActive(next);
    onVirtualSprint(next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 select-none">
      {/* TOP ROW: Left compact status bar + Right live radar */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Clean Status Strip */}
        <div className="pointer-events-auto bg-slate-950/90 border border-white/12 rounded-xl px-4 py-2.5 shadow-lg max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-display font-bold text-amber-400 tracking-tight whitespace-nowrap">
              {hud.currentCity}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono-num font-bold text-emerald-400 whitespace-nowrap">
              ₹{hud.cash.toLocaleString('en-IN')}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5 text-slate-200 font-mono-num text-xs whitespace-nowrap">
              {isNight ? <Moon className="w-3.5 h-3.5 text-sky-300" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
              {formatClock(hud.timeOfDay)}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="flex items-center gap-1 text-slate-300 text-xs whitespace-nowrap">
              {hud.weather === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
              ) : hud.weather === 'fog' ? (
                <Wind className="w-3.5 h-3.5 text-slate-300" />
              ) : null}
              {hud.weather === 'rain' ? 'বর্ষাকাল' : hud.weather === 'fog' ? 'পাহাড়ি কুয়াশা' : 'পরিষ্কার'}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span
              className={`flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                hasAnyTicket ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              <Ticket className="w-3.5 h-3.5" />
              {hasAnyTicket ? `${hud.tickets.length}টি টিকিট` : 'টিকিট নেই'}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onCycleGraphics}
              title="গ্রাফিক্স কোয়ালিটি পরিবর্তন করুন"
              className="flex items-center gap-1 text-xs font-semibold text-sky-300 hover:text-amber-300 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {hud.graphicsQuality === 'ultra'
                  ? 'আল্ট্রা গ্রাফিক্স'
                  : hud.graphicsQuality === 'high'
                  ? 'হাই গ্রাফিক্স'
                  : 'মিডিয়াম'}
              </span>
            </button>
            {hud.chaiBoostTimer > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="flex items-center gap-1 text-xs font-semibold text-orange-300 whitespace-nowrap">
                  <Coffee className="w-3.5 h-3.5" />
                  চা স্পিড {hud.chaiBoostTimer}সে
                </span>
              </>
            )}
          </div>

          {/* Active Ride / Wanted Row */}
          {(hud.mode !== 'foot' || hud.wantedLevel > 0) && (
            <div className="mt-1.5 pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              {hud.mode !== 'foot' && (
                <>
                  <span className="font-semibold text-white whitespace-nowrap">
                    {hud.activeTrainName || hud.activeVehicleName}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="font-mono-num text-amber-300 font-bold whitespace-nowrap">
                    {hud.speedKmh} কিমি/ঘণ্টা
                  </span>
                  {hud.activeTrainStopStatus && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-300 whitespace-nowrap">{hud.activeTrainStopStatus}</span>
                    </>
                  )}
                </>
              )}
              {hud.wantedLevel > 0 && (
                <div className="flex items-center gap-1 text-red-400 font-semibold whitespace-nowrap">
                  <span>আরপিএফ ওয়ান্টেড:</span>
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < hud.wantedLevel ? 'fill-red-500 text-red-500' : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Live World Radar (5 Cities + Home + 5 Live Trains) */}
        <div className="pointer-events-auto bg-slate-950/90 border border-white/12 rounded-xl p-2 shadow-lg w-38 h-38 relative overflow-hidden">
          <div className="text-[10px] font-medium text-slate-400 flex items-center justify-between px-1 mb-1">
            <span>ভারত রাডার</span>
            <span className="font-mono-num text-slate-500">
              {Math.round(hud.playerPos[0])},{Math.round(hud.playerPos[2])}
            </span>
          </div>
          <div className="relative w-full h-[112px] bg-slate-900 rounded-lg border border-white/5 overflow-hidden">
            {/* Subtle radar crosshairs */}
            <div className="absolute inset-x-0 top-1/2 h-px bg-white/5" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/5" />

            {hud.radarBlips.map((b) => {
              const px = Math.max(5, Math.min(95, ((b.x + 270) / 540) * 100));
              const py = Math.max(5, Math.min(95, ((b.z + 270) / 540) * 100));
              return (
                <div
                  key={b.id}
                  style={{ left: `${px}%`, top: `${py}%`, transform: 'translate(-50%, -50%)' }}
                  className="absolute flex flex-col items-center"
                  title={b.label || b.id}
                >
                  {b.kind === 'city' ? (
                    <>
                      <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: b.color }} />
                      <span className="text-[7px] font-mono-num text-slate-300 leading-none mt-0.5">
                        {b.label}
                      </span>
                    </>
                  ) : b.kind === 'station' ? (
                    <div className="w-1.5 h-1.5 rounded-xs bg-sky-400/80" />
                  ) : b.kind === 'house' ? (
                    <>
                      <div className="w-2 h-2 rounded-sm bg-orange-500 border border-white" />
                      <span className="text-[7px] text-orange-300 leading-none mt-0.5">
                        বাড়ি
                      </span>
                    </>
                  ) : b.kind === 'train' ? (
                    <div className="w-2 h-2 rounded-full bg-yellow-400 border border-slate-950" />
                  ) : (
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
                  )}
                </div>
              );
            })}

            {/* Player marker */}
            <div
              style={{
                left: `${Math.max(5, Math.min(95, ((hud.playerPos[0] + 270) / 540) * 100))}%`,
                top: `${Math.max(5, Math.min(95, ((hud.playerPos[2] + 270) / 540) * 100))}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute w-2.5 h-2.5 rounded-full bg-white border-2 border-orange-500 shadow"
            />
          </div>
        </div>
      </div>

      {/* CENTER-TOP TOAST NOTIFICATION */}
      {hud.toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-slate-950/95 border border-amber-400/35 text-amber-200 px-4 py-2 rounded-lg text-sm font-medium shadow-xl pointer-events-none whitespace-nowrap">
          {hud.toastMessage}
        </div>
      )}

      {/* BOTTOM SECTION: Left On-Screen D-Pad + Center Prompt & Action Dock */}
      <div className="relative flex items-end justify-between gap-4">
        {/* Bottom-Left On-Screen Movement Controls (works with Mouse & Touch) */}
        <div className="pointer-events-auto bg-slate-950/88 border border-white/12 rounded-xl p-2 shadow-xl flex items-center gap-2.5 touch-none">
          <div className="grid grid-cols-3 gap-1 w-28">
            <div />
            <button
              type="button"
              aria-label="সামনে চলুন"
              onPointerDown={() => onVirtualMove(0, 1)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              onPointerCancel={() => onVirtualMove(0, 0)}
              className="h-8 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 active:bg-amber-400 active:text-slate-950 text-white rounded-md flex items-center justify-center border border-white/10 transition-colors"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />

            <button
              type="button"
              aria-label="বামে যান"
              onPointerDown={() => onVirtualMove(-1, 0)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              onPointerCancel={() => onVirtualMove(0, 0)}
              className="h-8 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 active:bg-amber-400 active:text-slate-950 text-white rounded-md flex items-center justify-center border border-white/10 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="পিছনে যান"
              onPointerDown={() => onVirtualMove(0, -1)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              onPointerCancel={() => onVirtualMove(0, 0)}
              className="h-8 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 active:bg-amber-400 active:text-slate-950 text-white rounded-md flex items-center justify-center border border-white/10 transition-colors"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="ডানে যান"
              onPointerDown={() => onVirtualMove(1, 0)}
              onPointerUp={() => onVirtualMove(0, 0)}
              onPointerLeave={() => onVirtualMove(0, 0)}
              onPointerCancel={() => onVirtualMove(0, 0)}
              className="h-8 bg-slate-800 hover:bg-amber-500 hover:text-slate-950 active:bg-amber-400 active:text-slate-950 text-white rounded-md flex items-center justify-center border border-white/10 transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-1">
            {isDrivingVehicleOrTrain ? (
              <button
                type="button"
                onPointerDown={() => onVirtualBrake(true)}
                onPointerUp={() => onVirtualBrake(false)}
                onPointerLeave={() => onVirtualBrake(false)}
                onPointerCancel={() => onVirtualBrake(false)}
                className="px-2.5 h-8 rounded-md bg-red-600 hover:bg-red-500 active:bg-red-400 text-[11px] font-bold text-white border border-red-400/40 transition-colors flex items-center gap-1"
              >
                <OctagonX className="w-3.5 h-3.5" />
                <span>ব্রেক</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onJump}
                className="px-2.5 h-8 rounded-md bg-slate-800 hover:bg-slate-700 active:bg-sky-500 active:text-slate-950 text-[11px] font-semibold text-sky-300 border border-white/10 transition-colors"
              >
                লাফ
              </button>
            )}
            <button
              type="button"
              onClick={toggleSprint}
              className={`px-2.5 h-8 rounded-md text-[11px] font-semibold border transition-colors flex items-center gap-1 ${
                sprintActive
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/10'
              }`}
            >
              <Zap className="w-3 h-3" />
              <span>দৌড়</span>
            </button>
          </div>
        </div>

        {/* Center Contextual Prompt + Collapsible Dock */}
        <div className="flex-1 flex flex-col items-center gap-2">
          {hud.interaction && (
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                onClick={onInteract}
                className="flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm px-4 py-2 rounded-lg shadow-lg transition-colors whitespace-nowrap"
              >
                <span className="font-mono-num bg-slate-950/20 px-1.5 py-0.5 rounded text-xs font-bold">
                  {hud.interaction.key}
                </span>
                {hud.interaction.actionType === 'talk-npc' && <MessageSquare className="w-4 h-4" />}
                {hud.interaction.actionType === 'enter-house' && <Home className="w-4 h-4" />}
                {hud.interaction.actionType === 'buy-ticket' && <Ticket className="w-4 h-4" />}
                <span>{hud.interaction.label}</span>
              </button>

              {(hud.interaction.actionType === 'board-train' || hud.mode === 'train-passenger') && (
                <button
                  onClick={onDriveTrain}
                  className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white border border-white/15 font-semibold text-sm px-3.5 py-2 rounded-lg shadow-lg transition-colors whitespace-nowrap"
                >
                  <TrainFront className="w-4 h-4 text-amber-400" />
                  <span>ট্রেন চালান (G)</span>
                </button>
              )}
            </div>
          )}

          {/* Collapsible Bottom Control Dock */}
          <div className="pointer-events-auto flex flex-col items-center">
            <button
              onClick={() => setDockCollapsed((c) => !c)}
              className="flex items-center gap-1.5 bg-slate-950/90 hover:bg-slate-900 text-slate-300 border border-white/12 border-b-0 rounded-t-lg px-3 py-1 text-xs font-medium transition-colors"
            >
              {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{dockCollapsed ? 'বাটন দেখুন' : 'বাটন লুকান'}</span>
            </button>

            {!dockCollapsed && (
              <div className="bg-slate-950/90 border border-white/12 rounded-xl px-3 py-2 shadow-2xl flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={onTogglePhone}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    phoneOpen
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-100 border border-white/10'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>ফোন (P)</span>
                </button>

                <button
                  onClick={onCycleCamera}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-white/10 transition-colors whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5 text-sky-400" />
                  <span>ক্যামেরা (C)</span>
                </button>

                <button
                  onClick={onHorn}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-white/10 transition-colors whitespace-nowrap"
                >
                  <TrainFront className="w-3.5 h-3.5 text-amber-400" />
                  <span>হর্ন (H)</span>
                </button>

                <button
                  onClick={onToggleMute}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-white/10 transition-colors whitespace-nowrap"
                >
                  {hud.soundMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-red-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{hud.soundMuted ? 'নিঃশব্দ' : 'শব্দ'}</span>
                </button>

                <button
                  onClick={onOpenHelp}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-white/10 transition-colors whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-slate-300" />
                  <span>নিয়ন্ত্রণ</span>
                </button>

                <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-white/10 text-[11px] text-slate-400 whitespace-nowrap">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  <span>WASD চলা · T কথা · E বাড়ি/টিকিট · F ওঠা/নামা</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Spacer to balance center dock */}
        <div className="hidden sm:block w-36" />
      </div>
    </div>
  );
};
