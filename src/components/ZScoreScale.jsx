const MIN_Z = -4
const MAX_Z = 4

function getPosition(zScore) {
  const clamped = Math.max(MIN_Z, Math.min(MAX_Z, zScore))
  return ((clamped - MIN_Z) / (MAX_Z - MIN_Z)) * 100
}

export default function ZScoreScale({ zScore, type = 'acute' }) {
  const isHeight = type === 'height'

  return (
    <div className="mt-5" aria-label={`Puntaje Z: ${zScore}`}>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-slate-100">
        {isHeight ? (
          <div className="grid h-full grid-cols-[1fr_1fr_6fr]">
            <span className="bg-rose-500" />
            <span className="bg-amber-400" />
            <span className="bg-emerald-400" />
          </div>
        ) : (
          <div className="grid h-full grid-cols-[1fr_1fr_3fr_1fr_1fr_1fr]">
            <span className="bg-rose-600" />
            <span className="bg-orange-400" />
            <span className="bg-emerald-400" />
            <span className="bg-amber-300" />
            <span className="bg-orange-400" />
            <span className="bg-rose-500" />
          </div>
        )}
        <span
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-slate-900 shadow-md transition-[left] duration-500"
          style={{ left: `${getPosition(zScore)}%` }}
        />
      </div>
      <div className="mt-2 grid grid-cols-5 text-[11px] font-medium text-slate-400">
        <span>−4</span>
        <span className="text-center">−2</span>
        <span className="text-center">0</span>
        <span className="text-center">+2</span>
        <span className="text-right">+4</span>
      </div>
    </div>
  )
}
