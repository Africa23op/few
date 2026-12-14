import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Droplets,
  Eye,
  Flame,
  Plus,
  ShieldAlert,
  Skull,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import {
  DEFAULT_SENSORY_CONFIG,
  HORDE_PRESETS,
  KNOWN_HORDE_MOBS,
  computeHordeMetrics,
  generateHordeMobsJson,
  generateInGameCommands,
  generateMainConfigSnippet,
  normalizeSensoryHierarchy,
  type HordeConfigState,
  type HordeMobEntry,
  type ZombieSensoryConfig,
} from '../data/hordeBuilderModel';

interface HordeBuilderTabProps {
  config: HordeConfigState;
  onChange: (next: HordeConfigState) => void;
}

export function HordeBuilderTab({ config, onChange }: HordeBuilderTabProps) {
  const [copiedTarget, setCopiedTarget] = useState<'horde' | 'main' | 'cmd' | null>(null);

  const sensory = config.sensory ?? DEFAULT_SENSORY_CONFIG;
  const metrics = computeHordeMetrics(config);
  const hordeJson = generateHordeMobsJson(config);
  const mainJson = generateMainConfigSnippet(config);
  const commandsText = generateInGameCommands(config);

  const handleCopy = async (target: 'horde' | 'main' | 'cmd', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Clipboard may be blocked in restricted contexts
    }
    setCopiedTarget(target);
    window.setTimeout(() => {
      setCopiedTarget((prev) => (prev === target ? null : prev));
    }, 1800);
  };

  const handleDownloadHordeJson = () => {
    const blob = new Blob([hordeJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'undeadnights_horde_mobs_config.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const updateSensory = (patch: Partial<ZombieSensoryConfig>) => {
    onChange({
      ...config,
      sensory: {
        ...sensory,
        ...patch,
      },
    });
  };

  const updateMob = (mobId: string, patch: Partial<HordeMobEntry>) => {
    onChange({
      ...config,
      mobs: config.mobs.map((m) => (m.id === mobId ? { ...m, ...patch } : m)),
    });
  };

  const addMobRow = () => {
    const nextId = `m-${Date.now()}`;
    onChange({
      ...config,
      mobs: [
        ...config.mobs,
        {
          id: nextId,
          mobId: 'undeadnights:horde_zombie',
          spawnChance: 100,
          countMin: 5,
          countMax: 8,
          mobTrackingRange: 72,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
      ],
    });
  };

  const removeMobRow = (mobId: string) => {
    onChange({
      ...config,
      mobs: config.mobs.filter((m) => m.id !== mobId),
    });
  };

  return (
    <div className="space-y-6">
      {/* Presets bar */}
      <section
        aria-label="Готовые сценарии орд"
        className="bg-white border border-slate-200 rounded-xl p-6"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Реальные орды зомби для Undead Nights (1.21.11)
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Настройте состав волны, хардкор-масштабирование и дальности замечания зомби (<span className="font-semibold text-slate-800">Свет &gt; Запах крови &gt; Звук &gt; Игрок</span>).
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadHordeJson}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Скачать JSON конфиг орды
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4">
          {HORDE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.config)}
              className="text-left p-4 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Skull className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{preset.name}</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {preset.description}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Sensory Awareness Ranges: Light > Blood > Sound > Player */}
      <section
        aria-label="Дальность замечания и чувства зомби"
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Дальность замечания: Свет &gt; Запах крови &gt; Звук &gt; Сам игрок
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Зомби плохо видят в темноте, но далеко замечают факелы (и переключаются на более яркий свет или уходят от погасшего), чувствуют кровь раненых и слышат шум.
            </p>
          </div>
          {!metrics.sensoryHierarchyValid && (
            <button
              type="button"
              onClick={() => onChange({ ...config, sensory: normalizeSensoryHierarchy(sensory) })}
              className="px-3 py-1.5 text-xs font-medium text-amber-900 bg-amber-100 border border-amber-300 rounded-lg hover:bg-amber-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Выровнять порядок
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Light */}
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <Flame className="w-4 h-4 text-amber-600" aria-hidden="true" />
                1. Свет (дальше всех)
              </span>
              <span className="text-xs font-mono-tabular font-semibold text-slate-900">
                {sensory.lightDetectionRange} бл.
              </span>
            </div>
            <input
              type="range"
              aria-label="Дальность реакции на свет"
              min={16}
              max={96}
              value={sensory.lightDetectionRange}
              onChange={(e) => updateSensory({ lightDetectionRange: Number(e.target.value) })}
              className="w-full accent-amber-600 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-600">
              <span>Мин. яркость: {sensory.minLightLevelToAttract}</span>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sensory.switchToBrighterLight}
                  onChange={(e) => updateSensory({ switchToBrighterLight: e.target.checked })}
                  className="rounded border-slate-300 text-blue-600"
                />
                Ярче = перехват
              </label>
            </div>
          </div>

          {/* 2. Blood Scent */}
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800">
                <Droplets className="w-4 h-4 text-red-600" aria-hidden="true" />
                2. Запах крови
              </span>
              <span className="text-xs font-mono-tabular font-semibold text-slate-900">
                {sensory.bloodScentRange} бл.
              </span>
            </div>
            <input
              type="range"
              aria-label="Дальность запаха крови"
              min={12}
              max={80}
              value={sensory.bloodScentRange}
              onChange={(e) => updateSensory({ bloodScentRange: Number(e.target.value) })}
              className="w-full accent-red-600 cursor-pointer"
            />
            <div className="text-[11px] text-slate-600">
              След крови держится{' '}
              <span className="font-mono-tabular font-semibold">{sensory.bloodTrailDurationSec} сек</span>{' '}
              (оптимально 30–40 бл., без лагов на 200+ м).
            </div>
          </div>

          {/* 3. Sound */}
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                <Volume2 className="w-4 h-4 text-blue-600" aria-hidden="true" />
                3. Звук / шум
              </span>
              <span className="text-xs font-mono-tabular font-semibold text-slate-900">
                {sensory.soundDetectionRange} бл.
              </span>
            </div>
            <input
              type="range"
              aria-label="Дальность слуха зомби"
              min={8}
              max={64}
              value={sensory.soundDetectionRange}
              onChange={(e) => updateSensory({ soundDetectionRange: Number(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="text-[11px] text-slate-600">
              Ломка блоков, открытие дверей, шаги/спринт и взрывы притягивают орду.
            </div>
          </div>

          {/* 4. Player Sight */}
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <Eye className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                4. Сам игрок (зрение)
              </span>
              <span className="text-xs font-mono-tabular font-semibold text-slate-900">
                {sensory.playerSightRange} бл.
              </span>
            </div>
            <input
              type="range"
              aria-label="Дальность прямого зрения на игрока"
              min={6}
              max={48}
              value={sensory.playerSightRange}
              onChange={(e) => updateSensory({ playerSightRange: Number(e.target.value) })}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="text-[11px] text-slate-600">
              Днём прячутся и нападают только ближе{' '}
              <span className="font-mono-tabular font-semibold">{sensory.dayAmbushRange} бл.</span>
            </div>
          </div>
        </div>

        {/* Tactical flanking & Multiplayer hardcore calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sensory.antiCongaPenaltyEnabled}
                onChange={(e) => updateSensory({ antiCongaPenaltyEnabled: e.target.checked })}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Штраф за ходьбу гуськом (разделение толпы)
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={sensory.avoidPlayerGazeFlanking}
                onChange={(e) => updateSensory({ avoidPlayerGazeFlanking: e.target.checked })}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Штраф за взгляд игрока (обход с флангов)
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <Users className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span>Друзей онлайн:</span>
              <input
                type="number"
                aria-label="Количество игроков"
                min={1}
                max={16}
                value={sensory.playerCountForEstimate}
                onChange={(e) =>
                  updateSensory({ playerCountForEstimate: Number(e.target.value) || 1 })
                }
                className="w-14 px-2 py-1 text-xs bg-white border border-slate-200 rounded font-mono-tabular"
              />
              <span>День:</span>
              <input
                type="number"
                aria-label="Номер дня"
                min={1}
                max={100}
                value={sensory.hardcoreDayNumber}
                onChange={(e) =>
                  updateSensory({ hardcoreDayNumber: Number(e.target.value) || 1 })
                }
                className="w-14 px-2 py-1 text-xs bg-white border border-slate-200 rounded font-mono-tabular"
              />
            </div>
            <div className="text-xs text-slate-700">
              Рекомендуемый размер орды:{' '}
              <strong className="text-blue-700 font-mono-tabular">
                {metrics.recommendedHardcoreHordeSize} зомби
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Main editor + live TPS estimate */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Horde parameters and mob roster */}
        <section
          aria-label="Параметры орды и состав зомби"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
            <h3 className="text-base font-semibold text-slate-900">
              Параметры волны и мобов
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              Размер волны: {metrics.minWaveCount}–{metrics.maxWaveCount} мобов · Очередь: ~{metrics.spawnTicksEstimate} тиков
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Название орды</span>
              <input
                type="text"
                value={config.hordeName}
                onChange={(e) => onChange({ ...config, hordeName: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Лимит мобов в мире (hordeMobsSpawnCap)</span>
              <input
                type="number"
                min={5}
                max={150}
                value={config.hordeMobsSpawnCap}
                onChange={(e) =>
                  onChange({ ...config, hordeMobsSpawnCap: Number(e.target.value) || 50 })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Мин. дистанция спавна (блоки)</span>
              <input
                type="number"
                min={16}
                max={120}
                value={config.distanceMin}
                onChange={(e) =>
                  onChange({ ...config, distanceMin: Number(e.target.value) || 50 })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Макс. дистанция спавна (блоки)</span>
              <input
                type="number"
                min={20}
                max={140}
                value={config.distanceMax}
                onChange={(e) =>
                  onChange({ ...config, distanceMax: Number(e.target.value) || 75 })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">HP обычного зомби орды</span>
              <input
                type="number"
                min={10}
                max={500}
                value={config.maxHealthHordeZombies}
                onChange={(e) =>
                  onChange({ ...config, maxHealthHordeZombies: Number(e.target.value) || 40 })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Уровень разрушения блоков (1–4)</span>
              <input
                type="number"
                min={1}
                max={4}
                value={config.blockBreakingTier}
                onChange={(e) =>
                  onChange({ ...config, blockBreakingTier: Number(e.target.value) || 1 })
                }
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          {/* Checkboxes */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.enableBlockBreaking}
                onChange={(e) =>
                  onChange({ ...config, enableBlockBreaking: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Ломают блоки
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.hordeNightsDisableSleeping}
                onChange={(e) =>
                  onChange({ ...config, hordeNightsDisableSleeping: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Запрет сна в ночь орды
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.hordeWavesCanSpawnInCaves}
                onChange={(e) =>
                  onChange({ ...config, hordeWavesCanSpawnInCaves: e.target.checked })
                }
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Спавн в пещерах (тяжёлый A*)
            </label>
          </div>

          {metrics.riskWarnings.length > 0 && (
            <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                Предупреждение о балансе и нагрузке
              </div>
              {metrics.riskWarnings.map((warn, i) => (
                <p key={i} className="text-xs text-amber-800 leading-relaxed">
                  {warn}
                </p>
              ))}
            </div>
          )}

          {/* Mob roster */}
          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900">
                Состав зомби в волне ({config.mobs.length})
              </h4>
              <button
                type="button"
                onClick={addMobRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Добавить моба
              </button>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {config.mobs.map((mob) => (
                <div key={mob.id} className="p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <select
                      aria-label="Тип моба"
                      value={mob.mobId}
                      onChange={(e) =>
                        updateMob(mob.id, {
                          mobId: e.target.value,
                          extraSpawnInfo:
                            e.target.value === 'undeadnights:demolition_zombie'
                              ? 'tnt:3'
                              : 'none',
                        })
                      }
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      {KNOWN_HORDE_MOBS.map((opt) => (
                        <option key={opt.mobId} value={opt.mobId}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => removeMobRow(mob.id)}
                      aria-label="Удалить моба из волны"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Мин. шт</span>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        value={mob.countMin}
                        onChange={(e) =>
                          updateMob(mob.id, { countMin: Number(e.target.value) || 1 })
                        }
                        className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Макс. шт</span>
                      <input
                        type="number"
                        min={1}
                        max={80}
                        value={mob.countMax}
                        onChange={(e) =>
                          updateMob(mob.id, { countMax: Number(e.target.value) || 1 })
                        }
                        className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Шанс (%)</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={mob.spawnChance}
                        onChange={(e) =>
                          updateMob(mob.id, { spawnChance: Number(e.target.value) || 100 })
                        }
                        className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </label>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Агро-дальность</span>
                      <input
                        type="number"
                        min={16}
                        max={128}
                        value={mob.mobTrackingRange}
                        onChange={(e) =>
                          updateMob(mob.id, { mobTrackingRange: Number(e.target.value) || 64 })
                        }
                        className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Ready configs and in-game commands */}
        <section
          aria-label="Готовые конфиги и команды"
          className="lg:col-span-5 space-y-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  config/undeadnights_horde_mobs_config.json
                </h3>
                <p className="text-xs text-slate-500">
                  Скопируйте или скачайте этот файл в папку <span className="font-mono">config/</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('horde', hordeJson)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedTarget === 'horde' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Копировать</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-64 leading-relaxed">
              <code>{hordeJson}</code>
            </pre>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Команды запуска орды в игре
                </h3>
                <p className="text-xs text-slate-500">
                  Для мгновенной проверки волны (требует OP)
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('cmd', commandsText)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedTarget === 'cmd' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Копировать</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
              <code>{commandsText}</code>
            </pre>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-slate-900 truncate">
                  config/undeadnights.json5 + чувства (Свет &gt; Кровь &gt; Звук &gt; Игрок)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('main', mainJson)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedTarget === 'main' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">Скопировано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>Копировать</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto max-h-56 leading-relaxed">
              <code>{mainJson}</code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
