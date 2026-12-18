import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { CityId, GameHUDState, GraphicsQuality, TrainId, WeatherType } from './game/types';
import { GameHUD } from './components/GameHUD';
import { MobilePhone } from './components/MobilePhone';
import { ConfrontationModal } from './components/ConfrontationModal';

const INITIAL_HUD: GameHUDState = {
  cash: 1200,
  wantedLevel: 0,
  mode: 'foot',
  currentCity: 'মহানগর মেট্রো',
  currentStationNear: null,
  speedKmh: 0,
  timeOfDay: 10.5,
  weather: 'clear',
  cameraMode: 'follow',
  graphicsQuality: 'ultra',
  activeTrainId: null,
  activeTrainName: null,
  activeTrainSpeedKmh: 0,
  activeTrainStopStatus: null,
  activeVehicleName: null,
  tickets: [],
  interaction: null,
  confrontation: null,
  npcDialogue: null,
  houseOpen: false,
  houseAllowanceReady: true,
  superJump: false,
  chaiBoostTimer: 0,
  soundMuted: false,
  toastMessage: null,
  radarBlips: [],
  playerPos: [6, 0, 10],
  playerYaw: Math.PI,
  bustedCount: 0,
  ticketsVerifiedCount: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [ticketBoothCity, setTicketBoothCity] = useState<CityId | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHUDUpdate: (nextState) => setHud(nextState),
      onOpenTicketCounter: (cityId) => setTicketBoothCity(cityId),
      onTogglePhone: () => setPhoneOpen((open) => !open),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleDialCheat = (code: string) => {
    return engineRef.current?.executeCheatCode(code) ?? { ok: false, message: 'ইঞ্জিন লোড হচ্ছে' };
  };

  const handleBuyTicket = (trainId: TrainId | 'all') => {
    return engineRef.current?.buyTicket(trainId) ?? false;
  };

  const handleFastTravel = (cityId: CityId) => {
    engineRef.current?.fastTravel(cityId);
  };

  const handleSetWeather = (w: WeatherType) => {
    engineRef.current?.setWeather(w);
  };

  const handleSetTime = (hour: number) => {
    engineRef.current?.setTimeOfDay(hour);
  };

  const handleSetGraphics = (q: GraphicsQuality) => {
    engineRef.current?.setGraphicsQuality(q);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Semantic HUD Overlay */}
      <GameHUD
        hud={hud}
        phoneOpen={phoneOpen}
        onTogglePhone={() => setPhoneOpen((p) => !p)}
        onCycleCamera={() => engineRef.current?.cycleCameraMode()}
        onCycleGraphics={() => engineRef.current?.cycleGraphicsQuality()}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onHorn={() => engineRef.current?.triggerHorn()}
        onInteract={() => engineRef.current?.triggerPrimaryInteract()}
        onDriveTrain={() => engineRef.current?.triggerDriveTrain()}
        onOpenHelp={() => setHelpOpen(true)}
        onVirtualMove={(x, z) => engineRef.current?.setVirtualMove(x, z)}
        onVirtualSprint={(active) => engineRef.current?.setVirtualSprint(active)}
        onVirtualBrake={(active) => engineRef.current?.setVirtualBrake(active)}
        onJump={() => engineRef.current?.triggerJump()}
      />

      {/* In-Game Mobile Phone */}
      {phoneOpen && (
        <MobilePhone
          hud={hud}
          onClose={() => setPhoneOpen(false)}
          onDialCheat={handleDialCheat}
          onBuyTicket={handleBuyTicket}
          onFastTravel={handleFastTravel}
          onSetWeather={handleSetWeather}
          onSetTime={handleSetTime}
          onSetGraphics={handleSetGraphics}
        />
      )}

      {/* TTE Confrontation, Ticket Counter, NPC Dialogue, House & Help Modals */}
      <ConfrontationModal
        hud={hud}
        ticketBoothCity={ticketBoothCity}
        helpOpen={helpOpen}
        onResolveConfrontation={(choice) => engineRef.current?.resolveConfrontation(choice)}
        onBuyTicket={handleBuyTicket}
        onCloseTicketBooth={() => setTicketBoothCity(null)}
        onCloseHelp={() => setHelpOpen(false)}
        onSelectNPCOption={(idx) => engineRef.current?.selectNPCOption(idx)}
        onCloseNPCDialogue={() => engineRef.current?.closeNPCDialogue()}
        onHouseAction={(action) => engineRef.current?.performHouseAction(action)}
        onCloseHouse={() => engineRef.current?.closeHouseMenu()}
      />
    </div>
  );
}
