'use client';
import { CeldaPred } from '@/components/ui/Puntos';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { obtenerUsuario } from '@/lib/sesion';
import { toast } from 'sonner';
import { Bandera } from '@/components/Bandera';
import { getNombreJornada, getNombreJornadaLigaMX, labelJornada, BANDERAS_EQUIPOS, LOGOS_LIGAMX, TEMPORADA_ACTIVA, getBonoPase, getEtiquetaLiguilla, tienePase, getEtiquetaGrupoClausura, getNumeroJornada } from '@/lib/utils';
import ReglasFaseFinal from '@/components/ReglasFaseFinal';
import DesempateTabla from '@/components/DesempateTabla';
import { esDeQuinielaNueva } from '@/lib/archivo';
import SinQuiniela from '@/components/SinQuiniela';
import Encabezado from '@/components/ui/Encabezado';
import { calcularJornadaActual } from '@/lib/jornadaActual';
import { JORNADA_DESEMPATE, cargarDesempateJ11, DESEMPATE_POZO_J11, cargarDesempatePozoJ11, DesempateRow } from '@/lib/desempate';
import Metrin from '@/components/ui/Metrin';

const tableBodyVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06 } },
};
const tableRowVariants = {
  hidden: { opacity: 0, x: -12 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] as const } },
};

const DEADLINE_LC_F1  = new Date('2026-08-08T02:00:00Z'); // Vie 7 ago 8:00 PM CDMX
const DEADLINE_LC_F2  = new Date('2026-08-08T02:00:00Z'); // Vie 7 ago 8:00 PM CDMX
const DEADLINE_LMX_J4 = new Date('2026-08-15T23:00:00Z'); // Sáb 15 ago 18:00 CDMX
const DEADLINE_LMX_J5 = new Date('2026-08-22T01:00:00Z'); // Vie 21 ago 20:00 CDMX

const jornadaInicial = () => {
  if (TEMPORADA_ACTIVA === 'ligamx2026') return 11;
  return 1;
};

export default function TablaPage() {
  const [jornada, setJornada]           = useState(jornadaInicial);
  const [jornadasDisponibles, setJornadasDisponibles] = useState<number[]>([]);
  const [partidos, setPartidos]         = useState<any[]>([]);
  const [jugadores, setJugadores]       = useState<any[]>([]);
  const [predicciones, setPredicciones] = useState<any[]>([]);
  const [participaciones, setParticipaciones] = useState<any[]>([]);
  const [pozoParticipantes, setPozoParticipantes] = useState<number | null>(null);
  const [desempateJ11, setDesempateJ11]           = useState<DesempateRow[]>([]);
  const [cargandoDesempate, setCargandoDesempate] = useState(false);
  const [empateJ11, setEmpateJ11]                 = useState<DesempateRow[]>([]);
  const [cargandoEmpateJ11, setCargandoEmpateJ11] = useState(false);
  const [campeonJ6Declarado, setCampeonJ6Declarado] = useState<string | null>(null);
  const [esAdmin, setEsAdmin]           = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [campeonPicks, setCampeonPicks] = useState<Record<string, string>>({});
  const [bonosCampeon, setBonosCampeon] = useState<Record<string, number>>({});
  const [acertosLc, setAcertosLc] = useState<Record<string, boolean | null>>({});
  const [campeonLcDeclarado, setCampeonLcDeclarado] = useState(false);
  const [picksClasificacion, setPicksClasificacion] = useState<Record<string, { ligamx: string[]; mls: string[] }>>({});
  const [clasificadosLc, setClasificadosLc] = useState<{ ligamx: string[]; mls: string[] }>({ ligamx: [], mls: [] });
  const [loading, setLoading]           = useState(false);
  const [ptsAnteriores, setPtsAnteriores] = useState<Record<string, number>>({});
  const tablaRef    = useRef<HTMLDivElement>(null);
  const selectorRef = useRef<HTMLDivElement>(null);
  const cargaId     = useRef(0);
  const refreshDataRef = useRef<() => Promise<void>>(async () => {});
  // Hasta que cargarJornadas() fije la jornada real no se carga nada: evita pedir datos de la
  // jornada inicial (11) que luego se descartarían o se mezclarían con los de la jornada 12.
  const [jornadaLista, setJornadaLista] = useState(false);

  useEffect(() => {
    const activeBtn = selectorRef.current?.querySelector('[data-active="true"]');
    activeBtn?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [jornada]);

  useEffect(() => {
    const verificarAdmin = async () => {
      const { data: { user } } = await obtenerUsuario();
      if (!user) return;
      setCurrentUserId(user.id);
      const { data } = await supabase
        .from('quiniela_jugadores')
        .select('rol')
        .eq('id', user.id)
        .single();
      setEsAdmin(data?.rol === 'admin');
    };
    const cargarJornadas = async () => {
      try {
        const { data } = await supabase
          .from('quiniela_partidos')
          .select('jornada, estado, grupo, fecha_hora')
          .eq('temporada', TEMPORADA_ACTIVA)
          .order('jornada');
        const partidosJornada = ((data ?? []) as { jornada: number; estado: string | null; grupo: string | null; fecha_hora: string }[]).filter(esDeQuinielaNueva);
        const unicas = [...new Set(partidosJornada.map(p => p.jornada))];
        if (unicas.length > 0) {
          setJornadasDisponibles(unicas);
          // Jornada actual (la más baja con partidos pendientes); no pisa una jornada ya elegida por el usuario.
          const actual = calcularJornadaActual(partidosJornada) ?? Math.max(...unicas);
          setJornada(prev => (prev === jornadaInicial() ? actual : prev));
        }
      } finally {
        setJornadaLista(true);
      }
    };
    verificarAdmin();
    cargarJornadas();
  }, []);

  useEffect(() => {
    if (!jornadaLista || jornadasDisponibles.length === 0) return;
    refreshData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jornada, jornadaLista]);

  // ── Desempate jornada 11: misma sub-tabla que el dashboard ──
  const cargarDesempate = useCallback(async () => {
    setCargandoDesempate(true);
    setDesempateJ11(await cargarDesempateJ11());
    setCargandoDesempate(false);
  }, []);

  useEffect(() => {
    if (!jornadaLista || TEMPORADA_ACTIVA !== 'ligamx2026' || jornada !== JORNADA_DESEMPATE) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarDesempate();
  }, [jornada, jornadaLista, cargarDesempate]);

  // ── Desempate del pozo de la jornada 11 entre los empatados, con puntos de la jornada 12 ──
  useEffect(() => {
    if (!jornadaLista || TEMPORADA_ACTIVA !== 'ligamx2026' || jornada !== DESEMPATE_POZO_J11.jornadaPuntos) return;
    let activo = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCargandoEmpateJ11(true);
    cargarDesempatePozoJ11()
      .then(filas => { if (activo) setEmpateJ11(filas); })
      .catch(() => { if (activo) setEmpateJ11([]); })
      .finally(() => { if (activo) setCargandoEmpateJ11(false); });
    return () => { activo = false; };
  }, [jornada, jornadaLista]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshDataRef.current();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    if (partidos.length === 0) return;
    if (tablaRef.current) {
      setTimeout(() => {
        const firstPending = tablaRef.current?.querySelector('[data-estado="pendiente"]');
        if (firstPending) {
          firstPending.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        } else {
          const col = document.getElementById('col-pts');
          if (col) col.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
      }, 800);
    }
  }, [partidos]);

  // Cada carga lleva un id. Si arranca otra más reciente (cambio de jornada, volver a la pestaña,
  // botón Actualizar) la anterior se descarta y nunca pisa el estado con datos de otra jornada.
  // El estado se confirma de una sola vez al final para que no se vea una mezcla a medias.
  const cargarTabla = async (miCarga: number) => {
    const vigente = () => miCarga === cargaId.current;

    const partidosQuery = supabase
      .from('quiniela_partidos')
      .select('*')
      .eq('temporada', TEMPORADA_ACTIVA)
      .order('fecha_hora');
    const { data: parts } = jornada === 6 && TEMPORADA_ACTIVA !== 'ligamx2026'
      ? await partidosQuery.gte('jornada', 6)
      : TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 1
        ? await partidosQuery.eq('jornada', jornada).lt('fecha_hora', '2026-08-07T23:00:00Z')
        : await partidosQuery.eq('jornada', jornada);
    if (!vigente()) return;

    // Para J6 (Fase Final), incluir participaciones de J7+ igual que partidos
    const particsQuery = supabase
      .from('quiniela_participaciones')
      .select('id, user_id, pagado, publicado, quiniela_extra_id, jornada')
      .eq('pagado', true)
      .eq('temporada', TEMPORADA_ACTIVA);
    const { data: particsRaw } = jornada === 6 && TEMPORADA_ACTIVA !== 'ligamx2026'
      ? await particsQuery.gte('jornada', 6)
      : TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 5
        ? await particsQuery.in('jornada', [4, 5])
        : TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 7
        ? await particsQuery.in('jornada', [6, 7])
        : await particsQuery.eq('jornada', jornada);
    if (!vigente()) return;
    // Deduplicar por (user_id, quiniela_extra_id) manteniendo la participación de menor jornada
    let partics: any[] = [];
    if ((jornada === 6 && TEMPORADA_ACTIVA !== 'ligamx2026')
      || (TEMPORADA_ACTIVA === 'ligamx2026' && (jornada === 5 || jornada === 7))) {
      const seen = new Map<string, any>();
      for (const p of (particsRaw || [])) {
        const key = `${p.user_id}:${p.quiniela_extra_id ?? 'null'}`;
        if (!seen.has(key) || seen.get(key).jornada > p.jornada) {
          seen.set(key, p);
        }
      }
      partics = [...seen.values()];
    } else {
      partics = particsRaw || [];
    }

    // Cargar nombres de quinielas extra
    const quinielaIds = [...new Set(
      (partics || []).map((p: any) => p.quiniela_extra_id).filter(Boolean)
    )] as string[];
    const quinielasMap: Record<string, string> = {};
    if (quinielaIds.length) {
      const { data: quinielasData } = await supabase
        .from('quiniela_extra').select('id, nombre').in('id', quinielaIds);
      if (!vigente()) return;
      (quinielasData || []).forEach((q: any) => { quinielasMap[q.id] = q.nombre; });
    }
    const participacionesNuevas = (partics || []).map((p: any) => ({
      ...p,
      quiniela: p.quiniela_extra_id ? { nombre: quinielasMap[p.quiniela_extra_id] ?? null } : null,
    }));

    const userIds = [...new Set(partics?.map((p: any) => p.user_id) || [])];
    const { data: jugs } = await supabase
      .from('quiniela_jugadores')
      .select('id, nombre, apodo, referencia_admin, email')
      .in('id', userIds);
    if (!vigente()) return;

    const partidoIds = parts?.map((p: any) => p.id) || [];

    // Usar API route con service_role para bypassear RLS y ver predicciones de todos los usuarios
    const predsRes = await fetch('/api/predicciones-tabla', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ partidoIds }),
    });
    const { predicciones: allPreds = [] } = await predsRes.json();
    if (!vigente()) return;

    // Solo cuentan participantes con al menos 1 pronóstico en esta jornada.
    const keysConPrediccionTabla = new Set(
      (allPreds as { user_id: string; quiniela_extra_id: string | null }[]).map(
        p => `${p.user_id}:${p.quiniela_extra_id ?? 'null'}`
      )
    );
    const participacionesConPrediccion = participacionesNuevas.filter(
      (p: any) => keysConPrediccionTabla.has(`${p.user_id}:${p.quiniela_extra_id ?? 'null'}`)
    );

    const { data: pozoDat } = await supabase
      .from('quiniela_pozo')
      .select('participantes, campeon_j6')
      .eq('jornada', jornada)
      .eq('temporada', TEMPORADA_ACTIVA)
      .single();
    if (!vigente()) return;

    // Campeón elegido (J6 y J7) — información pública: se muestran los picks de todos
    const picksMap: Record<string, string> = {};
    let acertosNuevos: Record<string, boolean | null> | null = null;
    let campeonLcDeclaradoNuevo = false;
    if ((jornada === 6 || jornada === 7) && userIds.length) {
      if (TEMPORADA_ACTIVA === 'ligamx2026') {
        // API con service_role para bypassear RLS y mostrar el pick de todos los usuarios
        const res = await fetch('/api/picks-campeon-lc');
        const { picks = [] } = await res.json();
        if (!vigente()) return;
        (picks || []).forEach((p: any) => { picksMap[`${p.user_id}:null`] = p.equipo; });
        // Leer acerto para mostrar ✅/✗ en columna 🏆
        const acMap: Record<string, boolean | null> = {};
        (picks || []).forEach((p: any) => { acMap[p.user_id] = p.acerto ?? null; });
        acertosNuevos = acMap;
        campeonLcDeclaradoNuevo = (picks || []).some((p: any) => p.acerto !== null && p.acerto !== undefined);
      } else {
        const { data: picks } = await supabase
          .from('quiniela_prediccion_campeon')
          .select('user_id, quiniela_extra_id, equipo')
          .eq('jornada', 6)
          .in('user_id', userIds);
        if (!vigente()) return;
        (picks || []).forEach((p: any) => { picksMap[`${p.user_id}:${p.quiniela_extra_id ?? 'null'}`] = p.equipo; });
      }
    }

    // Bonos de campeón: J6 no-LC, o J7 LC (jornada=10)
    const bonosMap: Record<string, number> = {};
    if (userIds.length) {
      if (jornada === 6 && TEMPORADA_ACTIVA !== 'ligamx2026') {
        const { data: bonos } = await supabase
          .from('quiniela_bono_campeon')
          .select('user_id, quiniela_extra_id, puntos')
          .eq('jornada', 6)
          .in('user_id', userIds);
        if (!vigente()) return;
        (bonos || []).forEach((b: any) => {
          const k = `${b.user_id}:${b.quiniela_extra_id ?? 'null'}`;
          bonosMap[k] = (bonosMap[k] || 0) + b.puntos;
        });
      } else if (jornada === 7 && TEMPORADA_ACTIVA === 'ligamx2026') {
        const { data: bonos } = await supabase
          .from('quiniela_bono_campeon')
          .select('user_id, puntos')
          .eq('jornada', 10)
          .in('user_id', userIds);
        if (!vigente()) return;
        (bonos || []).forEach((b: any) => {
          const k = `${b.user_id}:null`;
          bonosMap[k] = (bonosMap[k] || 0) + b.puntos;
        });
      }
    }

    let picksClasificacionNuevo: Record<string, { ligamx: string[]; mls: string[] }> | null = null;
    let clasificadosLcNuevo: { ligamx: string[]; mls: string[] } | null = null;
    if (TEMPORADA_ACTIVA === 'ligamx2026' && jornada <= 3) {
      const res = await fetch('/api/picks-clasificacion');
      const { picks = [], clasificados = [] } = await res.json();
      if (!vigente()) return;
      const picksClasif: Record<string, { ligamx: string[]; mls: string[] }> = {};
      picks.forEach((p: any) => {
        if (!picksClasif[p.user_id]) picksClasif[p.user_id] = { ligamx: [], mls: [] };
        if (p.liga === 'ligamx') picksClasif[p.user_id].ligamx = p.equipos;
        if (p.liga === 'mls')    picksClasif[p.user_id].mls = p.equipos;
      });
      picksClasificacionNuevo = picksClasif;
      const lcMap: { ligamx: string[]; mls: string[] } = { ligamx: [], mls: [] };
      clasificados.forEach((c: any) => {
        if (c.liga === 'ligamx') lcMap.ligamx = c.equipos;
        if (c.liga === 'mls')    lcMap.mls = c.equipos;
      });
      clasificadosLcNuevo = lcMap;
    }

    // Cargar puntos acumulados de jornadas anteriores (LC: J2/J3 · Liga MX: J5 acumula J4)
    let ptsAnt: Record<string, number> = {};
    if (TEMPORADA_ACTIVA === 'ligamx2026' && ((jornada >= 2 && jornada <= 3) || jornada === 5 || jornada === 7)) {
      const jornadasAnt = jornada === 5 ? [4] : jornada === 7 ? [6] : Array.from({ length: jornada - 1 }, (_, i) => i + 1);
      const { data: partidosAnt } = await supabase
        .from('quiniela_partidos')
        .select('id')
        .eq('temporada', TEMPORADA_ACTIVA)
        .in('jornada', jornadasAnt)
        .eq('estado', 'finalizado');
      if (!vigente()) return;
      if (partidosAnt?.length) {
        const resAnt = await fetch('/api/predicciones-tabla', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ partidoIds: partidosAnt.map((p: any) => p.id) }),
        });
        const { predicciones: predsAnt = [] } = await resAnt.json();
        if (!vigente()) return;
        const dedupMap: Record<string, number> = {};
        predsAnt.forEach((p: any) => {
          if (p.puntos_ganados != null && p.quiniela_extra_id === null) {
            const dk = `${p.user_id}:${p.partido_id}`;
            if (dedupMap[dk] === undefined || p.puntos_ganados > dedupMap[dk]) {
              dedupMap[dk] = p.puntos_ganados;
            }
          }
        });
        const ptsByUser: Record<string, number> = {};
        Object.entries(dedupMap).forEach(([dk, pts]) => {
          const userId = dk.split(':')[0];
          ptsByUser[userId] = (ptsByUser[userId] || 0) + pts;
        });
        ptsAnt = ptsByUser;
      }
    }

    // Sin más awaits desde aquí: se confirma todo junto (React lo agrupa en un solo render)
    if (!vigente()) return;
    setPartidos(parts || []);
    setParticipaciones(participacionesConPrediccion);
    setJugadores(jugs || []);
    setPredicciones(allPreds);
    // El pozo debe contar participaciones pagadas con pronóstico, no el contador
    // almacenado (que puede haberse incrementado dos veces por una confirmación repetida).
    setPozoParticipantes(participacionesConPrediccion.length);
    setCampeonJ6Declarado(pozoDat?.campeon_j6 ?? null);
    if (acertosNuevos) {
      setAcertosLc(acertosNuevos);
      setCampeonLcDeclarado(campeonLcDeclaradoNuevo);
    }
    setCampeonPicks(picksMap);
    setBonosCampeon(bonosMap);
    if (picksClasificacionNuevo && clasificadosLcNuevo) {
      setPicksClasificacion(picksClasificacionNuevo);
      setClasificadosLc(clasificadosLcNuevo);
    }
    setPtsAnteriores(ptsAnt);
  };

  const refreshData = async () => {
    const miCarga = ++cargaId.current;
    setLoading(true);
    try {
      await cargarTabla(miCarga);
    } finally {
      if (miCarga === cargaId.current) setLoading(false);
    }
  };
  // El listener de visibilitychange se registra una sola vez: debe llamar a la versión más reciente
  useEffect(() => { refreshDataRef.current = refreshData; });

  const mostrarNombre = (userId: string) => {
    const jugador = jugadores.find((j: any) => j.id === userId);
    return jugador?.apodo || jugador?.nombre?.split(' ')[0] || 'Jugador';
  };

  const getPred = (userId: string, partidoId: string, quinielaExtraId: string | null) => {
    // Cada boleto es una entrada aparte: nunca se muestran los pronósticos de otro boleto del mismo jugador.
    return predicciones.find((p: any) =>
      p.user_id === userId &&
      p.partido_id === partidoId &&
      (p.quiniela_extra_id ?? null) === (quinielaExtraId ?? null)
    ) ?? null;
  };

  const iniciales = (userId: string) => {
    const j = jugadores.find((j: any) => j.id === userId);
    return (j?.apodo || j?.nombre || 'J').substring(0, 2).toUpperCase();
  };

  const emojiComoTermino = (como: string | null | undefined) => {
    if (como === 'reglamentario') return '⏱️';
    if (como === 'tiempo_extra')  return '⏱️';
    if (como === 'penales')       return '🥅';
    return '';
  };

  const getBanderaClasificado = (clasificadoPred: string, partido: any): string => {
    const corto = LOGOS_LIGAMX[clasificadoPred]
      ? clasificadoPred.slice(0, 3).toUpperCase()
      : (BANDERAS_EQUIPOS[clasificadoPred] || clasificadoPred);
    if (partido.equipo_local === clasificadoPred) return partido.bandera_local || corto;
    if (partido.equipo_visitante === clasificadoPred) return partido.bandera_visitante || corto;
    return corto;
  };

  const necesitaTerminacionPartido = (partido: any): boolean => {
    if (TEMPORADA_ACTIVA === 'ligamx2026') {
      return partido.grupo === 'LC' || tienePase(partido);
    }
    return partido.jornada >= 5;
  };

  const esLiguillaVueltaPartido = (partido: { jornada: number; grupo?: string | null; es_vuelta?: boolean | null }): boolean =>
    tienePase(partido);

  const descargarCSV = () => {
    const ahora = new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City' });

    const metadataRow = [
      `"Quiniela Metro"`,
      `"Jornada ${getNumeroJornada(jornada)}"`,
      `"Generado: ${ahora}"`,
      `"RESPALDO COMPLETO"`,
    ].join(',');

    const headers = [
      '"ID Participación"',
      '"User ID"',
      '"Jugador"',
      '"Apodo"',
      '"Quiniela"',
      '"Pagado"',
      '"Publicado"',
      ...partidos.map(p =>
        `"${p.equipo_local.substring(0, 3).toUpperCase()}vs${p.equipo_visitante.substring(0, 3).toUpperCase()}"`
      ),
      '"TOTAL PTS"',
      '"EXACTOS"',
      '"Email"',
    ].join(',');

    const filas = participaciones.map((part: any) => {
      const jugador = jugadores.find((j: any) => j.id === part.user_id);
      const nombre = jugador?.nombre || 'Sin nombre';
      const apodo = jugador?.apodo || '';
      const email = jugador?.email || '';
      const quinielaNombre = part.quiniela?.nombre || 'Principal';

      const celdas = partidos.map((partido: any) => {
        const pred = getPred(part.user_id, partido.id, part.quiniela_extra_id);
        if (!pred) return '""';
        if (partido.estado === 'finalizado') {
          return `"${pred.puntos_ganados}pts (${pred.goles_local_pred}/${pred.goles_visitante_pred})"`;
        }
        return `"${pred.goles_local_pred}/${pred.goles_visitante_pred}"`;
      });

      const predsFinalizadas = predicciones.filter((p: any) =>
        p.user_id === part.user_id &&
        (p.quiniela_extra_id === part.quiniela_extra_id ||
          (!p.quiniela_extra_id && !part.quiniela_extra_id)) &&
        partidos.find((partido: any) =>
          partido.id === p.partido_id && partido.estado === 'finalizado'
        )
      );
      const total = predsFinalizadas.reduce((sum: number, p: any) => sum + (p.puntos_ganados || 0), 0);
      const exactos = predsFinalizadas.filter((p: any) => p.puntos_ganados === 3).length;

      return [
        `"${part.id}"`,
        `"${part.user_id}"`,
        `"${nombre}"`,
        `"${apodo}"`,
        `"${quinielaNombre}"`,
        `"${part.pagado ? 'SI' : 'NO'}"`,
        `"${part.publicado ? 'SI' : 'NO'}"`,
        ...celdas,
        `"${total}"`,
        `"${exactos}"`,
        `"${email}"`,
      ].join(',');
    });

    const headerPartidos = [
      '"ID Partido"',
      '"Jornada"',
      '"Grupo"',
      '"Equipo Local"',
      '"Equipo Visitante"',
      '"Goles Local"',
      '"Goles Visitante"',
      '"Estado"',
      '"Fecha CDMX"',
    ].join(',');

    const filasPartidos = partidos.map((p: any) => [
      `"${p.id}"`,
      `"${p.jornada}"`,
      `"${p.grupo}"`,
      `"${p.equipo_local}"`,
      `"${p.equipo_visitante}"`,
      `"${p.goles_local ?? ''}"`,
      `"${p.goles_visitante ?? ''}"`,
      `"${p.estado}"`,
      `"${new Date(p.fecha_hora).toLocaleString('es-MX', {
        timeZone: 'America/Mexico_City',
        day: '2-digit', month: '2-digit',
        hour: '2-digit', minute: '2-digit',
      })}"`,
    ].join(','));

    const csvContent = [
      metadataRow,
      '',
      '"=== PREDICCIONES Y PUNTOS ==="',
      headers,
      ...filas,
      '',
      '"=== PARTIDOS Y RESULTADOS ==="',
      headerPartidos,
      ...filasPartidos,
      '',
      `"Descargado el ${ahora}"`,
    ].join('\n');

    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quiniela-metro-jornada${jornada}-respaldo-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('✅ CSV descargado con respaldo completo');
  };

  const calcTotal = (part: any) => {
    const own = predicciones.filter((p: any) =>
      p.user_id === part.user_id &&
      (p.quiniela_extra_id === part.quiniela_extra_id ||
        (!p.quiniela_extra_id && !part.quiniela_extra_id))
    );
    const pool = (own.length === 0 && part.quiniela_extra_id)
      ? predicciones.filter((p: any) => p.user_id === part.user_id && !p.quiniela_extra_id)
      : own;
    const base = pool
      .filter((p: any) => partidos.find((partido: any) => partido.id === p.partido_id && partido.estado === 'finalizado'))
      .reduce((sum: number, p: any) => sum + (p.puntos_ganados || 0), 0);
    const bono = (jornada === 6 && TEMPORADA_ACTIVA !== 'ligamx2026') || (jornada === 7 && TEMPORADA_ACTIVA === 'ligamx2026')
      ? (bonosCampeon[`${part.user_id}:${part.quiniela_extra_id ?? 'null'}`] || 0)
      : 0;
    let ptsClas = 0;
    if (TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 1) {
      const userPicks = picksClasificacion[part.user_id];
      if (userPicks && clasificadosLc.ligamx.length > 0) {
        ptsClas += userPicks.ligamx.filter(e => clasificadosLc.ligamx.includes(e)).length;
      }
      if (userPicks && clasificadosLc.mls.length > 0) {
        ptsClas += userPicks.mls.filter(e => clasificadosLc.mls.includes(e)).length;
      }
    }
    return base + bono + ptsClas;
  };

  const getPtsAnteriores = (part: any) => ptsAnteriores[part.user_id] ?? 0;

  const labelPtsAnteriores = () => {
    if (jornada === 2) return { header: 'PTS F1', sub: 'F1' };
    if (jornada === 3) return { header: 'PTS J1+J2', sub: 'J1+J2' };
    if (jornada === 5) return { header: 'PTS J4', sub: 'J4' };
    if (jornada === 7) return { header: 'PTS J6', sub: 'J6' };
    if (jornada === 8) return { header: 'PTS J7', sub: 'J7' };
    return { header: '', sub: '' };
  };

  const calcTotalConF1 = (part: any) => {
    const jPts = calcTotal(part);
    if (TEMPORADA_ACTIVA === 'ligamx2026' && ((jornada >= 2 && jornada <= 3) || jornada === 5 || jornada === 7)) return jPts + getPtsAnteriores(part);
    return jPts;
  };

  const participacionesOrdenadas = participaciones
    .map(part => ({ ...part, puntosTotal: calcTotalConF1(part) }))
    .sort((a, b) => b.puntosTotal - a.puntosTotal);

  const participacionesConPrediccion = participacionesOrdenadas
    .filter(part =>
      predicciones.some((p: any) =>
        p.user_id === part.user_id &&
        (p.quiniela_extra_id === part.quiniela_extra_id ||
          (!p.quiniela_extra_id && !part.quiniela_extra_id) ||
          // Quinielas extra sin predicciones propias: el usuario tiene al menos el slot principal
          (!!part.quiniela_extra_id && !p.quiniela_extra_id))
      )
    );

  const partidosMitad1 = partidos.slice(0, 12);
  const partidosMitad2 = partidos.slice(12);

  const finalizados = partidos.filter((p: any) => p.estado === 'finalizado');
  const pendientes  = partidos.filter((p: any) => p.estado !== 'finalizado');

  // Para ligamx2026 J6: separar LC Cuartos de Liga MX J6
  const esJ6LC = TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 6;
  const finalizadosLC  = esJ6LC ? finalizados.filter((p: any) => p.grupo === 'LC')  : [];
  const finalizadosLMX = esJ6LC ? finalizados.filter((p: any) => p.grupo !== 'LC') : [];
  const pendientesLC   = esJ6LC ? pendientes.filter((p: any) => p.grupo === 'LC')   : [];
  const pendientesLMX  = esJ6LC ? pendientes.filter((p: any) => p.grupo !== 'LC')  : [];

  // Para ligamx2026 J7+J8: orden cronológico global con headers cuando cambia el grupo
  const esJ8Multi = TEMPORADA_ACTIVA === 'ligamx2026' && jornada >= 7;
  const J8_GRUPO_META: Record<string, { label: string; color: string; bg: string; border: string }> = {
    LC:   { label: jornada === 7 ? '🏆 Leagues Cup' : '🏆 LC Semis', color: 'var(--br)', bg: 'color-mix(in srgb, var(--br) 6%, transparent)',  border: 'color-mix(in srgb, var(--br) 30%, transparent)'  },
    LMX:  { label: jornada === 7 ? '⚽ Liga MX J7'  : '⚽ Liga MX',  color: '#818cf8', bg: 'rgba(99,102,241,0.06)', border: 'rgba(99,102,241,0.3)' },
    ENG:  { label: '🏴󠁧󠁢󠁥󠁮󠁧󠁿 Premier', color: '#60a5fa', bg: 'rgba(96,165,250,0.06)', border: 'rgba(96,165,250,0.3)' },
    UCL:  { label: '⭐ Champions', color: 'var(--rs)', bg: 'color-mix(in srgb, var(--rs) 6%, transparent)', border: 'color-mix(in srgb, var(--rs) 30%, transparent)' },
    UEFA: { label: '🏆 UEFA Nations League', color: '#3b82f6', bg: 'rgba(59,130,246,0.06)', border: 'rgba(59,130,246,0.3)' },
    MEX:  { label: '🇲🇽 Selección México',  color: 'var(--ex)', bg: 'color-mix(in srgb, var(--ex) 6%, transparent)',  border: 'color-mix(in srgb, var(--ex) 30%, transparent)'  },
    LMX9: { label: '⚽ J9 Liga MX',         color: '#818cf8', bg: 'rgba(99,102,241,0.06)', border: 'rgba(99,102,241,0.3)' },
    LMX10:{ label: '⚽ J10 Liga MX',        color: '#a78bfa', bg: 'rgba(139,92,246,0.06)', border: 'rgba(139,92,246,0.3)' },
    LMX11:{ label: '⚽ J11 Liga MX',        color: '#818cf8', bg: 'rgba(99,102,241,0.06)', border: 'rgba(99,102,241,0.3)' },
    UCL2: { label: '⭐ Champions J2',       color: 'var(--rs)', bg: 'color-mix(in srgb, var(--rs) 6%, transparent)', border: 'color-mix(in srgb, var(--rs) 30%, transparent)' },
    LMX12:{ label: '⚽ J12 Liga MX',        color: '#4f46e5', bg: 'rgba(79,70,229,0.06)',  border: 'rgba(79,70,229,0.3)'  },
    UCL3: { label: '⭐ Champions J3',       color: 'var(--rs)', bg: 'color-mix(in srgb, var(--rs) 6%, transparent)', border: 'color-mix(in srgb, var(--rs) 30%, transparent)' },
    LIGUILLA: { label: getEtiquetaLiguilla(jornada), color: 'var(--br)', bg: 'color-mix(in srgb, var(--br) 6%, transparent)', border: 'color-mix(in srgb, var(--br) 30%, transparent)' },
    EUROPA: { label: '🌍 Europa', color: '#22c55e', bg: 'rgba(34,197,94,0.06)', border: 'rgba(34,197,94,0.3)' },
    UCL6: { label: '⭐ Champions J6', color: 'var(--rs)', bg: 'color-mix(in srgb, var(--rs) 6%, transparent)', border: 'color-mix(in srgb, var(--rs) 30%, transparent)' },
    FIFA: { label: '🌎 Copa Intercontinental', color: '#f59e0b', bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.3)' },
    LMX14:   { label: 'Liga MX J14',       color: '#818cf8', bg: 'rgba(99,102,241,0.06)',  border: 'rgba(99,102,241,0.3)'  },
    LMX15:   { label: 'Liga MX J15',       color: '#a78bfa', bg: 'rgba(139,92,246,0.06)',  border: 'rgba(139,92,246,0.3)'  },
    EPL8:    { label: 'Premier League F8', color: '#60a5fa', bg: 'rgba(96,165,250,0.06)',  border: 'rgba(96,165,250,0.3)'  },
    EPL9:    { label: 'Premier League F9', color: '#60a5fa', bg: 'rgba(96,165,250,0.06)',  border: 'rgba(96,165,250,0.3)'  },
    LALIGA10:{ label: 'LaLiga F10',        color: 'var(--fl)', bg: 'color-mix(in srgb, var(--fl) 6%, transparent)', border: 'color-mix(in srgb, var(--fl) 30%, transparent)' },
    BUND8:   { label: 'Bundesliga F8',     color: '#f43f5e', bg: 'rgba(244,63,94,0.06)',   border: 'rgba(244,63,94,0.3)'   },
    SERIEA10:{ label: 'Serie A F10',       color: '#2dd4bf', bg: 'rgba(45,212,191,0.06)',  border: 'rgba(45,212,191,0.3)'  },
  };
  // All J8 partidos sorted chronologically
  const j8Sorted: any[] = esJ8Multi
    ? [...partidos].sort((a, b) => new Date(a.fecha_hora).getTime() - new Date(b.fecha_hora).getTime())
    : [];
  // Consecutive runs of same grupo (for column-group headers in thead)
  const j8Runs: { key: string; count: number; meta: typeof J8_GRUPO_META[string] }[] = [];
  if (esJ8Multi) {
    for (const p of j8Sorted) {
      const last = j8Runs[j8Runs.length - 1];
      const meta = J8_GRUPO_META[p.grupo] ?? { label: getEtiquetaGrupoClausura(p.grupo) ?? p.grupo, color: 'var(--mut)', bg: 'color-mix(in srgb, var(--mut) 6%, transparent)', border: 'color-mix(in srgb, var(--mut) 30%, transparent)' };
      if (last && last.key === p.grupo) { last.count++; }
      else j8Runs.push({ key: p.grupo, count: 1, meta });
    }
  }
  // Keep j8Groups for backward compat — not used anymore for J8 rendering
  const j8Groups: any[] = [];

  // J7-specific split: finalized before PTS checkpoint, pending after
  const j8FinForJ7: any[] = (esJ8Multi && jornada === 7) ? j8Sorted.filter((p: any) => p.estado === 'finalizado') : [];
  const j8PendForJ7: any[] = (esJ8Multi && jornada === 7) ? j8Sorted.filter((p: any) => p.estado !== 'finalizado') : [];
  const j8FinForJ8: any[] = (esJ8Multi && jornada >= 8) ? j8Sorted.filter((p: any) => p.estado === 'finalizado') : [];
  const j8PendForJ8: any[] = (esJ8Multi && jornada >= 8) ? j8Sorted.filter((p: any) => p.estado !== 'finalizado') : [];
  const buildJ7Runs = (arr: any[]) => {
    const runs: { key: string; count: number; meta: typeof J8_GRUPO_META[string] }[] = [];
    for (const p of arr) {
      const last = runs[runs.length - 1];
      const meta = J8_GRUPO_META[p.grupo] ?? { label: getEtiquetaGrupoClausura(p.grupo) ?? p.grupo, color: 'var(--mut)', bg: 'color-mix(in srgb, var(--mut) 6%, transparent)', border: 'color-mix(in srgb, var(--mut) 30%, transparent)' };
      if (last && last.key === p.grupo) { last.count++; }
      else runs.push({ key: p.grupo, count: 1, meta });
    }
    return runs;
  };
  const j8RunsFin = (esJ8Multi && jornada === 7) ? buildJ7Runs(j8FinForJ7) : [];
  const j8RunsPend = (esJ8Multi && jornada === 7) ? buildJ7Runs(j8PendForJ7) : [];
  const j8RunsFinForJ8 = (esJ8Multi && jornada >= 8) ? buildJ7Runs(j8FinForJ8) : [];
  const j8RunsPendForJ8 = (esJ8Multi && jornada >= 8) ? buildJ7Runs(j8PendForJ8) : [];

  // Campeón declarado cuando la Final (J9) está finalizada (no aplica para ligamx2026)
  const campeonDeclarado = jornada === 6 && TEMPORADA_ACTIVA !== 'ligamx2026' && campeonJ6Declarado !== null;


  const renderFilasPrint = (mitad: any[]) =>
    participacionesConPrediccion.map((part: any) => {
      const jugador = jugadores.find((j: any) => j.id === part.user_id) as any;
      const nombre = jugador?.apodo || jugador?.nombre?.split(' ')[0] || 'Jugador';
      const quinielaNombre = part.quiniela?.nombre;
      const totalPuntos = calcTotal(part);
      return (
        <tr key={part.id} style={{ borderBottom: '0.5px solid #ddd' }}>
          <td style={{ background: '#f5f5f5', padding: '3px 4px', fontWeight: 'bold', fontSize: '8px' }}>
            {quinielaNombre || nombre}
            {quinielaNombre && <div style={{ color: 'var(--br)', fontSize: '7px' }}>boleto de {nombre}</div>}
          </td>
          {mitad.map((partido: any) => {
            const pred = getPred(part.user_id, partido.id, part.quiniela_extra_id);
            const pts = pred?.puntos_ganados;
            const color = pts === 3 ? 'var(--ex)' : pts === 1 ? 'var(--rs)' : pts === 0 ? 'var(--fl)' : '#666';
            return (
              <td key={partido.id} style={{ border: '0.5px solid #ddd', padding: '2px', textAlign: 'center' }}>
                {pred ? (
                  <>
                    {partido.estado === 'finalizado' && (
                      <div style={{ color, fontWeight: 'bold', fontSize: '8px' }}>{pts}pts</div>
                    )}
                    <div style={{ color: '#555', fontSize: '7px' }}>
                      {pred.goles_local_pred}/{pred.goles_visitante_pred}
                    </div>
                  </>
                ) : (
                  <span style={{ color: '#ccc' }}>–</span>
                )}
              </td>
            );
          })}
          <td style={{ background: '#fff3e0', color: 'var(--br)', fontWeight: 'bold', textAlign: 'center', fontSize: '10px' }}>
            {totalPuntos}
          </td>
        </tr>
      );
    });

  const renderHeadersPrint = (mitad: any[]) => (
    <tr>
      <th style={{ background: '#333', color: 'white', padding: '4px', textAlign: 'left', width: '80px' }}>Jugador</th>
      {mitad.map((p: any) => (
        <th key={p.id} style={{ background: '#333', color: 'white', padding: '2px', textAlign: 'center', fontSize: '7px', border: '0.5px solid #666' }}>
          <div>{p.equipo_local.substring(0, 3).toUpperCase()}</div>
          <div style={{ color: '#aaa', fontSize: '6px' }}>vs</div>
          <div>{p.equipo_visitante.substring(0, 3).toUpperCase()}</div>
          {p.estado === 'finalizado' && (
            <div style={{ color: 'var(--br)', fontWeight: 'bold' }}>{p.goles_local}-{p.goles_visitante}</div>
          )}
        </th>
      ))}
      <th style={{ background: 'var(--br)', color: 'white', padding: '4px', textAlign: 'center', width: '28px' }}>PTS</th>
    </tr>
  );

  if (jornadasDisponibles.length === 0) {
    return (
      <main className="max-w-lg mx-auto px-4 pb-24" style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
        <Encabezado titulo="Tabla" subtitulo="Pronósticos de todos" />
        {jornadaLista ? <SinQuiniela /> : (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 border-2 rounded-full animate-spin" style={{ borderColor: 'var(--br)', borderTopColor: 'transparent' }} />
        </div>
        )}
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-base pb-24">
      <div className="px-4 pb-4" style={{ paddingTop: 'max(20px, calc(env(safe-area-inset-top) + 12px))' }}>
        <div className="flex items-center gap-3">
          <span className="flex items-center justify-center shrink-0 rounded-[10px] font-display"
            style={{ minWidth: 44, padding: '0 6px', height: 44, background: 'var(--br)', color: 'var(--brI)', fontSize: 26, lineHeight: 1 }}>
            {getNumeroJornada(jornada)}
          </span>
          <div className="min-w-0">
            <h1 className="font-display" style={{ fontSize: 32, lineHeight: 1, color: 'var(--ink)' }}>
              {getNumeroJornada(jornada).length > 2 ? 'Tabla' : `Tabla J${getNumeroJornada(jornada)}`}
            </h1>
            <p className="text-[14px] font-medium mt-0.5 truncate" style={{ color: 'var(--mut)' }}>
              {TEMPORADA_ACTIVA === 'ligamx2026' ? 'Pronósticos de todos' : 'Tabla de puntos'}
            </p>
          </div>
          <div className="ml-auto flex gap-2">
            {esAdmin && (
              <button
                onClick={refreshData}
                disabled={loading}
                className="text-xs bg-[var(--sf)] border border-[var(--ln)] text-slate-400 px-3 py-1.5 rounded-lg hover:border-orange-500/40 hover:text-orange-400 transition-all disabled:opacity-50"
              >
                {loading ? '⏳' : '🔄'} Actualizar
              </button>
            )}
            <button
              onClick={descargarCSV}
              className="flex items-center gap-2 px-4 py-1.5 bg-surface border border-theme rounded-lg text-slate-400 text-sm hover:border-orange-500/40 hover:text-orange-400 transition-all"
              style={{ fontFamily: 'var(--font-sans)', fontWeight: 'bold' }}
            >
              ⬇️ CSV
            </button>
            <button
              onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-bold transition-all"
              style={{
                fontFamily: 'var(--font-sans)',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                color: 'var(--text-secondary)',
              }}
            >
              🖨️ PDF
            </button>
          </div>
        </div>

        <Metrin accion="lupa" className="mt-3 print:hidden" consejos={[
          'Aquí ves los pronósticos de todos. ¿Quién le atinó al exacto?',
          'Si hay empate en el pozo, desempata la jornada siguiente.',
        ]} />

        {/* Selector jornada */}
        <div ref={selectorRef} className="flex gap-2 mt-3 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          {jornadasDisponibles.map(j => (
            <button
              key={j}
              data-active={String(jornada === j)}
              onClick={() => setJornada(j)}
              className="flex-shrink-0 px-4 min-h-[44px] rounded-full text-[14px] font-semibold transition-all active:scale-95"
              style={{
                fontFamily: 'var(--font-sans)',
                background: jornada === j ? 'var(--ink)' : 'var(--sf)',
                color: jornada === j ? 'var(--bg)' : 'var(--ink2)',
                border: `1px solid ${jornada === j ? 'var(--ink)' : 'var(--ln)'}`,
              }}
            >
              {TEMPORADA_ACTIVA === 'ligamx2026' ? (j <= 3 ? `J${j}` : getNombreJornadaLigaMX(j)) : getNombreJornada(j)}
            </button>
          ))}
        </div>
      </div>

      {/* Reglas Fase Final — solo J6 */}
      {jornada === 6 && (
        <div className="mb-2">
          <ReglasFaseFinal />
        </div>
      )}

      {/* Indicador comparativo Pozo vs Tabla */}
      <div className="px-4 mb-2 print:hidden">
        <div className="inline-flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-lg"
          style={{ background: 'color-mix(in srgb, var(--br) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 20%, transparent)' }}>
          <span style={{ color: 'var(--mut)' }}>
            {'👥 Pozo: '}
            <strong style={{ color: 'var(--ink)' }}>{pozoParticipantes ?? '…'}</strong>
            {' · Tabla: '}
            <strong style={{ color: 'var(--ink)' }}>{participaciones.length}</strong>
            {' '}
          </span>
          {pozoParticipantes !== null && (
            pozoParticipantes === participaciones.length
              ? <span style={{ color: 'var(--ex)' }}>✅</span>
              : <span style={{ color: 'var(--rs)' }}>⚠️</span>
          )}
        </div>
      </div>

      {/* Tabla horizontal scrollable — oculta al imprimir */}
      <div ref={tablaRef} className="overflow-x-auto overflow-y-auto px-2 print:hidden" style={{ maxHeight: 'calc(100vh - 160px)' }}>
        <table className="min-w-max print:min-w-0 print:w-full text-sm border-collapse">
          <thead className="sticky top-0 z-20">
            {esJ8Multi && j8Runs.length > 0 && (
              <tr style={{ borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                {jornada === 7 ? (
                  <>
                    <th colSpan={2} style={{ background: 'var(--bg-base)' }} />
                    {j8RunsFin.map((run, i) => (
                      <th key={`fin-${run.key}-${i}`}
                        colSpan={run.count}
                        className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                        style={{ background: run.meta.bg, color: run.meta.color, fontFamily: 'var(--font-sans)', borderLeft: `2px solid ${run.meta.border}`, borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                        {run.meta.label}
                      </th>
                    ))}
                    <th style={{ background: 'var(--bg-base)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }} />
                    {j8RunsPend.map((run, i) => (
                      <th key={`pend-${run.key}-${i}`}
                        colSpan={run.count}
                        className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                        style={{ background: run.meta.bg, color: run.meta.color, fontFamily: 'var(--font-sans)', borderLeft: `2px solid ${run.meta.border}`, borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                        {run.meta.label}
                      </th>
                    ))}
                    <th colSpan={2} style={{ background: 'var(--bg-base)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }} />
                  </>
                ) : (
                  <>
                    <th colSpan={2} style={{ background: 'var(--bg-base)' }} />
                    {j8RunsFinForJ8.map((run, i) => (
                      <th key={`fin-${run.key}-${i}`}
                        colSpan={run.count}
                        className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                        style={{ background: run.meta.bg, color: run.meta.color, fontFamily: 'var(--font-sans)', borderLeft: `2px solid ${run.meta.border}`, borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                        {run.meta.label}
                      </th>
                    ))}
                    <th style={{ background: 'var(--bg-base)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }} />
                    {j8RunsPendForJ8.map((run, i) => (
                      <th key={`pend-${run.key}-${i}`}
                        colSpan={run.count}
                        className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                        style={{ background: run.meta.bg, color: run.meta.color, fontFamily: 'var(--font-sans)', borderLeft: `2px solid ${run.meta.border}`, borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                        {run.meta.label}
                      </th>
                    ))}
                    <th colSpan={1} style={{ background: 'var(--bg-base)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }} />
                  </>
                )}
              </tr>
            )}
            {esJ6LC && (
              <tr style={{ borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                <th colSpan={2} style={{ background: 'var(--bg-base)' }} />
                <th
                  colSpan={finalizadosLC.length + pendientesLC.length}
                  className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                  style={{ background: 'color-mix(in srgb, var(--br) 6%, transparent)', color: 'var(--br)', fontFamily: 'var(--font-sans)', borderLeft: '2px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                  LC Cuartos
                </th>
                <th
                  className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                  style={{ background: 'color-mix(in srgb, var(--rs) 6%, transparent)', color: 'var(--rs)', fontFamily: 'var(--font-sans)', borderLeft: '2px solid color-mix(in srgb, var(--rs) 30%, transparent)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                  🏆 Campeón
                </th>
                <th
                  colSpan={finalizadosLMX.length + pendientesLMX.length + 1}
                  className="px-2 py-1 text-center text-[10px] uppercase tracking-widest"
                  style={{ background: 'rgba(99,102,241,0.06)', color: '#818cf8', fontFamily: 'var(--font-sans)', borderLeft: '2px solid rgba(99,102,241,0.3)', borderBottom: '1px solid color-mix(in srgb, var(--br) 15%, transparent)' }}>
                  Liga MX J6
                </th>
              </tr>
            )}
            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
              <th className="sticky left-0 z-30 text-left px-3 py-3 min-w-[130px]"
                style={{ background: 'var(--bg-base)', borderBottom: '1px solid var(--border-color)' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>Jugador</span>
              </th>
              <th className="sticky left-[130px] z-20 px-3 py-2 text-center min-w-[55px]"
                style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 7 ? '0.75rem' : '1rem', color: 'var(--br)' }}>
                {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 7 ? 'PTS J6' : 'PTS'}
              </th>
              {TEMPORADA_ACTIVA === 'ligamx2026' && ((jornada >= 2 && jornada <= 3) || jornada === 5) && (
                <th className="px-2 py-2 text-center min-w-[64px]"
                  style={{ background: 'var(--bg-base)', borderLeft: '2px solid rgba(99,102,241,0.5)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: '#818cf8' }}>
                  {labelPtsAnteriores().header}
                </th>
              )}
              {esJ6LC ? (
                <>
                  {finalizadosLC.map(partido => (
                    <th key={partido.id} className="px-2 py-2 text-center min-w-[70px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '2px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)' }}>
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                        <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                        <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                      </div>
                      <div className="rounded px-1 py-0.5 font-bold text-xs" style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', color: 'var(--br)' }}>
                        {partido.goles_local}-{partido.goles_visitante}
                      </div>
                      {necesitaTerminacionPartido(partido) && partido.clasificado && (
                        <div className="flex items-center justify-center gap-0.5 mt-0.5">
                          <Bandera emoji={BANDERAS_EQUIPOS[partido.clasificado] ?? ''} nombre={partido.clasificado} size="sm" />
                          <span style={{ fontSize: '0.6rem', color: 'var(--mut)' }}>{emojiComoTermino(partido.como_termino)}</span>
                        </div>
                      )}
                    </th>
                  ))}
                  {pendientesLC.map(partido => (
                    <th key={partido.id} id={`col-${partido.id}`} data-estado="pendiente" className="px-2 py-2 text-center min-w-[70px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                        <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                        <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                      </div>
                      {partido.estado === 'en_curso' ? (
                        <div className="rounded px-1 py-0.5 text-[10px] font-bold animate-pulse" style={{ background: 'color-mix(in srgb, var(--fl) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--fl) 30%, transparent)', color: 'var(--fl)' }}>🔴 EN VIVO</div>
                      ) : <div style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>pendiente</div>}
                    </th>
                  ))}
                  <th className="px-3 py-2 text-center min-w-[72px]"
                    style={{ background: 'var(--bg-base)', borderLeft: '2px solid color-mix(in srgb, var(--rs) 40%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--rs)' }}>
                    🏆 +5
                  </th>
                  {finalizadosLMX.map(partido => (
                    <th key={partido.id} className="px-2 py-2 text-center min-w-[70px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '2px solid rgba(99,102,241,0.3)', borderBottom: '1px solid var(--border-color)' }}>
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                        <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                        <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                      </div>
                      <div className="rounded px-1 py-0.5 font-bold text-xs" style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', color: 'var(--br)' }}>
                        {partido.goles_local}-{partido.goles_visitante}
                      </div>
                    </th>
                  ))}
                  {pendientesLMX.map(partido => (
                    <th key={partido.id} id={`col-${partido.id}`} data-estado="pendiente" className="px-2 py-2 text-center min-w-[70px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                        <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                        <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                      </div>
                      {partido.estado === 'en_curso' ? (
                        <div className="rounded px-1 py-0.5 text-[10px] font-bold animate-pulse" style={{ background: 'color-mix(in srgb, var(--fl) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--fl) 30%, transparent)', color: 'var(--fl)' }}>🔴 EN VIVO</div>
                      ) : <div style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>pendiente</div>}
                    </th>
                  ))}
                  <th id="col-pts" className="px-3 py-2 text-center min-w-[55px]"
                    style={{ background: 'var(--bg-base)', borderLeft: '2px solid rgba(99,102,241,0.3)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                    PTS
                  </th>
                </>
              ) : (
                <>
                  {esJ8Multi ? (
                    <>
                      {jornada === 7 ? (
                        <>
                          {j8FinForJ7.map((partido: any) => (
                            <th key={partido.id}
                              className="px-2 py-2 text-center min-w-[70px]"
                              style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                              <div className="flex items-center justify-center gap-1 mb-1">
                                <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                                <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                                <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                              </div>
                              <div className="rounded px-1 py-0.5 font-bold text-xs"
                                style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', color: 'var(--br)' }}>
                                {partido.goles_local}-{partido.goles_visitante}
                              </div>
                            </th>
                          ))}
                          <th className="px-2 py-2 text-center min-w-[70px]"
                            style={{ background: 'var(--bg-base)', borderLeft: '2px solid color-mix(in srgb, var(--ex) 50%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--ex)' }}>
                            PTS J6+J7
                          </th>
                          {j8PendForJ7.map((partido: any) => (
                            <th key={partido.id} id={`col-${partido.id}`} data-estado="pendiente"
                              className="px-2 py-2 text-center min-w-[70px]"
                              style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                              <div className="flex items-center justify-center gap-1 mb-1">
                                <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                                <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                                <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                              </div>
                              {partido.estado === 'en_curso'
                                ? <div className="rounded px-1 py-0.5 text-[10px] font-bold animate-pulse" style={{ background: 'color-mix(in srgb, var(--fl) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--fl) 30%, transparent)', color: 'var(--fl)' }}>🔴 EN VIVO</div>
                                : <div style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>pendiente</div>}
                            </th>
                          ))}
                          <th className="px-3 py-2 text-center min-w-[72px]"
                            style={{ background: 'var(--bg-base)', borderLeft: '2px solid color-mix(in srgb, var(--rs) 40%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--rs)' }}>
                            🏆
                          </th>
                          <th id="col-pts" className="px-3 py-2 text-center min-w-[55px]"
                            style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--br)' }}>
                            PTS TOTAL
                          </th>
                        </>
                      ) : (
                        <>
                          {j8FinForJ8.map((partido: any) => (
                            <th key={partido.id}
                              className="px-2 py-2 text-center min-w-[70px]"
                              style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                              <div className="flex items-center justify-center gap-1 mb-1">
                                <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                                <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                                <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                              </div>
                              <div className="rounded px-1 py-0.5 font-bold text-xs"
                                style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', color: 'var(--br)' }}>
                                {partido.goles_local}-{partido.goles_visitante}
                              </div>
                            </th>
                          ))}
                          <th className="px-2 py-2 text-center min-w-[70px]"
                            style={{ background: 'var(--bg-base)', borderLeft: '2px solid color-mix(in srgb, var(--ex) 50%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--ex)' }}>
                            PTS J{getNumeroJornada(jornada)}
                          </th>
                          {j8PendForJ8.map((partido: any) => (
                            <th key={partido.id} id={`col-${partido.id}`} data-estado="pendiente"
                              className="px-2 py-2 text-center min-w-[70px]"
                              style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                              <div className="flex items-center justify-center gap-1 mb-1">
                                <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                                <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                                <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                              </div>
                              {partido.estado === 'en_curso'
                                ? <div className="rounded px-1 py-0.5 text-[10px] font-bold animate-pulse" style={{ background: 'color-mix(in srgb, var(--fl) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--fl) 30%, transparent)', color: 'var(--fl)' }}>🔴 EN VIVO</div>
                                : <div style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>pendiente</div>}
                            </th>
                          ))}
                          <th id="col-pts" className="px-3 py-2 text-center min-w-[55px]"
                            style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--br)' }}>
                            PTS TOTAL
                          </th>
                        </>
                      )}
                    </>
                  ) : (
                    <>
                  {finalizados.map(partido => (
                    <th key={partido.id}
                      className="px-2 py-2 text-center min-w-[70px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                        <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                        <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                      </div>
                      <div className="rounded px-1 py-0.5 font-bold text-xs"
                        style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', color: 'var(--br)' }}>
                        {partido.goles_local}-{partido.goles_visitante}
                      </div>
                      {necesitaTerminacionPartido(partido) && partido.clasificado && (
                        <div className="flex items-center justify-center gap-0.5 mt-0.5">
                          <Bandera emoji={BANDERAS_EQUIPOS[partido.clasificado] ?? ''} nombre={partido.clasificado} size="sm" />
                          <span style={{ fontSize: '0.6rem', color: 'var(--mut)' }}>
                            {emojiComoTermino(partido.como_termino)}
                          </span>
                        </div>
                      )}
                    </th>
                  ))}
                  <th id="col-pts" className="px-3 py-2 text-center min-w-[55px]"
                    style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                    PTS
                  </th>
                  {pendientes.map(partido => (
                    <th key={partido.id} id={`col-${partido.id}`} data-estado="pendiente"
                      className="px-2 py-2 text-center min-w-[70px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Bandera emoji={partido.bandera_local ?? ''} nombre={partido.equipo_local} size="sm" />
                        <span style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>vs</span>
                        <Bandera emoji={partido.bandera_visitante ?? ''} nombre={partido.equipo_visitante} size="sm" />
                      </div>
                      {partido.estado === 'en_curso' ? (
                        <div className="rounded px-1 py-0.5 text-[10px] font-bold animate-pulse"
                          style={{ background: 'color-mix(in srgb, var(--fl) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--fl) 30%, transparent)', color: 'var(--fl)' }}>
                          🔴 EN VIVO
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.625rem', color: 'var(--mut)' }}>pendiente</div>
                      )}
                    </th>
                  ))}
                  {jornada !== 6 && jornada !== 7 && (
                    <th className="px-3 py-2 text-center min-w-[55px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                      PTS
                    </th>
                  )}
                  {(jornada === 6 || jornada === 7) && (
                    <th className="px-3 py-2 text-center min-w-[72px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--rs) 40%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '0.75rem', color: 'var(--rs)' }}>
                      🏆 +5
                    </th>
                  )}
                  {(jornada === 6 || jornada === 7) && (
                    <th className="px-3 py-2 text-center min-w-[55px]"
                      style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                      PTS
                    </th>
                  )}
                    </>
                  )}
                </>
              )}
              {TEMPORADA_ACTIVA === 'ligamx2026' && jornada <= 3 && (
                <th className="px-2 py-2 text-center text-xs" style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 20%, transparent)', color: 'var(--mut)', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)' }}>
                  🏆 Clasif.
                </th>
              )}
              {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 3 && (
                <>
                  <th className="px-3 py-2 text-center min-w-[52px]"
                    style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--ex) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--ex)' }}>
                    Bono
                  </th>
                  <th className="px-3 py-2 text-center min-w-[55px]"
                    style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--br)' }}>
                    Total
                  </th>
                </>
              )}
            </tr>
          </thead>
          <motion.tbody initial="hidden" animate="visible" variants={tableBodyVariants}>
            {participacionesOrdenadas.map((part, idx) => {
              const jugador = jugadores.find((j: any) => j.id === part.user_id);
              const totalPuntos = calcTotalConF1(part);
              const campKey   = `${part.user_id}:${part.quiniela_extra_id ?? 'null'}`;
              const campPick  = campeonPicks[campKey];
              const campBono  = bonosCampeon[campKey];
              const esLcJ7 = TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 7;
              const campAcerto = esLcJ7
                ? acertosLc[part.user_id] === true
                : campBono !== undefined && campBono > 0;
              const campFallo = esLcJ7
                ? campeonLcDeclarado && acertosLc[part.user_id] === false
                : campeonDeclarado && !campAcerto;

              const renderFinalizadoCell = (partido: any) => {
                const pred = getPred(part.user_id, partido.id, part.quiniela_extra_id);
                const pts = pred?.puntos_ganados ?? null;
                if (esLiguillaVueltaPartido(partido) && pts !== null && pred) {
                  const ptsPase = (partido.clasificado && pred.clasificado_pred === partido.clasificado) ? getBonoPase(partido) : 0;
                  const ptsBase = Math.max(0, pts - ptsPase);
                  return (
                    <td key={partido.id} className="px-1 py-1 text-center" style={{ borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', minWidth: 64 }}>
                      <div style={{ fontSize: 9, lineHeight: '1.55', color: 'var(--mut)' }}>
                        <div>{pred.goles_local_pred}-{pred.goles_visitante_pred}</div>
                        {pred.clasificado_pred && (
                          <div className="flex items-center justify-center">
                            <Bandera emoji={BANDERAS_EQUIPOS[pred.clasificado_pred] ?? ''} nombre={pred.clasificado_pred} size="sm" />
                          </div>
                        )}
                        <div style={{ color: ptsBase >= 3 ? 'var(--ex)' : ptsBase >= 1 ? 'var(--rs)' : 'var(--fl)' }}>
                          {ptsBase >= 3 ? '⚽⚽⚽' : ptsBase >= 1 ? '⚽' : '✗'} {ptsBase}pt{ptsBase !== 1 ? 's' : ''}
                        </div>
                        <div style={{ color: ptsPase ? 'var(--ex)' : 'var(--fl)' }}>
                          {partido.clasificado
                            ? <>🎯 Pase {ptsPase ? `+${ptsPase}` : '+0'}</>
                            : <>🎯 Pase ?</>}
                        </div>
                        <div style={{ borderTop: '1px solid color-mix(in srgb, var(--mut) 20%, transparent)', marginTop: 2, paddingTop: 2, fontWeight: 700, fontSize: 11, color: pts >= 4 ? 'var(--rs)' : pts === 3 ? 'var(--ex)' : pts === 2 ? '#60a5fa' : pts === 1 ? 'var(--rs)' : 'var(--fl)' }}>{pts}pts</div>
                      </div>
                    </td>
                  );
                }
                if (necesitaTerminacionPartido(partido)) {
                  if (pts !== null && pred) {
                    const ptsClasif = (partido.clasificado && pred.clasificado_pred === partido.clasificado) ? 1 : 0;
                    const ptsComo   = (partido.como_termino && pred.como_termina_pred === partido.como_termino) ? 1 : 0;
                    const ptsBase   = Math.max(0, pts - ptsClasif - ptsComo);
                    const emojiPartidoComo = partido.como_termino === 'penales' ? '🥅' : partido.como_termino === 'tiempo_extra' ? '⏩' : '⏱️';
                    const banderaClasif = pred.clasificado_pred ? getBanderaClasificado(pred.clasificado_pred, partido) : null;
                    const totalColor = pts >= 4 ? 'var(--rs)' : pts === 3 ? 'var(--ex)' : pts === 2 ? '#60a5fa' : pts === 1 ? 'var(--rs)' : 'var(--fl)';
                    return (
                      <td key={partido.id} className="px-1 py-1 text-center" style={{ borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', minWidth: 64 }}>
                        <div style={{ fontSize: 9, lineHeight: '1.55', color: 'var(--mut)' }}>
                          <div>{pred.goles_local_pred}-{pred.goles_visitante_pred}</div>
                          {(pred.clasificado_pred || pred.como_termina_pred) && (
                            <div style={{ color: 'var(--mut)' }}>
                              {pred.clasificado_pred ? getBanderaClasificado(pred.clasificado_pred, partido) : ''}
                              {pred.clasificado_pred && pred.como_termina_pred ? ' ' : ''}
                              {pred.como_termina_pred === 'reglamentario' ? '⏱️' : pred.como_termina_pred === 'tiempo_extra' ? '⏩' : pred.como_termina_pred === 'penales' ? '🥅' : ''}
                            </div>
                          )}
                          <div style={{ color: ptsBase >= 3 ? 'var(--ex)' : ptsBase >= 1 ? 'var(--rs)' : 'var(--fl)' }}>
                            {ptsBase >= 3 ? '⚽⚽⚽' : ptsBase >= 1 ? '⚽' : '✗'} {ptsBase}pt{ptsBase !== 1 ? 's' : ''}
                          </div>
                          {partido.clasificado && (<div style={{ color: ptsClasif ? 'var(--ex)' : 'var(--fl)' }}>{banderaClasif ?? '?'} {ptsClasif ? '+1pt' : '+0'}</div>)}
                          {partido.como_termino && (<div style={{ color: ptsComo ? 'var(--ex)' : 'var(--fl)' }}>{emojiPartidoComo} {ptsComo ? '+1pt' : '+0'}</div>)}
                          <div style={{ borderTop: '1px solid color-mix(in srgb, var(--mut) 20%, transparent)', marginTop: 2, paddingTop: 2, fontWeight: 700, fontSize: 11, color: totalColor }}>{pts}pts</div>
                        </div>
                      </td>
                    );
                  }
                  const bandera = pred?.clasificado_pred ? getBanderaClasificado(pred.clasificado_pred, partido) : null;
                  const emojiTermina = pred?.como_termina_pred === 'reglamentario' ? '⏱️' : pred?.como_termina_pred === 'tiempo_extra' ? '⏩' : pred?.como_termina_pred === 'penales' ? '🥅' : '';
                  return (
                    <td key={partido.id} className="px-1 py-2 text-center" style={{ borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                      {pred ? (<><div className="text-xs text-slate-600 dark:text-slate-400">{pred.goles_local_pred}-{pred.goles_visitante_pred}</div>{(bandera || emojiTermina) && <div className="text-xs mt-0.5" style={{ color: 'var(--mut)' }}>{[bandera, emojiTermina].filter(Boolean).join(' ')}</div>}</>) : (<div className="text-sm text-slate-400 dark:text-slate-600">–</div>)}
                    </td>
                  );
                }
                return (
                  <td key={partido.id} className="px-1 py-2 text-center" style={{ borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                    {pred
                      ? <CeldaPred marcador={`${pred.goles_local_pred}-${pred.goles_visitante_pred}`} pts={pts} />
                      : <div className="text-sm" style={{ color: 'var(--mut)' }}>–</div>}
                  </td>
                );
              };

              const renderPendienteCell = (partido: any) => {
                const pred = getPred(part.user_id, partido.id, part.quiniela_extra_id);
                const esPropio = part.user_id === currentUserId;
                const yaEmpezó = new Date() >= new Date(partido.fecha_hora);

                // Partido ya empezó (en curso) → todos ven predicción completa sin puntos
                if (yaEmpezó) {
                  return (
                    <td key={partido.id} className="px-1 py-2 text-center" style={{ borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                      {pred ? (
                        <>
                          <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{pred.goles_local_pred}-{pred.goles_visitante_pred}</div>
                          {necesitaTerminacionPartido(partido) && (pred.clasificado_pred || pred.como_termina_pred) && (
                            <div className="text-xs mt-0.5" style={{ color: 'var(--mut)' }}>
                              {[pred.clasificado_pred ? getBanderaClasificado(pred.clasificado_pred, partido) : null, pred.como_termina_pred === 'reglamentario' ? '⏱️' : pred.como_termina_pred === 'tiempo_extra' ? '⏩' : pred.como_termina_pred === 'penales' ? '🥅' : null].filter(Boolean).join(' ')}
                            </div>
                          )}
                        </>
                      ) : <span className="text-slate-400 dark:text-slate-600 text-sm">–</span>}
                    </td>
                  );
                }

                // Partido no ha empezado → visibilidad por rol/publicado
                const verCompleto = esAdmin || esPropio;
                return (
                  <td key={partido.id} className="px-1 py-2 text-center" style={{ borderLeft: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)' }}>
                    {verCompleto && pred ? (
                      <>
                        <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{pred.goles_local_pred}-{pred.goles_visitante_pred}</div>
                        {necesitaTerminacionPartido(partido) && (pred.clasificado_pred || pred.como_termina_pred) && (
                          <div className="text-xs mt-0.5" style={{ color: 'var(--mut)' }}>
                            {[pred.clasificado_pred ? getBanderaClasificado(pred.clasificado_pred, partido) : null, pred.como_termina_pred === 'reglamentario' ? '⏱️' : pred.como_termina_pred === 'tiempo_extra' ? '⏩' : pred.como_termina_pred === 'penales' ? '🥅' : null].filter(Boolean).join(' ')}
                          </div>
                        )}
                      </>
                    ) : pred ? (
                      <span style={{ fontSize: 14 }}>✅</span>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-600 text-sm">–</span>
                    )}
                  </td>
                );
              };

              const campCell = (
                <td className="px-2 py-2 text-center" style={{ borderLeft: '1px solid color-mix(in srgb, var(--rs) 30%, transparent)', borderBottom: '1px solid var(--border-color)', minWidth: 72 }}>
                  {campAcerto ? (
                    <div className="flex flex-col items-center gap-0.5">
                      <div style={{ fontSize: 14, lineHeight: 1 }}>✅</div>
                      <div style={{ fontSize: 9, color: 'var(--ex)', fontWeight: 700 }}>+5pts</div>
                      {campPick && (<div className="flex items-center justify-center gap-0.5"><Bandera emoji={BANDERAS_EQUIPOS[campPick] ?? ''} nombre={campPick} size="sm" /><span style={{ fontSize: '0.6rem', color: 'var(--ex)' }}>{campPick}</span></div>)}
                    </div>
                  ) : campFallo ? (
                    <div>
                      <div style={{ fontSize: 13, color: 'var(--fl)', fontWeight: 700 }}>✗</div>
                      {campPick && (<div className="flex items-center justify-center gap-0.5 mt-0.5"><Bandera emoji={BANDERAS_EQUIPOS[campPick] ?? ''} nombre={campPick} size="sm" /><span style={{ fontSize: '0.6rem', color: 'var(--mut)' }}>{campPick}</span></div>)}
                    </div>
                  ) : campPick ? (
                    <div className="flex flex-col items-center gap-0.5">
                      <Bandera emoji={BANDERAS_EQUIPOS[campPick] ?? ''} nombre={campPick} size="sm" />
                      <span style={{ fontSize: '0.6rem', color: 'var(--text-primary)' }}>{campPick}</span>
                    </div>
                  ) : <span style={{ fontSize: '0.65rem', color: 'var(--mut)' }}>—</span>}
                </td>
              );
              const userPicksClas = TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 3 ? picksClasificacion[part.user_id] : undefined;
              const ptsClas = userPicksClas
                ? (clasificadosLc.ligamx.length > 0 ? userPicksClas.ligamx.filter((e: string) => clasificadosLc.ligamx.includes(e)).length : 0)
                  + (clasificadosLc.mls.length > 0 ? userPicksClas.mls.filter((e: string) => clasificadosLc.mls.includes(e)).length : 0)
                : 0;

              return (
                <motion.tr key={part.id} variants={tableRowVariants}>
                  <td className="sticky left-0 z-10 px-3 py-3" style={{ background: 'var(--bg-base)', borderBottom: '1px solid var(--border-color)' }}>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-600 w-4 text-right shrink-0 tabular-nums">
                        {idx + 1}
                      </span>
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                        style={{ background: 'color-mix(in srgb, var(--br) 20%, transparent)', border: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', color: 'var(--br)' }}>
                        {part.quiniela?.nombre ? part.quiniela.nombre.substring(0, 2).toUpperCase() : iniciales(part.user_id)}
                      </div>
                      <div>
                        <p className="font-bold text-sm whitespace-nowrap text-slate-900 dark:text-white" style={{ fontFamily: 'var(--font-sans)' }}>
                          {part.quiniela?.nombre || mostrarNombre(part.user_id)}
                        </p>
                        {part.quiniela?.nombre && (
                          <p className="text-[10px]" style={{ color: 'var(--br)' }}>🎫 boleto de {mostrarNombre(part.user_id)}</p>
                        )}
                        {esAdmin && jugador?.referencia_admin && (
                          <p className="text-xs text-blue-400">📋 {jugador.referencia_admin}</p>
                        )}
                        {esAdmin && (
                          <p className="text-xs text-slate-500">
                            {jugador?.email?.split('@')[0]}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="sticky left-[130px] z-20 px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                    style={{ background: 'var(--bg-base)', borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                    {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 7 ? getPtsAnteriores(part) : totalPuntos}
                  </td>
                  {TEMPORADA_ACTIVA === 'ligamx2026' && ((jornada >= 2 && jornada <= 3) || jornada === 5) && (
                    <td className="px-2 py-2 text-center"
                      style={{ borderLeft: '2px solid rgba(99,102,241,0.5)', borderBottom: '1px solid var(--border-color)', minWidth: 64 }}>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', color: '#818cf8' }}>
                        {getPtsAnteriores(part)}
                      </div>
                      <div style={{ fontSize: '0.55rem', color: 'var(--mut)', lineHeight: 1 }}>{labelPtsAnteriores().sub}</div>
                    </td>
                  )}
                  {esJ6LC ? (
                    <>
                      {finalizadosLC.map(renderFinalizadoCell)}
                      {pendientesLC.map(renderPendienteCell)}
                      {campCell}
                      {finalizadosLMX.map(renderFinalizadoCell)}
                      {pendientesLMX.map(renderPendienteCell)}
                      <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                        style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                        {totalPuntos}
                      </td>
                    </>
                  ) : (
                    <>
                      {esJ8Multi ? (
                        <>
                          {jornada === 7 ? (
                            <>
                              {j8FinForJ7.map((p: any) => renderFinalizadoCell(p))}
                              <td className="px-3 py-2 text-center"
                                style={{ borderLeft: '2px solid color-mix(in srgb, var(--ex) 50%, transparent)', borderBottom: '1px solid var(--border-color)', minWidth: 70 }}>
                                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: 'var(--ex)' }}>
                                  {totalPuntos}
                                </div>
                                <div style={{ fontSize: '0.5rem', color: 'var(--mut)', lineHeight: 1 }}>J6+J7</div>
                              </td>
                              {j8PendForJ7.map((p: any) => renderPendienteCell(p))}
                              {campCell}
                              <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                                style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                                {totalPuntos}
                              </td>
                            </>
                          ) : (
                            <>
                              {j8FinForJ8.map((p: any) => renderFinalizadoCell(p))}
                              <td className="px-3 py-2 text-center"
                                style={{ borderLeft: '2px solid color-mix(in srgb, var(--ex) 50%, transparent)', borderBottom: '1px solid var(--border-color)', minWidth: 70 }}>
                                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', color: 'var(--ex)' }}>
                                  {totalPuntos}
                                </div>
                                <div style={{ fontSize: '0.5rem', color: 'var(--mut)', lineHeight: 1 }}>J{getNumeroJornada(jornada)}</div>
                              </td>
                              {j8PendForJ8.map((p: any) => renderPendienteCell(p))}
                              <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                                style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                                {totalPuntos}
                              </td>
                            </>
                          )}
                        </>
                      ) : (
                        <>
                      {finalizados.map(renderFinalizadoCell)}
                      <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                        style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                        {totalPuntos}
                      </td>
                      {pendientes.map(renderPendienteCell)}
                      {jornada !== 6 && jornada !== 7 && (
                        <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                          style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                          {totalPuntos}
                        </td>
                      )}
                      {(jornada === 6 || jornada === 7) && campCell}
                      {(jornada === 6 || jornada === 7) && (
                        <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                          style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                          {totalPuntos}
                        </td>
                      )}
                        </>
                      )}
                    </>
                  )}
                  {TEMPORADA_ACTIVA === 'ligamx2026' && jornada <= 3 && (() => {
                    const userPicks = picksClasificacion[part.user_id];
                    const lcDeclared = clasificadosLc.ligamx.length > 0;
                    const ptsClas = !userPicks ? 0 :
                      (lcDeclared ? userPicks.ligamx.filter(e => clasificadosLc.ligamx.includes(e)).length : 0) +
                      (clasificadosLc.mls.length > 0 ? userPicks.mls.filter(e => clasificadosLc.mls.includes(e)).length : 0);
                    return (
                      <td className="px-2 py-1 text-center align-middle"
                        style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 20%, transparent)', borderBottom: '1px solid var(--border-color)', minWidth: 80 }}>
                        {userPicks ? (
                          <div className="flex flex-col gap-0.5">
                            <div className="flex flex-wrap justify-center gap-0.5">
                              {userPicks.ligamx.map(eq => {
                                const acierto = clasificadosLc.ligamx.includes(eq);
                                const fallo = lcDeclared && !acierto;
                                return (
                                  <div key={eq} title={eq} style={{ opacity: fallo ? 0.45 : 1, filter: acierto ? 'drop-shadow(0 0 3px var(--ex))' : 'none' }}>
                                    <Bandera emoji="" nombre={eq} size="sm" />
                                  </div>
                                );
                              })}
                            </div>
                            <div className="flex flex-wrap justify-center gap-0.5">
                              {userPicks.mls.map(eq => {
                                const acierto = clasificadosLc.mls.includes(eq);
                                const fallo = clasificadosLc.mls.length > 0 && !acierto;
                                return (
                                  <div key={eq} title={eq} style={{ opacity: fallo ? 0.45 : 1, filter: acierto ? 'drop-shadow(0 0 3px var(--ex))' : 'none' }}>
                                    <Bandera emoji="" nombre={eq} size="sm" />
                                  </div>
                                );
                              })}
                            </div>
                            {(lcDeclared || clasificadosLc.mls.length > 0) && (
                              <div style={{ fontSize: 9, color: 'var(--ex)', fontWeight: 700, textAlign: 'center' }}>+{ptsClas}pts</div>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.65rem', color: 'var(--mut)' }}>—</span>
                        )}
                      </td>
                    );
                  })()}
                  {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 3 && (
                    <>
                      <td className="px-3 py-2 text-center"
                        style={{ borderLeft: '1px solid color-mix(in srgb, var(--ex) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)', fontSize: '1rem', color: 'var(--ex)' }}>
                        {ptsClas > 0 ? `+${ptsClas}` : '—'}
                      </td>
                      <td className="px-3 py-2 text-center text-xl text-orange-600 dark:text-orange-400"
                        style={{ borderLeft: '1px solid color-mix(in srgb, var(--br) 30%, transparent)', borderBottom: '1px solid var(--border-color)', fontFamily: 'var(--font-display)' }}>
                        {totalPuntos + ptsClas}
                      </td>
                    </>
                  )}
                </motion.tr>
              );
            })}
          </motion.tbody>
        </table>

        {participaciones.length === 0 && (
          <p className="text-center py-12 text-sm" style={{ color: 'var(--mut)' }}>
            {TEMPORADA_ACTIVA === 'ligamx2026'
              ? 'Aún no hay participantes registrados para esta temporada'
              : 'Aún no hay participantes en esta jornada.'}
          </p>
        )}
      </div>

      {/* Leyenda */}
      <div className="px-4 mt-4 flex flex-wrap gap-4 text-xs leyenda" style={{ color: 'var(--mut)' }}>
        {(jornada < 5 || (TEMPORADA_ACTIVA === 'ligamx2026' && jornada <= 5)) ? (
          <>
            <span style={{ color: 'var(--ex)' }}>■ 3pts exacto</span>
            <span style={{ color: 'var(--br)' }}>■ 1pt resultado</span>
            <span style={{ color: 'var(--fl)' }}>■ 0pts fallo</span>
            <span style={{ color: 'var(--mut)' }}>■ predicción pendiente</span>
          </>
        ) : (
          <>
            <span style={{ color: 'var(--rs)' }}>■ 5pts</span>
            <span style={{ color: '#9333ea' }}>■ 4pts</span>
            <span style={{ color: '#059669' }}>■ 3pts</span>
            <span style={{ color: '#2563eb' }}>■ 2pts</span>
            <span style={{ color: 'var(--br)' }}>■ 1pt</span>
            <span style={{ color: '#b91c1c' }}>■ 0pts</span>
            <span style={{ color: 'var(--mut)' }}>■ pendiente</span>
            <span style={{ color: 'var(--mut)' }}>
              {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === 6
                ? '⏱️ T. Reglamentario · 🥅 Penales'
                : '⏱️ T. Reglamentario · ⏩ Prórroga · 🥅 Penales'}
            </span>
          </>
        )}
      </div>

      {/* Desempate jornada 11 — misma sub-tabla que el dashboard */}
      {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === JORNADA_DESEMPATE && (
        <div className="px-4 mt-6">
          <DesempateTabla filas={desempateJ11} cargando={cargandoDesempate} />
        </div>
      )}

      {/* Desempate del pozo de la jornada 11: solo entre los empatados, con puntos de la jornada 12 */}
      {TEMPORADA_ACTIVA === 'ligamx2026' && jornada === DESEMPATE_POZO_J11.jornadaPuntos
        && (cargandoEmpateJ11 || empateJ11.length > 0) && (
        <div className="px-4 mt-6">
          <DesempateTabla
            filas={empateJ11}
            cargando={cargandoEmpateJ11}
            dinamico
            subtitulo={`${labelJornada(DESEMPATE_POZO_J11.jornadaPozo)} · empatados en el primer lugar · puntos de la jornada ${DESEMPATE_POZO_J11.jornadaPuntos}`}
          />
        </div>
      )}

      {/* Tablas para impresión — ocultas en pantalla */}
      <div className="hidden print:block">

        {/* Primera hoja: partidos 1-12 */}
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', color: '#e65100', marginBottom: '4px' }}>
            📊 TABLA DE PUNTOS — J{getNumeroJornada(jornada)} (Partidos 1–{Math.min(12, partidos.length)})
          </h1>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '8px' }}>
            <thead>{renderHeadersPrint(partidosMitad1)}</thead>
            <tbody>{renderFilasPrint(partidosMitad1)}</tbody>
          </table>
        </div>

        {/* Segunda hoja: partidos 13-24 */}
        {partidosMitad2.length > 0 && (
          <div style={{ pageBreakBefore: 'always' }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '18px', color: '#e65100', marginBottom: '4px' }}>
              📊 TABLA DE PUNTOS — J{getNumeroJornada(jornada)} (Partidos 13–{partidos.length})
            </h1>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '8px' }}>
              <thead>{renderHeadersPrint(partidosMitad2)}</thead>
              <tbody>{renderFilasPrint(partidosMitad2)}</tbody>
            </table>
            <div style={{ marginTop: '8px', fontSize: '8px', color: '#555' }}>
              🟢 3pts = exacto &nbsp; 🟠 1pt = resultado &nbsp; 🔴 0pts = fallo
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
