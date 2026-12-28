import { useAuth } from '../context/AuthContext.jsx'
import { getText } from '../utils/i18n.js'

export default function DisclaimerBanner() {
  const { language } = useAuth()
  const t = getText(language)
  return (
    <div
      role="note"
      className="no-print bg-[#FBF4E4] border-b border-[#EBDAB2] px-4 py-1.5 text-center text-[11px] sm:text-xs font-medium text-[#6C5220]"
    >
      {t.disclaimerBanner}
    </div>
  )
}
