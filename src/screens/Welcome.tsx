import { Link, useNavigate } from 'react-router'
import { seedDefaultProgram } from '../db/seed'
import { requestPersistentStorage } from '../db/backup'
import { Icon } from '../components/ui'

export default function Welcome() {
  const navigate = useNavigate()

  async function useDefault() {
    await seedDefaultProgram()
    await requestPersistentStorage()
    navigate('/', { replace: true })
  }

  return (
    <div className="screen px-6 pb-safe">
      <div className="pt-[60px]">
        <h1 className="m-0 text-[60px] leading-[60px] font-extrabold tracking-[-2.5px]">
          Gym
          <br />
          Tracker
        </h1>
        <p className="mt-[18px] mb-0 text-lg leading-[25px] text-muted">Your data stays on this phone</p>
      </div>

      <div className="flex-1 flex items-center -mx-6 min-h-0">
        <svg aria-hidden="true" viewBox="0 0 414 250" className="block w-full max-h-[250px]">
          <rect x="0" y="119" width="190" height="12" fill="#3a4653" />
          <rect x="180" y="108" width="14" height="34" rx="4" fill="#a9b4c0" />
          <rect x="194" y="116" width="196" height="18" rx="4" fill="#3a4653" />
          <rect x="200" y="15" width="34" height="220" rx="9" fill="#a3e635" />
          <rect x="240" y="15" width="34" height="220" rx="9" fill="#a3e635" />
          <rect x="280" y="57" width="26" height="136" rx="8" fill="#f3f6f8" />
          <rect x="312" y="85" width="18" height="80" rx="6" fill="#a9b4c0" />
          <rect x="334" y="106" width="16" height="38" rx="4" fill="#a9b4c0" />
        </svg>
      </div>

      <div className="flex flex-col gap-3 pb-4">
        <button
          type="button"
          onClick={useDefault}
          className="flex items-center gap-4 min-h-[92px] py-3.5 px-5 rounded-[20px] bg-accent border border-accent text-on-accent text-left active:opacity-85"
        >
          <Icon name="list" size={28} />
          <span className="flex-1">
            <span className="block text-[19px] leading-[25px] font-extrabold">Use default program</span>
            <span className="block mt-0.5 text-[15px] leading-5 font-medium text-[#26330d]">4 days, Upper/Lower split</span>
          </span>
          <Icon name="chevron" size={22} stroke={3} />
        </button>
        <Link
          to="/import?from=welcome"
          className="flex items-center gap-4 min-h-[92px] py-3.5 px-5 rounded-[20px] bg-surface border border-line-strong text-ink no-underline active:opacity-85"
        >
          <Icon name="sheet" size={28} />
          <span className="flex-1">
            <span className="block text-[19px] leading-[25px] font-extrabold">Import my Google Sheet</span>
            <span className="block mt-0.5 text-[15px] leading-5 font-medium text-muted">Keep the sessions you already logged</span>
          </span>
          <Icon name="chevron" size={22} stroke={3} />
        </Link>
      </div>
    </div>
  )
}
