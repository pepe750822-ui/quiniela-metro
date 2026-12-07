'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DraftPrediccion, Partido } from '@/types';
import { supabase } from '@/lib/supabase';
import { toast } from 'sonner';
import { Bandera } from '@/components/Bandera';
import { getMontoJornada, TEMPORADA_ACTIVA, LOGOS_LIGAMX, getFasePase, getBonoPase, getPreguntaPase, esJornadaFinal } from '@/lib/utils';

interface Props {
  partido: Partido;
  userId: string;
  quinielaExtraId: string | null;
  prediccionExistente?: {
    goles_local_pred: number;
    goles_visitante_pred: number;
    clasificado_pred?: string | null;
    como_termina_pred?: string | null;
  } | null;
  onGuardado: () => void;
  onCancelar: () => void;
  onGuardadoBorrador?: (partidoId: string, data: DraftPrediccion) => void;
}

function Contador({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  label: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <span
        className="text-[10px] font-bold uppercase tracking-widest"
        style={{ color: 'var(--text-secondary)' }}
      >
        {label}
      </span>
      <div className="flex items-center gap-4">
        <motion.button
          whileTap={{ scale: 0.82 }}
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          className="rounded-full font-bold text-xl flex items-center justify-center cursor-pointer"
          style={{
            width: 44,
            height: 44,
            background: 'color-mix(in srgb, var(--ink) 5%, transparent)',
            border: '1px solid color-mix(in srgb, var(--ink) 10%, transparent)',
            color: 'var(--text-primary)',
          }}
        >
          −
        </motion.button>

        <AnimatePresence mode="popLayout">
          <motion.span
            key={value}
            initial={{ opacity: 0, scale: 0.6, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.6, y: 10 }}
            transition={{ type: 'spring', damping: 20, stiffness: 400 }}
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '4rem',
              color: 'var(--text-primary)',
              lineHeight: 1,
              minWidth: '3rem',
              textAlign: 'center',
              display: 'inline-block',
            }}
          >
            {value}
          </motion.span>
        </AnimatePresence>

        <motion.button
          whileTap={{ scale: 0.82 }}
          type="button"
          onClick={() => onChange(value + 1)}
          className="rounded-full font-bold text-xl flex items-center justify-center cursor-pointer"
          style={{
            width: 44,
            height: 44,
            background: 'var(--br)',
            color: '#fff',
          }}
        >
          +
        </motion.button>
      </div>
    </div>
  );
}

function LogoONombre({ equipo }: { equipo: string }) {
  const [imgError, setImgError] = useState(false);
  const logo = LOGOS_LIGAMX[equipo];
  if (logo && !imgError) {
    return (
      <img
        src={logo}
        alt={equipo}
        width={28}
        height={28}
        className="object-contain mx-auto"
        loading="lazy"
        onError={() => setImgError(true)}
      />
    );
  }
  return <span>{equipo}</span>;
}

export default function PrediccionForm({
  partido,
  userId,
  quinielaExtraId,
  prediccionExistente,
  onGuardado,
  onCancelar,
  onGuardadoBorrador,
}: Props) {
  const [local,           setLocal]           = useState(prediccionExistente?.goles_local_pred ?? 0);
  const [visita,          setVisita]          = useState(prediccionExistente?.goles_visitante_pred ?? 0);
  const [clasificadoPred, setClasificadoPred] = useState<string | null>(prediccionExistente?.clasificado_pred ?? null);
  const [comoTerminaPred, setComoTerminaPred] = useState<string | null>(prediccionExistente?.como_termina_pred ?? null);
  const [loading,         setLoading]         = useState(false);

  const fechaPartido = new Date(partido.fecha_hora);
  const esLeaguesCup = TEMPORADA_ACTIVA === 'ligamx2026'
    ? partido.grupo === 'LC'
    : fechaPartido >= new Date('2026-08-04T00:00:00Z') && fechaPartido < new Date('2026-08-14T06:00:00Z');
  const esLiguilla       = partido.grupo === 'LIGUILLA';
  const esLiguillaVuelta = esLiguilla && partido.es_vuelta === true;
  const necesitaTerminacion = !esLiguilla && (TEMPORADA_ACTIVA === 'ligamx2026' ? esLeaguesCup : partido.jornada >= 5);

  const handleGuardar = async () => {
    if (necesitaTerminacion && (!clasificadoPred || !comoTerminaPred)) {
      toast.error('Debes seleccionar quién gana y cómo termina el partido');
      return;
    }
    if (esLiguillaVuelta && !clasificadoPred) {
      toast.error(esJornadaFinal(partido.jornada) ? 'Elige al campeón para guardar este pronóstico' : `Elige quién pasa a ${getFasePase(partido.jornada)} para guardar este pronóstico`);
      return;
    }
    setLoading(true);

    if (onGuardadoBorrador) {
      onGuardadoBorrador(partido.id, {
        goles_local_pred: local,
        goles_visitante_pred: visita,
        clasificado_pred: clasificadoPred,
        como_termina_pred: comoTerminaPred,
        puntos_ganados: 0,
      });
      setLoading(false);
      toast.success('¡Predicción guardada en borrador! ⚽');
      onGuardado();
      return;
    }

    // J4 cubre J4+J5, J6 cubre J6+J7 (LC Cuartos+Semis).
    const baseJornada = TEMPORADA_ACTIVA === 'ligamx2026' && partido.jornada === 5 ? 4
      : TEMPORADA_ACTIVA === 'ligamx2026' && partido.jornada === 7 ? 6
      : partido.jornada;

    const basePartQuery = supabase
      .from('quiniela_participaciones')
      .select('pagado')
      .eq('user_id', userId)
      .eq('jornada', baseJornada)
      .eq('temporada', TEMPORADA_ACTIVA);

    const { data: participacion } = await (quinielaExtraId === null
      ? basePartQuery.is('quiniela_extra_id', null).maybeSingle()
      : basePartQuery.eq('quiniela_extra_id', quinielaExtraId).maybeSingle());

    // La participación se asegura ANTES del pronóstico: si no existe, se crea.
    // Así el insert del pronóstico nunca queda sin su participación.
    if (!participacion) {
      const { error: errorParticipacion } = await supabase.from('quiniela_participaciones').insert({
        user_id:           userId,
        jornada:           baseJornada,
        pagado:            false,
        publicado:         false,
        monto:             getMontoJornada(baseJornada),
        quiniela_extra_id: quinielaExtraId,
        temporada:         TEMPORADA_ACTIVA,
      }, { count: 'none' });
      if (errorParticipacion) {
        setLoading(false);
        toast.error('Error al crear participación: ' + errorParticipacion.message);
        return;
      }
    }

    const predPayload = {
      goles_local_pred:     local,
      goles_visitante_pred: visita,
      clasificado_pred:     (necesitaTerminacion || esLiguillaVuelta) ? clasificadoPred : null,
      como_termina_pred:    necesitaTerminacion ? comoTerminaPred : null,
      updated_at:           new Date().toISOString(),
    };

    const baseExistingQuery = supabase
      .from('quiniela_predicciones')
      .select('id')
      .eq('user_id', userId)
      .eq('partido_id', partido.id);

    const { data: existing } = await (quinielaExtraId === null
      ? baseExistingQuery.is('quiniela_extra_id', null).maybeSingle()
      : baseExistingQuery.eq('quiniela_extra_id', quinielaExtraId).maybeSingle());

    let error: { message: string } | null = null;
    if (existing) {
      // Si el partido ya cerró, la base de datos rechaza el cambio sin error: se detecta aquí.
      const { data: actualizadas, error: errorUpdate } = await supabase
        .from('quiniela_predicciones').update(predPayload).eq('id', existing.id).select('id');
      error = errorUpdate;
      if (!errorUpdate && (!actualizadas || actualizadas.length === 0)) {
        setLoading(false);
        toast.error('Este partido ya está cerrado: no se pudo cambiar el pronóstico.');
        return;
      }
    } else {
      ({ error } = await supabase.from('quiniela_predicciones').insert({
        user_id:           userId,
        partido_id:        partido.id,
        quiniela_extra_id: quinielaExtraId || null,
        publicado:         false,
        ...predPayload,
      }));
    }

    if (error) {
      setLoading(false);
      toast.error('Error al guardar predicción: ' + error.message);
      return;
    }

    const { data: partidosJornada } = await supabase
      .from('quiniela_partidos')
      .select('id')
      .eq('jornada', partido.jornada);

    const idsJornada = (partidosJornada ?? []).map((p: { id: string }) => p.id);

    const baseCountQuery = supabase
      .from('quiniela_predicciones')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .in('partido_id', idsJornada);

    const { count: totalPredichas } = await (quinielaExtraId === null
      ? baseCountQuery.is('quiniela_extra_id', null)
      : baseCountQuery.eq('quiniela_extra_id', quinielaExtraId));

    const completo = idsJornada.length > 0 && !!totalPredichas && totalPredichas >= idsJornada.length;

    if (completo) {
      const baseCompleteQuery = supabase
        .from('quiniela_participaciones')
        .update({ predicciones_completas: true })
        .eq('user_id', userId)
        .eq('jornada', baseJornada);

      await (quinielaExtraId === null
        ? baseCompleteQuery.is('quiniela_extra_id', null)
        : baseCompleteQuery.eq('quiniela_extra_id', quinielaExtraId));
    }

    setLoading(false);

    if (completo) {
      toast.success('🎉 ¡Completaste tus predicciones! Ya puedes publicarlas.');
    } else {
      toast.success(prediccionExistente ? '¡Predicción actualizada! ⚽' : '¡Predicción guardada! ⚽');
    }
    onGuardado();
  };

  const equiposParaClasificar = [partido.equipo_local, partido.equipo_visitante].filter(
    (e) => e && e !== 'A definir',
  );

  const terminaciones = esLeaguesCup
    ? [
        { key: 'reglamentario', label: '⏱️ Reglamentario' },
        { key: 'penales',       label: '🥅 Penales' },
      ] as const
    : [
        { key: 'reglamentario', label: '⏱️ 90 min' },
        { key: 'tiempo_extra',  label: '⏩ Prórroga' },
        { key: 'penales',       label: '🥅 Penales' },
      ] as const;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={onCancelar}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        className="w-full max-w-sm flex flex-col rounded-t-3xl sm:rounded-3xl"
        style={{
          background: 'var(--bg-surface)',
          border: '1px solid color-mix(in srgb, var(--br) 20%, transparent)',
          boxShadow: '0 -8px 60px rgba(0,0,0,0.6), 0 0 0 1px color-mix(in srgb, var(--br) 10%, transparent)',
          maxHeight: '85dvh',
        }}
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: '100%' }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: '100%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 280 }}
      >
          {/* ── Scrollable content ── */}
          <div className="px-5 pt-5 pb-24 space-y-5 overflow-y-auto flex-1">
            {/* Handle */}
            <div
              className="w-10 h-1 rounded-full mx-auto"
              style={{ background: 'color-mix(in srgb, var(--ink) 12%, transparent)' }}
            />

            {/* Title */}
            <div className="text-center space-y-1.5">
              <p
                className="text-[10px] uppercase tracking-widest font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Tu predicción
              </p>
              <p
                className="text-sm font-semibold flex items-center justify-center gap-2 flex-wrap"
                style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)' }}
              >
                <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                {partido.equipo_local}
                <span style={{ color: 'color-mix(in srgb, var(--ink) 20%, transparent)' }}>vs</span>
                {partido.equipo_visitante}
                <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
              </p>
              {necesitaTerminacion && (
                <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
                  ⏱️ Marcador a 90 minutos (tiempo reglamentario)
                </p>
              )}
              {esLiguilla && (
                <p className="text-[11px]" style={{ color: 'var(--mut)' }}>
                  {esLiguillaVuelta
                    ? `Marcador a 90 minutos. Abajo eliges ${esJornadaFinal(partido.jornada) ? 'al campeón' : 'quién pasa'} (+${getBonoPase(partido.jornada)} pts).`
                    : esJornadaFinal(partido.jornada) ? 'Solo marcador a 90 minutos. El campeón se elige en la vuelta.' : `Solo marcador a 90 minutos. El pase a ${getFasePase(partido.jornada)} se elige en la vuelta.`}
                </p>
              )}
            </div>

            {/* Score counters */}
            <div
              className="flex items-center justify-around py-3 rounded-2xl"
              style={{ background: 'color-mix(in srgb, var(--ink) 3%, transparent)', border: '1px solid color-mix(in srgb, var(--ink) 5%, transparent)' }}
            >
              <Contador value={local}  onChange={setLocal}  label={partido.equipo_local}     />
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '2.5rem',
                  color: 'color-mix(in srgb, var(--ink) 10%, transparent)',
                  lineHeight: 1,
                  marginTop: '1.5rem',
                }}
              >
                –
              </span>
              <Contador value={visita} onChange={setVisita} label={partido.equipo_visitante} />
            </div>

            {necesitaTerminacion && (
              <p className="text-[10px] text-center leading-relaxed" style={{ color: 'var(--mut)' }}>
                Empate a 90 min y predijiste empate = 1pt, aunque continúe a penales.
              </p>
            )}

            {/* Liguilla: ¿quién pasa a la siguiente ronda? (solo vuelta) */}
            {esLiguillaVuelta && (
              <div className="space-y-2">
                <p
                  className="text-[10px] text-center uppercase tracking-widest font-bold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {getPreguntaPase(partido.jornada)}
                </p>
                <p className="text-[10px] text-center" style={{ color: 'var(--mut)' }}>
                  Obligatorio · +{getBonoPase(partido.jornada)} pts si aciertas {esJornadaFinal(partido.jornada) ? 'al campeón' : 'al que avanza en el global'}
                </p>
                <div className="flex gap-2">
                  {equiposParaClasificar.map((equipo) => (
                    <motion.button
                      key={equipo}
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={() => setClasificadoPred(prev => prev === equipo ? null : equipo)}
                      className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer flex flex-col items-center gap-1"
                      style={{
                        background: clasificadoPred === equipo
                          ? 'var(--br)'
                          : 'color-mix(in srgb, var(--ink) 4%, transparent)',
                        color: clasificadoPred === equipo ? 'var(--brI)' : 'var(--text-secondary)',
                        border: `1px solid ${clasificadoPred === equipo ? 'transparent' : 'color-mix(in srgb, var(--ink) 7%, transparent)'}`,
                        fontFamily: 'var(--font-sans)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <LogoONombre equipo={equipo} />
                    </motion.button>
                  ))}
                </div>
              </div>
            )}

            {/* Clasificado + Cómo termina */}
            {necesitaTerminacion && (
              <div className="space-y-4">
                {/* ¿Quién gana? */}
                <div className="space-y-2">
                  <p
                    className="text-[10px] text-center uppercase tracking-widest font-bold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    ¿Quién gana?
                  </p>
                  {!esLeaguesCup && (
                    <p className="text-[10px] text-center" style={{ color: 'var(--mut)' }}>
                      Independiente del marcador a 90 min
                    </p>
                  )}
                  <div className="flex gap-2">
                    {equiposParaClasificar.map((equipo) => (
                      <motion.button
                        key={equipo}
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => setClasificadoPred(equipo)}
                        className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer flex flex-col items-center gap-1"
                        style={{
                          background: clasificadoPred === equipo
                            ? 'var(--br)'
                            : 'color-mix(in srgb, var(--ink) 4%, transparent)',
                          color: clasificadoPred === equipo ? 'var(--brI)' : 'var(--text-secondary)',
                          border: `1px solid ${clasificadoPred === equipo ? 'transparent' : 'color-mix(in srgb, var(--ink) 7%, transparent)'}`,
                          fontFamily: 'var(--font-sans)',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <LogoONombre equipo={equipo} />
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Cómo termina */}
                <div className="space-y-2">
                  <p
                    className="text-[10px] text-center uppercase tracking-widest font-bold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    ¿Cómo termina?
                  </p>
                  <div className="flex gap-2">
                    {terminaciones.map(({ key, label }) => (
                      <motion.button
                        key={key}
                        whileTap={{ scale: 0.95 }}
                        type="button"
                        onClick={() => setComoTerminaPred(key)}
                        className="flex-1 py-2.5 rounded-xl font-bold cursor-pointer"
                        style={{
                          fontSize: '0.62rem',
                          background: comoTerminaPred === key
                            ? 'var(--br)'
                            : 'color-mix(in srgb, var(--ink) 4%, transparent)',
                          color: comoTerminaPred === key ? 'var(--brI)' : 'var(--text-secondary)',
                          border: `1px solid ${comoTerminaPred === key ? 'transparent' : 'color-mix(in srgb, var(--ink) 7%, transparent)'}`,
                          fontFamily: 'var(--font-sans)',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {label}
                      </motion.button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Sticky action bar ── */}
          <div
            className="px-5 pt-3 pb-24 flex gap-3 shrink-0"
            style={{
              background: 'var(--bg-surface)',
              borderTop: '1px solid color-mix(in srgb, var(--ink) 6%, transparent)',
            }}
          >
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={onCancelar}
              className="flex-1 py-3.5 rounded-2xl font-semibold text-sm min-h-[52px] cursor-pointer"
              style={{
                border: '1px solid color-mix(in srgb, var(--ink) 8%, transparent)',
                color: 'var(--text-secondary)',
                background: 'transparent',
                fontFamily: 'var(--font-sans)',
              }}
            >
              Cancelar
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={handleGuardar}
              disabled={loading}
              className="flex-1 py-3.5 rounded-2xl font-bold text-sm min-h-[52px] cursor-pointer"
              style={{
                background: loading
                  ? 'color-mix(in srgb, var(--br) 40%, transparent)'
                  : 'var(--br)',
                color: '#fff',
                fontFamily: 'var(--font-sans)',
                letterSpacing: '0.03em',
                opacity: loading ? 0.7 : 1,
                boxShadow: loading ? 'none' : 'none',
              }}
            >
              {loading
                ? 'Guardando…'
                : prediccionExistente
                ? 'Actualizar'
                : 'Guardar predicción'}
            </motion.button>
          </div>
      </motion.div>
    </motion.div>
  );
}
