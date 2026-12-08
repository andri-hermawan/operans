// Gambar tangki silinder horizontal: cairan solar bergelombang, skala mm (kiri) dan liter (kanan) sesuai kalibrasi.
import { heightAtVolume, volumeAtHeight } from '@/utils/tankVolume'
import { formatNumber } from '@/utils/format'

import type { FuelStorage } from '../useFuelStorageDummy'
import styles from '../fuelStorage.module.css'

/** Di bawah persen ini status Critical. */
export const CRITICAL_PERCENT = 20

const DIESEL = '#E8A317'
const LINE = '#94a3b8'
const TEXT = '#64748b'
const LABEL = '#334155'
const GUIDE = '#cbd5e1'
const NUMERIC = { fontVariantNumeric: 'tabular-nums' } as const
const BODY = { x: 100, y: 60, w: 480, h: 200, r: 70 }
/** Angka skala: kiri rata kanan, kanan rata kiri, jaraknya sama dari badan tangki. */
const LEFT_X = BODY.x - 22
const RIGHT_X = BODY.x + BODY.w + 22
const BOTTOM = BODY.y + BODY.h
const STEPS = 20
const WAVE_LENGTH = 40

/** Garis gelombang yang diulang; digeser terus oleh animasi CSS. */
const WAVE_PATH = (() => {
  let d = `M${BODY.x - WAVE_LENGTH} 0 Q${BODY.x - WAVE_LENGTH / 2} -9 ${BODY.x} 0`
  for (let i = 1; i < 16; i++) d += ` T${BODY.x + i * WAVE_LENGTH} 0`
  return `${d} L${BODY.x + 16 * WAVE_LENGTH} 400 L${BODY.x - WAVE_LENGTH} 400 Z`
})()

const yAt = (height: number, maxHeight: number) => BOTTOM - (BODY.h * height) / maxHeight
const n = (v: number) => formatNumber(v, 0)

export default function FuelTank({ storage }: { storage: FuelStorage }) {
  const { capacity, maxHeight, height } = storage
  const volume = volumeAtHeight(capacity, maxHeight, height)
  const y = yAt(height, maxHeight)
  const criticalY = yAt(heightAtVolume(capacity, maxHeight, (capacity * CRITICAL_PERCENT) / 100), maxHeight)

  const scale = Array.from({ length: STEPS + 1 }, (_, k) => {
    const h = (maxHeight * k) / STEPS
    return { h, y: yAt(h, maxHeight), major: k % 2 === 0 }
  })

  return (
    <>
      <svg className={styles.tank} viewBox="0 0 680 330" role="img" aria-label={`Level solar ${storage.code}`}>
        <defs>
          <clipPath id="tank-body"><rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={BODY.r} /></clipPath>
        </defs>

        {/* penyangga, alas, dan lubang atas */}
        <path d="M170 262 L190 262 L205 296 L155 296 Z M490 262 L510 262 L525 296 L475 296 Z" fill={LINE} />
        <rect x="130" y="296" width="420" height="8" rx="2" fill={LINE} />
        <rect x="326" y="48" width="48" height="14" rx="3" fill="#f4f6f9" stroke={LINE} strokeWidth="1.5" />

        <rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={BODY.r} fill="#f4f6f9" />
        <g clipPath="url(#tank-body)">
          <g className={styles.level} style={{ transform: `translateY(${y}px)` }}>
            <g className={styles.waveBack}><path d={WAVE_PATH} fill={DIESEL} /></g>
            <g className={styles.waveFront}><path d={WAVE_PATH} fill={DIESEL} /></g>
          </g>
          {scale.filter((s) => s.major).map((s) => (
            <line key={s.h} x1={BODY.x} x2={BODY.x + BODY.w} y1={s.y} y2={s.y} stroke={GUIDE} strokeWidth="1" strokeDasharray="2 5" />
          ))}
          <rect x={BODY.x} y={BODY.y + 16} width={BODY.w} height="12" fill="#fff" opacity="0.25" />
          <line x1={BODY.x} x2={BODY.x + BODY.w} y1={criticalY} y2={criticalY} stroke="#dc2626" strokeWidth="1.6" strokeDasharray="6 4" />
        </g>
        <rect x={BODY.x} y={BODY.y} width={BODY.w} height={BODY.h} rx={BODY.r} fill="none" stroke={LINE} strokeWidth="1.5" />

        {/* skala kalibrasi: mm di kiri, liter di kanan */}
        <text x={LEFT_X} y="38" textAnchor="end" fontSize="12" fontWeight="600" fill={TEXT}>Tinggi (mm)</text>
        <text x={RIGHT_X} y="38" fontSize="12" fontWeight="600" fill={TEXT}>Isi (Liter)</text>
        {scale.map((s) => (
          <g key={s.h}>
            <line x1={BODY.x - (s.major ? 14 : 8)} x2={BODY.x} y1={s.y} y2={s.y} stroke={LINE} />
            <line x1={BODY.x + BODY.w} x2={BODY.x + BODY.w + (s.major ? 14 : 8)} y1={s.y} y2={s.y} stroke={LINE} />
            {s.major && (
              <>
                <text x={LEFT_X} y={s.y + 4.5} textAnchor="end" fontSize="13" fill={LABEL} style={NUMERIC}>{n(s.h)}</text>
                <text x={RIGHT_X} y={s.y + 4.5} fontSize="13" fill={LABEL} style={NUMERIC}>{n(volumeAtHeight(capacity, maxHeight, s.h))}</text>
              </>
            )}
          </g>
        ))}

        {/* penanda level sekarang */}
        <g className={styles.level} style={{ transform: `translateY(${y}px)` }}>
          <line x1={BODY.x} x2={BODY.x + BODY.w} stroke="#1f2937" strokeWidth="1.4" />
          <rect x="245" y="-15" width="190" height="30" rx="6" fill="#fff" stroke={LINE} strokeWidth="0.8" />
          <text x="340" y="5" textAnchor="middle" fontSize="14" fontWeight="600" fill="#1f2937">{n(height)} mm | {n(volume)} L</text>
        </g>
      </svg>
      <div className={styles.legend}>
        <span style={{ color: '#dc2626' }}>- - -</span><span>Critical {CRITICAL_PERCENT}%</span>
      </div>
    </>
  )
}
