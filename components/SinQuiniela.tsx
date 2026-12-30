import Link from 'next/link';

/** Aviso cuando no hay ninguna quiniela de fútbol abierta (entre un torneo y otro). */
export default function SinQuiniela() {
  return (
    <div className="rounded-[20px] p-5 space-y-4" style={{ background: 'var(--sf)', border: '1px solid var(--ln)' }}>
      <div>
        <p className="font-display text-[22px]" style={{ color: 'var(--ink)' }}>Año nuevo, quinielas nuevas</p>
        <p className="text-[14px] mt-1" style={{ color: 'var(--mut)' }}>
          La próxima quiniela de Liga MX y Champions aparecerá aquí en cuanto se abra. Todos arrancan de cero.
        </p>
      </div>
      <div className="flex gap-2">
        <Link href="/nfl" className="flex-1 flex items-center justify-center rounded-[12px] text-[15px] font-bold min-h-[48px]"
          style={{ background: 'var(--br)', color: 'var(--brI)' }}>
          NFL Playoffs
        </Link>
        <Link href="/calendario" className="flex-1 flex items-center justify-center rounded-[12px] text-[15px] font-bold min-h-[48px]"
          style={{ border: '1px solid var(--ln)', color: 'var(--ink)' }}>
          Calendario
        </Link>
      </div>
    </div>
  );
}
